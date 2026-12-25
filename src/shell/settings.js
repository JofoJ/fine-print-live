// What the player has changed, kept between visits: the keys. The sound has a store of its own,
// in src/audio/settings.js. Nothing here reaches the rules, so two players may differ in all of it.

import { readKeys } from '../input/keys.js';

export const SETTINGS_KEY = 'fine-print-live.settings';

/** Stored settings, or as much of them as makes sense. */
function read(storage) {
  let kept = null;
  try {
    kept = JSON.parse(storage.getItem(SETTINGS_KEY));
  } catch {
    // Blocked, or not ours.
  }
  return { keys: readKeys(kept?.keys) };
}

/** Storage is passed in and may be blocked: then a choice lasts as long as the page. */
export function createSettings({ storage = null } = {}) {
  let now = read(storage);
  const listeners = new Set();
  return {
    get now() { return now; },
    set(change) {
      now = { ...now, ...change };
      try {
        storage.setItem(SETTINGS_KEY, JSON.stringify(now));
      } catch {
        // Blocked: it lasts as long as the page.
      }
      for (const listener of listeners) listener(now);
    },
    onChange(listener) {
      listeners.add(listener);
      listener(now);
    },
  };
}
