// Seeded dungeon generation. Floors are tile grids: rectangular rooms joined by
// short straight 2-tile-wide corridors. The output is pure data so it can be
// generated, validated, rendered, and tested without Three.js or the DOM.

import { RNG, deriveSeed, normalizeSeed } from '../core/rng.js';
import { FLOOR_THEME } from './themes.js';

export const DUNGEON_CONFIG = Object.freeze({
  roomCount: 6,
  roomWidthMin: 10,
  roomWidthMax: 13,
  roomDepthMin: 8,
  roomDepthMax: 10,
  startWidthMin: 11,
  startWidthMax: 13,
  startDepthMin: 9,
  startDepthMax: 10,
  corridorGapMin: 3,
  corridorGapMax: 5,
  corridorWidth: 2,
  roomMargin: 1,
  maxAttempts: 120,
  extentLimit: 44,
});

const DIRECTIONS = ['E', 'W', 'S', 'N'];

export function tileKey(tx, tz) {
  return `${tx},${tz}`;
}

function makeRoom(id, x, z, width, depth) {
  return {
    id,
    role: 'combat',
    x,
    z,
    width,
    depth,
    cx: x + width / 2,
    cz: z + depth / 2,
    connections: [],
    corridorIds: [],
  };
}

function rectsOverlap(a, b, margin = 0) {
  return a.x < b.x + b.width + margin
    && a.x + a.width + margin > b.x
    && a.z < b.z + b.depth + margin
    && a.z + a.depth + margin > b.z;
}

function pointInRect(x, z, rect) {
  return x >= rect.x && x < rect.x + rect.width && z >= rect.z && z < rect.z + rect.depth;
}

function corridorTiles(corridor) {
  const tiles = [];
  for (let tz = corridor.z; tz < corridor.z + corridor.depth; tz += 1) {
    for (let tx = corridor.x; tx < corridor.x + corridor.width; tx += 1) {
      tiles.push([tx, tz]);
    }
  }
  return tiles;
}

function corridorCollides(corridor, rooms, corridors) {
  const tiles = corridorTiles(corridor);
  for (const [tx, tz] of tiles) {
    for (const room of rooms) {
      if (pointInRect(tx, tz, room)) return true;
    }
    for (const other of corridors) {
      if (pointInRect(tx, tz, other)) return true;
    }
  }
  return false;
}

function roomOverlapsCorridors(candidate, corridors, margin = 1) {
  const expanded = {
    x: candidate.x - margin,
    z: candidate.z - margin,
    width: candidate.width + margin * 2,
    depth: candidate.depth + margin * 2,
  };
  for (const corridor of corridors) {
    for (const [tx, tz] of corridorTiles(corridor)) {
      if (pointInRect(tx + 0.5, tz + 0.5, expanded)) return true;
    }
  }
  return false;
}

