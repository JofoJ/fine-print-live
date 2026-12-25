// The rooms The Season is fought in, one at a time: each is a room of Floor 1 cut out of its
// drawing, with a short hall to come in by and another to leave by. What comes out is a
// floor of one room, so everything that runs on a floor runs on it.

import { OFFICE_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';
import { ORIENTATION } from './orientation.js';

/** Where the room lies on its sheet: halls and walls fit on every side of it. */
const AT = 5;
const HALL = Object.freeze({ width: 2, length: 3 });
/** How far inside the way in a contestant starts, in metres: clear of the door that shuts behind. */
const INSIDE = 0.9;
/** A monster stands nearer the way in than this only when every other post is taken. */
const ROOM_TO_BREATHE = 3.5;
const OPPOSITE = Object.freeze({ north: 'south', south: 'north', west: 'east', east: 'west' });

/**
 * `room` is a room of ORIENTATION. `enter` is a doorway, and `leave` the three there may be out:
 * a side of the room, and the first of the two tiles along it, counted from the room's
 * north-west. The ways out are to the north and west, whose walls stand tall, so that the doors
 * are in view. With fewer than three, the first ones are used.
 */
export const ARENAS = Object.freeze([
  { id: 'row_a', room: 1, enter: ['south', 0], leave: [['north', 10], ['west', 4], ['north', 1]] },
  { id: 'row_b', room: 2, enter: ['south', 10], leave: [['west', 4], ['north', 9], ['north', 1]] },
  { id: 'suggestions', room: 3, enter: ['south', 4], leave: [['north', 6], ['west', 4], ['north', 2]] },
  { id: 'open_plan', room: 4, enter: ['east', 5], leave: [['north', 9], ['west', 5], ['north', 4]] },
  { id: 'copy_room', room: 5, enter: ['south', 3], leave: [['north', 8], ['west', 4], ['north', 3]] },
  { id: 'conference_b', room: 6, enter: ['south', 5], leave: [['north', 8], ['west', 4], ['north', 2]] },
  { id: 'records', room: 8, enter: ['south', 5], leave: [['north', 8], ['west', 4], ['north', 2]] },
  { id: 'executive_south', room: 9, enter: ['south', 5], leave: [['north', 9], ['west', 5], ['north', 2]] },
  { id: 'executive_north', room: 10, enter: ['south', 5], leave: [['north', 5], ['west', 5], ['north', 9]] },
].map((arena) => Object.freeze(arena)));

export const arenaById = (id) => ARENAS.find((arena) => arena.id === id) ?? null;
export const arenaName = (id) => ORIENTATION.rooms[arenaById(id).room].name;

/** The hall outside a doorway, as a piece of a drawn floor. */
function hallAt([side, along], { width, depth }) {
  const across = side === 'north' || side === 'south';
  const [wide, deep] = across ? [HALL.width, HALL.length] : [HALL.length, HALL.width];
  return {
    x: { west: AT - HALL.length, east: AT + width }[side] ?? AT + along,
    z: { north: AT - HALL.length, south: AT + depth }[side] ?? AT + along,
    rows: Array(deep).fill(','.repeat(wide)),
  };
}

/**
 * One arena with these monsters in it, at posts that the seed picks. `contracts` is how many are on
 * its doors out: door `contract: 0` has the first. With none, one plain door leads out of the run.
 */
export function buildChamber({ arena: id, monsters, contracts = 0, seed }) {
  const { room: index, enter, leave } = arenaById(id);
  const exits = leave.slice(0, Math.max(1, contracts));
  const { map, rooms, objects, furniture } = ORIENTATION;
  const { x, z, width, depth, rank, ...room } = rooms[index]; // Nobody chooses to come in, so no door is rated.
  const rows = map.slice(z, z + depth).map((row) => row.slice(x, x + width));
  const dungeon = drawnFloor({
    number: 1, theme: OFFICE_THEME, objects, furniture,
    rooms: [{ ...room, role: 'combat', monsters, x: AT, z: AT, rows }],
    halls: [hallAt(enter, { width, depth }), ...exits.map((exit) => hallAt(exit, { width, depth }))],
  })({ seed });

  // A door's `side` is the way from its hall into the room.
  const doorOn = ([side, along]) => dungeon.doors.find((door) => door.side === OPPOSITE[side]
    && (door.orientation === 'horizontal' ? door.x : door.z) === AT + along + HALL.width / 2);
  const wayIn = doorOn(enter);
  wayIn.way = 'in';
  exits.forEach((exit, i) => Object.assign(doorOn(exit), { way: 'out', contract: contracts > 0 ? i : null }));
  const step = { north: { x: 0, z: -1 }, south: { x: 0, z: 1 }, west: { x: -1, z: 0 }, east: { x: 1, z: 0 } }[wayIn.side];
  const entry = { x: wayIn.x + step.x * INSIDE, z: wayIn.z + step.z * INSIDE, facing: Math.atan2(step.x, step.z) };
  const isNear = (post) => Math.hypot(post.x - entry.x, post.z - entry.z) < ROOM_TO_BREATHE;
  dungeon.plans.get(0).spawnSlots.sort((a, b) => isNear(a) - isNear(b));
  return { ...dungeon, chamber: true, entry };
}
