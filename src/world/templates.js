// Room templates and deterministic prop/slot planning. Pure data: the
// floor layout turns plans into colliders, the renderer into geometry, and the
// slots are used for doors, chests, traps, stairs, key guardians, and spawns.

import { RNG, deriveSeed } from '../core/rng.js';
import {
  barrelCollider,
  brazierCollider,
  crateCollider,
  stationCollider,
} from './propColliders.js';

export const TEMPLATE_CONFIG = Object.freeze({
  safe: {
    name: 'safe',
    torches: [2, 2],
    pillars: [0, 0],
    cells: 0,
    containers: [1, 2],
    chests: 0,
    traps: 0,
    puddles: 1,
    bones: 1,
    rubble: 1,
    banners: 1,
    webs: 1,
    cold: true,
  },
  combat: {
    name: 'combat',
    torches: [2, 3],
    pillars: [1, 2],
    cells: 0,
    containers: [2, 3],
    chests: 1,
    traps: 2,
    puddles: 0,
    bones: 1,
    rubble: 1,
    banners: 1,
    webs: 1,
    cold: false,
  },
  cells: {
    name: 'cells',
    torches: [2, 2],
    pillars: [0, 0],
    cells: 1,
    containers: [1, 2],
    chests: 1,
    traps: 1,
    puddles: 1,
    bones: 1,
    rubble: 1,
    banners: 0,
    webs: 2,
    cold: true,
  },
  key: {
    name: 'key',
    torches: [2, 3],
    pillars: [1, 2],
    cells: 1,
    containers: [1, 2],
    chests: 0,
    traps: 1,
    puddles: 0,
    bones: 1,
    rubble: 1,
    banners: 1,
    webs: 1,
    cold: true,
  },
  stair: {
    name: 'stair',
    torches: [2, 3],
    pillars: [0, 0],
    cells: 0,
    containers: [1, 1],
    chests: 0,
    traps: 0,
    puddles: 0,
    bones: 1,
    rubble: 0,
    banners: 1,
    webs: 1,
    cold: true,
  },
});

const INSIDE_MARGIN = 0.5;
const PROP_CLEARANCE = 0.22;

/** What stands against the walls of a safe room. The cot is placed first. */
const STATION_KINDS = Object.freeze(['cot', 'bank', 'shop', 'locker']);
export const STATION_SIZE = Object.freeze({ width: 1.0, depth: 0.6 });
const STATION_GAP = 1.5; // to the next station, and to a door
export const WAKE_AHEAD = 1.0;
const WAKE_RADIUS = 0.42;

/** Whether a collider reaches into a box. Touching an edge does not count. */
function intrudes(collider, box) {
  const dx = Math.abs(collider.x - box.x);
  const dz = Math.abs(collider.z - box.z);
  if (collider.type === 'circle') {
    return Math.hypot(Math.max(0, dx - box.halfX), Math.max(0, dz - box.halfZ)) < collider.radius;
  }
  return dx < collider.halfX + box.halfX && dz < collider.halfZ + box.halfZ;
}

function randIntRange(rng, range) {
  return Array.isArray(range) ? rng.int(range[0], range[1]) : range;
}

function gridSpots(room, rng, { inset = 1.2, step = 1.1, jitter = 0.18 } = {}) {
  const spots = [];
  const usableWidth = Math.max(0, room.width - inset * 2);
  const usableDepth = Math.max(0, room.depth - inset * 2);
  const cols = Math.max(1, Math.floor(usableWidth / step) + 1);
  const rows = Math.max(1, Math.floor(usableDepth / step) + 1);
  for (let iz = 0; iz < rows; iz += 1) {
    for (let ix = 0; ix < cols; ix += 1) {
      const x = room.x + inset + (cols === 1 ? usableWidth / 2 : (ix / (cols - 1)) * usableWidth);
      const z = room.z + inset + (rows === 1 ? usableDepth / 2 : (iz / (rows - 1)) * usableDepth);
      spots.push({
        x: Math.max(room.x + inset, Math.min(room.x + room.width - inset, x + rng.float(-jitter, jitter))),
        z: Math.max(room.z + inset, Math.min(room.z + room.depth - inset, z + rng.float(-jitter, jitter))),
      });
    }
  }
  return rng.shuffle(spots);
}

