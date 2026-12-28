// What every floor drawn by hand has in common: it turns rows of marks, a list of rooms and
// a list of objects into the same structure the generator gives, with a plan for each room besides.
//
//   #  wall             *  a monster's post       B  a swinging blade
//   .  room floor       X  a crate                S  a spike plate
//   ,  corridor floor   _  floor under a wide piece of furniture, whose mark is at its north-west
//   "  a wall with glass in it, for whoever is in a hall to see a room through
//
// Any other mark is a key of the floor's `furniture` or `objects`, and stands on a tile of floor.
// Furniture stands in halls as it does in rooms.
//
// A room whose role is 'street' has no doors, and nobody lives in it.
//
// A floor is drawn either as one `map`, with a rectangle for each room, or in pieces: each room
// has `rows` of its own and a place, and so does each of the `halls` between them.
//
// An object of the kind 'gate' is a shortcut: two or more tiles of its mark in a line, across a
// hall, are a door that nobody opens. It stands shut until every room in its `opensWith` has been
// cleared (src/game/shortcuts.js). The two sides of one count as two halls.

import { RNG, deriveSeed, normalizeSeed } from '../../core/rng.js';
import { buildWalls, computeBounds, tileKey } from '../dungeon.js';
import { STATION_SIZE, WAKE_AHEAD } from '../templates.js';

const GLASS = '"';
const isWall = (mark) => mark === '#' || mark === GLASS;
/** A mark is a low round, so it blocks as much from every side. */
const MARK_SIZE = Object.freeze({ width: 0.8, depth: 0.8 });
const HAZARDS = Object.freeze({ B: 'blade', S: 'spikes' });
const SIDES = Object.freeze({
  west: { x: -1, z: 0 }, east: { x: 1, z: 0 }, north: { x: 0, z: -1 }, south: { x: 0, z: 1 },
});

/** Lay pieces of `{ x, z, rows }` on one sheet of wall. Two may not share a tile of floor. */
function composeRows(pieces) {
  const across = Math.max(...pieces.map(({ x, rows }) => x + rows[0].length)) + 1;
  const down = Math.max(...pieces.map(({ z, rows }) => z + rows.length)) + 1;
  const sheet = Array.from({ length: down }, () => Array(across).fill('#'));
  for (const { name = 'a hall', x, z, rows } of pieces) {
    rows.forEach((row, dz) => {
      if (row.length !== rows[0].length) throw new Error(`${name}: row ${dz} is ${row.length} wide, not ${rows[0].length}`);
      [...row].forEach((mark, dx) => {
        const under = sheet[z + dz][x + dx];
        if (mark === '#' || (mark === GLASS && under === GLASS)) return;
        if (under !== '#') throw new Error(`${name} overlaps at ${x + dx}, ${z + dz}`);
        sheet[z + dz][x + dx] = mark;
      });
    });
  }
  return sheet.map((row) => row.join(''));
}

/** `rows`, `loot` and the like stay with the drawing: a room of the dungeon is plain and says where it is. */
export function buildRooms(rooms) {
  return rooms.map(({
    loot, rows, role = 'combat', monsters = [], rank = null, dark = false, ...room
  }, id) => {
    const { width, depth } = rows ? { width: rows[0].length, depth: rows.length } : room;
    return {
      ...room,
      width,
      depth,
      id,
      role,
      kind: { start: 'safe', safe: 'safe', street: 'street' }[role] ?? 'sealed',
      template: 'drawn',
      rank,
      dark,
      monsters: [...monsters],
      cx: room.x + width / 2,
      cz: room.z + depth / 2,
      connections: [],
      corridorIds: [],
    };
  });
}

/** Every tile of floor: a room's inside its rectangle, a corridor's everywhere else that is no wall. */
function buildFloorMap(rows, rooms) {
  const floorMap = new Map();
  rows.forEach((row, z) => [...row].forEach((mark, x) => {
    if (isWall(mark)) return;
    const room = rooms.find((r) => x >= r.x && x < r.x + r.width && z >= r.z && z < r.z + r.depth);
    floorMap.set(tileKey(x, z), room ? { type: 'room', id: room.id } : { type: 'corridor', id: null });
  }));
  return floorMap;
}

