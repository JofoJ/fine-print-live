import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionWorld } from '../../src/world/collision.js';
import { generateDungeon } from '../../src/world/dungeon.js';
import { layoutFixtureRoom, layoutFloor, TEST_ROOM } from '../../src/world/floorLayout.js';

// Collider counts on record: a change here means the floor of a seed has changed.
const RECORDED_FLOOR_COUNT = 313;
const RECORDED_FIXTURE_COUNT = 11;

const dungeon = generateDungeon({ seed: 'layout-a' });
const layout = layoutFloor(dungeon);

test('layout is the same for the same seed', () => {
  const a = layoutFloor(generateDungeon({ seed: 'layout-a' }));
  const b = layoutFloor(generateDungeon({ seed: 'layout-a' }));
  assert.deepEqual(a.colliders, b.colliders);
  assert.equal(a.colliders.length, RECORDED_FLOOR_COUNT);
});

test('every wall tile has a box collider', () => {
  const walls = layout.colliders.filter((c) => c.tag === 'wall-tall' || c.tag === 'wall-low');
  assert.equal(walls.length, dungeon.walls.length);
  assert.equal(walls.filter((c) => c.tag === 'wall-tall').length, layout.tallWalls.length);
});

test('the start is free and the floor has both trap kinds', () => {
  const world = new CollisionWorld();
  world.setBounds(layout.bounds);
  world.addMany(layout.colliders);
  assert.equal(world.isFree(layout.start.x, layout.start.z, 0.26), true);
  const kinds = [...layout.plans.values()].flatMap((p) => p.trapSlots.map((s) => s.type));
  assert.ok(kinds.includes('blade') && kinds.includes('spikes'));
});

test('the fixture room matches what the renderer built', () => {
  const fixture = layoutFixtureRoom();
  assert.equal(fixture.colliders.length, RECORDED_FIXTURE_COUNT);
  const world = new CollisionWorld();
  world.setBounds(fixture.bounds);
  world.addMany(fixture.colliders);
  const [x, z] = TEST_ROOM.pillars[0];
  assert.equal(world.isFree(x, z, 0.26), false);
  assert.equal(world.isFree(fixture.start.x, fixture.start.z, 0.26), true);
});
