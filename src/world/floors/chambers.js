// The rooms The Season is fought in, one at a time: each is a room of Floor 1 cut out of its
// drawing, with a short hall to come in by and another to leave by. What comes out is a
// floor of one room, so everything that runs on a floor runs on it.

import { RNG, deriveSeed } from '../../core/rng.js';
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
/** How near a wall, a doorway or each other the things that fine print puts in a room may be, in tiles. */
const ELBOW_ROOM = Object.freeze({ wall: 1, door: 3, apart: 2.5 });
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
export const isDark = (id) => Boolean(ORIENTATION.rooms[arenaById(id).room].dark);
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

/** The two tiles of a doorway, just inside it. */
function sillOf([side, along], { width, depth }) {
  return [along, along + 1].map((at) => ({
    x: { west: 0, east: width - 1 }[side] ?? at, z: { north: 0, south: depth - 1 }[side] ?? at,
  }));
}

/** Put `count` of a mark on bare floor, clear of the walls, the doorways and what was put there before. */
function scatter(rng, rows, mark, count, clearOf) {
  const free = rng.shuffle(rows.flatMap((row, z) => [...row].flatMap((at, x) => (at === '.' ? [{ x, z }] : []))))
    .filter(({ x, z }) => Math.min(x, z, rows[0].length - 1 - x, rows.length - 1 - z) >= ELBOW_ROOM.wall
      && clearOf.every((door) => Math.hypot(door.x - x, door.z - z) >= ELBOW_ROOM.door));
  const chosen = [];
  for (const tile of free) {
    if (chosen.length === count) break;
    if (chosen.every(({ x, z }) => Math.hypot(tile.x - x, tile.z - z) >= ELBOW_ROOM.apart)) chosen.push(tile);
  }
  const marked = rows.map((row, z) => [...row].map((at, x) => (chosen.some((tile) => tile.x === x && tile.z === z) ? mark : at)).join(''));
  return { rows: marked, chosen };
}

/**
 * One arena with these monsters in it, at posts that the seed picks. `contracts` is how many are on
 * its doors out: door `contract: 0` has the first. With none, one plain door leads out of the run.
 * `terms` is what its fine print does to the room: `dark`, how many `spikes` more it has and the
 * `trapPace` of them all, and whether the last of `monsters` is `rated`, a guest. `later` has the kinds of monster that come in once the rest are down.
 */
export function buildChamber({ arena: id, monsters, contracts = 0, later = [], terms = {}, seed }) {
  const { room: index, enter, leave } = arenaById(id);
  const exits = leave.slice(0, Math.max(1, contracts));
  const { map, rooms, objects, furniture } = ORIENTATION;
  const { x, z, width, depth, rank, ...room } = rooms[index]; // Nobody chooses to come in, so no door is rated.
  const drawnRows = map.slice(z, z + depth).map((row) => row.slice(x, x + width));
  const rng = new RNG(deriveSeed(seed, 'terms'));
  const sills = [enter, ...exits].flatMap((exit) => sillOf(exit, { width, depth }));
  const lent = scatter(rng, drawnRows, 'S', terms.spikes ?? 0, sills);
  const posts = [...drawnRows.join('')].filter((mark) => mark === '*').length;
  const { rows } = scatter(rng, lent.rows, '*', Math.max(0, monsters.length - posts), sills);
  const dungeon = drawnFloor({
    number: 1, theme: OFFICE_THEME, objects, furniture,
    rooms: [{ ...room, role: 'combat', dark: Boolean(room.dark || terms.dark), monsters, x: AT, z: AT, rows }],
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
  if (terms.rated) dungeon.rooms[0].guest = monsters.at(-1);
  for (const trap of dungeon.plans.get(0).trapSlots) {
    if (lent.chosen.some((tile) => tile.x + AT + 0.5 === trap.x && tile.z + AT + 0.5 === trap.z)) trap.lent = true;
  }
  return { ...dungeon, chamber: true, entry, later: [...later], trapPace: terms.trapPace ?? 1 };
}