/** Cut the corridor tiles into rectangles, each as wide and then as deep as it goes. A gate is one of its own. */
function buildCorridors({ rows, objects, markAt }, floorMap) {
  const gateAt = (x, z) => (objects[markAt(x, z)]?.kind === 'gate' ? markAt(x, z) : null);
  const corridors = [];
  for (let z = 0; z < rows.length; z += 1) {
    for (let x = 0; x < rows[z].length; x += 1) {
      if (floorMap.get(tileKey(x, z))?.id !== null) continue;
      const gate = gateAt(x, z);
      const free = (tx, tz) => floorMap.get(tileKey(tx, tz))?.id === null && gateAt(tx, tz) === gate;
      const id = corridors.length;
      let width = 1;
      while (free(x + width, z)) width += 1;
      let depth = 1;
      const rowFree = (tz) => Array.from({ length: width }, (_, i) => x + i).every((tx) => free(tx, tz));
      while (rowFree(z + depth)) depth += 1;
      for (let tz = z; tz < z + depth; tz += 1) {
        for (let tx = x; tx < x + width; tx += 1) floorMap.set(tileKey(tx, tz), { type: 'corridor', id });
      }
      corridors.push({
        id, x, z, width, depth, orientation: width >= depth ? 'horizontal' : 'vertical', rooms: [], ...(gate && { gate }),
      });
    }
  }
  return corridors;
}

/** Every place where a corridor meets a room; `side` is the way from the corridor to the room. */
function findMouths(rooms, corridors, floorMap) {
  const mouths = [];
  for (const corridor of corridors) {
    for (const [side, step] of Object.entries(SIDES)) {
      const vertical = step.x !== 0;
      const length = vertical ? corridor.depth : corridor.width;
      const edge = Array.from({ length }, (_, i) => (vertical
        ? { x: step.x < 0 ? corridor.x : corridor.x + corridor.width - 1, z: corridor.z + i }
        : { x: corridor.x + i, z: step.z < 0 ? corridor.z : corridor.z + corridor.depth - 1 }));
      const open = edge.filter(({ x, z }) => floorMap.get(tileKey(x + step.x, z + step.z))?.type === 'room');
      if (open.length === 0) continue;
      const { x, z } = open[0];
      const roomId = floorMap.get(tileKey(x + step.x, z + step.z)).id;
      mouths.push({
        corridorId: corridor.id,
        roomId,
        side,
        x: vertical ? x + (step.x > 0 ? 1 : 0) : x + open.length / 2,
        z: vertical ? z + open.length / 2 : z + (step.z > 0 ? 1 : 0),
        orientation: vertical ? 'vertical' : 'horizontal',
        width: open.length,
      });
      rooms[roomId].corridorIds.push(corridor.id);
    }
  }
  return mouths;
}

/** A door in every mouth but a street's, which stands open. */
function buildDoors(rooms, mouths) {
  return mouths.filter(({ roomId }) => rooms[roomId].kind !== 'street').map((mouth, id) => ({ id, ...mouth }));
}

/**
 * Tell each corridor which rooms its whole branching length leads to, and each room which others it does.
 * That length ends at a gate, which leads to all that the halls on both sides of it do.
 */
function joinRooms(rooms, corridors, mouths, floorMap) {
  const touching = (corridor) => {
    const ids = new Set();
    for (let z = corridor.z - 1; z <= corridor.z + corridor.depth; z += 1) {
      for (let x = corridor.x - 1; x <= corridor.x + corridor.width; x += 1) {
        const across = x < corridor.x || x >= corridor.x + corridor.width;
        const along = z < corridor.z || z >= corridor.z + corridor.depth;
        const tile = across && along ? null : floorMap.get(tileKey(x, z)); // Not round a corner.
        if (tile?.type === 'corridor') ids.add(tile.id);
      }
    }
    return ids;
  };
  const done = new Set();
  const gates = corridors.filter(({ gate }) => gate);
  for (const { id: first, gate } of corridors) {
    if (done.has(first) || gate) continue;
    const joined = new Set([first]);
    for (const id of joined) for (const next of touching(corridors[id])) if (!corridors[next].gate) joined.add(next);
    const roomIds = [...new Set(mouths.filter(({ corridorId }) => joined.has(corridorId)).map(({ roomId }) => roomId))]
      .sort((a, b) => a - b);
    for (const id of joined) {
      done.add(id);
      corridors[id].rooms = [...roomIds];
    }
    for (const id of roomIds) {
      const others = roomIds.filter((other) => other !== id && !rooms[id].connections.includes(other));
      rooms[id].connections.push(...others);
    }
  }
  for (const gate of gates) {
    gate.rooms = [...new Set([...touching(gate)].flatMap((id) => corridors[id].rooms))].sort((a, b) => a - b);
  }
}