export function planRoom(room, dungeon) {
  const rng = new RNG(deriveSeed(dungeon.seed, 'room-plan', dungeon.depth, room.id));
  const cfg = TEMPLATE_CONFIG[room.template] ?? TEMPLATE_CONFIG.combat;
  const doors = dungeon.doors
    .filter((door) => door.roomId === room.id)
    .map((door) => ({ x: door.x, z: door.z }));
  const occupied = [];
  const props = [];
  const torchSpots = [];
  const chestSlots = [];
  const trapSlots = [];

  const doorDistance = (x, z) => {
    let best = Infinity;
    for (const door of doors) best = Math.min(best, Math.hypot(x - door.x, z - door.z));
    return best;
  };
  const centerDistance = (x, z) => Math.hypot(x - room.cx, z - room.cz);
  const overlapsOccupied = (x, z, radius, extra = PROP_CLEARANCE) => occupied
    .some((other) => Math.hypot(x - other.x, z - other.z) < radius + other.radius + extra);
  const insideRoom = (x, z, radius, margin = INSIDE_MARGIN) => (
    x - radius >= room.x + margin
    && x + radius <= room.x + room.width - margin
    && z - radius >= room.z + margin
    && z + radius <= room.z + room.depth - margin
  );
  const canPlace = (x, z, radius, {
    doorClear = 1.9,
    centerClear = 1.9,
    allowCenter = false,
    margin = INSIDE_MARGIN,
    extra = PROP_CLEARANCE,
  } = {}) => {
    if (!insideRoom(x, z, radius, margin)) return false;
    if (doorDistance(x, z) < radius + doorClear) return false;
    if (!allowCenter && centerDistance(x, z) < radius + centerClear) return false;
    if (overlapsOccupied(x, z, radius, extra)) return false;
    return true;
  };
  const occupy = (x, z, radius, type) => {
    occupied.push({ x, z, radius, type });
  };
  const addProp = (type, x, z, extra = {}) => {
    const prop = { type, x, z, ...extra };
    props.push(prop);
    return prop;
  };

  // ---- Stairs (exit room) ------------------------------------------------
  let stairsSlot = null;
  if (room.template === 'stair') {
    const inset = 1.9;
    const corners = [
      { x: room.x + inset, z: room.z + inset },
      { x: room.x + room.width - inset, z: room.z + inset },
      { x: room.x + inset, z: room.z + room.depth - inset },
      { x: room.x + room.width - inset, z: room.z + room.depth - inset },
    ].sort((a, b) => doorDistance(b.x, b.z) - doorDistance(a.x, a.z) || centerDistance(b.x, b.z) - centerDistance(a.x, a.z));
    stairsSlot = { ...corners[0] };
    occupy(stairsSlot.x, stairsSlot.z, 1.15, 'stairs');
  }

  // ---- Stations (safe rooms) -----------------------------------------------
  const stations = [];
  // Boxes nothing solid may reach into: each station, and the way from the cot to
  // 0.42 past its wake. Other rooms have none.
  const keepClear = [];
  const clears = (collider) => keepClear.every((box) => !intrudes(collider, box));
  if (room.template === 'safe') {
    const back = STATION_SIZE.depth / 2;
    const inset = STATION_SIZE.width / 2 + 0.3;
    // Every half metre along each wall, facing into the room.
    const sites = [];
    for (let x = room.x + inset; x <= room.x + room.width - inset; x += 0.5) {
      sites.push({ x, z: room.z + back, facing: 0 });
      sites.push({ x, z: room.z + room.depth - back, facing: Math.PI });
    }
    for (let z = room.z + inset; z <= room.z + room.depth - inset; z += 0.5) {
      sites.push({ x: room.x + back, z, facing: Math.PI / 2 });
      sites.push({ x: room.x + room.width - back, z, facing: -Math.PI / 2 });
    }
    const free = rng.shuffle(sites);
    // The cot is low, so it takes the north or west wall: the camera is to the south-east,
    // and a wall on its own side would hide it.
    for (const kind of STATION_KINDS) {
      const site = free.find(({ x, z, facing }) => (kind !== 'cot' || facing === 0 || facing === Math.PI / 2)
        && doorDistance(x, z) >= STATION_GAP
        && stations.every((other) => Math.hypot(x - other.x, z - other.z) >= STATION_GAP)
        && !overlapsOccupied(x, z, STATION_SIZE.width / 2, 0.1)
        && clears(stationCollider(x, z, { ...STATION_SIZE, facing })));
      if (!site) throw new Error(`No place for the ${kind} in safe room ${room.id}`);
      const station = { kind, ...site };
      keepClear.push(stationCollider(station.x, station.z, { ...STATION_SIZE, facing: station.facing }));
      occupy(station.x, station.z, STATION_SIZE.width / 2, 'station');
      if (kind === 'cot') {
        station.wake = {
          x: station.x + Math.sin(station.facing) * WAKE_AHEAD,
          z: station.z + Math.cos(station.facing) * WAKE_AHEAD,
        };
        occupy(station.wake.x, station.wake.z, WAKE_RADIUS, 'wake');
        const front = STATION_SIZE.depth / 2;
        const length = WAKE_AHEAD + WAKE_RADIUS - front;
        const middle = front + length / 2;
        keepClear.push(stationCollider(
          station.x + Math.sin(station.facing) * middle,
          station.z + Math.cos(station.facing) * middle,
          { width: WAKE_RADIUS * 2, depth: length, facing: station.facing },
        ));
      }
      stations.push(station);
    }
  }

  // ---- Iron-barred cell on the north wall ---------------------------------
  if (cfg.cells > 0) {
    const cellWidth = Math.min(3.0, Math.max(2.4, room.width - 6));
    const cellZ = room.z + 0.3;
    const xCandidates = rng.shuffle([
      room.cx,
      room.x + room.width * 0.34,
      room.x + room.width * 0.66,
      room.x + room.width - 2.2,
      room.x + 2.2,
    ]);
    for (const cx of xCandidates) {
      const fits = cx - cellWidth / 2 >= room.x + 1.0 && cx + cellWidth / 2 <= room.x + room.width - 1.0;
      if (!fits) continue;
      if (doorDistance(cx, cellZ) < cellWidth / 2 + 1.9) continue;
      if (overlapsOccupied(cx, cellZ + 0.2, cellWidth / 2 + 0.25, 0.1)) continue;
      addProp('cell', cx, cellZ, { width: cellWidth, height: 2.0, rotationY: 0 });
      occupy(cx, cellZ + 0.2, cellWidth / 2 + 0.25, 'cell');
      break;
    }
  }

  // ---- Pillars ------------------------------------------------------------
  const pillarCount = randIntRange(rng, cfg.pillars);
  const pillarCandidates = rng.shuffle([
    { x: room.cx - 3.2, z: room.cz - 1.7 },
    { x: room.cx + 3.2, z: room.cz - 1.7 },
    { x: room.cx - 3.2, z: room.cz + 1.7 },
    { x: room.cx + 3.2, z: room.cz + 1.7 },
    { x: room.cx - 2.8, z: room.cz },
    { x: room.cx + 2.8, z: room.cz },
  ]);
  let pillarsPlaced = 0;
  for (const spot of pillarCandidates) {
    if (pillarsPlaced >= pillarCount) break;
    if (!canPlace(spot.x, spot.z, 0.68, { doorClear: 2.2, centerClear: 2.1 })) continue;
    addProp('pillar', spot.x, spot.z, { size: 0.8, height: 2.6 });
    occupy(spot.x, spot.z, 0.68, 'pillar');
    pillarsPlaced += 1;
  }

  // ---- Lit braziers / wall torches (always 2-4) ---------------------------
  const torchCount = randIntRange(rng, cfg.torches);
  const torchCandidates = rng.shuffle([
    { x: room.x + 1.25, z: room.z + 1.25 },
    { x: room.x + room.width - 1.25, z: room.z + 1.25 },
    { x: room.x + 1.25, z: room.z + room.depth - 1.25 },
    { x: room.x + room.width - 1.25, z: room.z + room.depth - 1.25 },
    { x: room.cx, z: room.z + 1.25 },
    { x: room.cx, z: room.z + room.depth - 1.25 },
    { x: room.x + 1.25, z: room.cz },
    { x: room.x + room.width - 1.25, z: room.cz },
  ]);
  const torchStages = [
    { doorClear: 2.4, centerClear: 2.0 },
    { doorClear: 1.8, centerClear: 1.7 },
    { doorClear: 1.3, centerClear: 1.2 },
  ];
  for (const stage of torchStages) {
    for (const spot of torchCandidates) {
      if (torchSpots.length >= torchCount) break;
      if (torchSpots.some((existing) => Math.hypot(existing.x - spot.x, existing.z - spot.z) < 0.6)) continue;
      if (!canPlace(spot.x, spot.z, 0.55, stage)) continue;
      if (!clears(brazierCollider(spot.x, spot.z))) continue;
      const slot = { x: spot.x, z: spot.z, kind: 'brazier', scale: rng.float(0.92, 1.05) };
      torchSpots.push(slot);
      occupy(spot.x, spot.z, 0.55, 'torch');
    }
    if (torchSpots.length >= torchCount) break;
  }

  // ---- Crates and barrels --------------------------------------------------
  const containerCount = randIntRange(rng, cfg.containers);
  const containerCandidates = rng.shuffle([
    { x: room.x + 1.35, z: room.z + room.depth - 1.35 },
    { x: room.x + room.width - 1.35, z: room.z + room.depth - 1.35 },
    { x: room.x + room.width - 1.35, z: room.z + 1.35 },
    { x: room.x + 1.35, z: room.z + 1.35 },
    { x: room.cx - 2.4, z: room.cz + 2.1 },
    { x: room.cx + 2.4, z: room.cz + 2.1 },
    { x: room.cx - 2.4, z: room.cz - 2.1 },
    { x: room.cx + 2.4, z: room.cz - 2.1 },
    { x: room.x + 1.4, z: room.cz },
    { x: room.x + room.width - 1.4, z: room.cz },
  ]);
  let containersPlaced = 0;
  for (const spot of containerCandidates) {
    if (containersPlaced >= containerCount) break;
    const type = rng.chance(0.55) ? 'crate' : 'barrel';
    const size = rng.float(0.88, 1.05);
    const radius = type === 'crate' ? 0.55 * size + 0.08 : 0.46 * size;
    if (!canPlace(spot.x, spot.z, radius, { doorClear: 1.8, centerClear: 2.0 })) continue;
    const rotation = rng.float(-0.35, 0.35);
    // A turned crate blocks more ground than the radius reserved for it.
    const collider = type === 'crate'
      ? crateCollider(spot.x, spot.z, { size, rotation })
      : barrelCollider(spot.x, spot.z, { scale: size });
    if (!clears(collider)) continue;
    addProp(type, spot.x, spot.z, { size, rotation });
    occupy(spot.x, spot.z, radius, type);
    containersPlaced += 1;
  }

  // ---- Free-spot helper for decorative props and gameplay slots -----------
  const findSpot = (radius, options = {}) => {
    const {
      doorClear = 1.4,
      centerClear = 1.4,
      allowCenter = false,
      step = 1.0,
      inset = radius + 0.65,
      extra = PROP_CLEARANCE,
    } = options;
    const spots = gridSpots(room, rng, { inset, step });
    for (const spot of spots) {
      if (canPlace(spot.x, spot.z, radius, {
        doorClear, centerClear, allowCenter, extra, margin: INSIDE_MARGIN,
      })) return spot;
    }
    return null;
  };

  // ---- Cold rune accent ----------------------------------------------------
  let coldAccent = null;
  if (cfg.cold) {
    const spot = findSpot(0.65, { doorClear: 1.4, centerClear: 1.7, step: 1.0 });
    if (spot) {
      coldAccent = {
        kind: 'rune',
        x: spot.x,
        z: spot.z,
        intensity: 7.2,
        distance: 5.5,
        color: dungeon.theme.coldTint,
      };
      occupy(spot.x, spot.z, 0.65, 'rune');
    }
  }

  // ---- Non-colliding decorative props -------------------------------------
  for (let i = 0; i < cfg.puddles; i += 1) {
    const spot = findSpot(1.05, { doorClear: 1.2, centerClear: 0.9, allowCenter: false, step: 1.2, extra: 0.1 });
    if (spot) {
      addProp('puddle', spot.x, spot.z, {
        radius: rng.float(1.0, 1.25),
        scaleX: rng.float(1.25, 1.5),
        scaleZ: rng.float(0.8, 1.0),
        rotation: rng.float(0, Math.PI * 2),
      });
      occupy(spot.x, spot.z, 0.75, 'puddle');
    }
  }

  for (let i = 0; i < cfg.bones; i += 1) {
    const spot = findSpot(0.5, { doorClear: 1.3, centerClear: 1.8, step: 1.0 });
    if (spot) {
      addProp('bones', spot.x, spot.z, { rotationY: rng.float(0, Math.PI * 2) });
      occupy(spot.x, spot.z, 0.45, 'bones');
    }
  }

  for (let i = 0; i < cfg.rubble; i += 1) {
    const spot = findSpot(0.55, { doorClear: 1.4, centerClear: 2.2, step: 1.0 });
    if (spot) {
      addProp('rubble', spot.x, spot.z, { count: rng.int(5, 8), radius: rng.float(0.5, 0.7) });
      occupy(spot.x, spot.z, 0.5, 'rubble');
    }
  }

  // ---- Banner and cobwebs on the north wall -------------------------------
  for (let i = 0; i < cfg.banners; i += 1) {
    const cell = props.find((prop) => prop.type === 'cell');
    const xCandidates = rng.shuffle([
      room.cx,
      room.x + room.width * 0.32,
      room.x + room.width * 0.68,
      room.x + 2.2,
      room.x + room.width - 2.2,
    ]);
    for (const bx of xCandidates) {
      if (bx < room.x + 1.3 || bx > room.x + room.width - 1.3) continue;
      if (doorDistance(bx, room.z + 0.05) < 1.9) continue;
      if (cell && Math.abs(bx - cell.x) < cell.width / 2 + 0.9) continue;
      addProp('banner', bx, room.z + 0.04, { y: 1.55, width: 1.05, height: 1.75, rotationY: 0 });
      break;
    }
  }

  for (let i = 0; i < cfg.webs; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const wx = side < 0 ? room.x + 0.95 : room.x + room.width - 0.95;
    addProp('cobweb', wx, room.z + 0.06, {
      y: 1.62,
      size: rng.float(1.3, 1.7),
      rotationY: 0,
    });
  }

  // ---- Gameplay slots ------------------------------------------------------
  let chestCount = cfg.chests;
  while (chestCount > 0) {
    const spot = findSpot(0.58, { doorClear: 2.0, centerClear: 2.0, step: 1.0 });
    if (!spot) break;
    chestSlots.push({ x: spot.x, z: spot.z, rotation: rng.float(-0.3, 0.3) });
    occupy(spot.x, spot.z, 0.58, 'chest-slot');
    chestCount -= 1;
  }

  let trapCount = cfg.traps;
  while (trapCount > 0) {
    const spot = findSpot(0.55, { doorClear: 2.3, centerClear: 1.6, step: 1.1, extra: 0.35 });
    if (!spot) break;
    const trapType = rng.chance(0.5) ? 'spikes' : 'blade';
    trapSlots.push({
      x: spot.x,
      z: spot.z,
      type: trapType,
      rotation: rng.float(0, Math.PI * 2),
    });
    // Keep spawn slots and other props out of the blade's full sweep, not just
    // its pivot, so monsters never spawn inside a swinging trap.
    occupy(spot.x, spot.z, trapType === 'blade' ? 1.8 : 0.9, 'trap-slot');
    trapCount -= 1;
  }

  // Spawn slots: a relaxed pass first, then a denser fallback if the room is
  // crowded by pillars, cells, or braziers. Nothing spawns in a safe room.
  const spawnSlots = [];
  const keySlot = room.template === 'key' ? { x: room.cx, z: room.cz } : null;
  if (keySlot && canPlace(keySlot.x, keySlot.z, 0.4, { doorClear: 0.5, centerClear: 0, allowCenter: true, extra: 0.2 })) {
    spawnSlots.push({ ...keySlot });
  }
  const collectSpawns = ({ step, inset, doorClear, extra }) => {
    const spots = gridSpots(room, rng, { inset, step, jitter: 0.15 });
    for (const spot of spots) {
      if (spawnSlots.length >= 7) break;
      if (spawnSlots.some((existing) => Math.hypot(existing.x - spot.x, existing.z - spot.z) < 1.0)) continue;
      if (!canPlace(spot.x, spot.z, 0.38, {
        doorClear, centerClear: 1.0, allowCenter: true, extra, margin: 0.8,
      })) continue;
      spawnSlots.push(spot);
    }
  };
  if (room.template !== 'safe') {
    collectSpawns({ step: 1.35, inset: 1.35, doorClear: 2.0, extra: 0.45 });
    if (spawnSlots.length < 4) collectSpawns({ step: 1.1, inset: 1.1, doorClear: 1.4, extra: 0.15 });
  }

  // Whatever would hang over a station is left out here, after every draw from
  // the generator, so the rest of the room stays as it was.
  const hangsClear = ({ type, x, z, width, size }) => !['banner', 'cobweb'].includes(type)
    || clears({ type: 'box', x, z, halfX: (width ?? size) / 2, halfZ: 0.05 });

  return {
    roomId: room.id,
    template: room.template,
    torchSpots,
    coldAccent,
    props: props.filter(hangsClear),
    spawnSlots,
    chestSlots,
    trapSlots,
    stairsSlot,
    keySlot,
    stations,
    doorPoints: doors,
  };
}

export function summarizePlan(plan) {
  const counts = {};
  for (const prop of plan.props) counts[prop.type] = (counts[prop.type] ?? 0) + 1;
  return {
    roomId: plan.roomId,
    template: plan.template,
    torches: plan.torchSpots.length,
    coldAccent: Boolean(plan.coldAccent),
    props: counts,
    spawnSlots: plan.spawnSlots.length,
    chestSlots: plan.chestSlots.length,
    trapSlots: plan.trapSlots.length,
    hasStairs: Boolean(plan.stairsSlot),
    hasKeySlot: Boolean(plan.keySlot),
  };
}
