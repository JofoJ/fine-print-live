import test from 'node:test';
import assert from 'node:assert/strict';

import { LOOK_KEYS, LOOK_LIMITS, LOOK_PARTS, fullLook, isLook, randomLook } from '../../src/game/looks.js';

test('the ten parts are the main game\'s, in its order', () => {
  assert.deepEqual(LOOK_KEYS, ['body', 'skin', 'hair', 'hairColor', 'hat', 'top', 'color', 'legs', 'extra', 'accent']);
  assert.deepEqual(LOOK_PARTS.map(({ key }) => key), LOOK_KEYS);
  for (const part of LOOK_PARTS) {
    assert.equal(part.names.length, LOOK_LIMITS[part.key]);
    if (part.kind === 'color') assert.equal(part.colors.length, part.names.length);
  }
  assert.deepEqual(LOOK_PARTS.find(({ key }) => key === 'hat').names,
    ['no hat', 'cap', 'beanie', 'top hat', 'hard hat', 'headband', 'crown', 'party hat']);
});

test('a look needs a build and a top color, and nothing it has may be out of range', () => {
  assert.equal(isLook({ body: 0, color: 0 }), true);
  assert.equal(isLook({ body: 3, color: 7, hat: 7 }), true);
  for (const bad of [null, [], 'x', {}, { body: 0 }, { body: 4, color: 0 }, { body: 0, color: 0, hat: 8 },
    { body: 0, color: 0, wings: 1 }, { body: 1.5, color: 0 }, { body: '1', color: 0 }, { body: -1, color: 0 }]) {
    assert.equal(isLook(bad), false, JSON.stringify(bad));
  }
});

test('a look with parts missing reads them as the first choice', () => {
  assert.deepEqual(fullLook({ body: 2, color: 5 }),
    { body: 2, skin: 0, hair: 0, hairColor: 0, hat: 0, top: 0, color: 5, legs: 0, extra: 0, accent: 0 });
});

test('a random look is a look, at both ends of the generator', () => {
  assert.equal(isLook(randomLook(() => 0)), true);
  assert.deepEqual(randomLook(() => 0.999999), Object.fromEntries(LOOK_KEYS.map((key) => [key, LOOK_LIMITS[key] - 1])));
});
