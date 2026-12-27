// Where everything solid on a floor stands: room plans, colliders, tall walls
// and the start point. Pure data, so it runs without a browser; the renderer
// draws from it.

import { tileKey } from './dungeon.js';
import {
  barrelCollider,
  brazierCollider,
  cabinetCollider,
  cellCollider,
  copierCollider,
  crateCollider,
  deskCollider,
  partitionCollider,
  pieceCollider,
  pillarCollider,
  roundCollider,
  stationCollider,
} from './propColliders.js';
import { planRoom, STATION_SIZE } from './templates.js';

// Hand-built fixture room. Interior spans x [-6, 6], z [-4.5, 4.5].
export const TEST_ROOM = Object.freeze({
  width: 12,
  depth: 9,
  wallHeight: 2.6,
  wallThickness: 0.45,
  // The back-right pillar slot is occupied by the cell instead.
  pillars: [[-3.9, -2.5], [-3.9, 2.35], [3.9, 2.35]],
  cell: { x: 3.75, z: -4.2, width: 3.2, height: 2.05, depth: 0.46 },
  braziers: [
    { x: -4.72, z: 0.3, height: 0.95 },
    { x: 4.72, z: 0.35, height: 0.95, rotation: 0.7 },
  ],
  crates: [
    { x: 1.55, z: 2.65, size: 1.1, rotation: 0.04 },
    { x: 0.25, z: 3.0, size: 0.9, rotation: -0.16 },
  ],
  barrels: [
    { x: -0.95, z: 3.35, scale: 1 },
    { x: 2.95, z: 3.05, scale: 0.9, rotation: 0.4 },
    { x: -4.85, z: 3.15, scale: 0.82, rotation: -0.5 },
  ],
});

// Solid prop kinds in a room plan. Every other kind is decoration.
const PROP_COLLIDERS = Object.freeze({
  pillar: (prop) => pillarCollider(prop.x, prop.z, { size: prop.size }),
  crate: (prop) => crateCollider(prop.x, prop.z, { size: prop.size, rotation: prop.rotation }),
  barrel: (prop) => barrelCollider(prop.x, prop.z, { scale: prop.size }),
  cell: (prop) => cellCollider(prop.x, prop.z, { width: prop.width, rotationY: prop.rotationY }),
  desk: (prop) => deskCollider(prop.x, prop.z),
  table: (prop) => deskCollider(prop.x, prop.z),
  partition: (prop) => partitionCollider(prop.x, prop.z, { runs: prop.runs }),
  cabinet: (prop) => cabinetCollider(prop.x, prop.z),
  copier: (prop) => copierCollider(prop.x, prop.z),
  plant: (prop) => roundCollider(prop.x, prop.z),
  cooler: (prop) => roundCollider(prop.x, prop.z),
});

/**
 * A wall is tall when it is a far (north/west) wall of a room, so the cut-away
 * can lower it when it stands between the camera and a contestant.
 */
function isTallWall(wall, floorMap) {
  const hasFloorSouth = floorMap.has(tileKey(wall.x, wall.z + 1));
  const hasFloorEast = floorMap.has(tileKey(wall.x + 1, wall.z));
  const hasFloorNorth = floorMap.has(tileKey(wall.x, wall.z - 1));
  const hasFloorWest = floorMap.has(tileKey(wall.x - 1, wall.z));
  return (hasFloorSouth || hasFloorEast) && !(hasFloorNorth || hasFloorWest);
}

/** The { x, z } where one wakes by the cot of a safe room. */
export function wakeSpot(plans, roomId) {
  return { ...plans.get(roomId).stations.find(({ kind }) => kind === 'cot').wake };
}

/** The rooms a wall tile touches, corners included; none if it touches a corridor. */
function roomsRoundWall(wall, floorMap) {
  const ids = new Set();
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const tile = floorMap.get(tileKey(wall.x + dx, wall.z + dz));
      if (tile?.type === 'corridor') return [];
      if (tile) ids.add(tile.id);
    }
  }
  return [...ids];
}

/**
 * The walls of a world as few long boxes: every box is asked after on every step, and there are a
 * great many tiles of wood and water. Each runs as far east as it goes, or south if that is further.
 */
