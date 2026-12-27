import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test('every view that a frame draws has its own guard', () => {
  const main = readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8');
  const [frame] = main.match(/^function frame\(now\) \{[^]*?^\}/m);
  const views = frame.split('\n').filter((line) => /\.(sync|render|look|animate|drawBars)\??\.?\(/.test(line));
  assert.ok(views.length > 30, `${views.length}`);
  assert.deepEqual(views.filter((line) => !/^ +safely\('\w+', \(\) => /.test(line)), []);
  const names = [...frame.matchAll(/safely\('(\w+)'/g)].map(([, name]) => name);
  assert.equal(new Set(names).size, names.length, 'each fault is told under a name of its own');
});
