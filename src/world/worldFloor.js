// A floor that is a visit to a world: one continuous outdoor place, drawn once and kept, of
// which each visit opens more. `worldFloor` gives the same structure a drawn floor has.
//
// The world is what is always there: rivers, roads, woods, rock, bridges, towns, and `leases`,
// a chart with a mark for each plot saying from which floor on it is open, or for a letter what
// LAPSING says: from which, from which no more, and from which again. Any piece of it may
// have `variants`, each `from` a floor on, or `when` the record has an entry, or both: what it
// says goes over the piece, and a later one over an earlier.
//
// The visit is who is there: its rooms, their monsters and crates, the things set out in the
// country between them, and which `residents` stand at which of the `spots` the world keeps. A
// room is `indoors`, with walls round it and `doors`, or it is open ground, with an edge that is
// walked over: a door for each straight run of it, marked `edge`.
//
// Everything is measured in tiles of the whole world, so a thing is in the same place on every
// visit. Only sums, products and square roots are used: two machines have to agree on the ground.

import { normalizeSeed } from '../core/rng.js';
import { buildWalls, tileKey } from './dungeon.js';
import {
  buildRooms, placeFurniture, placeSpeakers, planRoom,
} from './floors/drawnFloor.js';

/** What a tile of the world is, before anything is set on it. */
export const GROUND = Object.freeze({ open: 0, wood: 1, rock: 2, water: 3, built: 4 });

const SIDES = Object.freeze({
  north: Object.freeze({ x: 0, z: -1 }),
  south: Object.freeze({ x: 0, z: 1 }),
  west: Object.freeze({ x: -1, z: 0 }),
  east: Object.freeze({ x: 1, z: 0 }),
});
/** The way into a room from outside, by which side of the room one comes in at. */
const INTO = Object.freeze({ north: 'south', south: 'north', west: 'east', east: 'west' });
const DOORWAY = 2;

/** A piece of the world as it is on this floor, for this record. */
export function pieceAt({ variants = [], ...piece }, floor, record) {
  return variants
    .filter(({ from = 0, when = null }) => from <= floor && (when === null || record.includes(when)))
    .reduce((now, { from, when, ...change }) => ({ ...now, ...change }), piece);
}

/** Plots that go out of the lease again, by the letter they have on a chart, those that come back into it, and those that come into it after Floor 9. */
const LAPSING = Object.freeze({ h: Object.freeze({ from: 6, until: 9 }), c: Object.freeze({ from: 6, until: 9, again: 12 }), f: Object.freeze({ from: 15 }) });

/** Whether the plot a tile is in is leased on this floor. */
export function isLeased({ leases, plot }, floor, x, z) {
  const mark = leases[Math.floor(z / plot)]?.[Math.floor(x / plot)] ?? '.';
  const { from, until = Infinity, again = Infinity } = LAPSING[mark] ?? { from: Number(mark) };
  return mark !== '.' && ((from <= floor && floor < until) || again <= floor);
}

/** The square of how far a point is from the nearest point of a line of points. */
function fromLine(points, x, z) {
  let least = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1], points[i]];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const along = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const [gapX, gapZ] = [x - a.x - dx * along, z - a.z - dz * along];
    least = Math.min(least, gapX * gapX + gapZ * gapZ);
  }
  return least;
}

function isIn({ x, z, width, depth }, px, pz) {
  return px >= x && px < x + width && pz >= z && pz < z + depth;
}

