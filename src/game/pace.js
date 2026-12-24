// How fast a combatant goes. `slowed` is the seconds left of being Slowed.

import { SLOW_PACE } from './content/convert.js';

/** Slow a combatant for this long, or leave it as it is if it already has longer. */
export function slow(target, seconds) {
  target.slowed = Math.max(target.slowed ?? 0, seconds);
}

/** The share of its usual pace that a combatant moves at. */
export function paceOf(target) {
  return target.slowed > 0 ? SLOW_PACE : 1;
}
