import test from 'node:test';
import assert from 'node:assert/strict';

import { SKILL_SLOTS, createIntent } from '../../src/core/intent.js';
import { EMPTY_FRAME, isFrame, packInput, packIntent, readHash, readInput, unpackIntent } from '../../src/net/wire.js';

/** An Intent as it comes out at the other end. */
const sent = (intent) => unpackIntent(packIntent(intent), createIntent());

test('every field of an Intent is carried', () => {
  const full = createIntent();
  for (const [name, value] of Object.entries(full)) {
    if (value === false) full[name] = true;
  }
  Object.assign(full, { moveX: -1, aimX: 12.5, aimZ: -7.25, command: { type: 'setLoadout', slots: ['a', null] } });
  full.skillPressed = Array(SKILL_SLOTS).fill(true);
  assert.deepEqual(sent(full), full);
  const untried = Object.entries(createIntent()).filter(([name, value]) => name !== 'moveZ' && full[name] === value);
  assert.deepEqual(untried, [], 'a new field of the Intent goes in wire.js, and is tried here');
  assert.deepEqual(sent(createIntent()), createIntent());
  assert.equal(packIntent(createIntent()), EMPTY_FRAME);
});

test('what was rounded once does not change when it is rounded again', () => {
  for (let i = 0; i < 500; i += 1) {
    const angle = i * 0.7;
    const once = sent({
      ...createIntent(), moveX: Math.cos(angle) * 0.9, moveZ: Math.sin(angle), aimX: i * 0.137 - 30, aimZ: -i * 0.071, hasAim: true,
    });
    assert.ok(Math.hypot(once.moveX, once.moveZ) <= 1 + 1e-12);
    assert.deepEqual(sent(once), once);
  }
});

test('nothing that is not a frame is read as one', () => {
  for (const text of ['', '1,2,3', '200,0,0,0,0', '0,0,0,0,0,', '0,0,0,0,0,{}', '0,0,0,0,0,{"type":1}', '0,0,0,0,0,[1]',
    '0,0,0,0,0,{"type":"a","__proto__":{}}', `0,0,0,0,0,{"type":"a","x":"${'y'.repeat(2000)}"}`, 'NaN,0,0,0,0', '0,0,1e9,0,0']) {
    assert.equal(isFrame(text), false, text.slice(0, 40));
  }
  assert.equal(packIntent({ ...createIntent(), moveX: NaN, aimX: Infinity }), EMPTY_FRAME);
  assert.equal(packIntent({ ...createIntent(), command: { type: 'x', y: 'z'.repeat(2000) } }), EMPTY_FRAME);
});

test('a run of frames is read back whole', () => {
  const input = { first: 7, at: 4, lead: -2, peak: 5, frames: [EMPTY_FRAME, '127,0,0,0,3,{"type":"a","b":"x|y"}'] };
  assert.deepEqual(readInput(packInput(input)), input);
  assert.equal(readInput('I7|4|0|0'), null);
  assert.equal(readInput(packInput({ ...input, frames: Array(61).fill(EMPTY_FRAME) })), null);
  assert.deepEqual(readHash('H60|0a1b2c3d'), { tick: 60, hash: '0a1b2c3d' });
  assert.equal(readHash('H60|zz'), null);
});
