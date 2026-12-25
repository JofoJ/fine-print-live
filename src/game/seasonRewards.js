// What a season's room pays once it is clear, by the contract that was signed for it: gold,
// First Aid, one of three Addenda, or an Upgrade of one that is held. The last two are laid
// out on the floor, and the doors stay barred until everyone has taken one.

import { RNG, deriveSeed } from '../core/rng.js';
import { changeSheet } from './contestants.js';
import { ADDENDA, RARITIES } from './content/live/addenda.js';
import { layOut } from './offers.js';
import { changeGold } from './pack.js';
import { firstAidOf, liftOf } from './season.js';

const CHOICES = 3;
const RAREST = RARITIES.length - 1;
/** The odds of each rarity but the first, and what each thing a sponsor liked adds to them, up to `most`. */
const ODDS = Object.freeze({ uncommon: 0.25, rare: 0.05, uncommonEach: 0.04, rareEach: 0.02, most: 10 });
/** What is paid where there is nothing left to give. */
const IN_LIEU = 50;
/** How far from whoever is nearest them the offers lie, toward the middle of the room. */
const AHEAD = 2.4;

/** 0 to 2. `liked` is how often its sponsor has seen what it likes since it last gave one. */
export function rollRarity(rng, liked) {
  const times = Math.min(ODDS.most, liked);
  const roll = rng.next();
  const rare = ODDS.rare + times * ODDS.rareEach;
  if (roll < rare) return 2;
  return roll < rare + ODDS.uncommon + times * ODDS.uncommonEach ? 1 : 0;
}

/**
 * Up to three of a sponsor's Addenda for these sheets, as { id, rarity }. One that is held
 * comes back only rarer than it is, and never once it is as rare as they get. `lift` is how
 * many rarities fine print adds.
 */
export function drawAddenda(rng, sponsor, sheets, lift = 0) {
  const liked = Math.max(...sheets.map(({ interest }) => interest[sponsor] ?? 0));
  const heldAt = ({ id, slot }) => Math.max(-1, ...sheets.map(({ addenda = {} }) => (addenda[slot]?.id === id ? addenda[slot].rarity : -1)));
  return rng.shuffle(Object.values(ADDENDA).filter((each) => each.sponsor === sponsor && heldAt(each) < RAREST))
    .slice(0, CHOICES)
    .map((each) => ({ id: each.id, rarity: Math.min(RAREST, Math.max(rollRarity(rng, liked), heldAt(each) + 1) + lift) }));
}

/** Up to three of the Addenda held, each a rarity up, and `lift` more. */
export function drawUpgrades(rng, sheets, lift = 0) {
  const held = new Map(sheets.flatMap(({ addenda = {} }) => Object.values(addenda)).map(({ id, rarity }) => [id, rarity]));
  return rng.shuffle([...held].filter(([, rarity]) => rarity < RAREST)).slice(0, CHOICES)
    .map(([id, rarity]) => ({ id, rarity: Math.min(RAREST, rarity + 1 + lift) }));
}

export function installSeasonRewards(ctx) {
  const { game, rooms, combat, events } = ctx;
  const living = () => game.contestants.filter(({ body }) => body.alive);

  function payGold(contestant, amount) {
    changeSheet(ctx, contestant, changeGold(contestant.sheet, amount));
    events.emit('rewardPaid', { id: contestant.id, kind: 'gold', amount });
  }

  function mend({ id, body }) {
    const before = body.hp;
    combat.heal(body, body.maxHp * firstAidOf(game.season.contract));
    events.emit('rewardPaid', { id, kind: 'first_aid', amount: body.hp - before });
  }

  /** A little ahead of whoever is nearest the middle of the room, on the way there. */
  function spotFor(roomId) {
    const { cx: x, cz: z } = rooms.dungeon.rooms[roomId];
    const gaps = living().map(({ body }) => ({ body, gap: Math.hypot(x - body.x, z - body.z) })).sort((a, b) => a.gap - b.gap);
    const { body, gap } = gaps[0];
    const share = gap > 0 ? Math.min(1, AHEAD / gap) : 0;
    return { x: body.x + (x - body.x) * share, z: body.z + (z - body.z) * share };
  }

  function offer(roomId, addenda) {
    if (addenda.length === 0) {
      for (const contestant of living()) payGold(contestant, IN_LIEU);
      return;
    }
    rooms.interactables.offer(roomId, layOut(ctx, roomId, spotFor(roomId), addenda.map((addendum) => ({ addendum }))));
    rooms.interactables.barWaysOut(true);
    events.emit('addendaOffered', { roomId, addenda: structuredClone(addenda) });
  }

  events.on('roomCleared', ({ roomId }) => {
    const { run, fight, contract } = game.season;
    const { kind, amount, sponsor } = contract.reward;
    const lift = liftOf(contract);
    const rng = new RNG(deriveSeed(game.runSeed, 'addenda', run, fight));
    const sheets = game.contestants.map(({ sheet }) => sheet);
    if (kind === 'gold') for (const contestant of living()) payGold(contestant, amount);
    if (kind === 'first_aid') living().forEach(mend);
    if (kind === 'upgrade') offer(roomId, drawUpgrades(rng, sheets, lift));
    if (kind !== 'addendum') return;
    offer(roomId, drawAddenda(rng, sponsor, sheets, lift));
    for (const contestant of game.contestants) {
      const { sheet } = contestant;
      changeSheet(ctx, contestant, { ...sheet, interest: { ...sheet.interest, [sponsor]: 0 } });
    }
  });

  /** Once everyone has chosen, what is left goes and the doors can be signed for. */
  function tidy() {
    const { interactables } = rooms;
    if (!interactables?.offers.length) return;
    interactables.dropOffers((takenBy) => game.contestants.every(({ id }) => takenBy.includes(id)));
    if (interactables.offers.length === 0) interactables.barWaysOut(false);
  }
  events.on('offerTaken', ({ id, addendum }) => {
    const contestant = game.contestants.find((each) => each.id === id);
    const { addenda = {} } = contestant.sheet;
    const { slot } = ADDENDA[addendum.id];
    changeSheet(ctx, contestant, { ...contestant.sheet, addenda: { ...addenda, [slot]: { ...addendum } } });
    events.emit('addendumSigned', { id, addendum: { ...addendum }, replaced: addenda[slot] ?? null });
    tidy();
  });
  events.on('contestantLeft', tidy);
}
