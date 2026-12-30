import test from 'node:test';
import assert from 'node:assert/strict';

import { CollisionWorld } from '../../src/world/collision.js';
import { floorAtWorld, generateDungeon } from '../../src/world/dungeon.js';
import { layoutFloor } from '../../src/world/floorLayout.js';
import { NavGrid } from '../../src/world/navigation.js';
import { stationCollider } from '../../src/world/propColliders.js';
import { planRoom, STATION_SIZE, summarizePlan, TEMPLATE_CONFIG } from '../../src/world/templates.js';

function propRadius(prop) {
  switch (prop.type) {
    case 'pillar': return 0.68;
    case 'cell': return prop.width / 2 + 0.25;
    case 'crate': return 0.55 * (prop.size ?? 1) + 0.08;
    case 'barrel': return 0.46 * (prop.size ?? 1);
    case 'puddle': return 0.75;
    case 'bones': return 0.45;
    case 'rubble': return 0.5;
    default: return 0;
  }
}

test('room templates assign safe, cells, key, stair, and combat exactly once', () => {
  for (let i = 0; i < 40; i += 1) {
    const dungeon = generateDungeon({ seed: `templates-${i}` });
    const templates = dungeon.rooms.map((room) => room.template);
    assert.equal(templates.filter((name) => name === 'safe').length, 2);
    assert.equal(templates.filter((name) => name === 'key').length, 1);
    assert.equal(templates.filter((name) => name === 'stair').length, 1);
    assert.equal(templates.filter((name) => name === 'cells').length, 1);
    assert.ok(templates.every((name) => name in TEMPLATE_CONFIG));
    assert.equal(dungeon.rooms.find((room) => room.role === 'exit').template, 'stair');
    assert.equal(dungeon.rooms.find((room) => room.role === 'key').template, 'key');
  }
});

test('plans keep 2-4 lit torches, 4+ spawn slots, and clear doorways across 100 floors', () => {
  const seenTemplates = new Set();
  for (let i = 0; i < 100; i += 1) {
    const dungeon = generateDungeon({ seed: `plans-${i}` });
    for (const room of dungeon.rooms) {
      const plan = planRoom(room, dungeon);
      seenTemplates.add(room.template);
      const doors = dungeon.doors.filter((door) => door.roomId === room.id);
      const doorDistance = (x, z) => Math.min(...doors.map((door) => Math.hypot(x - door.x, z - door.z)));

      assert.ok(plan.torchSpots.length >= 2 && plan.torchSpots.length <= 4, `${room.template}: ${plan.torchSpots.length} torches`);
      if (room.template !== 'safe') {
        assert.ok(plan.spawnSlots.length >= 4, `${room.template}: only ${plan.spawnSlots.length} spawn slots`);
        assert.deepEqual(plan.stations, []);
      }

      for (const torch of plan.torchSpots) {
        assert.ok(torch.x > room.x && torch.x < room.x + room.width);
        assert.ok(torch.z > room.z && torch.z < room.z + room.depth);
        // Brazier colliders never sit in a corridor mouth.
        assert.ok(doorDistance(torch.x, torch.z) > 1.8, `torch near door in ${room.template}`);
      }

      for (const prop of plan.props) {
        assert.ok(prop.x >= room.x && prop.x <= room.x + room.width, `${prop.type} outside room x`);
        assert.ok(prop.z >= room.z && prop.z <= room.z + room.depth, `${prop.type} outside room z`);
        if (['pillar', 'crate', 'barrel'].includes(prop.type)) {
          assert.ok(doorDistance(prop.x, prop.z) > propRadius(prop) + 1.4, `${prop.type} blocks a doorway`);
        }
        if (prop.type === 'cell') {
          assert.ok(doorDistance(prop.x, prop.z) >= prop.width / 2 + 1.8, 'cell blocks a doorway');
        }
      }

      const colliders = plan.props
        .filter((prop) => propRadius(prop) > 0)
        .map((prop) => ({ x: prop.x, z: prop.z, radius: propRadius(prop), type: prop.type }));
      for (const torch of plan.torchSpots) colliders.push({ x: torch.x, z: torch.z, radius: 0.55, type: 'torch' });

      for (const spawn of plan.spawnSlots) {
        assert.ok(spawn.x > room.x + 0.7 && spawn.x < room.x + room.width - 0.7);
        assert.ok(spawn.z > room.z + 0.7 && spawn.z < room.z + room.depth - 0.7);
        assert.ok(doorDistance(spawn.x, spawn.z) > 1.2, 'spawn slot sits in a doorway');
        for (const collider of colliders) {
          const gap = Math.hypot(spawn.x - collider.x, spawn.z - collider.z) - collider.radius - 0.38;
          assert.ok(gap > 0.05, `spawn slot overlaps ${collider.type} in ${room.template}`);
        }
      }

      if (room.template === 'stair') {
        assert.ok(plan.stairsSlot);
        assert.ok(doorDistance(plan.stairsSlot.x, plan.stairsSlot.z) > 1.5);
      }
      if (room.template === 'key') {
        assert.deepEqual(plan.keySlot, { x: room.cx, z: room.cz });
      }

      const summary = summarizePlan(plan);
      assert.equal(summary.torches, plan.torchSpots.length);
      assert.equal(summary.spawnSlots, plan.spawnSlots.length);
      assert.equal(summary.hasStairs, room.template === 'stair');
    }
  }
  assert.deepEqual([...seenTemplates].sort(), ['cells', 'combat', 'key', 'safe', 'stair']);
});

