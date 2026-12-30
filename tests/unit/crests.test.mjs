import test from 'node:test';
import assert from 'node:assert/strict';

import { CRESTS, cssColor, drawCrest, drawParcel } from '../../src/render/crests.js';

function paper() {
  const cells = [];
  return { cells, fillStyle: '', fillRect(x, y, w, h) { cells.push([x, y, w, h, this.fillStyle]); } };
}
const inside = ({ cells }, size) => cells.every(([x, y, w, h, color]) => (
  x >= 0 && y >= 0 && x + w <= size && y + h <= size && /^#[0-9a-f]{6}$/.test(color)));

test('there is a crest for each a sponsor may have, and each is a whole picture', () => {
  assert.deepEqual([...CRESTS].sort(), ['blade', 'bolt', 'cannon', 'coin', 'crate', 'flask', 'ring', 'skull']);
  for (const crest of CRESTS) {
    const ctx = paper();
    drawCrest(ctx, { crest, colors: { main: 0x3f9a4c, trim: 0xffd96a } }, 3);
    assert.ok(ctx.cells.length > 40, crest);
    assert.ok(inside(ctx, 48), crest);
  }
});

test('a Parcel is drawn shut and open, whatever its tier', () => {
  for (const tier of ['crumpled', 'standard', 'priority', 'express', 'certified', 'notarized', 'unheard of']) {
    const [shut, open] = [false, true].map((isOpen) => {
      const ctx = paper();
      drawParcel(ctx, tier, 2, { open: isOpen });
      assert.ok(inside(ctx, 32), tier);
      return ctx.cells;
    });
    assert.notDeepEqual(shut, open);
  }
});

test('a colour is six digits, however small the number', () => {
  assert.equal(cssColor(0x00000a), '#00000a');
  assert.equal(cssColor('#abcdef'), '#abcdef');
});
