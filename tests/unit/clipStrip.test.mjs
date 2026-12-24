import test from 'node:test';
import assert from 'node:assert/strict';
import { clipStrip } from '../../src/render/telegraphView.js';

const strip = { kind: 'strip', x: 0, z: 0, facing: 0, length: 8, width: 1 };

test('a strip in the open is drawn whole', () => {
  assert.equal(clipStrip(strip, () => false), strip);
});

test('a strip ends at a wall', () => {
  const { z, length } = clipStrip(strip, (x, at) => at >= 5);
  assert.equal(z, 0);
  assert.ok(Math.abs(length - 5) < 0.25);
});

test('a strip that starts behind a wall is drawn from the near side of it', () => {
  const { z, length } = clipStrip(strip, (x, at) => at < 2);
  assert.ok(Math.abs(z - 2) < 0.25);
  assert.ok(Math.abs(z + length - 8) < 0.25);
});