/** The ground of the whole world: what each tile is, by GROUND, row by row. */
function layGround({ width, depth }, land) {
  const ground = new Uint8Array(width * depth);
  const paint = (rect, isInside, kind, over = null) => {
    const [x0, z0] = [Math.max(0, Math.floor(rect.x)), Math.max(0, Math.floor(rect.z))];
    const [x1, z1] = [Math.min(width, Math.ceil(rect.x + rect.width)), Math.min(depth, Math.ceil(rect.z + rect.depth))];
    for (let z = z0; z < z1; z += 1) {
      for (let x = x0; x < x1; x += 1) {
        const at = z * width + x;
        if ((over === null || over.includes(ground[at])) && isInside(x + 0.5, z + 0.5)) ground[at] = kind;
      }
    }
  };
  const blob = ({ x, z, rx, rz }, kind) => paint(
    { x: x - rx, z: z - rz, width: rx * 2, depth: rz * 2 },
    (px, pz) => ((px - x) * (px - x)) / (rx * rx) + ((pz - z) * (pz - z)) / (rz * rz) <= 1, kind,
  );
  const line = ({ points, half }, kind, over = null) => {
    for (let i = 1; i < points.length; i += 1) {
      const [a, b] = [points[i - 1], points[i]];
      paint({
        x: Math.min(a.x, b.x) - half, z: Math.min(a.z, b.z) - half,
        width: Math.abs(a.x - b.x) + half * 2, depth: Math.abs(a.z - b.z) + half * 2,
      }, (px, pz) => fromLine([a, b], px, pz) <= half * half, kind, over);
    }
  };
  const all = () => true;
  for (const wood of land.woods) blob(wood, GROUND.wood);
  for (const rock of land.rocks) blob(rock, GROUND.rock);
  for (const road of land.roads) line(road, GROUND.open);
  for (const river of land.rivers) line(river, GROUND.water);
  for (const bridge of land.bridges) for (const deck of bridge.decks) paint(deck, all, GROUND.open);
  for (const { x, z, rows } of land.towns) paint({ x, z, width: rows[0].length, depth: rows.length }, all, GROUND.open);
  for (const building of land.buildings) paint(building, all, GROUND.built);
  return ground;
}

/** A visit's rooms with their rows, a town's being the world's, under what the visit sets out in it. */
function rowsOfRooms(visit, land) {
  return visit.rooms.map(({ town: townId, over = null, ...room }) => {
    if (!townId) return room;
    const { x, z, rows } = land.towns.find(({ id }) => id === townId);
    if (over && (over.length !== rows.length || over.some((row, i) => row.length !== rows[i].length))) {
      throw new Error(`${room.name}: what is set over it is not its size`);
    }
    return {
      ...room, x, z, rows: rows.map((row, i) => (over ? [...row].map((mark, at) => (over[i][at] === ' ' ? mark : over[i][at])).join('') : row)),
    };
  });
}

/** The marks of every room and of the country between them, on one sheet; '#' is no room's. */
function drawSheet({ width, depth }, rooms, country) {
  const sheet = Array.from({ length: depth }, () => Array(width).fill('#'));
  for (const { name, x, z, rows } of rooms) {
    rows.forEach((row, dz) => {
      if (row.length !== rows[0].length) throw new Error(`${name}: row ${dz} is ${row.length} wide, not ${rows[0].length}`);
      [...row].forEach((mark, dx) => {
        if (mark === '#' || mark === ' ') return;
        if (sheet[z + dz][x + dx] !== '#') throw new Error(`${name} overlaps at ${x + dx}, ${z + dz}`);
        sheet[z + dz][x + dx] = mark;
      });
    });
  }
  for (const { mark, x, z } of country) {
    if (sheet[z][x] !== '#') throw new Error(`${mark} stands on another at ${x}, ${z}`);
    sheet[z][x] = mark;
  }
  return sheet.map((row) => row.join(''));
}

