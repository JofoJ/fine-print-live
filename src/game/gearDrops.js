// Gear as it comes to a contestant: one rule for every new piece, whoever gives it, and
// what the rooms of a floor give (content/live/floorGear.js).

import { RNG, deriveSeed } from '../core/rng.js';
import { applySheet } from './contestants.js';
import { GEAR } from './content/index.js';
import { BOSS_GEAR } from './content/live/buildGear.js';
import { FLOOR_GEAR, RACE_WEAPONS } from './content/live/floorGear.js';
import {
  atLeastUncommon, betterThanWorn, firstBuildPiece, freshPiece, leaningPiece, needsBuild, piecesOf,
} from './gearFit.js';
import { addGear, wearNew } from './sheet.js';

/** Every how many cleared rooms, after the first, give a piece. */
const EVERY = 2;
/** How the offers of a room lie: so far apart, and each with so much floor to itself. */
const OFFERS = Object.freeze({ apart: 2.2, least: 1.7, free: 0.5, step: 0.5, reach: 4 });

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const owns = ({ gear }, id) => (gear[id] ?? 0) > 0;

/**
 * Add a piece to what a contestant has, or to `sheet` in place of its own. It goes on by
 * itself where nothing is worn, and with `wear` in place of whatever is. `over` is the worn
 * piece that one left in the pack is better than, or null.
 */
export function gainGear(ctx, contestant, gearId, { from, wear = false, sheet = contestant.sheet }) {
  const { sheet: next, slot } = wearNew(addGear(sheet, gearId), gearId, { swap: wear });
  applySheet(ctx, contestant, next);
  ctx.events.emit('gearGained', { id: contestant.id, gearId, worn: slot !== null, slot, from, over: betterThanWorn(contestant.sheet, gearId)?.over ?? null });
}

/** The first piece after signing for a class, as { id, wear: true }: it goes on, whatever is worn, so that it is felt. Or null. */
function forSigning(rng, sheet, floor) {
  const id = needsBuild(sheet) ? firstBuildPiece(rng, sheet, floor) : null;
  return id && { id, wear: true };
}

/**
 * What comes out of a crate that says it holds this piece, as { id, wear }. For one with
 * a class it is a piece as rare, most often one that suits it. For anyone else it is what
 * the crate says, or another as rare if it has that already.
 */
export function crateGear(rng, sheet, gearId, floor) {
  const first = forSigning(rng, sheet, floor);
  if (first) return first;
  if (sheet.cls) {
    return { id: leaningPiece(rng, sheet, piecesOf(floor, atLeastUncommon(GEAR[gearId].rarity))) ?? gearId, wear: false };
  }
  if (!owns(sheet, gearId)) return { id: gearId, wear: false };
  return { id: freshPiece(rng, sheet, piecesOf(floor, GEAR[gearId].rarity)) ?? gearId, wear: false };
}

/** Whether a weapon is of the kind that suits a race best. */
export function suitsRace(gearId, race) {
  return Boolean(race) && GEAR[gearId].attack?.kind === RACE_WEAPONS[race];
}

