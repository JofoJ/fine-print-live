// A screen of 120 Hz has two refreshes for each step of the rules. In the second nobody has moved,
// but the camera has, so whoever it follows would shake, and all is drawn once more for that. Such
// a refresh is left out. It is only done where every picture then stays for the same number of
// refreshes: 120, 180, 240 Hz. On a screen of 75, 90, 144 or 165 Hz the floor would scroll in
// uneven steps, so those are drawn at every refresh.

import { FIXED_STEP } from '../core/loop.js';

/** How many refreshes are looked at before each verdict. */
export const LOOKED_AT = 60;
/** How far from a whole number of refreshes to a step counts as whole. */
const NEARLY = 0.025;

export function createFastScreen() {
  const lengths = []; // of the refreshes since the last verdict, in ms
  let before = null;
  let isEven = false; // until a first look, all is drawn

  function judge() {
    // The middle half: a refresh that came late says nothing about the screen.
    lengths.sort((a, b) => a - b);
    const middle = lengths.slice(LOOKED_AT / 4, (LOOKED_AT * 3) / 4);
    const length = middle.reduce((sum, ms) => sum + ms, 0) / middle.length;
    const perStep = (FIXED_STEP * 1000) / length;
    const whole = Math.round(perStep);
    isEven = whole >= 2 && Math.abs(perStep / whole - 1) < NEARLY;
    lengths.length = 0;
  }

  return {
    /** Told the time of every refresh. Whether one that brings no step can be left out. */
    canSkip(now) {
      if (before !== null) lengths.push(now - before);
      before = now;
      if (lengths.length === LOOKED_AT) judge();
      return isEven;
    },
  };
}
