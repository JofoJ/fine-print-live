import test from 'node:test';
import assert from 'node:assert/strict';

import { contents } from '../../src/game/contentMark.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { drawOutline, outlineOf } from '../../src/world/floors/outline.js';
import { OUTLINES } from '../../src/world/floors/outlines.js';

const plain = (value) => JSON.stringify(value);
const OUT_OF_DATE = 'src/world/floors/outlines.js is out of date. Run: npm run floor-names';

test('what is written down of the floors is what they are', () => {
  const drawn = Object.fromEntries(Object.values(FLOORS).map((floor) => [floor.number, drawOutline(floor)]));
  assert.ok(plain(OUTLINES) === plain(drawn), OUT_OF_DATE);
});

// The mark is made with one seed and must do for every world.
test('a floor has the same outline whatever the seed', () => {
  for (const floor of Object.values(FLOORS)) {
    const first = plain(drawOutline(floor));
    for (const seed of ['reel', 'hunt', '7', '4294967295', 'a much longer seed']) {
      assert.equal(plain(drawOutline({ build: () => floor.build({ seed }) })), first, `Floor ${floor.number}, seed ${seed}`);
    }
  }
});

test('a floor that is not written down yet is drawn, so its rooms still count', () => {
  const { 9: left, ...others } = OUTLINES;
  assert.deepEqual(outlineOf(FLOORS[9], others), left);
});

test('the mark holds every room of every floor as it is drawn', () => {
  const rooms = Object.values(FLOORS).flatMap(({ number, build }) => build({ seed: '' }).rooms.map(({ name }) => `${number}: ${name}`));
  assert.ok(plain(contents().rooms) === plain(rooms), OUT_OF_DATE);
});
