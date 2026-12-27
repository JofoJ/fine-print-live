// A game for two is two computers working out the same thing. Here the rules run in Node and, on a
// Mac, in the engine of Safari, and must agree to the last bit. `tests/engines/all.mjs` plays more of it.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { fnv1a } from '../../src/game/stateHash.js';
import { hasExactMath, installExactMath, needExactMath } from '../../src/net/exactMath.js';
import { ENGINES, firstApart, planOf, runIn } from '../engines/engines.mjs';

const SRC = join(import.meta.dirname, '..', '..', 'src');
const others = Object.keys(ENGINES).filter((name) => name !== 'node');

/** The bits of 4000 results of each. They change only if `exactMath.js` does, and then two versions of the game cannot meet. */
const PINNED = {
  sin: '6d136aa2',
  cos: '3df52525',
  tan: '793cda5b',
  atan: '79f149d7',
  atan2: '24b6d3a0',
  asin: '7101565b',
  acos: '6c378921',
  exp: '31616c12',
  log: '1ea80faa',
  pow: '1215ab8a',
  'pow 2': '71a3d35e',
  '** 2': 'baa33f65',
  '** 0.5': '8998516d',
  hypot: '65545a63',
  'hypot of 3': 'a828d9cf',
  sqrt: '1818f782',
  round: '0a05cdb2',
  'max and min': '2de6c6c7',
  imul: '3b26d878',
  '%': '7f649db2',
  'text and back': '22da8586',
  toFixed: '2b43870b',
  Float32Array: '57761a1b',
};

test('the exact functions give these bits, in every engine there is here', async () => {
  for (const name of Object.keys(ENGINES)) {
    const [found] = await runIn(name, [{ kind: 'maths' }]);
    assert.deepEqual(Object.fromEntries(Object.entries(found).map(([each, bits]) => [each, fnv1a(bits)])), PINNED, name);
  }
});

test('every monster, a third of the skills and the start of each floor are the same tick for tick in two engines', async (t) => {
  // Short, to be run every time. `tests/engines/all.mjs` plays the whole of it, for a change to the rules that matters to two.
  const jobs = (await planOf(5)).filter(({ who, startAt }) => !who || startAt === 'entrance')
    .filter(({ floor }, i, all) => !floor || all.findIndex((job) => job.floor === floor) === i)
    .map((job) => ({ ...job, seconds: 5 }));
  // Run in Node alone it still fails on a function of `Math` that `exactMath.js` does not have.
  const names = ['node', ...others.filter((name) => name === 'jsc')];
  const [node, jsc] = await Promise.all(names.map((name) => runIn(name, jobs)));
  if (!jsc) t.diagnostic('No second engine here: only Node ran');
  jobs.forEach((job, i) => {
    assert.ok(node[i].cast.length > 0 || job.who, JSON.stringify(job));
    if (jsc) for (const part of ['ticks', 'whole']) assert.equal(firstApart(node[i][part], jsc[i][part]), null, `${part} of ${JSON.stringify(job)}`);
  });
});

test('a game for two does not start on a browser\'s own Math', () => {
  assert.equal(hasExactMath(), false);
  assert.throws(() => needExactMath(), /exact/);
  const own = Object.fromEntries(Object.getOwnPropertyNames(Math).map((name) => [name, Math[name]]));
  installExactMath(own);
  assert.equal(hasExactMath(own), true);
  needExactMath(own);
  assert.throws(() => needExactMath({ ...own, hypot: Math.hypot }), /exact/);
  // Asked once it is known that there are two, and before the floor is loaded.
  assert.match(readFileSync(join(SRC, 'boot.js'), 'utf8'), /if \(boot\.two\) needExactMath\(\);[\s\S]*await import\('\.\/main\.js'\)/);
});

test('the page puts the exact functions in place before it loads anything else', () => {
  const [first] = readFileSync(join(SRC, 'boot.js'), 'utf8').match(/^import .*$/m);
  assert.match(first, /'\.\/net\/firstOfAll\.js'/);
  assert.deepEqual(readFileSync(join(SRC, 'net/firstOfAll.js'), 'utf8').match(/^import .*$/gm), ["import { installExactMath } from './exactMath.js';"]);
  assert.doesNotMatch(readFileSync(join(SRC, 'net/exactMath.js'), 'utf8'), /^import /m);
});
