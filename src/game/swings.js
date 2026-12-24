// The basic attack as data: three swings for each kind of thing in hand, in the
// order they chain. A blade's swings are the measure; every other kind is the
// blade's three steps with its times, reach, width and shove changed. A swing's
// damage is its `power` times what the source brings: `derive(sheet).attack`
// says which kind, type, stat and weapon power that is.

import { deepFreeze } from '../core/freeze.js';

/** What each step of a combo is worth of the weapon's power. */
export const SWING_POWERS = Object.freeze([0.6, 0.6, 1.2]);

/** MP a second that landing basic attacks gives back, once a swing: every kind of weapon returns the same. */
export const ATTACK_MP_PER_SECOND = 4;

/** The blade's three steps. */
const STEPS = deepFreeze([
  {
    times: [0.09, 0.11, 0.17], range: 1.55, arcHalf: Math.PI * 0.38,
    force: 2.3, lunge: 0.32, heavy: false, hitPause: 0.05, shake: 0.2,
  },
  {
    times: [0.08, 0.11, 0.19], range: 1.55, arcHalf: Math.PI * 0.42,
    force: 2.4, lunge: 0.32, heavy: false, hitPause: 0.055, shake: 0.22,
  },
  {
    times: [0.11, 0.14, 0.28], range: 1.75, arcHalf: Math.PI * 0.5,
    force: 4.4, lunge: 0.48, heavy: true, hitPause: 0.09, shake: 0.38,
  },
]);

/**
 * How each kind differs from a blade: `time`, `arc` and `force` multiply, and `weight`
 * the freeze and shake of a hit; `ranges`
 * replaces the reach of each step, and a kind with a `projectile` throws it
 * instead of sweeping an arc, and stands still to do it.
 */
const KINDS = deepFreeze({
  fists: { time: 0.9, ranges: [1.25, 1.25, 1.25], arc: 1, force: 0.7 },
  blade: { time: 1, arc: 1, force: 1 },
  heavy: { time: 1.4, ranges: [1.65, 1.65, 1.85], arc: 1.25, force: 1.6, weight: 1.4 },
  spear: { time: 1.1, ranges: [2.2, 2.2, 2.4], arc: 0.45, force: 1 },
  ranged: { time: 1.1, force: 0.5, projectile: { range: 7, speed: 14, radius: 0.2, burst: 0 } },
});

function swing({ kind, type, stat, power, pace, leaves, tap }, base, step) {
  const { time, ranges, arc, force, projectile, weight = 1 } = KINDS[kind];
  const [windup, active, recovery] = base.times.map((seconds) => Number((seconds * time * pace).toFixed(4)));
  return {
    id: 'attack',
    swing: kind,
    step,
    pays: null,
    cost: 0,
    cooldown: 0,
    windup,
    active,
    recovery,
    rooted: true,
    shape: projectile
      ? { kind: 'projectile', ...projectile }
      : { kind: 'arc', range: ranges?.[step] ?? base.range, arcHalf: base.arcHalf * arc },
    taps: tap ? 2 : 1,
    effects: [
      { kind: 'damage', type, power: SWING_POWERS[step] * power * (tap || 1), stat },
      { kind: 'knockback', force: base.force * force },
      { kind: 'restore', to: 'self', quiet: true, mp: Number((ATTACK_MP_PER_SECOND * (windup + active + recovery) / (tap ? 2 : 1)).toFixed(4)) },
      ...(base.heavy ? leaves.map(({ id, seconds }) => ({ kind: 'status', id, seconds, to: 'target' })) : []),
    ],
    hits: 'foes',
    heavy: base.heavy,
    hitPause: base.hitPause * weight,
    shake: base.shake * weight,
    lunge: projectile ? 0 : base.lunge,
  };
}

const made = new Map();

/** Seconds between the two hits of a swing that lands twice. */
export const TAP_SECONDS = 0.09;

/** The three swings of an attack. Equal attacks share one frozen set. With a `tap` each lands twice, at that share. */
export function swingsFor({ kind, type, stat, power, pace = 1, leaves = [], tap = 0 }) {
  if (!Object.hasOwn(KINDS, kind)) throw new TypeError(`No such kind of swing: ${kind}`);
  const key = `${kind} ${type} ${stat} ${power} ${pace} ${tap} ${leaves.map(({ id, seconds }) => id + seconds).join()}`;
  if (!made.has(key)) {
    made.set(key, deepFreeze(STEPS.map((base, step) => swing({ kind, type, stat, power, pace, leaves, tap }, base, step))));
  }
  return made.get(key);
}

export const BARE_SWINGS = swingsFor({ kind: 'fists', type: 'blunt', stat: 'brawn', power: 1 });
