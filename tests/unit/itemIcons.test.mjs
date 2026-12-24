import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR, ITEMS } from '../../src/game/content/index.js';
import { ITEM_SHAPES, lookOf } from '../../src/render/itemIcons.js';
import { ICON_PALETTE, ICON_SIZE } from '../../src/render/skillIcons.js';

test('every shape is a full grid of known colours', () => {
  for (const [name, rows] of Object.entries(ITEM_SHAPES)) {
    assert.equal(rows.length, ICON_SIZE, name);
    for (const row of rows) {
      assert.equal(row.length, ICON_SIZE, `${name}: ${row}`);
      for (const letter of row) assert.ok(letter === '.' || 'ABC'.includes(letter) || ICON_PALETTE[letter], `${name}: ${letter}`);
    }
  }
});

test('every item and piece of gear has a picture, and a potion is not a box', () => {
  for (const id of [...Object.keys(ITEMS), ...Object.keys(GEAR)]) {
    const { shape, color } = lookOf(id);
    assert.ok(ITEM_SHAPES[shape], id);
    assert.match(color, /^#[0-9a-f]{6}$/i, id);
  }
  assert.equal(lookOf('healing_potion').shape, 'bottle');
  assert.equal(lookOf('starter_club').shape, 'heavy');
});
