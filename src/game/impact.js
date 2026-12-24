// How hard a blow lands: how long the game holds its breath, and how much the camera
// shakes. A record asks for the least of each. What the blow did can only add to it, so a
// skill that takes half of somebody's Health is felt whether its record says so or not.

export const PAUSE_LIMIT = 0.3;

/** The pause in seconds and the shake from 0 to 1 that each thing is worth. The largest that is true counts. */
const WORTH = Object.freeze([
  { when: ({ share }) => share >= 0.25, hitPause: 0.045, shake: 0.28 },
  { when: ({ share }) => share >= 0.5, hitPause: 0.065, shake: 0.42 },
  { when: ({ crit }) => crit, hitPause: 0.08, shake: 0.5 },
  { when: ({ killed }) => killed, hitPause: 0.09, shake: 0.55 },
  { when: ({ killed, overkill }) => killed && overkill, hitPause: 0.13, shake: 0.75 },
  { when: ({ killed, boss }) => killed && boss, hitPause: PAUSE_LIMIT, shake: 1 },
]);

/** `share` is how much of its target's full Health the blow took. */
export function impactOf({ hitPause, shake, ...blow }) {
  return WORTH.filter(({ when }) => when(blow)).reduce((most, worth) => ({
    hitPause: Math.max(most.hitPause, worth.hitPause), shake: Math.max(most.shake, worth.shake),
  }), { hitPause, shake });
}

/** How fast the killing blow sends the body off, in metres a second. A boss goes nowhere much. */
export function lastPush({ knockback, overkill, boss }) {
  if (boss) return knockback;
  return overkill ? Math.max(11, knockback * 2.4) : Math.max(6.5, knockback * 1.7);
}