/** The shortcuts, each with its doors: `{ id, name, opensWith, says, doors: [{ x, z, orientation, width, corridorId }] }`. */
function buildShortcuts({ objects }, rooms, corridors) {
  const idOf = (name) => rooms.find((room) => room.name === name)?.id ?? (() => { throw new Error(`No room is called ${name}`); })();
  return Object.entries(objects).filter(([, { kind }]) => kind === 'gate').map(([mark, { kind, opensWith, ...gate }]) => {
    const doors = corridors.filter((corridor) => corridor.gate === mark).map(({ id, x, z, width, depth }) => {
      if (Math.min(width, depth) !== 1 || Math.max(width, depth) < 2) throw new Error(`${gate.name} is not a line of two tiles or more`);
      return {
        x: x + width / 2, z: z + depth / 2, orientation: width > depth ? 'horizontal' : 'vertical', width: Math.max(width, depth), corridorId: id,
      };
    });
    return { ...gate, opensWith: opensWith.map(idOf), doors };
  });
}

/** The panes, each with the rooms that are on a side of it. */
function buildPanes({ rows }, floorMap) {
  return rows.flatMap((row, z) => [...row].flatMap((mark, x) => {
    if (mark !== GLASS) return [];
    const beside = Object.values(SIDES).map((step) => floorMap.get(tileKey(x + step.x, z + step.z)));
    return [{ x: x + 0.5, z: z + 0.5, rooms: [...new Set(beside.filter((tile) => tile?.type === 'room').map(({ id }) => id))] }];
  }));
}

/**
 * Where a station stands on its tile: with its back to the first wall found, facing away from it. A class's mark stands
 * in the middle of its tile, facing where it is told.
 */
function placeStation({ markAt }, { station, cls, facing }, x, z) {
  if (station === 'mark') return { kind: station, cls, x: x + 0.5, z: z + 0.5, facing, size: MARK_SIZE };
  const back = STATION_SIZE.depth / 2;
  const [side] = Object.entries({ north: SIDES.north, west: SIDES.west, east: SIDES.east, south: SIDES.south })
    .find(([, step]) => isWall(markAt(x + step.x, z + step.z)));
  const spot = {
    north: { x: x + 0.5, z: z + back, facing: 0 },
    west: { x: x + back, z: z + 0.5, facing: Math.PI / 2 },
    east: { x: x + 1 - back, z: z + 0.5, facing: -Math.PI / 2 },
    south: { x: x + 0.5, z: z + 1 - back, facing: Math.PI },
  }[side];
  if (station !== 'cot') return { kind: station, ...spot };
  const wake = { x: spot.x + Math.sin(spot.facing) * WAKE_AHEAD, z: spot.z + Math.cos(spot.facing) * WAKE_AHEAD };
  return { kind: station, ...spot, wake };
}

/** Which way a run of one mark goes: along the row of them it is in, or the column. */
function runOf({ markAt }, x, z) {
  const same = (dx, dz) => markAt(x + dx, z + dz) === markAt(x, z);
  return !same(-1, 0) && !same(1, 0) && (same(0, -1) || same(0, 1)) ? 'z' : 'x';
}

/** A piece of furniture as a prop. `width` and `depth` are the tiles it covers, from its mark east and south. */
export function placeFurniture(drawing, { joins = false, width = 1, depth = 1, ...piece }, x, z) {
  const prop = { ...piece, x: x + width / 2, z: z + depth / 2 };
  if (joins) prop.runs = runOf(drawing, x, z);
  if (width > 1 || depth > 1) Object.assign(prop, { width, depth });
  return prop;
}