test('plans are deterministic for the same dungeon seed', () => {
  const a = generateDungeon({ seed: 'plan-repeat' });
  const b = generateDungeon({ seed: 'plan-repeat' });
  for (const room of a.rooms) {
    const planA = planRoom(room, a);
    const planB = planRoom(b.rooms[room.id], b);
    assert.deepEqual(planA, planB);
  }
});

/** A nav grid as a floor builds one: nothing walkable off the floor. */
function navGridOf(dungeon, layout) {
  const collision = new CollisionWorld();
  collision.setBounds(layout.bounds);
  collision.addMany(layout.colliders);
  const navGrid = new NavGrid({ bounds: layout.bounds, cellSize: 0.5, collision, clearance: 0.32 });
  navGrid.buildFromCollision();
  for (let iz = 0; iz < navGrid.rows; iz += 1) {
    for (let ix = 0; ix < navGrid.cols; ix += 1) {
      const center = navGrid.cellToWorld(ix, iz);
      if (!floorAtWorld(dungeon, center.x, center.z)) navGrid.setBlocked(ix, iz, true);
    }
  }
  return { collision, navGrid };
}

/** Whether a collider reaches into a box. Touching an edge does not count. */
function touches(collider, box) {
  const dx = Math.abs(collider.x - box.x);
  const dz = Math.abs(collider.z - box.z);
  if (collider.type === 'circle') {
    return Math.hypot(Math.max(0, dx - box.halfX), Math.max(0, dz - box.halfZ)) < collider.radius - 1e-9;
  }
  return dx < collider.halfX + box.halfX - 1e-9 && dz < collider.halfZ + box.halfZ - 1e-9;
}

