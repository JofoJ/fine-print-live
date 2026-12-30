import test from 'node:test';
import assert from 'node:assert/strict';

import { checkContestantName } from '../../src/game/validation.js';
import { createWalkOn, numberedName } from '../../src/shell/walkOn.js';

const shelf = (start = {}) => {
  const held = new Map(Object.entries(start));
  return { getItem: (key) => held.get(key) ?? null, setItem: (key, value) => held.set(key, String(value)) };
};
const MARLOW = { name: 'Marlow', race: 'mothfolk', look: { body: 1, color: 2 } };

test('the last walk-on is remembered, and only what a contestant is', () => {
  const storage = shelf();
  createWalkOn(storage).keep({ ...MARLOW, password: 'no' });
  const { name, race, look, ...rest } = createWalkOn(storage).last();
  assert.deepEqual([name, race, look.body, look.color, rest], ['Marlow', 'mothfolk', 1, 2, {}]);
});

test('nobody, nonsense and somebody this page cannot draw are all nobody', () => {
  const key = 'fine-print-live.walk-on';
  assert.equal(createWalkOn(shelf()).last(), null);
  for (const text of ['', 'null', '{', '[]', JSON.stringify({ ...MARLOW, race: 'elf' }), JSON.stringify({ ...MARLOW, name: '' })]) {
    assert.equal(createWalkOn(shelf({ [key]: text })).last(), null, text);
  }
});

test('with storage blocked, nobody is remembered and nothing breaks', () => {
  const walkOn = createWalkOn(null);
  walkOn.keep(MARLOW);
  assert.equal(walkOn.last(), null);
});

test('a number is a name the rules allow', () => {
  for (const random of [0, 0.5, 0.999999]) assert.equal(checkContestantName(numberedName(() => random)), null);
});
