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
});

// A saved look is a place in each of these lists, so moving, removing or replacing a choice changes
// contestants players have already made. A new choice goes at the end of its list, here and in looks.js.
test('every choice keeps its place, because saved looks are places', () => {
  const eightColors = ['red #e05a5a', 'orange #e0a03c', 'yellow #d8d84a', 'green #5ac86e',
    'teal #4ab8c8', 'blue #5a7ae0', 'purple #a45ae0', 'white #e0e0e0'];
  const choices = ({ names, colors }) => names.map((name, place) => (colors ? `${name} ${colors[place]}` : name));
  assert.deepEqual(Object.fromEntries(LOOK_PARTS.map((part) => [part.key, choices(part)])), {
    body: ['lanky', 'round', 'broad', 'small'],
    skin: ['peach #f0c8a0', 'fair #fbe3cf', 'tan #d9a066', 'brown #a8703f', 'deep brown #6b4226', 'green #8fd17a'],
    hair: ['bald', 'short', 'long', 'spiky', 'bun', 'big'],
    hairColor: ['black #3b3547', 'brown #6b4423', 'auburn #a8432a', 'blonde #e8c95a',
      'grey #b9b5c4', 'pink #e86aa6', 'blue #4a7ae8', 'green #4fae5b'],
    hat: ['no hat', 'cap', 'beanie', 'top hat', 'hard hat', 'headband', 'crown', 'party hat'],
    top: ['tee', 'striped shirt', 'jacket', 'suit and tie', 'overalls', 'contestant bib'],
    color: eightColors,
    legs: ['charcoal #4a4658', 'navy #2f3f7a', 'denim #5b7fb5', 'khaki #b8a36a',
      'olive #6f7a3a', 'maroon #7a2f3a', 'plum #6a3f7a', 'cream #e6dcc0'],
    extra: ['nothing extra', 'shades', 'scarf', 'cape', 'lanyard', 'belt'],
    accent: eightColors,
  });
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
