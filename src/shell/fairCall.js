// Nobody walks past the Career Fair: it opens by itself for whoever comes to a floor with one unsigned,
// once they have seen where they are, and on three of the later floors for a second class. It opens once
// a floor. After that it is at its desk.

import { atCareerFair, deskCalls, deskFloor } from '../game/careers.js';
import { FLOORS } from '../world/floors/index.js';

/** Long enough to read the name of the floor. */
export const LOOK_ROUND = 2.6;

/** `free()` says whether the screen is the contestant's to look at, and `open()` opens the fair. */
export function createFairCall({ sim, free, open }) {
  const { game } = sim;
  let due = null; // when to open it, or null
  const rehearsal = game.signsAs !== undefined;
  const calls = () => deskCalls(game.local().sheet, deskFloor(game), { fair: rehearsal || Boolean(FLOORS[game.floorNumber]?.fair) });
  return {
    arrive() {
      due = calls() && (rehearsal || !game.sandbox) ? game.time + LOOK_ROUND : null;
    },
    sync() {
      if (due === null || game.time < due) return;
      if (!calls()) due = null;
      else if (free() && atCareerFair({ game, rooms: sim.rooms }, game.local())) {
        due = null;
        open();
      }
    },
  };
}