function wallBoxes(walls) {
  const left = new Map(walls.map((wall) => [tileKey(wall.x, wall.z), wall]));
  const boxes = [];
  for (const wall of walls) {
    if (!left.has(tileKey(wall.x, wall.z))) continue;
    const same = (other) => other && other.low === wall.low && other.tall === wall.tall;
    let [width, depth] = [1, 1];
    while (same(left.get(tileKey(wall.x + width, wall.z)))) width += 1;
    while (same(left.get(tileKey(wall.x, wall.z + depth)))) depth += 1;
    if (width >= depth) depth = 1;
    else width = 1;
    for (let i = 0; i < width * depth; i += 1) left.delete(tileKey(wall.x + (depth === 1 ? i : 0), wall.z + (depth === 1 ? 0 : i)));
    boxes.push({
      type: 'box',
      x: wall.x + width / 2,
      z: wall.z + depth / 2,
      halfX: width / 2,
      halfZ: depth / 2,
      ...(wall.low ? { tag: 'low', stops: ['monster', 'contestant'] } : { tag: wall.tall ? 'wall-tall' : 'wall-low' }),
    });
  }
  return boxes;
}

export function layoutFloor(dungeon) {
  const plans = new Map();
  const colliders = dungeon.world ? wallBoxes(dungeon.walls) : [];
  const walls = [];
  const tallWalls = [];

  for (const wall of dungeon.world ? dungeon.walls : []) {
    const placed = { x: wall.x, z: wall.z, roomId: wall.roomId, rooms: wall.roomId === null ? [] : [wall.roomId] };
    walls.push(placed);
    if (wall.tall) tallWalls.push(placed);
  }
  for (const wall of dungeon.world ? [] : dungeon.walls) {
    const tall = isTallWall(wall, dungeon.floorMap);
    // `rooms` is empty beside a corridor. `roomId` is the one room it belongs to, or null.
    const rooms = roomsRoundWall(wall, dungeon.floorMap);
    const placed = { x: wall.x, z: wall.z, roomId: rooms.length === 1 ? rooms[0] : null, rooms };
    walls.push(placed);
    if (tall) tallWalls.push(placed);
    colliders.push({
      type: 'box',
      x: wall.x + 0.5,
      z: wall.z + 0.5,
      halfX: 0.5,
      halfZ: 0.5,
      tag: tall ? 'wall-tall' : 'wall-low',
    });
  }

  const addProp = (prop) => {
    const collider = prop.solid ? pieceCollider : PROP_COLLIDERS[prop.type];
    if (collider) colliders.push(collider(prop));
  };
  for (const room of dungeon.rooms) {
    const plan = dungeon.plans?.get(room.id) ?? planRoom(room, dungeon);
    plans.set(room.id, plan);
    for (const spot of plan.torchSpots) colliders.push(brazierCollider(spot.x, spot.z));
    plan.props.forEach(addProp);
    for (const { x, z, facing, size = STATION_SIZE } of plan.stations) {
      colliders.push(stationCollider(x, z, { ...size, facing: size.width === size.depth ? 0 : facing }));
    }
  }

  for (const prop of dungeon.props ?? []) addProp(prop);
  dungeon.halls?.props.forEach(addProp);

  for (const { kind, x, z, girth } of dungeon.speakers ?? []) {
    if (kind === 'person') colliders.push(roundCollider(x, z, { radius: girth }));
  }

  // Guarantee at least one swinging blade and one spike plate on every generated floor.
  const allTrapSlots = [...plans.values()].flatMap((plan) => plan.trapSlots);
  if (!dungeon.drawn && allTrapSlots.length > 0) {
    if (!allTrapSlots.some((slot) => slot.type === 'blade')) allTrapSlots[0].type = 'blade';
    if (!allTrapSlots.some((slot) => slot.type === 'spikes')) allTrapSlots[allTrapSlots.length - 1].type = 'spikes';
  }

  return {
    plans,
    colliders,
    walls,
    tallWalls,
    bounds: { ...dungeon.bounds },
    // A floor starts at the cot of its first room, and a chamber just inside the way in.
    start: dungeon.entry ? { ...dungeon.entry } : wakeSpot(plans, dungeon.startRoomId),
  };
}

export function layoutFixtureRoom() {
  const { width, depth, pillars, cell, braziers, crates, barrels } = TEST_ROOM;
  const colliders = [
    ...pillars.map(([x, z]) => pillarCollider(x, z)),
    cellCollider(cell.x, cell.z, cell),
    ...braziers.map((brazier) => brazierCollider(brazier.x, brazier.z)),
    ...crates.map((crate) => crateCollider(crate.x, crate.z, crate)),
    ...barrels.map((barrel) => barrelCollider(barrel.x, barrel.z, barrel)),
  ];

  return {
    colliders,
    bounds: { minX: -width / 2, maxX: width / 2, minZ: -depth / 2, maxZ: depth / 2 },
    start: { x: 0, z: 0 },
  };
}
