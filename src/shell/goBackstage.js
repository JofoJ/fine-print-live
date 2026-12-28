// Who walks in Backstage, where a run of The Season begins: whoever this browser saw last, as the class it was last. It is a page of
// its own at ?season=1, so the browser's Back works by itself, and leaving a run comes back here.

import { fullLook } from '../game/looks.js';
import { SEASON_CLASSES, seasonContestant } from '../game/season.js';
import { createSeasonFileStore } from './seasonFileStore.js';

/** Who goes on when this browser remembers nobody. */
const STAND_IN = Object.freeze({ name: 'The Understudy', race: 'human', look: { body: 0, color: 0 } });
const KEY = 'fine-print-live.season';

/** The class and the Term of the last run begun in this browser. What it holds may be old, damaged or out of reach. */
function lastPicks(storage) {
  try {
    const { cls, term } = JSON.parse(storage.getItem(KEY));
    return { cls: Object.hasOwn(SEASON_CLASSES, cls) ? cls : null, term: term === true };
  } catch {
    return { cls: null, term: false };
  }
}

/** What the floor starts with. `last` is the last walk-on, or null. `keepPicks({ cls, term })` is for as a run begins. */
export function goBackstage({ storage = null, last = null, seed = null }) {
  const { name, race, look } = last ?? STAND_IN;
  const files = createSeasonFileStore(storage);
  const { cls, term } = lastPicks(storage);
  return {
    seed, season: true, term, keepFile: files.keep,
    contestant: seasonContestant({ name, race, look: fullLook(look), cls: cls ?? Object.keys(SEASON_CLASSES)[0], file: files.read() }),
    keepPicks(picks) {
      try {
        storage.setItem(KEY, JSON.stringify(picks));
      } catch {
        // Full, or blocked: the run begins all the same.
      }
    },
  };
}
