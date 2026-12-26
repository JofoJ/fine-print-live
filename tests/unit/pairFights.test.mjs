// scripts/pairFights.mjs: that it leaves no pair out, fights the same fight twice, and picks out the right ones.

import test from 'node:test';
import assert from 'node:assert/strict';

import { allPairs, fight, summary } from '../../scripts/pairFights.mjs';

test('it has every ordered pair once, in the same order each time', () => {
  const pairs = allPairs();
  assert.equal(new Set(pairs.map(({ cls, second }) => `${cls}+${second}`)).size, 552);
  assert.equal(pairs.length, 552);
  assert.ok(pairs.every(({ cls, second }) => cls !== second));
  assert.deepEqual(allPairs(), pairs);
});

test('a fight comes out the same twice, and stops at the time it is given', () => {
  const pair = { cls: 'lifeguard', second: 'electrician', seconds: 4 };
  const first = fight(pair);
  assert.deepEqual(fight(pair), first);
  assert.deepEqual([first.end, first.time], ['time', 4]);
});

test('a pair is far off under half or over twice the middle, by the middle of its seeds, and one that was not won is listed apart', () => {
  const [a, b, c, d, e] = allPairs();
  const of = (pair, times, end = 'won') => times.map((time, i) => ({ ...pair, seed: i + 1, time, end, share: 0.2 }));
  const { usual, quick, slow, unwon } = summary([
    ...of(a, [20, 22, 90]), ...of(b, [9, 9, 30]), ...of(c, [50, 50, 10]), ...of(d, [22, 22, 22]), ...of(e, [120, 120, 120], 'time'),
  ]);
  assert.equal(usual, 22);
  assert.deepEqual([quick, slow, unwon].map((rows) => rows.map(({ cls, second }) => ({ cls, second }))), [[b], [c], [e]]);
});