function tryPlaceRoom(rng, rooms, corridors, newId) {
  const cfg = DUNGEON_CONFIG;
  const parents = rng.shuffle(rooms);
  const directions = rng.shuffle(DIRECTIONS);

  for (const parent of parents) {
    for (const direction of directions) {
      const width = rng.int(cfg.roomWidthMin, cfg.roomWidthMax);
      const depth = rng.int(cfg.roomDepthMin, cfg.roomDepthMax);
      const gap = rng.int(cfg.corridorGapMin, cfg.corridorGapMax);
      const jitter = rng.int(-2, 2);
      let x;
      let z;
      let corridor;

      if (direction === 'E' || direction === 'W') {
        x = direction === 'E' ? parent.x + parent.width + gap : parent.x - gap - width;
        z = Math.round(parent.cz + jitter - depth / 2);
        const overlapStart = Math.max(parent.z, z);
        const overlapEnd = Math.min(parent.z + parent.depth, z + depth);
        if (overlapEnd - overlapStart < cfg.corridorWidth) continue;
        const corridorZ = rng.int(overlapStart, overlapEnd - cfg.corridorWidth);
        corridor = {
          id: corridors.length,
          x: direction === 'E' ? parent.x + parent.width : x + width,
          z: corridorZ,
          width: gap,
          depth: cfg.corridorWidth,
          orientation: 'horizontal',
          from: parent.id,
          to: newId,
        };
      } else {
        z = direction === 'S' ? parent.z + parent.depth + gap : parent.z - gap - depth;
        x = Math.round(parent.cx + jitter - width / 2);
        const overlapStart = Math.max(parent.x, x);
        const overlapEnd = Math.min(parent.x + parent.width, x + width);
        if (overlapEnd - overlapStart < cfg.corridorWidth) continue;
        const corridorX = rng.int(overlapStart, overlapEnd - cfg.corridorWidth);
        corridor = {
          id: corridors.length,
          x: corridorX,
          z: direction === 'S' ? parent.z + parent.depth : z + depth,
          width: cfg.corridorWidth,
          depth: gap,
          orientation: 'vertical',
          from: parent.id,
          to: newId,
        };
      }

      if (Math.abs(x) > cfg.extentLimit || Math.abs(z) > cfg.extentLimit) continue;
      if (Math.abs(x + width) > cfg.extentLimit || Math.abs(z + depth) > cfg.extentLimit) continue;

      const candidate = makeRoom(newId, x, z, width, depth);
      if (rooms.some((room) => rectsOverlap(candidate, room, cfg.roomMargin))) continue;
      if (roomOverlapsCorridors(candidate, corridors, cfg.roomMargin)) continue;
      if (corridorCollides(corridor, rooms, corridors)) continue;

      return { room: candidate, corridor, parent };
    }
  }
  return null;
}

function graphDistances(rooms, startId) {
  const byId = new Map(rooms.map((room) => [room.id, room]));
  const distances = new Map(rooms.map((room) => [room.id, Infinity]));
  distances.set(startId, 0);
  const queue = [startId];
  while (queue.length > 0) {
    const current = queue.shift();
    const room = byId.get(current);
    for (const next of room.connections) {
      if (distances.get(next) === Infinity) {
        distances.set(next, distances.get(current) + 1);
        queue.push(next);
      }
    }
  }
  return distances;
}

function assignRoles(rooms) {
  const start = rooms[0];
  const fromStart = graphDistances(rooms, start.id);
  let exit = rooms[1];
  for (const room of rooms) {
    if (room.id === start.id) continue;
    const betterDistance = fromStart.get(room.id) > fromStart.get(exit.id);
    const tie = fromStart.get(room.id) === fromStart.get(exit.id)
      && Math.hypot(room.cx - start.cx, room.cz - start.cz)
        > Math.hypot(exit.cx - start.cx, exit.cz - start.cz);
    if (betterDistance || tie) exit = room;
  }
  const fromExit = graphDistances(rooms, exit.id);
  let key = null;
  for (const room of rooms) {
    if (room.id === start.id || room.id === exit.id) continue;
    if (!key || fromExit.get(room.id) > fromExit.get(key.id)) key = room;
  }
  if (!key) key = rooms.find((room) => room.id !== start.id && room.id !== exit.id) ?? rooms[1];

  start.role = 'start';
  exit.role = 'exit';
  key.role = 'key';
  const safe = middleCombatRoom(rooms, start, exit, key);
  safe.role = 'safe';
  let cellsAssigned = false;
  for (const room of rooms) {
    room.kind = room === start || room === safe ? 'safe' : 'sealed';
    if (room.kind === 'safe') room.template = 'safe';
    else if (room.id === exit.id) room.template = 'stair';
    else if (room.id === key.id) room.template = 'key';
    else {
      room.role = 'combat';
      room.template = cellsAssigned ? 'combat' : 'cells';
      cellsAssigned = true;
    }
  }
  return { startRoomId: start.id, safeRoomId: safe.id, exitRoomId: exit.id, keyRoomId: key.id };
}

/**
 * The combat room nearest the middle of the path from start to exit (the nearer
 * the start of two equally near), or with none on that path the one of lowest id.
 */
