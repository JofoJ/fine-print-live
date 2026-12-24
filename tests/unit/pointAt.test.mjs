// Pointing at a body aims at it, wherever the floor behind it is.

import test from 'node:test';
import assert from 'node:assert/strict';

import { bodyUnder } from '../../src/render/pointAt.js';

const BOSS = { kind: 'ringmaster', boss: true, bossScale: 1.65, radius: 0.55, x: 2, z: 2 };
const SMALL = { kind: 'intern', radius: 0.35, x: 0, z: 0 };
/** The line of sight that passes through a point so far up, from a camera south-east of it. */
const through = ({ x, z }, up) => ({ x: x - 0.8 * up, z: z - 0.8 * up, liftX: 0.8, liftZ: 0.8 });

test('a line through a boss at any height is on the boss, and one beside it or over it is on the floor', () => {
  for (const up of [0, 0.6, 1.5, 2.6]) assert.equal(bodyUnder(through(BOSS, up), [SMALL, BOSS]), BOSS, String(up));
  assert.equal(bodyUnder(through({ x: 3.2, z: 1 }, 0.6), [SMALL, BOSS]), null);
  assert.equal(bodyUnder(through(BOSS, 5), [BOSS]), null);
  assert.equal(bodyUnder(through(SMALL, 0.6), []), null);
});

test('of two bodies on the line it is the one in front', () => {
  const behind = { ...SMALL, x: 1, z: 1 };
  assert.equal(bodyUnder(through(BOSS, 1.25), [behind, BOSS]), BOSS);
  assert.equal(bodyUnder(through(BOSS, 1.25), [behind]), behind);
});