test('a safe room has four stations against its walls and a free spot to wake on', () => {
  // The `fz` floors once had a crate clipping the wake.
  const seeds = [...Array.from({ length: 200 }, (_, i) => `stations-${i}`), 'fz-255', 'fz-2287', 'fz-3942'];
  for (const seed of seeds) {
    const dungeon = generateDungeon({ seed });
    const layout = layoutFloor(dungeon);
    const { collision, navGrid } = navGridOf(dungeon, layout);
    const solid = layout.colliders.filter(({ tag }) => tag === 'station');
    assert.equal(solid.length, 8);

    for (const room of dungeon.rooms.filter(({ kind }) => kind === 'safe')) {
      const where = `${seed} room ${room.id}`;
      const plan = layout.plans.get(room.id);
      assert.deepEqual([plan.spawnSlots, plan.trapSlots, plan.chestSlots], [[], [], []], where);
      assert.deepEqual(plan.stations.map(({ kind }) => kind).sort(), ['bank', 'cot', 'locker', 'shop'], where);
      const doors = dungeon.doors.filter((door) => door.roomId === room.id);

      for (const station of plan.stations) {
        const box = solid.find((collider) => collider.x === station.x && collider.z === station.z);
        assert.equal(box?.type, 'box', `${where}: ${station.kind} is not solid`);
        // Its back is on the wall it faces away from.
        const fx = Math.round(Math.sin(station.facing));
        const fz = Math.round(Math.cos(station.facing));
        const gap = fx === 1 ? station.x - box.halfX - room.x
          : fx === -1 ? room.x + room.width - station.x - box.halfX
            : fz === 1 ? station.z - box.halfZ - room.z
              : room.z + room.depth - station.z - box.halfZ;
        assert.ok(Math.abs(gap) < 1e-9, `${where}: ${station.kind} is ${gap} from its wall`);
        for (const door of doors) {
          assert.ok(Math.hypot(station.x - door.x, station.z - door.z) >= 1.5, `${where}: ${station.kind} at a door`);
        }
        for (const other of plan.stations) {
          if (other === station) continue;
          assert.ok(Math.hypot(station.x - other.x, station.z - other.z) >= 1.5, `${where}: stations crowded`);
        }
      }

      const cot = plan.stations.find(({ kind }) => kind === 'cot');
      const { wake } = cot;
      // On the north or west wall. The camera is to the south-east, and the other two would hide it.
      assert.ok(wake.x > cot.x - 1e-9 && wake.z > cot.z - 1e-9, `${where}: the cot is on a near wall`);
      assert.ok(Math.abs(wake.x - (cot.x + Math.sin(cot.facing))) < 1e-9, where);
      assert.ok(Math.abs(wake.z - (cot.z + Math.cos(cot.facing))) < 1e-9, where);
      assert.equal(collision.isFree(wake.x, wake.z, 0.42), true, `${where}: wake is not free`);

      // Nothing solid stands in a station, or between the cot and 0.42 past its wake.
      const ahead = { x: Math.round(Math.sin(cot.facing)), z: Math.round(Math.cos(cot.facing)) };
      const way = {
        x: cot.x + ahead.x * 0.86,
        z: cot.z + ahead.z * 0.86,
        halfX: ahead.x ? 0.56 : 0.42,
        halfZ: ahead.z ? 0.56 : 0.42,
      };
      const boxes = plan.stations.map(({ x, z }) => solid.find((box) => box.x === x && box.z === z));
      for (const area of [way, ...boxes]) {
        for (const collider of layout.colliders) {
          if (collider.x !== area.x || collider.z !== area.z) {
            assert.equal(touches(collider, area), false, `${where}: something solid at ${collider.x}, ${collider.z}`);
          }
        }
      }
      assert.equal(collision.resolveCircle(wake.x, wake.z, 0.42).x, wake.x, where);
      const cell = navGrid.worldToCell(wake.x, wake.z);
      assert.equal(navGrid.isBlocked(cell.ix, cell.iz), false, where);
      for (const door of doors) {
        const inward = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] }[door.side];
        const from = { x: door.x + inward[0], z: door.z + inward[1] };
        assert.equal(navGrid.findPath(from, wake).reached, true, `${where}: wake cut off from door ${door.id}`);
      }
      if (room.id === dungeon.startRoomId) assert.deepEqual(layout.start, wake);
    }
  }
});

test('no banner or cobweb hangs over a station', () => {
  let hung = 0;
  for (let i = 0; i < 200; i += 1) {
    const dungeon = generateDungeon({ seed: `stations-${i}` });
    for (const room of dungeon.rooms.filter(({ kind }) => kind === 'safe')) {
      const { props, stations } = planRoom(room, dungeon);
      const boxes = stations.map(({ x, z, facing }) => stationCollider(x, z, { ...STATION_SIZE, facing }));
      for (const { type, x, z, width, size } of props.filter(({ type }) => type === 'banner' || type === 'cobweb')) {
        const cloth = { type: 'box', x, z, halfX: (width ?? size) / 2, halfZ: 0.05 };
        assert.ok(!boxes.some((box) => touches(cloth, box)), `floor ${i} room ${room.id}: ${type} at ${x}`);
        hung += 1;
      }
    }
  }
  assert.ok(hung > 200, `only ${hung} left hanging`);
});