function middleCombatRoom(rooms, start, exit, key) {
  const fromExit = graphDistances(rooms, exit.id);
  const path = [start];
  while (path.at(-1) !== exit) {
    const here = path.at(-1);
    path.push(rooms.find((room) => here.connections.includes(room.id)
      && fromExit.get(room.id) === fromExit.get(here.id) - 1));
  }
  const isCombat = (room) => room !== start && room !== exit && room !== key;
  const fromMiddle = (room) => Math.abs(path.indexOf(room) - (path.length - 1) / 2);
  const onPath = path.filter(isCombat).sort((a, b) => fromMiddle(a) - fromMiddle(b));
  return onPath[0] ?? rooms.find(isCombat);
}

function buildFloorData(rooms, corridors) {
  const floorMap = new Map();
  const errors = [];
  for (const room of rooms) {
    for (let tz = room.z; tz < room.z + room.depth; tz += 1) {
      for (let tx = room.x; tx < room.x + room.width; tx += 1) {
        const key = tileKey(tx, tz);
        if (floorMap.has(key)) errors.push(`overlapping floor tile at ${key}`);
        floorMap.set(key, { type: 'room', id: room.id });
      }
    }
  }
  for (const corridor of corridors) {
    for (const [tx, tz] of corridorTiles(corridor)) {
      const key = tileKey(tx, tz);
      if (floorMap.has(key)) errors.push(`corridor ${corridor.id} overlaps floor at ${key}`);
      floorMap.set(key, { type: 'corridor', id: corridor.id });
    }
  }
  return { floorMap, errors };
}

export function buildWalls(floorMap) {
  const wallSet = new Set();
  for (const key of floorMap.keys()) {
    const [tx, tz] = key.split(',').map(Number);
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dz === 0) continue;
        const nk = tileKey(tx + dx, tz + dz);
        if (!floorMap.has(nk)) wallSet.add(nk);
      }
    }
  }
  const walls = [...wallSet]
    .map((key) => {
      const [x, z] = key.split(',').map(Number);
      return { x, z };
    })
    .sort((a, b) => a.z - b.z || a.x - b.x);
  return { wallSet, walls };
}

function buildDoors(corridors, rooms) {
  const doors = [];
  const byId = new Map(rooms.map((room) => [room.id, room]));
  for (const corridor of corridors) {
    const fromRoom = byId.get(corridor.from);
    const toRoom = byId.get(corridor.to);
    if (corridor.orientation === 'horizontal') {
      const z = corridor.z + corridor.depth / 2;
      // The west end always belongs to whichever room lies to the west.
      const westRoom = fromRoom.x < toRoom.x ? fromRoom : toRoom;
      const eastRoom = westRoom === fromRoom ? toRoom : fromRoom;
      doors.push({
        id: doors.length,
        corridorId: corridor.id,
        roomId: westRoom.id,
        side: 'west',
        x: corridor.x,
        z,
        orientation: 'vertical',
        width: corridor.depth,
      });
      doors.push({
        id: doors.length,
        corridorId: corridor.id,
        roomId: eastRoom.id,
        side: 'east',
        x: corridor.x + corridor.width,
        z,
        orientation: 'vertical',
        width: corridor.depth,
      });
    } else {
      const x = corridor.x + corridor.width / 2;
      // The north end always belongs to whichever room lies to the north.
      const northRoom = fromRoom.z < toRoom.z ? fromRoom : toRoom;
      const southRoom = northRoom === fromRoom ? toRoom : fromRoom;
      doors.push({
        id: doors.length,
        corridorId: corridor.id,
        roomId: northRoom.id,
        side: 'north',
        x,
        z: corridor.z,
        orientation: 'horizontal',
        width: corridor.width,
      });
      doors.push({
        id: doors.length,
        corridorId: corridor.id,
        roomId: southRoom.id,
        side: 'south',
        x,
        z: corridor.z + corridor.depth,
        orientation: 'horizontal',
        width: corridor.width,
      });
    }
  }
  return doors;
}

export function computeBounds(rooms, corridors) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const include = (rect) => {
    minX = Math.min(minX, rect.x);
    maxX = Math.max(maxX, rect.x + rect.width);
    minZ = Math.min(minZ, rect.z);
    maxZ = Math.max(maxZ, rect.z + rect.depth);
  };
  for (const room of rooms) include(room);
  for (const corridor of corridors) include(corridor);
  return { minX, maxX, minZ, maxZ, width: maxX - minX, depth: maxZ - minZ };
}

