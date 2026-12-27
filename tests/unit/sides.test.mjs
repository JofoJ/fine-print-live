// Red on the floor is a warning. Nothing of a contestant's comes near it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLASSES } from '../../src/game/content/index.js';
import { SKILLS } from '../../src/game/skills.js';
import { DAMAGE_TYPES } from '../../src/game/statuses.js';
import { shotColor, skillColor, typeColor } from '../../src/render/fieldView.js';
import { DANGER, fromDanger, ours } from '../../src/render/sides.js';

const isClear = (hex) => { const off = fromDanger(hex); return off === null || off >= 27 || off <= -37; };

test('no skill, class or damage type of a contestant is drawn in the red of a warning', () => {
  assert.equal(fromDanger(DANGER), 0);
  assert.ok(!isClear('#ff3b30') && !isClear('#ff6a1f'), 'which some classes are');
  for (const id of Object.keys(SKILLS)) assert.ok(isClear(skillColor(id)), `${id}: ${skillColor(id)}`);
  for (const [id, { color }] of Object.entries(CLASSES)) if (color) assert.ok(isClear(ours(color)), `${id}: ${ours(color)}`);
  for (const type of DAMAGE_TYPES) {
    assert.ok(isClear(typeColor(type)), type);
    assert.ok(isClear(shotColor({ skillId: 'attack', effects: [{ kind: 'damage', type }] })), type);
  }
});

test('a color that is clear of it already, or hardly one at all, is left alone', () => {
  for (const hex of ['#3fb8f0', '#a3d43b', '#e08bff', '#e9eef2', '#000000', '#ffffff']) assert.equal(ours(hex), hex);
});