/** The tiles just outside a room's doors, and the doors: one is `at` so many tiles from the room's west or north. */
function indoorDoors({ id, x, z, width, depth, doors }) {
  return doors.map(({ side, at }) => {
    const step = SIDES[side];
    const vertical = step.x !== 0;
    const edge = { x: side === 'east' ? x + width : x, z: side === 'south' ? z + depth : z };
    const mouth = Array.from({ length: DOORWAY }, (_, i) => (vertical
      ? { x: side === 'east' ? x + width : x - 1, z: z + at + i }
      : { x: x + at + i, z: side === 'south' ? z + depth : z - 1 }));
    return {
      mouth,
      door: {
        corridorId: 0,
        roomId: id,
        side: INTO[side],
        x: vertical ? edge.x : x + at + DOORWAY / 2,
        z: vertical ? z + at + DOORWAY / 2 : edge.z,
        orientation: vertical ? 'vertical' : 'horizontal',
        width: DOORWAY,
      },
    };
  });
}

/** Each straight run of open ground's edge that the country comes up to, as a door nobody has to open. */
function edgesOf(room, floorMap) {
  const isHere = (x, z) => {
    const tile = floorMap.get(tileKey(x, z));
    return tile?.type === 'room' && tile.id === room.id;
  };
  const isCountry = (x, z) => floorMap.get(tileKey(x, z))?.type === 'corridor';
  const edges = [];
  for (const [side, step] of Object.entries(SIDES)) {
    const vertical = step.x !== 0;
    const [across, along] = vertical ? [room.width, room.depth] : [room.depth, room.width];
    for (let i = 0; i < across; i += 1) {
      const tileAt = (j) => (vertical ? { x: room.x + i, z: room.z + j } : { x: room.x + j, z: room.z + i });
      const isEdge = (j) => {
        const { x, z } = tileAt(j);
        return j < along && isHere(x, z) && isCountry(x + step.x, z + step.z);
      };
      for (let j = 0; j < along; j += 1) {
        if (!isEdge(j)) continue;
        const from = j;
        while (isEdge(j + 1)) j += 1;
        const { x, z } = tileAt(from);
        const width = j + 1 - from;
        edges.push({
          corridorId: 0,
          roomId: room.id,
          side: INTO[side],
          x: vertical ? x + (step.x > 0 ? 1 : 0) : x + width / 2,
          z: vertical ? z + width / 2 : z + (step.z > 0 ? 1 : 0),
          orientation: vertical ? 'vertical' : 'horizontal',
          width,
          edge: true,
        });
      }
    }
  }
  return edges;
}

/**
 * What goes round open ground with a `permit`, as a shortcut all along its edges: it opens once so many of the
 * others are cleared, whichever they are. The boss's room is no part of the count. `among` says that some of
 * them have to be rooms that have something, as { with, needs, one, many }: on Floor 12, greens, which `holds` a town.
 * `behind: 'key'` waits for the room of that role and no other. A room with walls has a shutter a step outside each of its doors.
 */
function permitsOf(drawn, rooms, doors) {
  return rooms.flatMap(({ id, name }) => {
    const { permit = null } = drawn[id];
    if (!permit) return [];
    const { among, behind = null, ...rest } = permit;
    const opensWith = rooms.filter((room) => room.kind === 'sealed' && room.role !== 'exit' && room.id !== id && (!behind || room.role === behind)).map((room) => room.id);
    if (opensWith.length < permit.needs) throw new Error(`${name} cannot be shut by a permit`);
    const { indoors = false } = rooms[id];
    const round = doors.filter(({ roomId }) => roomId === id).map(({ x, z, orientation, width, corridorId, side }) => (indoors
      ? { x: x - SIDES[side].x, z: z - SIDES[side].z, orientation, width, corridorId } : { x, z, orientation, width, corridorId, edge: true }));
    const named = among && { among: { rooms: rooms.filter((room) => room[among.with]).map((room) => room.id), needs: among.needs, one: among.one, many: among.many } };
    return [{ ...rest, ...named, name, roomId: id, opensWith, doors: round }];
  });
}