/** Listens for cleared rooms. What is offered lies with the floor's interactables. */
export function installGearDrops(ctx, { isDrawn }) {
  const { game, rooms, events, collision } = ctx;
  const advised = []; // "contestant piece" for each that was said to be better than what is worn
  const tableOf = () => (isDrawn() ? FLOOR_GEAR[game.floorNumber] ?? null : null);

  /** The free spot nearest a point of a room, clear of the offers so far; or the point. */
  function spotNear(want, roomId, taken) {
    const { step, reach, free, least } = OFFERS;
    const steps = Math.round(reach / step);
    let best = null;
    for (let i = -steps; i <= steps; i += 1) {
      for (let j = -steps; j <= steps; j += 1) {
        const spot = { x: want.x + i * step, z: want.z + j * step };
        if (best && gapBetween(spot, want) >= gapBetween(best, want)) continue;
        if (rooms.roomAt(spot)?.id !== roomId || taken.some((other) => gapBetween(other, spot) < least)) continue;
        if (collision.isFree(spot.x, spot.z, free, { as: 'contestant' })) best = spot;
      }
    }
    return best ?? want;
  }

  /** Lay pieces in the middle of a room, for the contestants with these ids to take one each. */
  function layOut(roomId, gearIds, forIds) {
    const { cx, cz } = rooms.dungeon.rooms[roomId];
    const spots = [];
    gearIds.forEach((gearId, i) => {
      const want = { x: cx + (i - (gearIds.length - 1) / 2) * OFFERS.apart, z: cz };
      spots.push({ gearId, ...spotNear(want, roomId, spots) });
    });
    rooms.interactables.offer(roomId, spots, forIds);
  }

  function offer(roomId, gearIds) {
    layOut(roomId, gearIds, game.contestants.map(({ id }) => id));
    events.emit('gearOffered', { roomId, gearIds: [...gearIds] });
  }

  /** From Floor 2: a piece from each boss, and from any room the first that suits the class. */
  function giveLater(roomId, role) {
    const rarity = BOSS_GEAR[game.floorNumber]?.[role];
    for (const contestant of game.contestants) {
      const rng = new RNG(deriveSeed(game.runSeed, 'gear', game.floorNumber, roomId, contestant.id));
      const { sheet } = contestant;
      const given = forSigning(rng, sheet, game.floorNumber)
        ?? (rarity ? { id: leaningPiece(rng, sheet, piecesOf(game.floorNumber, rarity)), wear: false } : null);
      if (given?.id) gainGear(ctx, contestant, given.id, { from: role, wear: given.wear });
    }
  }

  events.on('roomCleared', ({ roomId }) => {
    if (isDrawn() && BOSS_GEAR[game.floorNumber]) giveLater(roomId, rooms.dungeon.rooms[roomId].role);
    const table = tableOf();
    if (!table) return;
    const { role } = rooms.dungeon.rooms[roomId];
    let pool = table[role];
    if (!pool) {
      const cleared = rooms.rooms.filter(({ id, state }) => state === 'cleared' && !table[rooms.dungeon.rooms[id].role]).length;
      if (cleared === 1) offer(roomId, table.choice);
      if (cleared === 1 || (cleared - 1) % EVERY !== 0) return;
      pool = table.room;
    }
    for (const contestant of game.contestants) {
      const rng = new RNG(deriveSeed(game.runSeed, 'gear', game.floorNumber, roomId, contestant.id));
      const gearId = freshPiece(rng, contestant.sheet, pool);
      if (gearId) gainGear(ctx, contestant, gearId, { from: role });
    }
  });

  /** Take the offers of every room away in which everyone they are for has chosen. */
  const tidy = () => rooms.interactables?.dropOffers();
  events.on('offerTaken', ({ id, gearId }) => {
    gainGear(ctx, game.contestants.find((contestant) => contestant.id === id), gearId, { from: 'choice', wear: true });
    tidy();
  });
  events.on('contestantLeft', ({ id }) => {
    // In a saved world they may come back, and find theirs waiting.
    if (!game.saved) {
      for (const each of rooms.interactables?.offers ?? []) each.forIds = each.forIds.filter((other) => other !== id);
    }
    tidy();
  });

  /** Say once of each piece in the pack that it now beats what is worn: a class changes what is good, and a Parcel says less. */
  const advise = ({ id }) => {
    const { sheet } = game.contestants.find((contestant) => contestant.id === id);
    for (const gearId of Object.keys(sheet.gear)) {
      const better = betterThanWorn(sheet, gearId);
      const key = `${id} ${gearId}`;
      if (!better || advised.includes(key)) continue;
      advised.push(key);
      events.emit('gearAdvice', { id, gearId, ...better });
    }
  };
  events.on('gearGained', ({ id, gearId, over }) => { if (over) advised.push(`${id} ${gearId}`); });
  events.on('classSigned', advise);
  events.on('parcelOpened', advise);

  /** Lay out what a saved world still offers, as [{ roomId, gearIds, forIds, takenIds }], with no event. */
  function restore(offers) {
    for (const { roomId, gearIds, forIds, takenIds } of offers) {
      layOut(roomId, gearIds, forIds);
      // Who has chosen counts for the whole room, whichever piece it was.
      rooms.interactables.offers.find((each) => each.roomId === roomId)?.takenBy.push(...takenIds);
    }
    tidy();
  }
  return { snapshot: () => ({ advised: [...advised] }), restore };
}
