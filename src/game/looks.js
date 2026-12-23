// What a contestant wears: the main game's ten parts and choice names. A look is
// an object of whole numbers, one per part, each a choice's place in its list.

import { deepFreeze } from '../core/freeze.js';

const SKIN_COLORS = ['#f0c8a0', '#fbe3cf', '#d9a066', '#a8703f', '#6b4226', '#8fd17a'];
const HAIR_COLORS = ['#3b3547', '#6b4423', '#a8432a', '#e8c95a', '#b9b5c4', '#e86aa6', '#4a7ae8', '#4fae5b'];
const TOP_COLORS = ['#e05a5a', '#e0a03c', '#d8d84a', '#5ac86e', '#4ab8c8', '#5a7ae0', '#a45ae0', '#e0e0e0'];
const LEG_COLORS = ['#4a4658', '#2f3f7a', '#5b7fb5', '#b8a36a', '#6f7a3a', '#7a2f3a', '#6a3f7a', '#e6dcc0'];
const TOP_COLOR_NAMES = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'white'];

function style(key, label, names) {
  return { key, label, kind: 'style', names };
}

function color(key, label, names, colors) {
  return { key, label, kind: 'color', names, colors };
}

/** In the order a screen lists them. */
export const LOOK_PARTS = deepFreeze([
  style('body', 'Build', ['lanky', 'round', 'broad', 'small']),
  color('skin', 'Skin', ['peach', 'fair', 'tan', 'brown', 'deep brown', 'green'], SKIN_COLORS),
  style('hair', 'Hair', ['bald', 'short', 'long', 'spiky', 'bun', 'big']),
  color('hairColor', 'Hair color',
    ['black', 'brown', 'auburn', 'blonde', 'grey', 'pink', 'blue', 'green'], HAIR_COLORS),
  style('hat', 'Hat', ['no hat', 'cap', 'beanie', 'top hat', 'hard hat', 'headband', 'crown', 'party hat']),
  style('top', 'Top', ['tee', 'striped shirt', 'jacket', 'suit and tie', 'overalls', 'contestant bib']),
  color('color', 'Top color', TOP_COLOR_NAMES, TOP_COLORS),
  color('legs', 'Trousers',
    ['charcoal', 'navy', 'denim', 'khaki', 'olive', 'maroon', 'plum', 'cream'], LEG_COLORS),
  style('extra', 'Extra', ['nothing extra', 'shades', 'scarf', 'cape', 'lanyard', 'belt']),
  color('accent', 'Trim color', TOP_COLOR_NAMES, TOP_COLORS),
]);

export const LOOK_KEYS = Object.freeze(LOOK_PARTS.map(({ key }) => key));

export const LOOK_LIMITS = Object.freeze(Object.fromEntries(LOOK_PARTS.map(({ key, names }) => [key, names.length])));

const REQUIRED = ['body', 'color'];

/** Whether a value from outside can be kept as a look. Parts other than build and top color may be left out. */
export function isLook(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  return REQUIRED.every((key) => Object.hasOwn(value, key))
    && Object.entries(value).every(([key, choice]) => Object.hasOwn(LOOK_LIMITS, key)
      && Number.isInteger(choice) && choice >= 0 && choice < LOOK_LIMITS[key]);
}

export function fullLook(look) {
  return Object.fromEntries(LOOK_KEYS.map((key) => [key, look[key] ?? 0]));
}

/** `next` returns a number in [0, 1). The caller brings it, since the rules hold no randomness of their own. */
export function randomLook(next) {
  return Object.fromEntries(LOOK_KEYS.map((key) => [key, Math.floor(next() * LOOK_LIMITS[key])]));
}
