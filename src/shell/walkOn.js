// A walk-on: somebody who plays with no account. The server never hears of them. The last
// one is kept in this browser, so that one press is enough to go on again.

import { fullLook } from '../game/looks.js';
import { checkContestantName, checkLook, checkRace } from '../game/validation.js';

const KEY = 'fine-print-live.walk-on';

/** `storage` is the page's, or null where it is blocked: then nobody is remembered. */
export function createWalkOn(storage) {
  return {
    /** { name, race, look } of the last one, or null. What a browser holds may be old or damaged. */
    last() {
      try {
        const { name, race, look } = JSON.parse(storage.getItem(KEY));
        if (checkContestantName(name) ?? checkRace(race) ?? checkLook(look)) return null;
        return { name, race, look: fullLook(look) };
      } catch {
        return null;
      }
    },
    keep({ name, race, look }) {
      try {
        storage.setItem(KEY, JSON.stringify({ name, race, look }));
      } catch {
        // Full, or blocked: they play all the same.
      }
    },
  };
}

/** The name of somebody who gave none. `random` gives 0 to 1. */
export const numberedName = (random) => `Contestant ${1000 + Math.floor(random() * 9000)}`;
