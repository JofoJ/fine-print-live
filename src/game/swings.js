// The basic attack as data: three swings for each kind of thing in hand, in the
// order they chain. A blade's swings are the measure; every other kind is the
// blade's three steps with its times, reach, width and shove changed. A swing's
// damage is its `power` times what the source brings: `derive(sheet).attack`
// says which kind, type, stat and weapon power that is.

import { deepFreeze } from '../core/freeze.js';
import { ODD_RECORDS } from './content/live/oddRecords.js';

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

/** Seconds between the two hits of a swing that lands twice, unless its kind has a time of its own. */
export const TAP_SECONDS = 0.09;

/**
 * How each kind differs from a blade: `time`, `arc` and `force` multiply, and `weight`
 * the freeze and shake of a hit; `ranges`
 * replaces the reach of each step, and a kind with a `projectile` throws it
 * instead of sweeping an arc, and stands still to do it.
 *
 * What only some have: `phases` multiplies wind-up, active time and recovery apart; `arcs`
 * replaces the half width of each step; `shares` is what each step, or each of its shots,
 * deals of the usual; `taps` lands every swing so often, `tapGap` seconds apart, for a share
 * of it each. `third` is a third shot's own, `pulls` how far a third swing drags whoever it
 * hits, in place of a shove, and `quakes` what the ring that spreads from one is worth.
 */
export const KINDS = deepFreeze({
  fists: { time: 0.9, ranges: [1.25, 1.25, 1.25], arc: 1, force: 0.7 },
  blade: { time: 1, arc: 1, force: 1 },
  heavy: { time: 1.4, ranges: [1.65, 1.65, 1.85], arc: 1.25, force: 1.6, weight: 1.4 },
  spear: { time: 1.1, ranges: [2.2, 2.2, 2.4], arc: 0.45, force: 1 },
  ranged: { time: 1.1, force: 0.5, projectile: { range: 7, speed: 14, radius: 0.2, burst: 0 } },
  // All round, once it has got going.
  flail: { time: 1.15, phases: [2.1, 1.1, 0.9], ranges: [1.6, 1.6, 2], arcs: [Math.PI, Math.PI, Math.PI], force: 1.1, weight: 1.15 },
  // Closer than fists, and twice as often.
  twin: { time: 0.72, ranges: [1.2, 1.2, 1.35], arc: 0.85, force: 0.4, taps: 2, tapGap: 0.06 },
  // Out through everybody, and back through them.
  thrown: {
    time: 1.35, force: 0.4, third: { range: 5.4, radius: 0.5 },
    projectile: { range: 4.4, speed: 10, radius: 0.34, burst: 0, returns: true },
  },
  // Longer than a spear and as thin, but for the third, which fetches.
  lash: { time: 1.2, ranges: [2.9, 2.9, 2.7], arcs: [Math.PI * 0.16, Math.PI * 0.16, Math.PI * 0.32], force: 0.3, pulls: 2.2 },
  // A hammer whose third hit is felt by whoever it missed.
  quake: { time: 1.5, ranges: [1.55, 1.55, 1.7], arc: 1, force: 1.3, weight: 1.5, shares: [1, 1, 0.8], quakes: 0.5 },
  // All of it from close by, and little of it from further off.
  scatter: {
    time: 1.3, force: 0.6, shares: [0.5, 0.5, 0.36], third: { count: 5, fan: 1.1 },
    projectile: { range: 3.4, speed: 15, radius: 0.16, burst: 0, count: 3, fan: 0.7 },
  },
});

/** What spreads from the third swing of a kind that `quakes`: a record of its own, that deals what the weapon does. */
function quakeOf({ type, stat }, power) {
  const { effects, ...record } = ODD_RECORDS.aftershock;
  return { ...record, effects: effects.map((effect) => (effect.kind === 'damage' ? { ...effect, type, stat, power } : effect)) };
}

function swing(attack, base, step) {
  const { kind, type, stat, power, pace, leaves, tap } = attack;
  const {
    time, ranges, arc, arcs, force, projectile, weight = 1, phases = [1, 1, 1], shares = [1, 1, 1], taps: own = 1, tapGap, third, pulls,
    quakes,
  } = KINDS[kind];
  const [windup, active, recovery] = base.times.map((seconds, i) => Number((seconds * phases[i] * time * pace).toFixed(4)));
  // A kind that lands twice of itself gets the damage of a second tap, and not the tap.
  const taps = own === 1 && tap ? 2 : own;
  const share = own === 1 ? tap || 1 : (tap ? 2 * tap : 1) / own;
  const shape = projectile
    ? { kind: 'projectile', ...projectile, ...(base.heavy && third) }
    : { kind: 'arc', range: ranges?.[step] ?? base.range, arcHalf: arcs?.[step] ?? base.arcHalf * arc };
  const worth = SWING_POWERS[step] * power * share;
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
    shape,
    taps,
    ...(tapGap && { tapGap }),
    effects: [
      { kind: 'damage', type, power: worth * shares[step], stat },
      base.heavy && pulls ? { kind: 'pull', reach: pulls } : { kind: 'knockback', force: base.force * force },
      {
        kind: 'restore', to: 'self', quiet: true,
        mp: Number((ATTACK_MP_PER_SECOND * (windup + active + recovery) / (taps * (shape.count ?? 1))).toFixed(4)),
      },
      ...(base.heavy ? leaves.map(({ id, seconds }) => ({ kind: 'status', id, seconds, to: 'target' })) : []),
    ],
    ...(base.heavy && quakes && { quake: quakeOf(attack, worth * quakes) }),
    hits: 'foes',
    heavy: base.heavy,
    hitPause: base.hitPause * weight,
    shake: base.shake * weight,
    lunge: projectile ? 0 : base.lunge,
  };
}

const made = new Map();

/** The three swings of an attack. Equal attacks share one frozen set. With a `tap` each lands twice, at that share. */
export function swingsFor({ kind, type, stat, power, pace = 1, leaves = [], tap = 0 }) {
  if (!Object.hasOwn(KINDS, kind)) throw new TypeError(`No such kind of swing: ${kind}`);
  const key = `${kind} ${type} ${stat} ${power} ${pace} ${tap} ${leaves.map(({ id, seconds }) => id + seconds).join()}`;
  if (!made.has(key)) {
    made.set(key, deepFreeze(STEPS.map((base, step) => swing({ kind, type, stat, power, pace, leaves, tap }, base, step))));
  }
  return made.get(key);
}

/** Of the shots of a spread, of what comes back, and of swings as thin as a leash, how much finds one foe on a usual swing. */
const FINDS = Object.freeze({ spread: 0.7, back: 0.7, thin: 0.85 });
/** Half the angle of a thin swing, at most. */
const THIN = Math.PI * 0.165;

/** What a combo deals to one foe a second, in shares of the stat behind it: what two weapons are compared by. */
export function rateOf(attack) {
  let power = 0;
  let seconds = 0;
  for (const { effects, taps, shape: { count = 1, returns = false, arcHalf = Math.PI }, quake, windup, active, recovery } of swingsFor(attack)) {
    const contacts = (count > 1 ? count * FINDS.spread : 1) * (returns ? 1 + FINDS.back : 1) * (arcHalf < THIN ? FINDS.thin : 1);
    power += taps * (effects[0].power * contacts + (quake ? quake.effects[0].power : 0));
    seconds += windup + active + recovery;
  }
  return power / seconds;
}

/** What bare hands do before any practice. */
export const BARE_ATTACK = Object.freeze({ kind: 'fists', type: 'blunt', stat: 'brawn', power: 1 });
export const BARE_SWINGS = swingsFor(BARE_ATTACK);
