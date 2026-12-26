// The Cook for the tests of Floor 14's monsters: she looks in when a test says so, and otherwise by her own clock.

import { settle } from './helpers.mjs';

/** Give the practice room these covers, each { x, z }. It is then always being fought in, and its board is in the middle. */
export function coverWith(sim, spots) {
  sim.cook.load({ covers: spots.map((spot, i) => ({ id: `cover-${i}`, roomId: null, radius: 1.2, ...spot })) });
}

/** Have her look into the room that is being fought in, on the next step. */
export function lookIn(sim) {
  sim.game.cook.fight.left = 1 / 120;
  settle(sim);
}
