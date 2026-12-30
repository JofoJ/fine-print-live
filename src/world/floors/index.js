// The floors of the show, by number. Each is drawn by hand in a file of its own.

import { ARCHIVE_THEME, BACKSTAGE_THEME, BLOCKS_THEME, BOOKED_THEME, DEPARTURES_THEME, ESTATE_THEME, EVICTION_THEME, FAIR_THEME, GLASSHOUSE_THEME, HOLDING_THEME, KITCHEN_THEME, LIDO_THEME, LOW_ORBIT_THEME, OFFICE_THEME, UNDERTOW_THEME } from '../themes.js';
import { buildArchive } from './archive.js';
import { buildBackstage } from './backstage.js';
import { buildDepartures } from './departures.js';
import { buildDoubleBooked } from './doubleBooked.js';
import { buildFairgrounds } from './fairgrounds.js';
import { buildHoldingOver } from './holdingOver.js';
import { buildLesserHavenAgain } from './lesserHavenAgain.js';
import { buildLidoDeck } from './lidoDeck.js';
import { buildLowOrbit } from './lowOrbit.js';
import { buildOrientation } from './orientation.js';
import { buildTheBlocks } from './theBlocks.js';
import { buildTheEviction } from './theEviction.js';
import { buildTheGiantsKitchen } from './theGiantsKitchen.js';
import { buildTheGlasshouse } from './theGlasshouse.js';
import { buildUndertow } from './undertow.js';

/**
 * `shop` is the id of the floor's shop, and `gearFloor` the floor its gear is rolled for.
 * `fair` is true where the Career Fair has a desk at the entrance. `place` is where a floor is,
 * where that is not what it is booked as.
 */
export const FLOORS = Object.freeze({
  1: Object.freeze({ number: 1, name: 'Orientation', build: buildOrientation, theme: OFFICE_THEME, shop: 1, gearFloor: 1, fair: false }),
  2: Object.freeze({ number: 2, name: 'The Lido Deck', build: buildLidoDeck, theme: LIDO_THEME, shop: 2, gearFloor: 2, fair: false }),
  3: Object.freeze({ number: 3, name: 'Lesser Haven', build: buildFairgrounds, theme: FAIR_THEME, shop: 3, gearFloor: 3, fair: true }),
  4: Object.freeze({ number: 4, name: 'The Archive', build: buildArchive, theme: ARCHIVE_THEME, shop: 4, gearFloor: 4, fair: true }),
  5: Object.freeze({ number: 5, name: 'Departures', build: buildDepartures, theme: DEPARTURES_THEME, shop: 5, gearFloor: 5, fair: true }),
  6: Object.freeze({ number: 6, name: 'The Gated Community', place: 'Lesser Haven', build: buildLesserHavenAgain, theme: ESTATE_THEME, shop: 6, gearFloor: 6, fair: true }),
  7: Object.freeze({ number: 7, name: 'The Blocks', build: buildTheBlocks, theme: BLOCKS_THEME, shop: 7, gearFloor: 7, fair: true }),
  8: Object.freeze({ number: 8, name: 'Backstage', build: buildBackstage, theme: BACKSTAGE_THEME, shop: 8, gearFloor: 8, fair: true }),
  9: Object.freeze({ number: 9, name: 'The Eviction', place: 'Lesser Haven', build: buildTheEviction, theme: EVICTION_THEME, shop: 9, gearFloor: 9, fair: true }),
  10: Object.freeze({ number: 10, name: 'Undertow', build: buildUndertow, theme: UNDERTOW_THEME, shop: 10, gearFloor: 10, fair: true }),
  11: Object.freeze({ number: 11, name: 'Low Orbit', build: buildLowOrbit, theme: LOW_ORBIT_THEME, shop: 11, gearFloor: 11, fair: true }),
  12: Object.freeze({ number: 12, name: 'Holding Over', place: 'Lesser Haven', build: buildHoldingOver, theme: HOLDING_THEME, shop: 12, gearFloor: 12, fair: true }),
  13: Object.freeze({ number: 13, name: 'The Glasshouse', build: buildTheGlasshouse, theme: GLASSHOUSE_THEME, shop: 13, gearFloor: 13, fair: true }),
  14: Object.freeze({ number: 14, name: 'The Giant\'s Kitchen', build: buildTheGiantsKitchen, theme: KITCHEN_THEME, shop: 14, gearFloor: 14, fair: true }),
  15: Object.freeze({ number: 15, name: 'Double Booked', place: 'Lesser Haven', build: buildDoubleBooked, theme: BOOKED_THEME, shop: 15, gearFloor: 15, fair: true }),
});
