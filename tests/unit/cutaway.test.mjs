import test from 'node:test';
import assert from 'node:assert/strict';

import { CUTAWAY_CONFIG, wallOccludesHero } from '../../src/render/cutaway.js';

test('tall walls in front of the hero within the room-wide band are cut', () => {
  const wall = { x: 0, z: 0 };
  assert.equal(wallOccludesHero(wall, -2, -2), true);
  assert.equal(wallOccludesHero(wall, -1, -1), true);
  // Wall centre directly along the camera diagonal, but the hero is right next to it.
  assert.equal(wallOccludesHero(wall, -0.2, -0.2), true);
  // At the far forward edge the wall no longer matters.
  assert.equal(wallOccludesHero(wall, -5, -5), false);
  // Just inside the forward range.
  assert.equal(wallOccludesHero(wall, -4.8, -4.8), true);
});

test('walls behind the hero or far to the side stay tall', () => {
  const wall = { x: 0, z: 0 };
  assert.equal(wallOccludesHero(wall, 2, 2), false);
  assert.equal(wallOccludesHero(wall, 0.7, 0.7), false);
  // Forward 1.4, sideways 7.07 > focusHalfWidth 6.2.
  assert.equal(wallOccludesHero(wall, -6, 4), false);
  assert.equal(wallOccludesHero(wall, 4, -6), false);
  // Sideways 4.24 inside the band.
  assert.equal(wallOccludesHero(wall, -4, 2), true);
});

test('occlusion threshold is symmetric and respects custom config', () => {
  const wall = { x: 10, z: -3 };
  assert.equal(wallOccludesHero(wall, 8, -5), wallOccludesHero(wall, 8.0001, -5.0001));
  const custom = { ...CUTAWAY_CONFIG, focusHalfWidth: 1 };
  assert.equal(wallOccludesHero(wall, 8, -5), true);
  assert.equal(wallOccludesHero(wall, 6, -1), true);
  assert.equal(wallOccludesHero(wall, 6, -1, custom), false);
  const tightForward = { ...CUTAWAY_CONFIG, forwardMax: 1 };
  assert.equal(wallOccludesHero({ x: 0, z: 0 }, -2, -2), true);
  assert.equal(wallOccludesHero({ x: 0, z: 0 }, -2, -2, tightForward), false);
});