/** Every open tile of the lease that can be walked to from a place, over open ground of whatever kind. */
function walkFrom(start, isOpen) {
  const reached = new Set([tileKey(start.x, start.z)]);
  const queue = [start];
  for (let next = queue.pop(); next; next = queue.pop()) {
    for (const step of Object.values(SIDES)) {
      const [x, z] = [next.x + step.x, next.z + step.z];
      const key = tileKey(x, z);
      if (reached.has(key) || !isOpen(x, z)) continue;
      reached.add(key);
      queue.push({ x, z });
    }
  }
  return reached;
}

/** The stretches of the edge of the lease that open ground comes up to, each along one line of tiles. */
function surveyLine({ width, depth }, leased, isOpen) {
  const lines = [];
  const run = (length, cross, tileAt, step, lineOf) => {
    for (let i = 0; i < cross; i += 1) {
      const crosses = (j) => {
        const { x, z } = tileAt(i, j);
        return j < length && leased(x, z) && isOpen(x, z) && !leased(x + step.x, z + step.z);
      };
      for (let j = 0; j < length; j += 1) {
        if (!crosses(j)) continue;
        const from = j;
        while (crosses(j + 1)) j += 1;
        lines.push(lineOf(i, from, j + 1));
      }
    }
  };
  for (const [side, step] of Object.entries(SIDES)) {
    if (step.x === 0) {
      run(width, depth, (i, j) => ({ x: j, z: i }), step, (i, from, to) => {
        const z = step.z > 0 ? i + 1 : i;
        return { side, x1: from, z1: z, x2: to, z2: z };
      });
    } else {
      run(depth, width, (i, j) => ({ x: i, z: j }), step, (i, from, to) => {
        const x = step.x > 0 ? i + 1 : i;
        return { side, x1: x, z1: from, x2: x, z2: to };
      });
    }
  }
  return lines;
}

/** A sign beside each road, where it crosses out of the lease: at the last tile that is still leased. */
function surveySigns(roads, { leased, isFree, floor, lines }) {
  return roads.flatMap(({ id, points, half, survey = null }) => {
    if (!survey) return [];
    for (let i = 1; i < points.length; i += 1) {
      const [a, b] = [points[i - 1], points[i]];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const length = Math.sqrt(dx * dx + dz * dz);
      for (let t = 0; t < length; t += 0.5) {
        const [x, z] = [a.x + (dx * t) / length, a.z + (dz * t) / length];
        const [nextX, nextZ] = [x + (dx * 0.5) / length, z + (dz * 0.5) / length];
        const crosses = leased(Math.floor(x), Math.floor(z)) && !leased(Math.floor(nextX), Math.floor(nextZ));
        if (!crosses) continue;
        if (!isFree(Math.floor(x), Math.floor(z))) return []; // Something else stops it first: a river.
        // To one side of the road or the other, or on its edge between trees; a little back from the tape.
        const spots = [half + 0.6, half - 0.4].flatMap((aside) => [-1, 1].map((way) => ({
          x: Math.floor(x - dx / length - (way * dz * aside) / length), z: Math.floor(z - dz / length + (way * dx * aside) / length),
        })));
        const spot = spots.find((each) => isFree(each.x, each.z));
        if (!spot) throw new Error(`${id}: no room for a survey sign`);
        return [{
          kind: 'sign', id: `f${floor}_survey_${id}`, name: 'Survey line', post: true, facing: 0,
          lines: [...lines, survey], roomId: null, x: spot.x + 0.5, z: spot.z + 0.5,
        }];
      }
    }
    return [];
  });
}

/** Whoever lives here, each at a spot of the world's, with a tile of floor to themselves. */
function placeResidents(residents, spots, { floorMap, sheet }) {
  return residents.map(({ spot: at, ...person }) => {
    const spot = spots.find(({ id }) => id === at);
    const [x, z] = spot ? [Math.floor(spot.x), Math.floor(spot.z)] : [];
    const tile = floorMap.get(tileKey(x, z));
    if (!tile || !['.', '#'].includes(sheet[z][x])) throw new Error(`${person.id} has nowhere to stand at ${at}`);
    return {
      ...person, lines: [], facing: spot.facing, roomId: tile.type === 'room' ? tile.id : null, x: spot.x, z: spot.z,
    };
  });
}