/** `drawn` floors are laid out by hand: their corridors branch, and they may have any number of rooms. */
export function validateDungeon(dungeon) {
  const errors = [];
  const { rooms, corridors, floorMap, wallSet, bounds, drawn = false } = dungeon;
  if (!drawn && rooms.length !== DUNGEON_CONFIG.roomCount) {
    errors.push(`room count ${rooms.length} !== ${DUNGEON_CONFIG.roomCount}`);
  }
  if (!drawn && corridors.length !== rooms.length - 1) {
    errors.push(`corridor count ${corridors.length} !== rooms - 1`);
  }
  for (const room of rooms) {
    if (room.width < DUNGEON_CONFIG.roomWidthMin || room.depth < DUNGEON_CONFIG.roomDepthMin) {
      errors.push(`room ${room.id} is too small`);
    }
    for (const neighbor of room.connections) {
      if (!rooms.some((other) => other.id === neighbor)) errors.push(`room ${room.id} has unknown neighbor ${neighbor}`);
      const other = rooms.find((candidate) => candidate.id === neighbor);
      if (other && !other.connections.includes(room.id)) errors.push(`room connection ${room.id}->${neighbor} is not symmetric`);
    }
  }
  for (const corridor of corridors) {
    if (!drawn && corridor.width !== 2 && corridor.depth !== 2) errors.push(`corridor ${corridor.id} is not 2 tiles wide`);
  }
  const roles = rooms.map((room) => room.role);
  const keyless = Boolean(drawn) && dungeon.keyRoomId === null; // Its last door is opened some other way: see game/turf.js.
  for (const role of keyless ? ['start', 'exit'] : ['start', 'key', 'exit']) {
    if (roles.filter((value) => value === role).length !== 1) errors.push(`role ${role} must be assigned exactly once`);
  }
  if (dungeon.keyRoomId === dungeon.exitRoomId || dungeon.keyRoomId === dungeon.startRoomId) {
    errors.push('key room must differ from start and exit');
  }

  const distances = graphDistances(rooms, dungeon.startRoomId);
  const connected = rooms.every((room) => Number.isFinite(distances.get(room.id)));
  if (!connected) errors.push('room graph is not connected');
  if (!keyless && !Number.isFinite(distances.get(dungeon.keyRoomId))) errors.push('key room is unreachable');
  if (!Number.isFinite(distances.get(dungeon.exitRoomId))) errors.push('exit room is unreachable');

  for (const key of floorMap.keys()) {
    if (wallSet.has(key)) errors.push(`wall overlaps floor at ${key}`);
  }
  if (!floorMap.size) errors.push('dungeon has no floor');
  if (!(bounds.maxX > bounds.minX && bounds.maxZ > bounds.minZ)) errors.push('invalid bounds');

  return {
    ok: errors.length === 0,
    errors,
    connected,
    rooms: rooms.length,
    corridors: corridors.length,
    floorTiles: floorMap.size,
    wallTiles: wallSet.size,
    distances: Object.fromEntries(distances),
  };
}

