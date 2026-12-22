// Room templates and deterministic prop/slot planning. Pure data: the
// renderer turns plans into geometry and colliders; later tasks use the slots
// for doors, chests, traps, shrines, stairs, key guardians, and enemy spawns.

import { RNG, deriveSeed } from '../core/rng.js';

export const TEMPLATE_CONFIG = Object.freeze({
  start: {
    name: 'start',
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

  // ---- Stairs and shrine (exit room) -------------------------------------
  let stairsSlot = null;
  let shrineSlot = null;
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
    shrineSlot = corners
      .slice(1)
      .find((spot) => Math.hypot(spot.x - stairsSlot.x, spot.z - stairsSlot.z) > 2.6
        && centerDistance(spot.x, spot.z) > 2.2
        && doorDistance(spot.x, spot.z) > 1.8)
      ?? corners[1];
    shrineSlot = { ...shrineSlot };
    occupy(shrineSlot.x, shrineSlot.z, 0.85, 'shrine');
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
    addProp(type, spot.x, spot.z, {
      size,
      rotation: rng.float(-0.35, 0.35),
    });
    occupy(spot.x, spot.z, radius, type);
    containersPlaced += 1;
  }

  // ---- Free-spot helper for decorative props and gameplay slots -----------
  const findSpotUsing = (rngSource, radius, options = {}) => {
    const {
      doorClear = 1.4,
      centerClear = 1.4,
      allowCenter = false,
      step = 1.0,
      inset = radius + 0.65,
      extra = PROP_CLEARANCE,
    } = options;
    const spots = gridSpots(room, rngSource, { inset, step });
    for (const spot of spots) {
      if (canPlace(spot.x, spot.z, radius, {
        doorClear, centerClear, allowCenter, extra, margin: INSIDE_MARGIN,
      })) return spot;
    }
    return null;
  };
  const findSpot = (radius, options = {}) => findSpotUsing(rng, radius, options);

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
        color: dungeon.theme.coldTint ?? 0x3f7dff,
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
  // crowded by pillars, cells, or braziers.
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
  collectSpawns({ step: 1.35, inset: 1.35, doorClear: 2.0, extra: 0.45 });
  if (spawnSlots.length < 4) collectSpawns({ step: 1.1, inset: 1.1, doorClear: 1.4, extra: 0.15 });

  // ---- Theme dressing: extra props and themed accents ----------------------
  // Uses its own PRNG so the base template/slot layout stays deterministic and
  // unchanged for existing seeds.
  const theme = dungeon.theme;
  const themeAccents = [];
  const themeDressing = theme.dressing ?? {};
  const dressingKeys = ['puddles', 'grates', 'bones', 'bonePiles', 'cobwebs', 'forgeBeds', 'rubble'];
  const hasDressing = theme.id !== 'oldHalls' && dressingKeys.some((key) => {
    const range = themeDressing[key];
    return Array.isArray(range) ? range[1] > 0 : (range ?? 0) > 0;
  });

  if (hasDressing) {
    const dressRng = new RNG(deriveSeed(dungeon.seed, 'theme-dressing', dungeon.depth, room.id));
    const countFor = (range) => {
      if (Array.isArray(range)) return range[1] > 0 ? dressRng.int(range[0], range[1]) : 0;
      return Math.max(0, range ?? 0);
    };
    const placeThemeProp = (type, radius, options = {}, extra = {}) => {
      const spot = findSpotUsing(dressRng, radius, {
        doorClear: 1.35,
        centerClear: 1.1,
        step: 1.05,
        extra: 0.12,
        ...options,
      });
      if (!spot) return null;
      addProp(type, spot.x, spot.z, { ...extra });
      occupy(spot.x, spot.z, radius, type);
      return spot;
    };

    const forgeBeds = [];
    for (let i = 0; i < countFor(themeDressing.forgeBeds); i += 1) {
      const spot = placeThemeProp('forgeBed', 0.58, { step: 1.05, centerClear: 1.5 }, {
        size: dressRng.float(0.88, 1.05),
        rotation: dressRng.float(0, Math.PI * 2),
      });
      if (spot) forgeBeds.push(spot);
    }

    // Every room without a base cold rune gets one themed accent so each room
    // carries its theme's light signature. Forge rooms reuse a coal bed when
    // one fits; other themes search with a couple of relaxed passes.
    if (!coldAccent) {
      const kind = theme.coldKind === 'moon' ? 'moon' : theme.coldKind === 'forge' ? 'forge' : 'rune';
      let spot = null;
      if (kind === 'forge' && forgeBeds.length > 0) {
        spot = forgeBeds[0];
      } else {
        const stages = [
          {
            radius: kind === 'moon' ? 1.0 : 0.65,
            doorClear: 1.6,
            centerClear: kind === 'moon' ? 1.2 : 1.7,
            step: 1.1,
            extra: 0.1,
          },
          { radius: kind === 'moon' ? 0.7 : 0.5, doorClear: 1.2, centerClear: 0.9, step: 1.0, extra: 0.05 },
        ];
        for (const { radius, ...options } of stages) {
          spot = findSpotUsing(dressRng, radius, options);
          if (spot) break;
        }
      }
      if (spot) {
        themeAccents.push({
          kind,
          x: spot.x,
          z: spot.z,
          color: theme.coldTint,
          intensity: kind === 'moon' ? 7.4 : kind === 'forge' ? 7.0 : 7.2,
          distance: kind === 'moon' ? 6.2 : 5.5,
          y: kind === 'moon' ? 1.2 : kind === 'forge' ? 0.42 : 0.55,
        });
        occupy(spot.x, spot.z, 0.7, 'theme-accent');
      }
    }

    for (let i = 0; i < countFor(themeDressing.puddles); i += 1) {
      placeThemeProp('puddle', 0.85, { step: 1.15, extra: 0.06 }, {
        radius: dressRng.float(1.0, 1.25),
        scaleX: dressRng.float(1.25, 1.5),
        scaleZ: dressRng.float(0.8, 1.0),
        rotation: dressRng.float(0, Math.PI * 2),
      });
    }
    for (let i = 0; i < countFor(themeDressing.grates); i += 1) {
      placeThemeProp('grate', 0.55, { step: 1.0 }, {
        size: dressRng.float(0.85, 1.05),
        rotation: dressRng.float(0, Math.PI * 2),
      });
    }
    for (let i = 0; i < countFor(themeDressing.bones); i += 1) {
      placeThemeProp('bones', 0.5, { step: 1.0 }, {
        rotationY: dressRng.float(0, Math.PI * 2),
      });
    }
    for (let i = 0; i < countFor(themeDressing.bonePiles); i += 1) {
      placeThemeProp('bonePile', 0.62, { step: 1.05, centerClear: 1.4 }, {
        rotationY: dressRng.float(0, Math.PI * 2),
      });
    }
    for (let i = 0; i < countFor(themeDressing.rubble); i += 1) {
      placeThemeProp('rubble', 0.55, { step: 1.0 }, {
        count: dressRng.int(5, 8),
        radius: dressRng.float(0.5, 0.7),
      });
    }

    // Extra cobwebs cling to the east/west walls.
    const extraWebs = countFor(themeDressing.cobwebs);
    for (let i = 0; i < extraWebs; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const wx = side < 0 ? room.x + 0.06 : room.x + room.width - 0.06;
      const wz = room.z + 1.2 + (i % 2) * Math.max(0, room.depth - 2.4);
      addProp('cobweb', wx, wz, {
        y: 1.58,
        size: dressRng.float(1.2, 1.55),
        rotationY: side < 0 ? Math.PI / 2 : -Math.PI / 2,
      });
    }
  }

  return {
    roomId: room.id,
    template: room.template,
    torchSpots,
    coldAccent,
    themeAccents,
    props,
    spawnSlots,
    chestSlots,
    trapSlots,
    shrineSlot,
    stairsSlot,
    keySlot,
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
    themeAccents: plan.themeAccents?.length ?? 0,
    props: counts,
    spawnSlots: plan.spawnSlots.length,
    chestSlots: plan.chestSlots.length,
    trapSlots: plan.trapSlots.length,
    hasShrine: Boolean(plan.shrineSlot),
    hasStairs: Boolean(plan.stairsSlot),
    hasKeySlot: Boolean(plan.keySlot),
  };
}
