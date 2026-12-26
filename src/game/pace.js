// `target.rush` is the seconds left of a rush: a contestant in one walks faster and its
// cooldowns run faster.
//
// What makes a combatant faster or slower. Hastened takes time off a contestant's
// running cooldowns at once. Slowed is `target.slowed`, the seconds left of it, on
// any combatant: it is not a status, so no cleanse or combo sees it.

import { SLOW_PACE } from './content/convert.js';
import { modsOf } from './power.js';

/** What a rush does to walking, and to how fast cooldowns run. */
const RUSH_PACE = 1.35;
const RUSH_RECHARGE = 2;
// Many small steps do not add up exactly.
const EPSILON = 1e-6;

/** One of the rules of the room a body is in, which house.js lays on it. */
export const houseMult = (target, rule) => target.house?.[rule] ?? 1;

export function hasten(contestant, seconds) {
  for (const [id, left] of Object.entries(contestant.cooldowns)) {
    contestant.cooldowns[id] = Math.max(0, left - seconds);
  }
}

/** The longer Slow stays. */
export function slow(target, seconds) {
  target.slowed = Math.max(target.slowed, seconds);
}

/** The share of its pace a combatant moves at, and a monster winds up at. `ground` is what it stands in lets it: of that and a Slow only the lower counts. */
export function paceOf(target, ground = 1) {
  return Math.min(target.slowed > 0 ? SLOW_PACE : 1, ground) * (target.rush > 0 ? RUSH_PACE : 1)
    * modsOf(target).speedMult * modsOf(target).walkMult * houseMult(target, 'pace');
}

/** How much faster than drawn everyone in the room strikes. A monster's winding up has it in its pace. */
export const strikePaceOf = (target) => houseMult(target, 'pace');

/** How many seconds of cooldown a second takes off. */
export function rechargeOf(target) {
  return (target.rush > 0 ? RUSH_RECHARGE : 1) * modsOf(target).speedMult;
}

/** Count a Slow and a rush down. Nothing else does. */
export function tickPace(target, dt) {
  if (target.rush > 0) target.rush = target.rush - dt > EPSILON ? target.rush - dt : 0;
  if (!(target.slowed > 0)) return;
  target.slowed = target.slowed - dt > EPSILON ? target.slowed - dt : 0;
}
