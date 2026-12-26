// What a season's room pays once it is clear, by the contract that was signed for it: gold,
// First Aid, a Parcel, one of three Addenda, an Upgrade of one that is held, or one of three
// skills. The last three are laid out on one desk, where they are read and chosen from by command, and the
// doors stay barred until everyone has taken one. Whoever brought a Second Reading may have the Addenda swapped once.

import { RNG, deriveSeed } from '../core/rng.js';
import { applySheet, changeSheet } from './contestants.js';
import { CLASSES } from './content/index.js';
import { ADDENDA, JOINT, RARITIES, addendumById, venturesFor } from './content/live/addenda.js';
import { layOut } from './offers.js';
import { changeGold } from './pack.js';
import { grantParcel } from './parcels.js';
import { firstAidOf, liftOf, parcelOf, raised } from './season.js';
import { teachSkill, usesForLevel } from './sheet.js';

const CHOICES = 3;
const RAREST = RARITIES.length - 1;
/** The odds of each rarity but the first, and what each thing a sponsor liked adds to them, up to `most`. */
const ODDS = Object.freeze({ uncommon: 0.25, rare: 0.05, uncommonEach: 0.04, rareEach: 0.02, most: 10 });
/** What is paid where there is nothing left to give. */
const IN_LIEU = 50;
const MOST_INTEREST = 50;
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
  const open = rng.shuffle(Object.values(ADDENDA).filter((each) => each.sponsor === sponsor && heldAt(each) < RAREST));
  const [endorsements, slotted] = [open.filter(({ endorsement }) => endorsement), open.filter(({ endorsement }) => !endorsement)];
  // One Endorsement among three, and more only where the slots have run out.
  return [...slotted.slice(0, CHOICES - 1), ...endorsements.slice(0, 1), ...slotted.slice(CHOICES - 1), ...endorsements.slice(1)].slice(0, CHOICES)
    .map((each) => ({ id: each.id, rarity: Math.min(RAREST, Math.max(rollRarity(rng, liked), heldAt(each) + 1) + lift) }));
}

/** The same, with one of the Joint Ventures the sponsor could bring in the place of the last. */
export function drawWithVenture(rng, sponsor, sheets, lift = 0) {
  const drawn = drawAddenda(rng, sponsor, sheets, lift);
  const ventures = venturesFor(sponsor, sheets);
  return ventures.length === 0 ? drawn : [...drawn.slice(0, CHOICES - 1), { id: rng.pick(ventures).id, rarity: JOINT }];
}

/** The Addenda laid out in the first room, with what each contestant had back from their last run in the place of the last of them. */
export function withReruns(drawn, files) {
  const back = [...new Set(files.map((file) => file?.rerun).filter(Boolean))];
  const missing = back.filter((id) => !drawn.some((each) => each.id === id)).slice(0, CHOICES);
  // One that was drawn anyway is not put out of its place by another's.
  const spare = drawn.filter(({ id }) => !back.includes(id));
  const out = spare.slice(Math.max(0, spare.length - missing.length));
  const kept = drawn.filter((each) => !out.includes(each));
  return [...kept, ...missing.map((id) => ({ id, rarity: 0 }))].map((addendum) => ({ addendum, ...(back.includes(addendum.id) && { rerun: true }) }));
}

/** Up to three of the Addenda held, each a rarity up, and `lift` more. */
export function drawUpgrades(rng, sheets, lift = 0) {
  const held = new Map(sheets.flatMap(({ addenda = {} }) => Object.values(addenda)).map(({ id, rarity }) => [id, rarity]));
  return rng.shuffle([...held].filter(([, rarity]) => rarity < RAREST)).slice(0, CHOICES)
    .map(([id, rarity]) => ({ id, rarity: Math.min(RAREST, rarity + 1 + lift) }));
}

