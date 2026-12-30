import test from 'node:test';
import assert from 'node:assert/strict';
import { CONVERTED_KINDS, convertEffects } from '../../src/game/content/convert.js';

const one = (effect) => convertEffects([effect])[0];

test('a status lasts its turns in seconds, times its chance', () => {
  assert.deepEqual(one({ kind: 'status', status: 'bleeding', turns: 2, chance: 0.35, on: 'target' }),
    { kind: 'status', id: 'bleeding', seconds: 2.1, to: 'target' });
});

test('a gauge becomes haste, a slow or a recovery', () => {
  assert.deepEqual(one({ kind: 'gauge', amount: 0.25, on: 'self' }), { kind: 'hasten', seconds: 1.25, to: 'self' });
  assert.deepEqual(one({ kind: 'gauge', amount: 0.5, on: 'target' }), { kind: 'hasten', seconds: 2.5, to: 'target' });
  assert.deepEqual(one({ kind: 'gauge', amount: -0.35, on: 'target' }), { kind: 'slow', seconds: 3.5, to: 'target' });
  assert.deepEqual(one({ kind: 'gauge', amount: -0.4, on: 'self' }), { kind: 'recovery', seconds: 0.4 });
});

test('damage, heals, cleanses, strips and revives keep what they carry', () => {
  const damage = { kind: 'damage', type: 'sharp', power: 1.3, stat: 'brawn' };
  assert.deepEqual(one(damage), damage);
  assert.deepEqual(one({ kind: 'heal', power: 1.2 }), { kind: 'heal', power: 1.2, stat: 'smarts', seconds: 0 });
  assert.equal(one({ kind: 'heal', power: 1, stat: 'charm' }).stat, 'charm');
  assert.deepEqual(one({ kind: 'cleanse' }), { kind: 'cleanse', to: 'target' });
  assert.deepEqual(one({ kind: 'cleanse', on: 'self' }), { kind: 'cleanse', to: 'self' });
  assert.deepEqual(one({ kind: 'strip' }), { kind: 'strip', to: 'target' });
  assert.deepEqual(one({ kind: 'revive', hpPct: 0.4 }), { kind: 'revive', share: 0.4 });
});

test('a fixed amount, a restore and an escape convert too', () => {
  assert.deepEqual(one({ kind: 'damage', type: 'toxic', amount: 24 }), { kind: 'damage', type: 'toxic', amount: 24 });
  assert.deepEqual(one({ kind: 'restore', hp: 30 }), { kind: 'restore', hp: 30, mp: 0, sp: 0 });
  assert.deepEqual(one({ kind: 'restore', mp: 15, sp: 15 }), { kind: 'restore', hp: 0, mp: 15, sp: 15 });
  assert.deepEqual(one({ kind: 'escape' }), { kind: 'escape' });
});

test('every converted kind converts, in the order given', () => {
  assert.deepEqual(CONVERTED_KINDS, ['damage', 'status', 'heal', 'gauge', 'cleanse', 'strip', 'revive', 'row', 'steal', 'restore', 'escape']);
  assert.deepEqual(convertEffects([{ kind: 'strip' }, { kind: 'cleanse' }]).map((effect) => effect.kind), ['strip', 'cleanse']);
});

test('a kind or a field it does not know is refused', () => {
  for (const kind of ['duplicate', 'constructor']) assert.throws(() => one({ kind }), new RegExp(kind));
  assert.throws(() => one({ kind: 'damage', type: 'sharp', power: 1, stat: 'brawn', luck: 0.2 }), /luck/);
  assert.throws(() => one({ kind: 'strip', on: 'target' }), /on/);
});