/**
 * The floor that a visit to a world is, for what the record says has happened. `seed` only
 * says which posts the monsters start at.
 */
export function worldFloor({ world, visit, record = [], seed }) {
  const { floor } = visit;
  const baseSeed = normalizeSeed(seed);
  const land = Object.fromEntries(['woods', 'rocks', 'roads', 'rivers', 'bridges', 'towns', 'spots', 'sights', 'landmarks']
    .map((kind) => [kind, (world[kind] ?? []).map((piece) => pieceAt(piece, floor, record)).filter(({ gone }) => !gone)]));
  // A town's buildings are measured in tiles of the town, and a visit's in the world's.
  land.buildings = [
    ...land.towns.flatMap(({ x, z, buildings }) => buildings.map((each) => ({ ...each, x: x + each.x, z: z + each.z }))),
    ...visit.buildings,
  ];
  const { width, depth } = world;
  const ground = layGround(world, land);
  const leased = (x, z) => isLeased(world, floor, x, z);

  const drawn = rowsOfRooms(visit, land);
  const rooms = buildRooms(drawn.map(({ doors, permit, ...room }) => room));
  const indoors = rooms.filter(({ indoors: walled }) => walled);
  const sheet = drawSheet(world, drawn, visit.country);
  const drawing = {
    rows: sheet, rooms: drawn, objects: visit.objects, furniture: visit.furniture, markAt: (x, z) => sheet[z]?.[x] ?? '#',
  };

  // Every room makes its own ground, and one that is indoors has a wall round it.
  const floorMap = new Map();
  const mouths = [];
  const doors = [];
  for (const room of rooms) {
    if (room.indoors) {
      for (let z = room.z - 1; z <= room.z + room.depth; z += 1) {
        for (let x = room.x - 1; x <= room.x + room.width; x += 1) ground[z * width + x] = GROUND.built;
      }
      for (const { mouth, door } of indoorDoors({ ...room, doors: drawn[room.id].doors })) {
        for (const { x, z } of mouth) ground[z * width + x] = GROUND.open;
        mouths.push(...mouth.map((tile) => ({ ...tile, name: room.name })));
        doors.push(door);
      }
    }
    for (let z = room.z; z < room.z + room.depth; z += 1) {
      for (let x = room.x; x < room.x + room.width; x += 1) {
        if (sheet[z][x] === '#' || visit.country.some((thing) => thing.x === x && thing.z === z)) continue;
        if (!leased(x, z)) throw new Error(`${room.name} is off the lease at ${x}, ${z}`);
        ground[z * width + x] = GROUND.open;
        floorMap.set(tileKey(x, z), { type: 'room', id: room.id });
      }
    }
  }

  // The country is what can be walked to from the start. The rest is there to be looked at.
  const isOpen = (x, z) => x >= 0 && z >= 0 && x < width && z < depth && leased(x, z) && ground[z * width + x] === GROUND.open
    && !indoors.some((room) => isIn(room, x, z));
  const start = rooms.find(({ role }) => role === 'start');
  const first = [...floorMap].find(([, tile]) => tile.id === start.id)[0].split(',').map(Number);
  const reached = walkFrom({ x: first[0], z: first[1] }, isOpen);
  for (const { name, x, z } of mouths) if (!reached.has(tileKey(x, z))) throw new Error(`${name}: its door is shut in at ${x}, ${z}`);
  for (const key of [...reached].sort()) if (!floorMap.has(key)) floorMap.set(key, { type: 'corridor', id: 0 });
  const isCountry = (x, z) => floorMap.get(tileKey(x, z))?.type === 'corridor';
  for (const { mark, x, z } of visit.country) {
    if (!isCountry(x, z)) throw new Error(`${mark} is not on ground that can be walked to: ${x}, ${z}`);
  }

  for (const room of rooms) if (room.kind === 'sealed' && !room.indoors) doors.push(...edgesOf(room, floorMap));
  doors.sort((a, b) => a.roomId - b.roomId);
  doors.forEach((door, id) => Object.assign(door, { id }));
  const all = rooms.map(({ id }) => id);
  for (const room of rooms) Object.assign(room, { connections: all.filter((id) => id !== room.id), corridorIds: [0] });

  // What a wall is made of says what it stops: water and tape stop whoever walks, and nothing that flies.
  const { wallSet, walls } = buildWalls(floorMap);
  for (const wall of walls) {
    const { x, z } = wall;
    const inside = indoors.find((room) => isIn({ x: room.x - 1, z: room.z - 1, width: room.width + 2, depth: room.depth + 2 }, x, z));
    wall.roomId = inside?.id ?? null;
    wall.tall = Boolean(inside) && (x < inside.x || z < inside.z);
    wall.low = x < 0 || z < 0 || x >= width || z >= depth || !leased(x, z) || ground[z * width + x] === GROUND.water;
  }

  // Round every tile, as a room can lie past the last of the country, and nobody can stand outside of these.
  const edge = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
  for (const key of floorMap.keys()) {
    const [x, z] = key.split(',').map(Number);
    edge.minX = Math.min(edge.minX, x);
    edge.minZ = Math.min(edge.minZ, z);
    edge.maxX = Math.max(edge.maxX, x + 1);
    edge.maxZ = Math.max(edge.maxZ, z + 1);
  }
  const bounds = { ...edge, width: edge.maxX - edge.minX, depth: edge.maxZ - edge.minZ };
  const signs = surveySigns(land.roads, {
    leased, floor, lines: visit.surveyLines, isFree: (x, z) => isCountry(x, z) && sheet[z][x] === '#',
  });
  const spots = [...land.spots.map((spot) => ({ ...spot, x: spot.x + 0.5, z: spot.z + 0.5 })),
    ...land.towns.flatMap((town) => town.spots.map((spot) => ({ ...spot, x: town.x + spot.x + 0.5, z: town.z + spot.z + 0.5 })))];
  const props = visit.country.filter(({ mark }) => visit.furniture[mark])
    .map(({ mark, x, z }) => placeFurniture(drawing, visit.furniture[mark], x, z));
  const idOf = (role) => rooms.find((room) => room.role === role).id;
  return {
    seed: baseSeed,
    depth: floor,
    drawn: true,
    theme: visit.theme,
    attempts: 1,
    rooms,
    corridors: [{
      id: 0, x: bounds.minX, z: bounds.minZ, width: bounds.width, depth: bounds.depth, orientation: 'horizontal', rooms: all,
    }],
    doors,
    walls,
    bounds,
    floorMap,
    wallSet,
    plans: new Map(rooms.map((room) => [room.id, planRoom(drawing, room, doors, baseSeed)])),
    shortcuts: permitsOf(drawn, rooms, doors),
    props, // What stands in the country, in no room's plan.
    speakers: [...placeSpeakers(drawing, floorMap), ...placeResidents(visit.residents ?? [], spots, { floorMap, sheet }), ...signs],
    // The land itself, for whoever draws it.
    world: {
      id: world.id,
      name: world.name,
      width,
      depth,
      plot: world.plot,
      leases: [...world.leases],
      floor,
      mood: visit.mood ?? 'midnight', // What hour it is, for whoever draws the sky.
      ground,
      ...land,
      patches: [...world.patches, ...(visit.patches ?? [])],
      line: surveyLine(world, leased, (x, z) => ground[z * width + x] === GROUND.open),
      spots,
    },
    startRoomId: idOf('start'),
    safeRoomId: idOf('safe'),
    keyRoomId: idOf('key'),
    exitRoomId: idOf('exit'),
  };
}
