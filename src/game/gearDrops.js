// Gear as it comes to a contestant: one rule for every new piece, whoever gives it, and
// what the rooms of a floor give (content/live/floorGear.js).

import { RNG, deriveSeed } from '../core/rng.js';
import { applySheet } from './contestants.js';
import { GEAR } from './content/index.js';
import { FLOOR_GEAR, RACE_WEAPONS } from './content/live/floorGear.js';
import { addGear, freeSlotFor, wearNew } from './sheet.js';

/** Every how many cleared rooms, after the first, give a piece. */
const EVERY = 2;
/** How the offers of a room lie: so far apart, and each with so much floor to itself. */
const OFFERS = Object.freeze({ apart: 2.2, least: 1.7, free: 0.5, step: 0.5, reach: 4 });

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const owns = ({ gear }, id) => (gear[id] ?? 0) > 0;

/**
 * Add a piece to what a contestant has, or to `sheet` in place of its own. It goes on by
 * itself where nothing is worn, and with `wear` in place of whatever is.
 */
export function gainGear(ctx, contestant, gearId, { from, wear = false, sheet = contestant.sheet }) {
  const { sheet: next, slot } = wearNew(addGear(sheet, gearId), gearId, { swap: wear });
  applySheet(ctx, contestant, next);
  ctx.events.emit('gearGained', { id: contestant.id, gearId, worn: slot !== null, slot, from });
}

/** One of these a contestant does not own, first of what it has a free place for; or null. */
export function freshPiece(rng, sheet, ids) {
  const fresh = ids.filter((id) => GEAR[id]?.live && !owns(sheet, id));
  const wearable = fresh.filter((id) => freeSlotFor(sheet, id));
  const from = wearable.length ? wearable : fresh;
  return from.length ? rng.pick(from) : null;
}

/** What stands in for a piece somebody has already: another as rare, from this floor or one above it. */
export function insteadOf(rng, sheet, gearId, floor) {
  if (!owns(sheet, gearId)) return gearId;
  const { rarity } = GEAR[gearId];
  const like = Object.values(GEAR).filter((gear) => gear.rarity === rarity && gear.floor <= floor && !gear.exclusive);
  return freshPiece(rng, sheet, like.map(({ id }) => id)) ?? gearId;
}

/** Whether a weapon is of the kind that suits a race best. */
export function suitsRace(gearId, race) {
  return Boolean(race) && GEAR[gearId].attack?.kind === RACE_WEAPONS[race];
}

/** Listens for cleared rooms. It keeps nothing itself: what is offered lies with the floor's interactables. */
export function installGearDrops(ctx, { isDrawn }) {
  const { game, rooms, events, collision } = ctx;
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

  function offer(roomId, gearIds) {
    const { cx, cz } = rooms.dungeon.rooms[roomId];
    const spots = [];
    gearIds.forEach((gearId, i) => {
      const want = { x: cx + (i - (gearIds.length - 1) / 2) * OFFERS.apart, z: cz };
      spots.push({ gearId, ...spotNear(want, roomId, spots) });
    });
    rooms.interactables.offer(roomId, spots);
    events.emit('gearOffered', { roomId, gearIds: [...gearIds] });
  }

  events.on('roomCleared', ({ roomId }) => {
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

  /** Take the offers of every room away in which everyone has chosen. */
  const tidy = () => rooms.interactables?.dropOffers((takenBy) => game.contestants.every(({ id }) => takenBy.includes(id)));
  events.on('offerTaken', ({ id, gearId }) => {
    gainGear(ctx, game.contestants.find((contestant) => contestant.id === id), gearId, { from: 'choice', wear: true });
    tidy();
  });
  events.on('contestantLeft', tidy);
}
