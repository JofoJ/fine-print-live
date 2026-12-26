// A contestant that starts part of the way in: a sheet with its choices made already, and
// a start at a boss's door. The choices pass the checks a player's own would. The way to
// the door is open and empty, and nobody is paid for it: no room there was won.

import { ITEMS, hasId, liveRecord } from './content/index.js';
import { MAX_CARRIED } from './pack.js';
import { allocateStats, setLoadout, usesForLevel } from './sheet.js';

/** Where a run may begin on its first floor. The keeper has the key to the boss's door. */
export const STARTS = Object.freeze(['entrance', 'keeper', 'boss']);
const OUTSIDE = 1.2; // How far from the door, in metres.

const refuse = (what) => { throw new TypeError(`A ready-made sheet cannot have ${what}`); };
const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

/** What each field does to a sheet. They run in this order, whatever order they are given in. */
const FIELDS = {
  /** Stat points spent, by stat. */
  points: (sheet, points) => allocateStats(sheet, points)?.sheet ?? refuse('those stat points'),
  loadout: (sheet, slots) => setLoadout(sheet, slots) ?? refuse('those skills on its keys'),
  /** The other bar. */
  spare: (sheet, slots) => setLoadout(sheet, sheet.loadout, slots) ?? refuse('those skills on its other bar'),
  /** The level every skill it knows has been used up to. */
  trained: (sheet, level) => {
    if (!Number.isInteger(level) || level < 1) refuse(`skills of level ${level}`);
    const uses = Object.keys(sheet.skills).map((id) => [id, Math.max(sheet.skills[id], usesForLevel(level))]);
    return { ...sheet, skills: Object.fromEntries(uses) };
  },
  /** What it carries, in place of what everybody starts with. */
  items: (sheet, items) => {
    for (const [id, count] of Object.entries(items)) {
      if (!liveRecord(ITEMS, id) || !isCount(count) || count < 1 || count > MAX_CARRIED) refuse(`${count} of ${id}`);
    }
    return { ...sheet, items: { ...items } };
  },
  belt: (sheet, { restorative = null, gadget = null }) => {
    const fits = (id, use) => id === null || (hasId(ITEMS, id) && ITEMS[id].use === use && hasId(sheet.items, id));
    if (!fits(restorative, 'restorative') || !fits(gadget, 'gadget')) refuse('that on its belt');
    return { ...sheet, belt: { restorative, gadget } };
  },
  gold: (sheet, gold) => (isCount(gold) ? { ...sheet, gold } : refuse(`${gold} gold`)),
  subscribers: (sheet, subscribers) => (isCount(subscribers) ? { ...sheet, subscribers } : refuse(`${subscribers} subscribers`)),
};

/** The sheet with these fields' choices made on it. Throws at one no contestant could have. */
export function readySheet(sheet, fields) {
  for (const name of Object.keys(fields)) if (!Object.hasOwn(FIELDS, name)) refuse(name);
  return Object.keys(FIELDS).filter((name) => fields[name] !== undefined)
    .reduce((so, name) => FIELDS[name](so, fields[name]), sheet);
}

/**
 * A sheet with some of its fields replaced, for a test. `stats` may give only some of the five,
 * and none there is not: a sheet without one of them has bars that are not numbers.
 */
export function laidOver(sheet, { stats = {}, ...fields }) {
  for (const [name, value] of Object.entries(stats)) if (!Object.hasOwn(sheet.stats, name) || !isCount(value)) refuse(`${value} for a stat ${name}`);
  return { ...sheet, ...fields, stats: { ...sheet.stats, ...stats } };
}

/** The rooms to walk through from one to another, both ends included, by the fewest doors. */
function wayBetween({ rooms }, fromId, toId) {
  const cameFrom = new Map([[fromId, null]]);
  for (const id of cameFrom.keys()) {
    for (const next of rooms[id].connections) if (!cameFrom.has(next)) cameFrom.set(next, id);
  }
  const way = [];
  for (let id = toId; id !== null && id !== undefined; id = cameFrom.get(id)) way.unshift(id);
  return way;
}

/** Make a room as good as cleared: seen, open and empty, with nothing paid and no event. A safe one or a street stays as it is. */
export function openCleared(room, { interactables, enemies }) {
  room.seen = true;
  if (room.kind === 'sealed') {
    Object.assign(room, { state: 'cleared', clears: Math.max(1, room.clears) });
    enemies.removeRoom(room.id);
  }
  interactables.openRoom(room.id);
}

/**
 * Open the way from the entrance to a boss's door, and return the { x, z, facing } just
 * outside it. The floor has to be filled first. Rooms on the way are as good as cleared,
 * with nothing paid; the boss's own door is shut, and opens to whoever has the key. Nothing
 * is left round the ground of the one who has it.
 */
export function openWayTo(startAt, { game, rooms, floor, shortcuts, turf, holding, billing }) {
  const { dungeon, interactables, enemies } = floor;
  // Where nobody has a key, the first leader of a gang is who stands in for its keeper.
  const targetId = startAt === 'boss' ? dungeon.exitRoomId : dungeon.keyRoomId ?? dungeon.rooms.find(({ role }) => role === 'home').id;
  const way = wayBetween(dungeon, dungeon.startRoomId, targetId);
  for (const id of way.slice(0, -1)) openCleared(rooms.byId(id), floor);
  shortcuts.openRound(dungeon.keyRoomId);
  if (startAt === 'boss') shortcuts.openRound(dungeon.exitRoomId);
  game.hasKey = startAt === 'boss' && dungeon.keyRoomId !== null;
  if (startAt === 'boss' && game.turf) turf.winForStart();
  if (startAt === 'boss' && game.holding) holding.winForStart();
  if (startAt === 'boss' && game.billing) billing.winForStart();
  game.boss = enemies.getBossInfo();

  // A hall is made of several corridors, not all of which have a door, so it is the door that is looked for.
  const doors = interactables.doors.filter(({ corridorId, roomId }) => roomId === targetId
    && dungeon.corridors.find(({ id }) => id === corridorId).rooms.includes(way.at(-2)));
  const { cx, cz } = dungeon.rooms[targetId];
  // Open ground has no door but edges, all on the same country: the one on the side that they would come from.
  const from = dungeon.rooms[way.at(-2)];
  const far = ({ x, z }) => Math.hypot(x - from.cx, z - from.cz);
  const door = doors[0].edge ? doors.reduce((best, each) => (far(each) < far(best) ? each : best)) : doors[0];
  const inward = door.orientation === 'vertical' ? { x: Math.sign(cx - door.x), z: 0 } : { x: 0, z: Math.sign(cz - door.z) };
  return { x: door.x - inward.x * OUTSIDE, z: door.z - inward.z * OUTSIDE, facing: Math.atan2(inward.x, inward.z) };
}
