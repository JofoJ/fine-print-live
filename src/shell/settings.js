// What the player has changed, kept between visits: the keys, and what is easier on the eyes. The sound has a store of its own,
// in src/audio/settings.js. Nothing here reaches the rules, so two players may differ in all of it.

import { offDigits, readKeys } from '../input/keys.js';

export const SETTINGS_KEY = 'fine-print-live.settings';

/** What there is to choose from. The first is what a new player has, and `calm` what one has who asked their computer for less motion. */
export const CHOICES = Object.freeze({
  shake: { calm: 'off', of: ['full', 'half', 'off'] },
  flashes: { calm: 'reduced', of: ['full', 'reduced'] },
  text: { calm: 'normal', of: ['normal', 'large'] },
});

/** Which keys a player starts with, kept beside those they chose: 2 since the skills left the digits. */
const LAYOUT = 2;

/** What was stored, whatever it is, with keys from an older layout brought to this one. */
function read(storage) {
  try {
    const kept = { ...JSON.parse(storage.getItem(SETTINGS_KEY)) };
    return kept.keys && kept.layout !== LAYOUT ? { ...kept, keys: offDigits(kept.keys) } : kept;
  } catch {
    return {}; // Blocked, or not ours.
  }
}

/**
 * Storage is passed in and may be blocked: then a choice lasts as long as the page. `calm` says that the player has asked
 * their computer for less motion, which counts until they choose here.
 */
export function createSettings({ storage = null, calm = false } = {}) {
  let chosen = read(storage);
  /** As much of what was chosen as makes sense, and the rest as it starts. */
  const settle = () => ({
    keys: readKeys(chosen.keys),
    ...Object.fromEntries(Object.entries(CHOICES).map(([name, choice]) => [name,
      choice.of.includes(chosen[name]) ? chosen[name] : calm ? choice.calm : choice.of[0]])),
  });
  let now = settle();
  const listeners = new Set();
  return {
    get now() { return now; },
    set(change) {
      chosen = { ...chosen, ...change, layout: LAYOUT };
      now = settle();
      try {
        storage.setItem(SETTINGS_KEY, JSON.stringify(chosen));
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
