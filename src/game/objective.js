// What to do next, in one line, for one contestant. Everything here is read from the state
// and nothing is kept, so it is the same on every screen and after a descent. It never
// gives away a room nobody has seen: not where the key is, nor who is behind the locked door.

import { segmentWords } from './content/live/segments.js';
import { isKnown } from './rooms.js';
import { countFor } from './shortcuts.js';

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (from, things) => things.reduce((best, thing) => (best && gap(from, best) <= gap(from, thing) ? best : thing), null);
/** Where a way in is come to from a point: a door's middle, or the nearest of an edge that is walked over. */
function wayIn(from, door) {
  if (!door.edge) return door;
  const half = Math.max(0, door.width / 2 - 1);
  const near = (value, middle) => Math.max(middle - half, Math.min(middle + half, value));
  return { ...door, ...(door.orientation === 'vertical' ? { z: near(from.z, door.z) } : { x: near(from.x, door.x) }) };
}
const at = (thing) => (thing ? { x: thing.x, z: thing.z } : null);
/** "the Lifeguard", whether or not its name has a "The" of its own. */
const theOne = (name) => `the ${name.replace(/^the /i, '')}`;

/** A cot this near, in metres, is worth a word for any points at all; from further off it takes this many. */
const POINTS = Object.freeze({ near: 9, many: 6 });
/** Whoever is further than this from the rack has walked on. */
const RACK_NEAR = 5;

const NUMBERS = Object.freeze(['no', 'one', 'two', 'three', 'four', 'five']);

/** The parts of a sim an objective goes by, as plain data. */
export function objectiveFacts(sim, contestantId = sim.game.localId) {
  const { game, floor, rooms, pickups } = sim;
  const { dungeon, interactables, enemies } = floor;
  const shut = sim.shortcuts?.shortcuts.find(({ roomId, open }) => roomId !== undefined && !open) ?? null;
  return {
    playing: game.gameState === 'playing' && !game.sandbox && Boolean(dungeon),
    hasKey: game.hasKey,
    keyAt: at(pickups.key),
    contestants: game.contestants.map(({ id, body, sheet }) => ({
      id, x: body.x, z: body.z, dead: body.dead, parcels: sheet.parcels.length, offers: sheet.offers.length, unspent: sheet.unspent, cls: sheet.cls,
    })),
    contestantId,
    segment: game.segment ? { goal: segmentWords(game.segment.id, game.floorNumber).goal, spot: at(game.segment.mark ?? game.segment.spot) } : null,
    rooms: rooms.rooms.map((room) => ({ id: room.id, state: room.state, seen: isKnown(room), role: dungeon.rooms[room.id].role, ...(room.shut && { shut: true }) })),
    permit: shut && { name: shut.name, needs: shut.needs, count: countFor(shut, rooms.rooms) },
    doors: interactables.doors.map(({ id, roomId, x, z, locked, collider, edge = false, width, orientation }) => ({
      id, roomId, x, z, locked, shut: Boolean(collider), ...(edge ? { edge, width, orientation } : {}),
    })),
    stations: interactables.stations.map(({ station, roomId, x, z }) => ({ station, roomId, x, z })),
    stairs: at(interactables.stairs),
    rack: interactables.offers.filter(({ rack, roomId }) => rack && interactables.mayTake(roomId, contestantId)).map(at),
    monsters: [...(enemies?.enemies.values() ?? [])].filter(({ alive }) => alive).map((monster) => ({
      roomId: monster.roomId, x: monster.x, z: monster.z, boss: Boolean(monster.boss),
      hasKey: Boolean(monster.keyGuardian), name: monster.name ?? monster.bossName ?? null,
    })),
  };
}

/**
 * The objective: { id, text, target }, or null when there is none. `target` is where it is,
 * { x, z }, or null in a fight, when nobody needs telling where.
 */