export function planRoom(drawing, room, doors, seed) {
  const { markAt, furniture, objects, rooms } = drawing;
  const plan = {
    roomId: room.id,
    template: room.template,
    torchSpots: [],
    coldAccent: null,
    props: [],
    spawnSlots: [],
    chestSlots: [],
    trapSlots: [],
    stairsSlot: null,
    keySlot: null,
    stations: [],
    doorPoints: doors.filter(({ roomId }) => roomId === room.id).map(({ x, z }) => ({ x, z })),
  };
  for (let z = room.z; z < room.z + room.depth; z += 1) {
    for (let x = room.x; x < room.x + room.width; x += 1) {
      const mark = markAt(x, z);
      const at = { x: x + 0.5, z: z + 0.5 };
      if (furniture[mark]) plan.props.push(placeFurniture(drawing, furniture[mark], x, z));
      else if (mark === '*') plan.spawnSlots.push(at);
      else if (mark === 'X') plan.chestSlots.push({ ...at, rotation: 0, loot: structuredClone(rooms[room.id].loot) });
      else if (HAZARDS[mark]) plan.trapSlots.push({ ...at, type: HAZARDS[mark], rotation: 0, damageType: 'sharp' });
      else if (objects[mark]?.kind === 'station') plan.stations.push(placeStation(drawing, objects[mark], x, z));
      else if (objects[mark]?.kind === 'stairs') plan.stairsSlot = at;
      else if (!objects[mark] && !'._#'.includes(mark)) throw new Error(`${room.name}: nothing is drawn as ${mark}`);
    }
  }
  // The seed says which posts are taken: the first ones, one for each monster.
  plan.spawnSlots = new RNG(deriveSeed(seed, 'posts', room.id)).shuffle(plan.spawnSlots);
  return plan;
}

/** What stands in the halls. */
function furnishHalls(drawing, floorMap) {
  const { rows, furniture, objects } = drawing;
  return rows.flatMap((row, z) => [...row].flatMap((mark, x) => {
    if (floorMap.get(tileKey(x, z))?.type !== 'corridor') return [];
    if (furniture[mark]) return [placeFurniture(drawing, furniture[mark], x, z)];
    if (!objects[mark] && !',_'.includes(mark)) throw new Error(`A hall: nothing is drawn as ${mark} at ${x}, ${z}`);
    return [];
  }));
}

/**
 * The people and the signs, in rooms and corridors alike. A sign hangs on the wall north of its
 * tile, or stands on a `post`. One of content/live/people has no lines here.
 */
export function placeSpeakers({ rows, objects }, floorMap) {
  return rows.flatMap((row, z) => [...row].flatMap((mark, x) => {
    const object = objects[mark];
    if (object?.kind !== 'person' && object?.kind !== 'sign') return [];
    const tile = floorMap.get(tileKey(x, z));
    return [{
      facing: 0,
      ...object,
      lines: [...(object.lines ?? [])],
      roomId: tile.type === 'room' ? tile.id : null,
      x: x + 0.5,
      z: object.kind === 'sign' && !object.post ? z + 0.1 : z + 0.5,
    }];
  }));
}

/**
 * The builder of a drawn floor: `build({ seed })` gives the whole of it. The seed only says
 * which posts the monsters start at.
 */
export function drawnFloor({ number, theme, map = null, rooms: drawn, halls = [], objects, furniture }) {
  const rows = map ?? composeRows([...drawn, ...halls]);
  const drawing = { rows, rooms: drawn, objects, furniture, markAt: (x, z) => rows[z]?.[x] ?? '#' };
  return function build({ seed }) {
    const baseSeed = normalizeSeed(seed);
    const rooms = buildRooms(drawn);
    const floorMap = buildFloorMap(rows, rooms);
    const corridors = buildCorridors(drawing, floorMap);
    const mouths = findMouths(rooms, corridors, floorMap);
    const doors = buildDoors(rooms, mouths);
    joinRooms(rooms, corridors, mouths, floorMap);
    const { wallSet, walls } = buildWalls(floorMap);
    const idOf = (role) => rooms.find((room) => room.role === role)?.id ?? null; // A chamber has none of the four.
    return {
      seed: baseSeed,
      depth: number,
      drawn: true,
      theme,
      attempts: 1,
      rooms,
      corridors,
      doors,
      walls,
      bounds: computeBounds(rooms, corridors),
      floorMap,
      wallSet,
      plans: new Map(rooms.map((room) => [room.id, planRoom(drawing, room, doors, baseSeed)])),
      halls: { props: furnishHalls(drawing, floorMap) },
      panes: buildPanes(drawing, floorMap),
      shortcuts: buildShortcuts(drawing, rooms, corridors),
      speakers: placeSpeakers(drawing, floorMap),
      startRoomId: idOf('start'),
      safeRoomId: idOf('safe'),
      keyRoomId: idOf('key'), // Null on a floor whose last door is opened some other way.
      exitRoomId: idOf('exit'),
    };
  };
}
