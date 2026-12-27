// The rooms The Season is fought in, one at a time: each is a room of Floor 1 cut out of its
// drawing, with a short hall to come in by and another to leave by. What comes out is a
// floor of one room, so everything that runs on a floor runs on it.

import { RNG, deriveSeed } from '../../core/rng.js';
import { OFFICE_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';
import { ORIENTATION } from './orientation.js';
import { STAGE } from './stage.js';

/** Where the room lies on its sheet: halls and walls fit on every side of it. */
const AT = 5;
const HALL = Object.freeze({ width: 2, length: 3 });
/** How far inside the way in a contestant starts, in metres: clear of the door that shuts behind. */
const INSIDE = 0.9;
/** How far outside it instead, where they may look in first: at the mini-boss's door and the boss's. */
const DOORSTEP = 1.8;
/** A monster stands nearer the way in than this only when every other post is taken. */
const ROOM_TO_BREATHE = 3.5;
/** How near a wall, a doorway or each other the things that fine print puts in a room may be, in tiles. */
const ELBOW_ROOM = Object.freeze({ wall: 1, door: 3, apart: 2.5 });
/** What there is on the floor but its gates and its people: those join rooms, and these go to and send for others, that a chamber does not have. */
const THINGS = Object.freeze(Object.fromEntries(Object.entries(ORIENTATION.objects).filter(([, { kind }]) => !['gate', 'person'].includes(kind))));
const PEOPLE = Object.entries(ORIENTATION.objects).filter(([, { kind }]) => kind === 'person').map(([mark]) => mark).join('');
const FLOOR = Object.freeze({ theme: OFFICE_THEME, ...ORIENTATION, objects: THINGS });
const OPPOSITE = Object.freeze({ north: 'south', south: 'north', west: 'east', east: 'west' });

/**
 * `room` is a room of ORIENTATION, or of the `sheet` given. `enter` is a doorway, and `leave` the three there may be out:
 * a side of the room, and the first of the two tiles along it, counted from the room's
 * north-west. The ways out are to the north and west, whose walls stand tall, so that the doors
 * are in view. With fewer than three, the first ones are used. `kind` is what the room is for. What stands
 * on `without` is left out: a season has no use for a bank, a locker or the stairs. `dummies` are to be hit, for practice,
 * where the room has any, in metres from its north-west. `inside` is how far in from the door they start.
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
  { id: 'break_room', room: 7, kind: 'safe', without: 'TL', enter: ['south', 5], leave: [['north', 7], ['west', 6]] },
  { id: 'performance_review', room: 11, kind: 'keeper', enter: ['south', 6], leave: [['north', 9]] },
  { id: 'corner_office', room: 12, kind: 'boss', without: 'E', enter: ['east', 5], leave: [['north', 6]] },
  // Before the first stop. It has a door for each sponsor.
  { id: 'backstage', room: 0, sheet: STAGE, kind: 'backstage', enter: ['west', 1], inside: 4.6, leave: [['north', 2], ['north', 6], ['north', 11], ['north', 15]], dummies: [{ x: 9, z: 7.4 }] },
].map((arena) => Object.freeze({ kind: 'fight', without: '', sheet: FLOOR, dummies: [], inside: INSIDE, ...arena })));

export const arenaById = (id) => ARENAS.find((arena) => arena.id === id) ?? null;
const drawingOf = (id) => {
  const { sheet, room } = arenaById(id);
  return sheet.rooms[room];
};
/** The ids of the rooms of a kind: 'fight', 'keeper', 'safe', 'boss' or 'backstage'. */
export const arenasFor = (kind) => ARENAS.filter((arena) => arena.kind === kind).map(({ id }) => id);
/** Whoever is in a room on the show's floor. */
export const housedIn = (id) => drawingOf(id).monsters;
/** The most doors out that a room has. */
export const waysOutOf = (id) => arenaById(id).leave.length;
export const isDark = (id) => Boolean(drawingOf(id).dark);
export const arenaName = (id) => drawingOf(id).name;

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
 * `trapPace` of them all, and whether the last of `monsters` is `rated`, a guest. `later` has the kinds
 * of monster that come in once the rest are down, and `goal` is what the room asks for besides being
 * cleared, from goals.js.
 */
export function buildChamber({ arena: id, monsters, contracts = 0, later = [], goal = null, terms = {}, seed }) {
  const { room: index, sheet, kind, without, enter, leave, dummies, inside } = arenaById(id);
  const isSafe = kind === 'safe' || kind === 'backstage';
  const exits = leave.slice(0, Math.max(1, contracts));
  const { theme, map, rooms, objects, furniture } = sheet;
  const { x, z, width, depth, rank, ...room } = rooms[index]; // Nobody chooses to come in, so no door is rated.
  const drawnRows = map.slice(z, z + depth).map((row) => [...row.slice(x, x + width)].map((mark) => ((without + PEOPLE).includes(mark) ? '.' : mark)).join(''));
  const rng = new RNG(deriveSeed(seed, 'terms'));
  const sills = [enter, ...exits].flatMap((exit) => sillOf(exit, { width, depth }));
  const lent = scatter(rng, drawnRows, 'S', terms.spikes ?? 0, sills);
  const posts = [...drawnRows.join('')].filter((mark) => mark === '*').length;
  const { rows } = scatter(rng, lent.rows, '*', Math.max(0, monsters.length - posts), sills);
  const dungeon = drawnFloor({
    number: 1, theme, objects, furniture,
    rooms: [{ ...room, role: isSafe ? 'safe' : 'combat', dark: Boolean(room.dark || terms.dark), monsters, x: AT, z: AT, rows }],
    halls: [hallAt(enter, { width, depth }), ...exits.map((exit) => hallAt(exit, { width, depth }))],
  })({ seed });

  // A door's `side` is the way from its hall into the room.
  const doorOn = ([side, along]) => dungeon.doors.find((door) => door.side === OPPOSITE[side]
    && (door.orientation === 'horizontal' ? door.x : door.z) === AT + along + HALL.width / 2);
  const wayIn = doorOn(enter);
  wayIn.way = 'in';
  exits.forEach((exit, i) => Object.assign(doorOn(exit), { way: 'out', contract: contracts > 0 ? i : null }));
  const step = { north: { x: 0, z: -1 }, south: { x: 0, z: 1 }, west: { x: -1, z: 0 }, east: { x: 1, z: 0 } }[wayIn.side];
  const ahead = kind === 'keeper' || kind === 'boss' ? -DOORSTEP : inside;
  const entry = { x: wayIn.x + step.x * ahead, z: wayIn.z + step.z * ahead, facing: Math.atan2(step.x, step.z) };
  const isNear = (post) => Math.hypot(post.x - entry.x, post.z - entry.z) < ROOM_TO_BREATHE;
  dungeon.plans.get(0).spawnSlots.sort((a, b) => isNear(a) - isNear(b));
  if (terms.rated) dungeon.rooms[0].guest = monsters.at(-1);
  for (const trap of dungeon.plans.get(0).trapSlots) {
    if (lent.chosen.some((tile) => tile.x + AT + 0.5 === trap.x && tile.z + AT + 0.5 === trap.z)) trap.lent = true;
  }
  return { ...dungeon, chamber: true, entry, dummies: dummies.map((at) => ({ x: AT + at.x, z: AT + at.z })), later: [...later], goal, trapPace: terms.trapPace ?? 1 };
}