/** Up to three skills of these sheets' classes that nobody has. */
export function drawLessons(rng, sheets) {
  const taught = new Set(sheets.flatMap(({ cls }) => CLASSES[cls].skills));
  return rng.shuffle([...taught].filter((id) => sheets.every(({ skills }) => !Object.hasOwn(skills, id)))).slice(0, CHOICES);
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

  /**
   * Lay it all on one desk, for everyone to take one of. `from` is the sponsor who gives it, or null for what is nobody's,
   * and `at` where the desk stands already.
   */
  function offer(roomId, things, { from = null, at = null } = {}) {
    if (things.length === 0) {
      for (const contestant of living()) payGold(contestant, IN_LIEU);
      return;
    }
    const [desk] = at ? [at] : layOut(ctx, roomId, spotFor(roomId), [{}]);
    rooms.interactables.offer(roomId, things.map((thing) => ({ ...thing, ...desk, desk: true, from })));
    rooms.interactables.barWaysOut(true);
    events.emit('rewardOffered', { roomId, things: structuredClone(things) });
  }

  // Whoever runs an errand has the better half of the pay on it.
  events.on('kill', ({ targetId, x, z }) => {
    if (!rooms.enemies.enemies.get(targetId)?.errand) return;
    game.season.contract = raised(game.season.contract);
    events.emit('courierStopped', { x, z });
  });

  /** What gold on somebody earns them of itself. */
  function payInterest(contestant) {
    const amount = Math.min(MOST_INTEREST, Math.round(contestant.sheet.gold * contestant.derived.interestRate));
    if (amount > 0) payGold(contestant, amount);
  }

  events.on('roomCleared', ({ roomId }) => {
    const { run, stop, contract } = game.season;
    living().forEach(payInterest);
    const { kind, amount, sponsor } = contract.reward;
    const lift = liftOf(contract);
    const rng = new RNG(deriveSeed(game.runSeed, 'addenda', run, stop));
    const sheets = game.contestants.map(({ sheet }) => sheet);
    if (kind === 'gold') for (const contestant of living()) payGold(contestant, amount);
    if (kind === 'first_aid') living().forEach(mend);
    if (kind === 'parcel') for (const contestant of living()) grantParcel(ctx, contestant, parcelOf(contract), 'contract');
    if (kind === 'upgrade') offer(roomId, drawUpgrades(rng, sheets, lift).map((addendum) => ({ addendum })));
    if (kind === 'coaching') offer(roomId, drawLessons(rng, sheets).map((skillId) => ({ skillId })));
    if (kind !== 'addendum') return;
    const { favors } = game.season;
    const favor = favors.includes(sponsor) ? 1 : 0; // For a dare that was met.
    game.season.favors = favors.filter((id) => id !== sponsor);
    const drawn = drawWithVenture(rng, sponsor, sheets, lift + favor);
    const things = stop === 0 ? withReruns(drawn, game.contestants.map(({ file }) => file)) : drawn.map((addendum) => ({ addendum }));
    const other = new RNG(deriveSeed(game.runSeed, 'redraw', run, stop)).pick(game.season.backers.filter((id) => id !== sponsor));
    offer(roomId, [...things, ...(living().some(mayRedraw) ? [{ redraw: { sponsor: other, lift: lift + favor } }] : [])], { from: sponsor });
    for (const contestant of game.contestants) {
      const { sheet } = contestant;
      changeSheet(ctx, contestant, { ...sheet, interest: { ...sheet.interest, [sponsor]: 0 } });
    }
  });

  const mayRedraw = ({ id, derived }) => derived.redraws > game.season.redrawn.filter((each) => each === id).length;

  // Three of another sponsor's for those on the floor, for whoever brought a Second Reading.
  events.on('redrawAsked', ({ id, roomId }) => {
    const { interactables } = rooms;
    const { redraw, x, z } = interactables.offers.find((each) => each.redraw);
    if (!mayRedraw(game.contestants.find((each) => each.id === id))) return;
    game.season.redrawn.push(id);
    const rng = new RNG(deriveSeed(game.runSeed, 'redrawn', game.season.run, game.season.stop));
    interactables.withdraw(roomId);
    offer(roomId, drawWithVenture(rng, redraw.sponsor, game.contestants.map(({ sheet }) => sheet), redraw.lift).map((addendum) => ({ addendum })), { from: redraw.sponsor, at: { x, z } });
    events.emit('offersRedrawn', { id, sponsor: redraw.sponsor });
  });

  /** Once everyone has chosen, what is left goes and the doors can be signed for. */
  function tidy() {
    const { interactables } = rooms;
    if (!interactables?.offers.length) return;
    interactables.dropOffers((takenBy) => game.contestants.every(({ id }) => takenBy.includes(id)));
    if (interactables.offers.length === 0) interactables.barWaysOut(false);
  }
  events.on('offerTaken', ({ id, roomId, addendum, skillId }) => {
    const contestant = game.contestants.find((each) => each.id === id);
    rooms.interactables.withdraw(roomId, ({ redraw }) => redraw); // Nobody swaps what somebody has chosen from.
    if (skillId) {
      // Better paid, it comes a level up, as if it had been used as often as that takes.
      const { sheet, learned } = teachSkill(contestant.sheet, skillId);
      const uses = usesForLevel(1 + liftOf(game.season.contract));
      applySheet(ctx, contestant, { ...sheet, skills: { ...sheet.skills, [skillId]: uses } }, { learned });
      tidy();
      return;
    }
    const { addenda = {} } = contestant.sheet;
    const { slot } = addendumById(addendum.id);
    changeSheet(ctx, contestant, { ...contestant.sheet, addenda: { ...addenda, [slot]: { ...addendum } } });
    events.emit('addendumSigned', { id, addendum: { ...addendum }, replaced: addenda[slot] ?? null });
    tidy();
  });
  events.on('contestantLeft', tidy);
}
