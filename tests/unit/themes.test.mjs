import test from 'node:test';
import assert from 'node:assert/strict';

import { MESH_DEFINITIONS } from '../../src/render/materials.js';
import { generateDungeon } from '../../src/world/dungeon.js';
import { planRoom } from '../../src/world/templates.js';
import {
  THEMES,
  themeDecalFor,
  themeForDepth,
  themeKeyForDepth,
  themeMaterialNames,
} from '../../src/world/themes.js';

test('generated floors pick the scheduled theme and carry its palette metadata', () => {
  const expected = new Map([
    [1, 'oldHalls'],
    [2, 'oldHalls'],
    [3, 'floodedCells'],
    [5, 'floodedCells'],
    [6, 'boneCrypt'],
    [8, 'boneCrypt'],
    [9, 'emberForge'],
    [11, 'emberForge'],
    [12, 'oldHalls'],
    [15, 'floodedCells'],
  ]);
  for (const [depth, themeId] of expected) {
    assert.equal(themeKeyForDepth(depth), themeId);
    const dungeon = generateDungeon({ seed: `theme-${depth}`, depth });
    assert.equal(dungeon.theme.id, themeId);
    assert.equal(dungeon.theme.flameTint, THEMES[themeId].flameTint);
    assert.equal(dungeon.theme.coldTint, THEMES[themeId].coldTint);
    assert.equal(dungeon.theme.ambientTint, THEMES[themeId].ambientTint);
    assert.equal(dungeon.theme.ambientScale, themeForDepth(depth).ambientScale);
  }
});

test('theme decay cycles with lower ambient, more dressing, and distinct decals/materials', () => {
  const early = themeForDepth(3);
  const late = themeForDepth(15);
  assert.equal(early.id, 'floodedCells');
  assert.equal(late.id, 'floodedCells');
  assert.equal(early.cycle, 0);
  assert.equal(late.cycle, 1);
  assert.ok(late.darker > early.darker);
  assert.ok(late.colder > early.colder);
  assert.ok(late.crowded > early.crowded);
  assert.ok(late.ambientScale < early.ambientScale);
  assert.ok(late.dressing.puddles[1] > early.dressing.puddles[1]);

  const seenMaterials = new Set();
  for (const id of ['oldHalls', 'floodedCells', 'boneCrypt', 'emberForge']) {
    const names = themeMaterialNames(id);
    assert.ok(MESH_DEFINITIONS[names.wall], `${id} wall material missing`);
    assert.ok(MESH_DEFINITIONS[names.cap], `${id} cap material missing`);
    assert.ok(MESH_DEFINITIONS[names.floor], `${id} floor material missing`);
    seenMaterials.add(`${names.wall}|${names.cap}|${names.floor}`);
    assert.equal(themeDecalFor(id, 'rune').material, id === 'oldHalls'
      ? 'rune'
      : id === 'floodedCells'
        ? 'moonPool'
        : id === 'boneCrypt'
          ? 'runeCrypt'
          : 'forgePool');
  }
  assert.equal(seenMaterials.size, 4, 'each theme has its own material palette');
  assert.equal(themeDecalFor('floodedCells', 'moon').material, 'moonPool');
  assert.equal(themeDecalFor('emberForge', 'forge').material, 'forgePool');
});

test('plans add theme-specific props and accents without changing old-hall plans', () => {
  const oldDungeon = generateDungeon({ seed: 'theme-plan', depth: 1 });
  for (const room of oldDungeon.rooms) {
    const plan = planRoom(room, oldDungeon);
    assert.equal(plan.themeAccents.length, 0);
    assert.equal(plan.props.some((prop) => ['grate', 'bonePile', 'forgeBed'].includes(prop.type)), false);
  }

  const countProps = (dungeon, type) => dungeon.rooms
    .map((room) => planRoom(room, dungeon))
    .reduce((sum, plan) => sum + plan.props.filter((prop) => prop.type === type).length, 0);

  const flooded = generateDungeon({ seed: 'theme-plan', depth: 3 });
  assert.ok(countProps(flooded, 'puddle') > flooded.rooms.length);
  assert.ok(countProps(flooded, 'grate') > 0);
  for (const room of flooded.rooms) {
    const plan = planRoom(room, flooded);
    assert.ok(plan.coldAccent || plan.themeAccents.length > 0, `flooded room ${room.id} has no accent`);
    if (plan.themeAccents.length > 0) assert.equal(plan.themeAccents[0].kind, 'moon');
  }

  const crypt = generateDungeon({ seed: 'theme-plan', depth: 6 });
  assert.ok(countProps(crypt, 'bonePile') > 0);
  assert.ok(countProps(crypt, 'bones') >= crypt.rooms.length * 2);
  for (const room of crypt.rooms) {
    const plan = planRoom(room, crypt);
    assert.ok(plan.coldAccent || plan.themeAccents.length > 0, `crypt room ${room.id} has no accent`);
    if (plan.themeAccents.length > 0) assert.equal(plan.themeAccents[0].kind, 'rune');
  }

  const forge = generateDungeon({ seed: 'theme-plan', depth: 9 });
  assert.ok(countProps(forge, 'forgeBed') > 0);
  for (const room of forge.rooms) {
    const plan = planRoom(room, forge);
    assert.ok(plan.coldAccent || plan.themeAccents.length > 0, `forge room ${room.id} has no accent`);
    if (plan.themeAccents.length > 0) assert.equal(plan.themeAccents[0].kind, 'forge');
  }
});
