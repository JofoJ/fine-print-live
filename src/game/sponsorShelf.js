// What a sponsor puts in a gift: one entry of its shelf.

import { SPONSORS } from './content/live/sponsors.js';

/** The lines of one gift, or none when `from` is no sponsor. */
export function shelfOf(rng, from) {
  if (!Object.hasOwn(SPONSORS, from)) return [];
  return rng.pick(SPONSORS[from].shelf).map((entry) => ({ ...entry }));
}