export function objectiveOf(facts) {
  const { playing, contestants, contestantId, rooms, doors, stations, monsters, hasKey, keyAt, stairs, rack = [], permit = null } = facts;
  const me = contestants.find(({ id }) => id === contestantId);
  if (!playing || !me) return null;
  const say = (id, text, target = null) => ({ id, text, target: at(target) });
  const inRoom = (room, test) => monsters.find((monster) => monster.roomId === room?.id && test(monster)) ?? null;
  const nearestDoor = (some) => nearest(me, some.map((door) => wayIn(me, door)));
  const doorTo = (room) => nearestDoor(doors.filter(({ roomId }) => roomId === room.id));
  const isOpen = (room) => doors.some(({ roomId, edge }) => edge && roomId === room.id);
  const exit = rooms.find(({ role }) => role === 'exit');
  const keyRoom = rooms.find(({ role }) => role === 'key');
  const boss = inRoom(exit, (monster) => monster.boss);
  const keeper = inRoom(keyRoom, (monster) => monster.hasKey);

  if (me.dead) return say('down', 'You are down. You get up when the fight is over');

  const live = rooms.find(({ state }) => state === 'live');
  if (live && facts.segment) return say('segment', facts.segment.goal, facts.segment.spot);
  if (live) {
    if (live === exit && boss?.name) return say('boss', `Beat ${theOne(boss.name)}`);
    if (live === keyRoom && keeper?.name && !hasKey) return say('keeper', `Beat ${theOne(keeper.name)}. It has the key`);
    if (isOpen(live)) return say('fight', 'Clear this ground. The Curtain comes down when you do');
    return say('fight', 'Clear this room. The doors open when you do');
  }
  if (exit?.state === 'cleared') return say('stairs', contestants.length > 1 ? 'Take the stairs, together' : 'Take the stairs', stairs);

  const seen = new Set(rooms.filter((room) => room.seen).map(({ id }) => id));
  const stationOf = (station) => nearest(me, stations.filter((entry) => entry.station === station && seen.has(entry.roomId)));
  // Who clears a room unsigned has seen the desk and thought better of it.
  const begun = rooms.some(({ state }) => state === 'cleared');
  const weapon = begun ? null : nearest(me, rack);
  if (weapon && gap(me, weapon) < RACK_NEAR) return say('rack', 'Choose a weapon, or walk on with your fists', weapon);
  const careers = !me.cls && !begun ? stationOf('careers') : null;
  if (careers) return say('careers', 'Sign for a class at the Career Fair desk', careers);
  if (keyAt) return say('take', 'Pick up the key', keyAt);
  const cot = me.unspent > 0 ? stationOf('cot') : null;
  const points = () => say('points', `Spend your ${me.unspent === 1 ? 'point' : 'points'} at the cot`, cot);
  if (cot && gap(me, cot) < POINTS.near) return points();
  const lockedDoor = exit && doors.find(({ roomId, locked }) => roomId === exit.id && locked);
  if (hasKey && lockedDoor) return say('unlock', 'Open the locked door', lockedDoor);
  if (exit?.seen) return say('boss', boss?.name ? `Beat ${theOne(boss.name)}` : 'Clear the last room', doorTo(exit));
  // Left alone, a room is unseen again, but its door stays unlocked.
  const lastDoor = exit && !lockedDoor ? doorTo(exit) : null;
  if (lastDoor) return say('enter', 'Go through the door you unlocked', lastDoor);
  const mail = me.parcels > 0 || me.offers > 0 ? stationOf('mail') : null;
  if (mail && !me.parcels) return say('sponsors', 'Choose a sponsor at the mail slot', mail);
  if (mail) return say('parcels', `Collect your ${me.parcels === 1 ? 'Parcel' : 'Parcels'} at the mail slot`, mail);
  if (cot && me.unspent >= POINTS.many) return points();

  if (keyRoom?.seen && !keyRoom.shut && keeper?.name) return say('keeper', `Beat ${theOne(keeper.name)}. It has the key`, doorTo(keyRoom));

  const toClear = rooms.filter(({ state, shut }) => !shut && (state === 'unseen' || state === 'hold')).map(({ id }) => id);
  const nextDoor = nearestDoor(doors.filter(({ roomId, locked }) => toClear.includes(roomId) && !locked));
  if (permit) return say('permit', `Clear any ${NUMBERS[permit.needs]} places to open ${permit.name}: ${permit.count}`, nextDoor);
  if (!begun && nextDoor?.edge) return say('first', 'Clear a stretch of ground. Any will do', nextDoor);
  if (!begun) return say('first', 'Clear a room. Any door will do', nextDoor);
  return say('key', 'Find the key. Somebody on this floor has it', nextDoor);
}
