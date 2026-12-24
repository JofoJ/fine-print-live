// What makes a combatant faster or slower. Hastened takes time off a contestant's
// running cooldowns at once. Slowed is `target.slowed`, the seconds left of it,
// on a monster or a dummy: it is not a status, so no cleanse or combo sees it.

import { SLOW_PACE } from './content/convert.js';

// Many small steps do not add up exactly.
const EPSILON = 1e-6;

export function hasten(contestant, seconds) {
  for (const [id, left] of Object.entries(contestant.cooldowns)) {
    contestant.cooldowns[id] = Math.max(0, left - seconds);
  }
}

/** The longer Slow stays. A contestant's body has no `slowed`: nothing happens to it yet, and this says false. */
export function slow(target, seconds) {
  if (target.slowed === undefined) return false;
  target.slowed = Math.max(target.slowed, seconds);
  return true;
}

/** The share of its pace a combatant moves and winds up at. */
export function paceOf(target) {
  return target.slowed > 0 ? SLOW_PACE : 1;
}

export function tickPace(target, dt) {
  if (!(target.slowed > 0)) return;
  target.slowed = target.slowed - dt > EPSILON ? target.slowed - dt : 0;
}
