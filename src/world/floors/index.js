// The floors of the show, by number. Each is drawn by hand in a file of its own.

import { FAIR_THEME, LIDO_THEME, OFFICE_THEME } from '../themes.js';
import { buildFairgrounds } from './fairgrounds.js';
import { buildLidoDeck } from './lidoDeck.js';
import { buildOrientation } from './orientation.js';

/**
 * `shop` is the id of the floor's shop, and `gearFloor` the floor its gear is rolled for.
 * `fair` is true where the Career Fair has a desk at the entrance.
 */
export const FLOORS = Object.freeze({
  1: Object.freeze({ number: 1, name: 'Orientation', build: buildOrientation, theme: OFFICE_THEME, shop: 1, gearFloor: 1, fair: false }),
  2: Object.freeze({ number: 2, name: 'The Lido Deck', build: buildLidoDeck, theme: LIDO_THEME, shop: 2, gearFloor: 2, fair: false }),
  3: Object.freeze({ number: 3, name: 'The Fairgrounds', build: buildFairgrounds, theme: FAIR_THEME, shop: 3, gearFloor: 3, fair: true }),
});
