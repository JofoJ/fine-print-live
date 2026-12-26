// Who comes with the other show on Floor 15, and by what numbers the running order goes. Which room is a
// place, and whose act it has, is the floor's own drawing: a room's `act`. The rule is game/billing.js,
// and what the headliners do in the last fight is game/headliners.js.

import { deepFreeze } from '../../../core/freeze.js';

/**
 * Who comes with them. This is the only list that says so. Each place has one of the `stars`, one after the
 * other as they are drawn, who walks on if it is double booked and settles in if it is theirs; `crew` is who else is there then.
 * STAND-INS from Floor 12, until bookedMonsters.js has their own.
 */
export const BOOKED_CREW = deepFreeze({
  stars: ['loose_ribbon', 'the_autocue'],
  crew: ['next_in_line', 'deputized_goose', 'next_in_line'],
});

/** The three that have something to do in the last fight, by act: what each is called, and what it does, in so many words. */
export const HEADLINERS = deepFreeze({
  flock: { name: 'The Flock, Synchronized', does: 'Runs through the last fight, and throws whoever is in its way.' },
  mill: { name: 'The Mill, Going Round', does: 'Turns the floor in the last fight, and sets down whoever is on it in the light.' },
  bean: { name: 'The Big Bean', does: 'Drops a Healing Potion in the last fight, twice.' },
});

/**
 * `needed` is how many places open the last door, and `out` how many turns their crew misses when a star has been beaten.
 * A star walks on once no more than `walksOn` of those who were there are left, and does not go for anybody for `entrance`
 * seconds: that is its entrance. `back` is the gold for beating the star of a place that is won back, on top of its own.
 */
export const BILLING_TUNING = deepFreeze({ needed: 5, out: 1, walksOn: 0.5, entrance: 1.6, back: 320 });

const work = (id, shape, effects) => ({
  id, name: HEADLINERS[id].name, hits: 'foes', heavy: false, hitPause: 0, shake: 0, shape, effects,
});
const circle = (radius, delay, more = {}) => ({ kind: 'circle', range: 0, radius, delay, ...more });
const run = (speed, radius) => ({ kind: 'projectile', speed, range: 40, radius, burst: radius, pierce: true, wall: radius * 2 });
const hurts = (type, amount) => ({ kind: 'damage', type, amount, flat: true });
const throws = (force) => ({ kind: 'knockback', force });
const slows = (seconds) => ({ kind: 'slow', seconds });
const stuns = (seconds) => ({ kind: 'status', id: 'stunned', seconds });

/**
 * What a headliner does for whoever has it, `ours` or `theirs`: `first` after so many seconds of the last fight and then
 * `again` after so many more. What it is about to do is drawn on the floor for `lit` seconds first. `apart` is how far
 * apart the marks along the way of the flock are. The floor turns half round in `turns` seconds, in a round of
 * `radius` with whoever it is for `off` its middle. The bean drops something at each of these shares of the boss's Health.
 */
export const HEADLINER_TUNING = deepFreeze({
  flock: {
    apart: 1.9,
    ours: { first: 6, again: 20, lit: 0.6, mark: work('flock', circle(1.3, 0.6), []), record: work('flock', run(13, 1.3), [hurts('blunt', 90), throws(13), stuns(0.8)]) },
    theirs: { first: 9, again: 21, lit: 1.6, mark: work('flock', circle(1.3, 1.6), []), record: work('flock', run(9.5, 1.3), [hurts('blunt', 30), throws(8)]) },
  },
  mill: {
    radius: 3.2,
    off: 1.9,
    ours: { first: 14, again: 24, lit: 0.6, turns: 2.2, record: work('mill', circle(2.1, 2.8), [hurts('blunt', 110), stuns(1.4)]) },
    theirs: { first: 16, again: 26, lit: 1.4, turns: 3.6, record: work('mill', circle(1.7, 5), [hurts('blunt', 32), slows(1.5)]) },
  },
  bean: {
    ours: { at: [0.7, 0.35], itemId: 'healing_potion' },
    theirs: { first: 5, again: 17, record: work('bean', circle(2.2, 1.4, { duration: 4, tick: 1 }), [slows(1.5)]) },
  },
});
