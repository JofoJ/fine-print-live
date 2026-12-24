// How loud the player wants it, kept between visits. Storage is passed in and may be
// blocked: then the choice lasts as long as the page.

export const SOUND_KEY = 'fine-print-live.sound';
const DEFAULTS = Object.freeze({ sound: 0.8, music: 0.6, muted: false });

const share = (value, otherwise) => (typeof value === 'number' && value >= 0 && value <= 1 ? value : otherwise);

/** A stored choice, or as much of it as makes sense. */
function read(storage) {
  let kept = null;
  try {
    kept = JSON.parse(storage.getItem(SOUND_KEY));
  } catch {
    // Blocked, or not ours.
  }
  return {
    sound: share(kept?.sound, DEFAULTS.sound),
    music: share(kept?.music, DEFAULTS.music),
    muted: kept?.muted === true,
  };
}

export function createSoundSettings({ storage = null } = {}) {
  let now = read(storage);
  const listeners = new Set();
  return {
    get now() { return now; },
    /** Change some of it: `sound` and `music` from 0 to 1, and `muted`. */
    set(change) {
      now = {
        sound: share(change.sound, now.sound),
        music: share(change.music, now.music),
        muted: change.muted ?? now.muted,
      };
      try {
        storage.setItem(SOUND_KEY, JSON.stringify(now));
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
