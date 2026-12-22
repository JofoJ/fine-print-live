import test from 'node:test';
import assert from 'node:assert/strict';

import { generateDungeon } from '../../src/world/dungeon.js';
import { planRoom, summarizePlan, TEMPLATE_CONFIG } from '../../src/world/templates.js';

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

test('room templates assign start, cells, key, stair, and combat exactly once', () => {
  for (let i = 0; i < 40; i += 1) {
    const dungeon = generateDungeon({ seed: `templates-${i}`, depth: 1 });
    const templates = dungeon.rooms.map((room) => room.template);
    assert.equal(templates.filter((name) => name === 'start').length, 1);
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
    const dungeon = generateDungeon({ seed: `plans-${i}`, depth: 1 });
    for (const room of dungeon.rooms) {
      const plan = planRoom(room, dungeon);
      seenTemplates.add(room.template);
      const doors = dungeon.doors.filter((door) => door.roomId === room.id);
      const doorDistance = (x, z) => Math.min(...doors.map((door) => Math.hypot(x - door.x, z - door.z)));

      assert.ok(plan.torchSpots.length >= 2 && plan.torchSpots.length <= 4, `${room.template}: ${plan.torchSpots.length} torches`);
      assert.ok(plan.spawnSlots.length >= 4, `${room.template}: only ${plan.spawnSlots.length} spawn slots`);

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
        assert.ok(plan.stairsSlot && plan.shrineSlot);
        assert.ok(Math.hypot(plan.stairsSlot.x - plan.shrineSlot.x, plan.stairsSlot.z - plan.shrineSlot.z) > 2);
        assert.ok(doorDistance(plan.stairsSlot.x, plan.stairsSlot.z) > 1.5);
      }
      if (room.template === 'key') {
        assert.deepEqual(plan.keySlot, { x: room.cx, z: room.cz });
      }

      const summary = summarizePlan(plan);
      assert.equal(summary.torches, plan.torchSpots.length);
      assert.equal(summary.spawnSlots, plan.spawnSlots.length);
      assert.equal(summary.hasStairs, room.template === 'stair');
      assert.equal(summary.hasShrine, room.template === 'stair');
    }
  }
  assert.deepEqual([...seenTemplates].sort(), ['cells', 'combat', 'key', 'stair', 'start']);
});

test('plans are deterministic for the same dungeon seed', () => {
  const a = generateDungeon({ seed: 'plan-repeat', depth: 1 });
  const b = generateDungeon({ seed: 'plan-repeat', depth: 1 });
  for (const room of a.rooms) {
    const planA = planRoom(room, a);
    const planB = planRoom(b.rooms[room.id], b);
    assert.deepEqual(planA, planB);
  }
});
