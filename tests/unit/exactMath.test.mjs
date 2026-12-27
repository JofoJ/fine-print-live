import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { RNG } from '../../src/core/rng.js';
import * as exact from '../../src/net/exactMath.js';

const ROOT = join(import.meta.dirname, '..', '..');
/** What every browser must round the same, by the language's own rules. */
const SAFE = ['abs', 'sqrt', 'floor', 'ceil', 'round', 'trunc', 'min', 'max', 'sign', 'imul', 'fround', 'clz32'];

test('the exact functions agree with the engine\'s own to the last few digits', () => {
  const rng = new RNG('math');
  const near = (name, ...args) => {
    const [got, want] = [exact[name](...args), Math[name](...args)];
    const slack = 1e-15 + Math.abs(want) * (name === 'pow' ? 3e-14 : 9e-16);
    assert.ok(Object.is(got, want) || Math.abs(got - want) <= slack, `${name}(${args}) is ${got}, not ${want}`);
  };
  for (let i = 0; i < 20_000; i += 1) {
    const a = rng.float(-1, 1) * 10 ** rng.int(-6, 4);
    const b = rng.float(-1, 1) * 10 ** rng.int(-6, 4);
    for (const name of ['sin', 'cos', 'atan']) near(name, a);
    near('atan2', a, b);
    near('hypot', a, b);
    near('exp', rng.float(-40, 5));
    near('log', Math.abs(a) + 1e-9);
    near('pow', Math.abs(a), rng.float(-2, 3));
    near('acos', rng.float(-1, 1));
    near('asin', rng.float(-1, 1));
  }
  for (const x of [0, -0, Math.PI, Math.PI / 2, -Math.PI / 4, 1, -1]) {
    for (const name of ['sin', 'cos', 'atan', 'exp']) near(name, x);
    for (const y of [0, -0, 1, -1, Infinity, -Infinity]) near('atan2', y, x);
  }
  for (const [y, x] of [[1, Infinity], [1, -Infinity], [-1, -Infinity], [Infinity, Infinity], [Infinity, -Infinity]]) near('atan2', y, x);
  near('pow', 10, 2);
  near('hypot', 1, 2, 3);
  assert.equal(exact.hypot(), 0);
});

test('the rules use no function of Math but those that are safe or made exact', () => {
  const found = [];
  for (const folder of ['core', 'game', 'world', 'net']) {
    for (const name of readdirSync(join(ROOT, 'src', folder), { recursive: true })) {
      if (!name.endsWith('.js') || name.includes('copied') || name === 'exactMath.js') continue;
      const text = readFileSync(join(ROOT, 'src', folder, name), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      for (const [, used] of text.matchAll(/\bMath\.([a-z]\w*)\s*\(/g)) {
        if (used !== 'random' && !SAFE.includes(used) && !(used in exact)) found.push(`${folder}/${name}: Math.${used}`);
      }
      // Under another name it would get past the line above.
      for (const [used] of text.matchAll(/.{0,20}\bMath\b(?!\.[A-Za-z]).{0,20}/g)) found.push(`${folder}/${name}: ${used.trim()}`);
      // `**` cannot be replaced. A small whole power of a whole number is exact anywhere.
      for (const [power] of text.matchAll(/.{0,30}\*\*(?!\s*2\b).{0,30}/g)) found.push(`${folder}/${name}: ${power.trim()}`);
      for (const [used] of text.matchAll(/\b(localeCompare|toLocale\w+|Intl)\b/g)) found.push(`${folder}/${name}: ${used}`);
    }
  }
  assert.deepEqual(found, []);
});
