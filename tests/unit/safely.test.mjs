import assert from 'node:assert/strict';
import test from 'node:test';

import { createSafely } from '../../src/shell/safely.js';

test('a view that fails is told of once, is tried again, and stops nothing after it', () => {
  const told = [];
  const safely = createSafely((error, name) => told.push([name, error.message]));
  let broken = true;
  const drawn = [];
  const frame = () => {
    safely('hint', () => { if (broken) throw new Error('no leader'); drawn.push('hint'); });
    safely('bars', () => drawn.push('bars'));
  };
  frame();
  frame();
  assert.deepEqual(drawn, ['bars', 'bars']);
  assert.deepEqual(told, [['hint', 'no leader']]);
  broken = false;
  frame();
  assert.deepEqual(drawn, ['bars', 'bars', 'hint', 'bars']);
});

test('each view has its own fault told', () => {
  const told = [];
  const safely = createSafely((_, name) => told.push(name));
  for (const name of ['a', 'b', 'a']) safely(name, () => { throw new Error(name); });
  assert.deepEqual(told, ['a', 'b']);
});
