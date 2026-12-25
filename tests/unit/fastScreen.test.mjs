import assert from 'node:assert/strict';
import test from 'node:test';

import { createAccumulator } from '../../src/core/loop.js';
import { createFastScreen, LOOKED_AT } from '../../src/shell/fastScreen.js';

/** Refreshes as the frame loop goes through them: which are drawn, and in which of them each step runs. */
function show(hz, { seconds = 5, skips = true, lengthOf = () => 1000 / hz } = {}) {
  const screen = createFastScreen();
  const accumulator = createAccumulator();
  const drawn = []; // the refreshes with a picture
  const steps = []; // the refresh of each step
  let now = 0;
  let last = 0;
  for (let at = 0; at < hz * seconds; at += 1) {
    now += lengthOf(at);
    const seen = Math.round(now * 10) / 10; // as roughly as a browser tells the time
    if (screen.canSkip(seen) && skips && !accumulator.isDue((seen - last) / 1000)) continue;
    accumulator.advance((seen - last) / 1000, () => steps.push(at));
    last = seen;
    drawn.push(at);
  }
  return { drawn, steps };
}

const settled = ({ drawn }) => drawn.filter((at) => at > LOOKED_AT + 1);

test('a screen of a whole number of refreshes to a step gets one picture a step', () => {
  for (const [hz, times] of [[120, 2], [119.88, 2], [180, 3], [240, 4], [360, 6]]) {
    const pictures = settled(show(hz));
    const expected = (hz * 5 - LOOKED_AT) / times;
    assert.ok(Math.abs(pictures.length - expected) <= 3, `${hz} Hz: ${pictures.length} pictures, not ${expected}`);
  }
});

test('any other screen is drawn at every refresh', () => {
  for (const hz of [30, 50, 59.94, 60, 75, 90, 100, 144, 165, 170, 200]) {
    assert.equal(show(hz).drawn.length, Math.ceil(hz * 5), `${hz} Hz`);
  }
});

test('leaving a refresh out moves no step to another refresh', () => {
  for (const hz of [120, 119.88, 240]) {
    assert.deepEqual(show(hz).steps, show(hz, { skips: false }).steps, `${hz} Hz`);
  }
});

test('a late refresh now and then does not change the verdict, and a slow device is drawn whenever it can be', () => {
  const pictures = settled(show(120, { lengthOf: (at) => (at % 9 === 0 ? 1000 / 60 : 1000 / 120) }));
  assert.ok(pictures.length < 600 * 0.65, `${pictures.length} of 600 refreshes were drawn`);
  const slow = show(120, { lengthOf: () => 22 });
  assert.equal(slow.drawn.length, 600);
});

test('asking whether a step is due changes nothing', () => {
  const accumulator = createAccumulator();
  accumulator.advance(0.01, () => assert.fail('too early'));
  assert.equal(accumulator.isDue(0.005), false);
  assert.equal(accumulator.isDue(0.007), true);
  assert.equal(accumulator.isDue(Number.NaN), false);
  assert.equal(accumulator.pending, 0.01);
});
