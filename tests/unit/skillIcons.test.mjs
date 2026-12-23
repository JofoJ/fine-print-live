import test from 'node:test';
import assert from 'node:assert/strict';

import { SKILLS } from '../../src/game/skills.js';
import {
  ICON_PALETTE,
  ICON_SIZE,
  SKILL_ICONS,
  drawSkillIcon,
  iconFor,
  wipeCovers,
} from '../../src/render/skillIcons.js';

test('every skill has an icon', () => {
  assert.deepEqual(Object.keys(SKILLS).filter((id) => !iconFor(id)), []);
});

test('an icon is 16 rows of 16 known characters', () => {
  for (const [id, { back, rows }] of Object.entries(SKILL_ICONS)) {
    assert.match(back, /^#[0-9a-f]{6}$/, id);
    assert.equal(rows.length, ICON_SIZE, id);
    for (const row of rows) {
      assert.equal(row.length, ICON_SIZE, `${id}: "${row}"`);
      for (const char of row) assert.ok(char === '.' || char in ICON_PALETTE, `${id}: "${char}"`);
    }
  }
});

test('no two icons are the same picture', () => {
  const seen = new Set(Object.values(SKILL_ICONS).map(({ rows }) => rows.join('')));
  assert.equal(seen.size, Object.keys(SKILL_ICONS).length);
});

test('an unknown skill has no icon', () => {
  assert.equal(iconFor('no-such-skill'), null);
  assert.equal(iconFor('toString'), null);
  assert.equal(iconFor(null), null);
});

test('the wipe clears clockwise from the top', () => {
  assert.equal(wipeCovers(8, 0, 0), false); // ready: nothing is covered
  assert.equal(wipeCovers(8, 0, 1), true); // just cast: everything is
  assert.equal(wipeCovers(12, 4, 0.5), false); // half way: the right half is clear
  assert.equal(wipeCovers(3, 4, 0.5), true); // and the left half is not
});

test('an icon draws its back and its cells inside its square', () => {
  const rects = [];
  const ctx = {
    fillStyle: null,
    fillRect(x, y, w, h) { rects.push({ x, y, w, h, color: this.fillStyle }); },
  };
  assert.equal(drawSkillIcon(ctx, 'pointy-end', 10, 20, 3), true);
  assert.deepEqual(rects[0], { x: 10, y: 20, w: 48, h: 48, color: SKILL_ICONS['pointy-end'].back });
  for (const { x, y, w, h } of rects) {
    assert.ok(x >= 10 && y >= 20 && x + w <= 58 && y + h <= 68);
  }
});

test('a grey icon has no colour in it', () => {
  const colors = new Set();
  const ctx = {
    set fillStyle(value) { colors.add(value); },
    fillRect() {},
  };
  drawSkillIcon(ctx, 'budget-fireball', 0, 0, 1, { grey: true });
  for (const color of colors) {
    const [, r, g, b] = /^#(..)(..)(..)$/.exec(color);
    assert.ok(r === g && g === b, color);
  }
});

test('drawing an unknown skill draws nothing', () => {
  const ctx = { fillRect() { throw new Error('drew'); } };
  assert.equal(drawSkillIcon(ctx, 'no-such-skill', 0, 0, 3), false);
});
