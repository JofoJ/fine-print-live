// The rooms The Season is fought in, one at a time: each is a room of a floor of the show cut out of its
// drawing, with a short hall to come in by and another to leave by. What comes out is a
// floor of one room, so everything that runs on a floor runs on it.

import { RNG, deriveSeed } from '../../core/rng.js';
import { FAIR_THEME, LIDO_THEME, OFFICE_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';
import { FAIRGROUNDS } from './fairgrounds.js';
import { LIDO_DECK } from './lidoDeck.js';
import { ORIENTATION } from './orientation.js';
import { STAGE } from './stage.js';

/** What a floor has that a chamber does not: gates join rooms, and people go to and send for others. */
const LEFT_OUT = Object.freeze(['gate', 'person']);
const cutFrom = (theme, { objects, ...drawing }) => {
  const isOut = ([, { kind }]) => LEFT_OUT.includes(kind);
  return {
    theme, ...drawing,
    objects: Object.fromEntries(Object.entries(objects).filter((each) => !isOut(each))),
    gone: Object.entries(objects).filter(isOut).map(([mark]) => mark).join(''),
  };
};
/** What the rooms of each floor are cut out of. Floor 1 is drawn on one map, the others room by room. */
const DRAWINGS = Object.freeze({
  1: cutFrom(OFFICE_THEME, ORIENTATION),
  2: cutFrom(LIDO_THEME, LIDO_DECK),
  3: cutFrom(FAIR_THEME, FAIRGROUNDS),
  stage: cutFrom(STAGE.theme, STAGE),
});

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
const OPPOSITE = Object.freeze({ north: 'south', south: 'north', west: 'east', east: 'west' });

/**
 * `room` is a room of its floor's drawing. `enter` is a doorway, and `leave` those there may be out:
 * a side of the room, and the first of the two tiles along it, counted from the room's
 * north-west. The ways out are to the north and west, whose walls stand tall, so that the doors
 * are in view. With fewer than all of them, the first ones are used. `kind` is what the room is for. What stands
 * on `without` is left out: a season has no use for a bank, a locker or the stairs. What stands in a
 * doorway is left out too, so a door may be cut through a counter. `dummies` are to be hit, for practice, where the
 * room has any, in metres from its north-west. `inside` is how far in from the door they start.
 */
export const ARENAS = Object.freeze([
  ...onFloor(1, [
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
    { id: 'corner_office', room: 12, kind: 'boss', without: 'E', enter: ['east', 5], leave: [['north', 9], ['west', 5], ['north', 3]] },
  ]),
  ...onFloor(2, [
    { id: 'dining_room', room: 1, enter: ['south', 9], leave: [['north', 9], ['west', 5], ['north', 5]] },
    { id: 'theater', room: 2, enter: ['south', 7], leave: [['north', 14], ['west', 5], ['north', 0]] },
    { id: 'galley', room: 3, enter: ['south', 5], leave: [['north', 9], ['west', 4], ['north', 3]] },
    { id: 'cabins', room: 4, enter: ['east', 5], leave: [['north', 11], ['west', 4], ['north', 6]] },
    { id: 'laundry', room: 6, enter: ['south', 5], leave: [['north', 7], ['west', 5], ['north', 3]] },
    { id: 'pool_bar', room: 7, enter: ['south', 8], leave: [['north', 8], ['west', 4], ['north', 3]] },
    { id: 'stateroom', room: 5, kind: 'safe', without: 'TL', enter: ['south', 7], leave: [['north', 7], ['west', 5]] },
    { id: 'adult_swim', room: 8, kind: 'keeper', enter: ['south', 9], leave: [['north', 9]] },
    { id: 'bridge', room: 9, kind: 'boss', without: 'E', enter: ['east', 6], leave: [['north', 13], ['west', 5], ['north', 8]] },
  ]),
  ...onFloor(3, [
    { id: 'midway', room: 1, enter: ['south', 9], leave: [['north', 10], ['west', 5], ['north', 3]] },
    { id: 'barn', room: 2, enter: ['south', 6], leave: [['north', 9], ['west', 5], ['north', 3]] },
    { id: 'food_row', room: 3, enter: ['south', 8], leave: [['north', 10], ['west', 5], ['north', 6]] },
    { id: 'mirrors', room: 5, enter: ['south', 7], leave: [['north', 12], ['west', 5], ['north', 2]] },
    { id: 'carousel', room: 6, enter: ['south', 7], leave: [['north', 11], ['west', 7], ['north', 4]] },
    { id: 'first_aid', name: 'First Aid Tent', room: 4, kind: 'safe', without: 'TL', enter: ['south', 5], leave: [['north', 7], ['west', 4]] },
    { id: 'ride_operations', room: 7, kind: 'keeper', enter: ['south', 5], leave: [['north', 9]] },
    { id: 'big_top', room: 8, kind: 'boss', without: 'E', enter: ['east', 9], leave: [['north', 9]] },
  ]),
  // Before the first stop, on a sheet of its own. It has a door for each sponsor.
  ...onFloor(1, [
    {
      id: 'backstage', sheet: 'stage', room: 0, kind: 'backstage', enter: ['west', 1], inside: 4.6, dummies: [{ x: 12.5, z: 6.6 }],
      leave: [['north', 2], ['north', 6], ['north', 10], ['north', 14], ['north', 18], ['north', 22], ['west', 5], ['west', 9]],
    },
  ]),
]);

function onFloor(floor, arenas) {
  return arenas.map((arena) => Object.freeze({ floor, sheet: floor, kind: 'fight', without: '', dummies: [], inside: INSIDE, ...arena }));
}

const roomOf = ({ sheet, room }) => DRAWINGS[sheet].rooms[room];
export const arenaById = (id) => ARENAS.find((arena) => arena.id === id) ?? null;
/** The ids of a floor's rooms of a kind, 'fight', 'keeper', 'safe', 'boss' or 'backstage', or of every floor's. */
export const arenasFor = (kind, floor = null) => ARENAS.filter((arena) => arena.kind === kind && (floor === null || arena.floor === floor)).map(({ id }) => id);
/** Whoever is in a room on the show's floor. */
export const housedIn = (id) => roomOf(arenaById(id)).monsters;
/** The most doors out that a room has. */
export const waysOutOf = (id) => arenaById(id).leave.length;
export const isDark = (id) => Boolean(roomOf(arenaById(id)).dark);
export const arenaName = (id) => arenaById(id).name ?? roomOf(arenaById(id)).name;

/** A room as rows of marks, cut out of its floor's map or drawn on its own, with what is `without` left out. */
function rowsOf({ sheet, room: index, without }) {
  const { map = null, rooms, gone } = DRAWINGS[sheet];
  const { x, z, width, depth, rows } = rooms[index];
  const cut = map ? map.slice(z, z + depth).map((row) => row.slice(x, x + width)) : rows;
  const none = without + gone;
  return cut.map((row) => [...row].map((mark) => (none.includes(mark) ? '.' : mark === ' ' ? '#' : mark)).join('')); // Open ground ends where a wall does here.
}

/** The same with nothing standing in its doorways: a wide piece that reaches into one goes whole. */
function clearSills(rows, sills, furniture) {
  const marks = rows.map((row) => [...row]);
  const pieces = marks.flatMap((row, z) => row.flatMap((mark, x) => {
    if (mark === '_' || mark === '#' || mark === ',') return [];
    const { width = 1, depth = 1, solid } = furniture[mark] ?? {};
    return furniture[mark] && !solid ? [] : [{ x, z, width, depth }]; // Nobody is stopped by a stage.
  }));
  for (const { x, z, width, depth } of pieces) {
    if (!sills.some((sill) => sill.x >= x && sill.x < x + width && sill.z >= z && sill.z < z + depth)) continue;
    for (let dz = 0; dz < depth; dz += 1) for (let dx = 0; dx < width; dx += 1) marks[z + dz][x + dx] = '.';
  }
  return marks.map((row) => row.join(''));
}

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

/** Put `count` of a mark on bare floor, clear of the walls, the doorways and what was put there before, and where `fits` says. */
function scatter(rng, rows, mark, count, clearOf, fits = () => true) {
  const free = rng.shuffle(rows.flatMap((row, z) => [...row].flatMap((at, x) => (at === '.' ? [{ x, z }] : []))))
    .filter(({ x, z }) => Math.min(x, z, rows[0].length - 1 - x, rows.length - 1 - z) >= ELBOW_ROOM.wall
      && clearOf.every((door) => Math.hypot(door.x - x, door.z - z) >= ELBOW_ROOM.door) && fits(x, z));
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
  const arena = arenaById(id);
  const { floor, sheet, kind, enter, leave, dummies, inside } = arena;
  const isSafe = kind === 'safe' || kind === 'backstage';
  const exits = leave.slice(0, Math.max(1, contracts));
  const { theme, objects, furniture } = DRAWINGS[sheet];
  const { name, style, dark = false, loot } = roomOf(arena); // Where it lies, who may come in and by which doors is the floor's business.
  const cut = rowsOf(arena);
  const size = { width: cut[0].length, depth: cut.length };
  const rng = new RNG(deriveSeed(seed, 'terms'));
  const sills = [enter, ...exits].flatMap((exit) => sillOf(exit, size));
  const drawnRows = clearSills(cut, sills, furniture);
  const lent = scatter(rng, drawnRows, 'S', terms.spikes ?? 0, sills);
  // A post on top of whoever comes in is no post, so there are as many again.
  const [near] = sillOf(enter, size);
  const inward = { north: [0.5, INSIDE], south: [0.5, -INSIDE], west: [INSIDE, 0.5], east: [-INSIDE, 0.5] }[enter[0]];
  const breathes = (at, down) => Math.hypot(near.x + inward[0] - at, near.z + inward[1] - down) >= ROOM_TO_BREATHE + 0.5;
  const posts = (rows) => rows.flatMap((row, down) => [...row].filter((mark, at) => mark === '*' && breathes(at, down))).length;
  const apart = scatter(rng, lent.rows, '*', Math.max(0, monsters.length - posts(lent.rows)), sills, breathes).rows;
  const all = [...apart.join('')].filter((mark) => mark === '*').length;
  const { rows } = scatter(rng, apart, '*', Math.max(0, monsters.length - all), sills); // In a small room somebody has to.
  const dungeon = drawnFloor({
    number: floor, theme, objects, furniture,
    rooms: [{ name, style, loot, role: isSafe ? 'safe' : 'combat', dark: Boolean(dark || terms.dark), monsters, x: AT, z: AT, rows }],
    halls: [hallAt(enter, size), ...exits.map((exit) => hallAt(exit, size))],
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