export function generateDungeon({ seed = 'fine-print-live' } = {}) {
  const baseSeed = normalizeSeed(seed);
  const cfg = DUNGEON_CONFIG;
  let lastDungeon = null;

  for (let attempt = 0; attempt < cfg.maxAttempts; attempt += 1) {
    const rng = new RNG(deriveSeed(baseSeed, 'layout', attempt));
    const startWidth = rng.int(cfg.startWidthMin, cfg.startWidthMax);
    const startDepth = rng.int(cfg.startDepthMin, cfg.startDepthMax);
    const rooms = [makeRoom(0, 0, 0, startWidth, startDepth)];
    const corridors = [];
    let failed = false;

    while (rooms.length < cfg.roomCount) {
      const placed = tryPlaceRoom(rng, rooms, corridors, rooms.length);
      if (!placed) {
        failed = true;
        break;
      }
      rooms.push(placed.room);
      corridors.push(placed.corridor);
      placed.parent.connections.push(placed.room.id);
      placed.room.connections.push(placed.parent.id);
      placed.parent.corridorIds.push(placed.corridor.id);
      placed.room.corridorIds.push(placed.corridor.id);
    }
    if (failed) continue;

    const roles = assignRoles(rooms);
    const { floorMap, errors: floorErrors } = buildFloorData(rooms, corridors);
    const { wallSet, walls } = buildWalls(floorMap);
    const doors = buildDoors(corridors, rooms);
    const bounds = computeBounds(rooms, corridors);
    const dungeon = {
      seed: baseSeed,
      depth: 1,
      theme: FLOOR_THEME,
      attempts: attempt + 1,
      rooms,
      corridors,
      doors,
      walls,
      bounds,
      floorMap,
      wallSet,
      ...roles,
    };
    lastDungeon = dungeon;
    if (floorErrors.length > 0) continue;
    if (validateDungeon(dungeon).ok) return dungeon;
  }

  if (lastDungeon) {
    const validation = validateDungeon(lastDungeon);
    if (!validation.ok) {
      throw new Error(`Failed to generate dungeon after ${cfg.maxAttempts} attempts: ${validation.errors.join('; ')}`);
    }
    return lastDungeon;
  }
  throw new Error('Failed to generate dungeon');
}

export function floorAtWorld(dungeon, x, z) {
  return dungeon.floorMap.get(tileKey(Math.floor(x), Math.floor(z))) ?? null;
}

/** On a floor that is a world a room is the tiles it says it is, and its square is only what they fit in. */
export function roomAtWorld(dungeon, x, z) {
  if (dungeon.world) {
    const tile = floorAtWorld(dungeon, x, z);
    return tile?.type === 'room' ? dungeon.rooms[tile.id] : null;
  }
  for (const room of dungeon.rooms) {
    if (x >= room.x && x < room.x + room.width && z >= room.z && z < room.z + room.depth) return room;
  }
  return null;
}

export function corridorAtWorld(dungeon, x, z) {
  if (dungeon.world) return floorAtWorld(dungeon, x, z)?.type === 'corridor' ? dungeon.corridors[0] : null;
  for (const corridor of dungeon.corridors) {
    if (x >= corridor.x && x < corridor.x + corridor.width
      && z >= corridor.z && z < corridor.z + corridor.depth) return corridor;
  }
  return null;
}

export function activeRoomsAt(dungeon, x, z) {
  const room = roomAtWorld(dungeon, x, z);
  if (room) return [room.id, ...room.connections];
  const corridor = corridorAtWorld(dungeon, x, z);
  if (corridor) return corridor.rooms ? [...corridor.rooms] : [corridor.from, corridor.to];
  return [dungeon.startRoomId];
}

export function summarizeDungeon(dungeon) {
  // The checks are for a whole floor, with a start and an exit. A chamber has neither, and a test of its own.
  const validation = dungeon.chamber ? null : validateDungeon(dungeon);
  return {
    seed: dungeon.seed,
    depth: dungeon.depth,
    attempts: dungeon.attempts,
    theme: {
      id: dungeon.theme.id,
      name: dungeon.theme.name,
      ambientTint: dungeon.theme.ambientTint,
      ambientScale: dungeon.theme.ambientScale,
      flameTint: dungeon.theme.flameTint,
      coldTint: dungeon.theme.coldTint,
      coldKind: dungeon.theme.coldKind,
    },
    startRoomId: dungeon.startRoomId,
    keyRoomId: dungeon.keyRoomId,
    exitRoomId: dungeon.exitRoomId,
    bounds: { ...dungeon.bounds },
    rooms: dungeon.rooms.map((room) => ({
      id: room.id,
      role: room.role,
      template: room.template,
      x: room.x,
      z: room.z,
      width: room.width,
      depth: room.depth,
      cx: room.cx,
      cz: room.cz,
      connections: [...room.connections],
      corridorIds: [...room.corridorIds],
    })),
    corridors: dungeon.corridors.map((corridor) => ({ ...corridor })),
    doors: dungeon.doors.map((door) => ({ ...door })),
    wallCount: dungeon.walls.length,
    floorTiles: dungeon.floorMap.size,
    validation: validation && {
      ok: validation.ok,
      connected: validation.connected,
      errors: validation.errors,
    },
  };
}
