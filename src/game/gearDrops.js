// Gear as it comes to a contestant: one rule for every new piece, whoever gives it, and
// what the rooms of a floor give (content/live/floorGear.js).

import { RNG, deriveSeed } from '../core/rng.js';
import { armsOf, thirdOfAKind } from './arms.js';
import { applySheet } from './contestants.js';
import { GEAR } from './content/index.js';
import { BOSS_GEAR } from './content/live/buildGear.js';
import { FLOOR_GEAR } from './content/live/floorGear.js';
import {
  atLeastUncommon, betterThanWorn, firstBuildPiece, freshPiece, leaningPiece, needsBuild, piecesOf, weaponBesides,
} from './gearFit.js';
import { addGear, wearNew } from './sheet.js';

/** Every how many cleared rooms, after the first, give a piece. */
const EVERY = 2;
/** How the offers of a room lie: so far apart, and each with so much floor to itself. */
const OFFERS = Object.freeze({ apart: 2.2, least: 1.7, free: 0.5, step: 0.5, reach: 4 });
/** How far ahead of where a run starts the first weapon of the rack stands. */
const RACK_AHEAD = 2.8;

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
  if (!owns(sheet, gearId) && !thirdOfAKind(sheet.gear, gearId)) return { id: gearId, wear: false };
  return { id: freshPiece(rng, sheet, piecesOf(floor, GEAR[gearId].rarity)) ?? gearId, wear: false };
}

/** Listens for a new floor and for cleared rooms. What is offered lies with the floor's interactables. */
export function installGearDrops(ctx, { isDrawn }) {
  const { game, rooms, events, collision } = ctx;
  const advised = []; // "contestant piece" for each that was said to be better than what is worn
  const tableOf = () => (isDrawn() ? FLOOR_GEAR[game.floorNumber] ?? null : null);
  const arms = () => (isDrawn() ? armsOf(game.runSeed, game.floorNumber) : null);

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

  /** Lay pieces out for the contestants with these ids to take one each, every one near the place `wantAt(i)` has for it. */
  function lay(roomId, gearIds, forIds, wantAt, more = {}) {
    const spots = [];
    gearIds.forEach((gearId, i) => spots.push({ gearId, ...spotNear(wantAt(i), roomId, spots), ...more }));
    rooms.interactables.offer(roomId, spots, forIds);
  }

  /** In a row through the middle of a room. */
  function layOut(roomId, gearIds, forIds) {
    const { cx, cz } = rooms.dungeon.rooms[roomId];
    lay(roomId, gearIds, forIds, (i) => ({ x: cx + (i - (gearIds.length - 1) / 2) * OFFERS.apart, z: cz }));
  }

  function offer(roomId, gearIds) {
    layOut(roomId, gearIds, game.contestants.map(({ id }) => id));
    events.emit('gearOffered', { roomId, gearIds: [...gearIds] });
  }

  /**
   * The rack: a row on the way from where a run starts to the way out, to choose from or walk
   * past. It is there for whoever has not taken from one, which their sheet says, so it needs
   * no saving and does not come back.
   */
  function layRack(gearIds) {
    const forIds = game.contestants.filter(({ sheet }) => !sheet.racked).map(({ id }) => id);
    if (forIds.length === 0) return;
    const { startRoomId: roomId, rooms: plans, corridors } = rooms.dungeon;
    const { x, z } = game.contestants[0].body;
    const start = { x, z };
    if (rooms.roomAt(start)?.id !== roomId) return; // A ready-made one starts at a boss's door, armed.
    // Not a hall that ends at a way back, which is shut for now.
    const leadsOn = ({ corridorId }) => corridors.find(({ id }) => id === corridorId)?.rooms.some((id) => id !== roomId);
    const out = rooms.interactables.doors.filter(leadsOn).reduce((best, door) => (best && gapBetween(best, start) <= gapBetween(door, start) ? best : door), null)
      ?? { x: plans[roomId].cx, z: plans[roomId].cz };
    const [dx, dz] = [out.x - x, out.z - z];
    const along = Math.abs(dx) >= Math.abs(dz) ? { x: Math.sign(dx) || 1, z: 0 } : { x: 0, z: Math.sign(dz) };
    lay(roomId, gearIds, forIds, (i) => {
      const far = RACK_AHEAD + i * OFFERS.apart;
      return { x: x + along.x * far, z: z + along.z * far };
    }, { rack: true });
    events.emit('gearOffered', { roomId, gearIds: [...gearIds], rack: true });
  }

  events.on('floorChanged', () => {
    const rack = arms()?.rack;
    if (rack) layRack(rack);
  });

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
    if (rooms.byId(roomId).clears > 1) return;
    if (isDrawn() && BOSS_GEAR[game.floorNumber]) giveLater(roomId, rooms.dungeon.rooms[roomId].role);
    const table = tableOf();
    if (!table) return;
    const { role } = rooms.dungeon.rooms[roomId];
    let pool = table[role];
    if (!pool) {
      const cleared = rooms.rooms.filter(({ id, state }) => state === 'cleared' && !table[rooms.dungeon.rooms[id].role]).length;
      if (cleared === 1) offer(roomId, arms().choice);
      if (cleared === 1 || (cleared - 1) % EVERY !== 0) return;
      pool = [...table.room, ...arms().rooms];
    }
    for (const contestant of game.contestants) {
      const rng = new RNG(deriveSeed(game.runSeed, 'gear', game.floorNumber, roomId, contestant.id));
      const gearId = freshPiece(rng, contestant.sheet, pool);
      if (gearId) gainGear(ctx, contestant, gearId, { from: role });
      const weapon = gearId && GEAR[gearId].attack ? null : weaponBesides(rng, contestant.sheet, pool);
      if (weapon) gainGear(ctx, contestant, weapon, { from: role });
    }
  });

  /** Take the offers of every room away in which everyone they are for has chosen. */
  const tidy = () => rooms.interactables?.dropOffers();
  events.on('offerTaken', ({ id, roomId, gearId }) => {
    const contestant = game.contestants.find((entry) => entry.id === id);
    const sheet = roomId === rooms.dungeon.startRoomId ? { ...contestant.sheet, racked: true } : contestant.sheet;
    gainGear(ctx, contestant, gearId, { from: 'choice', wear: true, sheet });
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

  /**
   * Lay out what a saved world still offers, as [{ roomId, gearIds, forIds, takenIds }], with
   * no event. The rack is passed over: `floorChanged` comes after this, and lays it.
   */
  function restore(offers) {
    for (const { roomId, gearIds, forIds, takenIds } of offers) {
      if (roomId === rooms.dungeon.startRoomId) continue;
      layOut(roomId, gearIds, forIds);
      // Who has chosen counts for the whole room, whichever piece it was.
      rooms.interactables.offers.find((each) => each.roomId === roomId)?.takenBy.push(...takenIds);
    }
    tidy();
  }
  return { snapshot: () => ({ advised: [...advised] }), restore };
}
