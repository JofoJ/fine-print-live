// The Provisos of The Season: what a level changes about one skill. Each of a class's two
// starting skills has three of its own; the standard ones, below, fit any skill they apply to.
// An entry says what it `does` in plain words, and how the skill's record changes:
//   cost, cooldown, power   multiply what the record has; `power` is its damage and healing
//   shape      fields of its shape, in place of those it has
//   effects    by kind, or by id for a status: fields in place of those the effect has
//   add        effects put after its own
//   also       { power, shape }: the same for what lands beside it already
//   trail      fields of what it leaves on the floor, or the whole of it where it leaves nothing
//   beside     one more record that lands beside it, as `also` in classSkills.js
// Two of one skill never change the same thing, so any of them go together in any order.
// Damage in `add`, `trail` and `beside` is weighed by class, as the skill's own is.

import { deepFreeze } from '../../../core/freeze.js';

const damage = (type, power, stat, more = {}) => ({ kind: 'damage', type, power, stat, ...more });
const status = (id, seconds) => ({ kind: 'status', id, seconds, to: 'target' });
const onSelf = (id, seconds) => ({ kind: 'status', id, seconds, to: 'self' });
const knock = (force) => ({ kind: 'knockback', force });
const shove = (force) => ({ kind: 'shove', force });
const pull = (reach, gap) => ({ kind: 'pull', reach, ...(gap !== undefined && { gap }) });
const slow = (seconds) => ({ kind: 'slow', seconds, to: 'target' });
const mend = (share, more = {}) => ({ kind: 'restore', hp: 0, mp: 0, sp: 0, share, ...more });
const round = (radius, more = {}) => ({ kind: 'circle', radius, range: 0, ...more });
/** Goes off round the caster, wherever that is by then. */
const later = (radius, delay) => round(radius, { delay, follow: true });

/** By skill, and then by the Proviso's own word for it. */
const OWN = {
  // ---- Bouncer
  halt_mortal: {
    everybody: { name: 'Halt, Everybody', does: 'Drags them in from 7.5 metres, not 5.', shape: { radius: 7.5 }, effects: { pull: { reach: 10 } } },
    meant: { name: 'Halt Means Halt', does: 'Stuns whoever it drags in for 1.2 seconds.', add: [status('stunned', 1.2)] },
    leave: {
      name: 'Now Leave', does: 'A moment later, everyone near you is hurt and thrown back out.',
      beside: { shape: later(3.2, 0.9), heavy: true, shake: 0.35, effects: [damage('blunt', 1, 'brawn'), knock(13)] },
    },
  },
  ward_of_warding: {
    expires: {
      name: 'Ward Expires Loudly', does: 'After 5 seconds it bursts, and hurts and throws back everyone round you.',
      beside: { shape: later(3.4, 5), heavy: true, shake: 0.45, hitPause: 0.05, effects: [damage('blunt', 1.8, 'brawn'), knock(10)] },
    },
    drawing: {
      name: 'Ward of Drawing', does: 'Pulls in everyone within 6 metres, and they come for you.',
      beside: { shape: round(6), effects: [pull(6), status('taunted', 4)] },
    },
    mending: { name: 'Ward of Mending', does: 'Gives back 12% of Health to everyone it Shields.', add: [mend(0.12)] },
  },
  // ---- Pyromancer
  cinder_bolt: {
    triplicate: { name: 'In Triplicate', does: 'Three bolts in a fan, each a little over half as hard.', power: 0.58, shape: { count: 3, fan: 0.5 } },
    block: { name: 'Cinder Block', does: 'Bursts 2.3 metres wide, not 1.3, and throws them back.', shape: { burst: 2.3 }, add: [knock(8)] },
    slow_burn: { name: 'Slow Burn', does: 'The floor burns for 6 seconds, not 3, and wider.', trail: { shape: { radius: 2, duration: 6 } } },
  },
  scatterflame: {
    eight: { name: 'Eight Will Do', does: 'Throws eight fires, not five.', shape: { marks: 8, spread: 2.1 } },
    bonfire: { name: 'Bonfire Permit', does: 'Each fire is half as wide again.', shape: { radius: 1.9 } },
    drawn: { name: 'Moth Clause', does: 'Each fire draws in whoever is near it.', add: [pull(0.9, 0.3)] },
  },
  // ---- Stunt Double
  blood_price: {
    through: { name: 'No Stopping', does: 'Goes 7 metres, and straight through everyone in the way.', shape: { distance: 7, speed: 30, through: true } },
    bled: { name: 'Blood Interest', does: 'Leaves them bleeding for 6 seconds.', add: [status('bleeding', 6)] },
    retake: { name: 'Another Take', does: 'If it kills, it is ready again.', add: [{ kind: 'refund', to: 'self', when: 'kill' }] },
  },
  scar_tissue: {
    breakaway: {
      name: 'Breakaway Glass', does: 'Goes off round you. The less Health you have, the harder.',
      beside: { shape: round(3.4), heavy: true, shake: 0.4, effects: [damage('sharp', 1.7, 'brawn', { missing: 1 }), knock(8)] },
    },
    stories: { name: 'Scars Have Stories', does: 'You hit harder for 7 seconds.', add: [onSelf('hyped', 7)] },
    healer: { name: 'Fast Healer', does: 'Ready again in 8 seconds, not 13.', cooldown: 8 / 13 },
  },
  // ---- Phase Runner
  target_lock: {
    down: { name: 'Locked in Place', does: 'Stuns for 1.2 seconds.', add: [status('stunned', 1.2)] },
    gone: {
      name: 'You Just Missed Me', does: 'Something goes off where you were standing.',
      beside: { at: 'start', shape: round(2.8), heavy: true, shake: 0.3, effects: [damage('blunt', 1.1, 'reflex'), knock(7)] },
    },
    next: { name: 'Next Target', does: 'If it kills, it is ready again, and you are Shielded for 2 seconds.', add: [{ kind: 'refund', to: 'self', when: 'kill' }, { ...onSelf('shielded', 2), when: 'kill' }] },
  },
  fast_forward: {
    slipstream: {
      name: 'Slipstream', does: 'For 4 seconds blades circle you. Run at people.',
      beside: { shape: round(1.9, { duration: 4, tick: 0.4, follow: true, blades: 3 }), effects: [damage('sharp', 0.26, 'reflex')] },
    },
    skip: { name: 'Skip the Recap', does: 'Takes 4.5 seconds off every cooldown, not 2.5.', effects: { hasten: { seconds: 4.5 } } },
    buffer: { name: 'Buffering', does: 'You are Shielded for 4 seconds.', add: [onSelf('shielded', 4)] },
  },
  // ---- Psion
  probing_question: {
    broad: { name: 'A Broad Question', does: 'Almost three times as wide, and it goes 11 metres.', shape: { range: 11, width: 2.2 } },
    leading: { name: 'A Leading Question', does: 'Stuns everyone it goes through for 0.9 seconds.', add: [status('stunned', 0.9)] },
    loaded: { name: 'A Loaded Question', does: 'Hits the Demoralized half as hard again.', effects: { damage: { against: { demoralized: 1.5 } } } },
  },
  psychic_wail: {
    louder: { name: 'Speak Up', does: 'Everyone within 5.4 metres hears it, not 3.6.', shape: { radius: 5.4 } },
    encore: {
      name: 'And Another Thing', does: 'A second later it goes off again, round wherever you are.',
      beside: { shape: later(3.6, 1), shake: 0.25, effects: [damage('emotional', 0.5, 'smarts')] },
    },
    weep: { name: 'Shared Grief', does: 'Leaves them Demoralized for 6 seconds.', add: [status('demoralized', 6)] },
  },
  // ---- Tidecaller
  water_jet: {
    nozzles: { name: 'Three Nozzles', does: 'Three jets in a fan, each a little over half as hard.', power: 0.58, shape: { count: 3, fan: 0.55 } },
    cold: { name: 'Cold Tap', does: 'Slows everyone it goes through for 3 seconds.', add: [slow(3)] },
    drain: {
      name: 'Down the Drain', does: 'Where it ends, a whirlpool pulls them in for 3 seconds.',
      trail: { shape: round(2.6, { duration: 3, tick: 0.5 }), effects: [damage('blunt', 0.1, 'smarts'), pull(0.9, 0.3)] },
    },
  },
  lifeline: {
    retainer: { name: 'Lifelong Cover', does: 'Heals as much again over the next 6 seconds.', add: [{ kind: 'heal', power: 1.1, stat: 'smarts', seconds: 6 }] },
    high_water: { name: 'High Water Mark', does: 'The wave goes 7.5 metres, not 4, and hits harder.', also: { power: 1.4, shape: { radius: 7.5, speed: 11 } } },
    life_ring: { name: 'Life Ring', does: 'Shields for 6 seconds, not 3, and washes off every ailment.', effects: { shielded: { seconds: 6 } }, add: [{ kind: 'cleanse', to: 'target' }] },
  },
  // ---- War Bard
  sonic_spike: {
    surround: { name: 'Surround Sound', does: 'A third of a circle wide, not a narrow line.', shape: { arcHalf: Math.PI / 3 } },
    loop: { name: 'Feedback Loop', does: 'A hit takes 2 seconds off your cooldowns, not 0.8.', effects: { hasten: { seconds: 2 } } },
    ring: {
      name: 'Let It Ring', does: 'A ring of sound rolls out from you as well.',
      beside: { shape: { kind: 'wave', radius: 5.5, speed: 10, width: 0.7 }, shake: 0.15, effects: [damage('shock', 0.7, 'smarts'), knock(5)] },
    },
  },
  fanfare: {
    standing: { name: 'Standing Ovation', does: 'The noise goes 7.5 metres, not 4, and hits harder.', also: { power: 1.7, shape: { radius: 7.5 } } },
    chorus: { name: 'Healing Chorus', does: 'Heals you and allies near you.', add: [{ kind: 'heal', power: 0.9, stat: 'smarts', seconds: 0 }] },
    extended: { name: 'Extended Mix', does: 'You hit harder for 11 seconds, not 7.', effects: { hyped: { seconds: 11 } } },
  },
  // ---- Void Assassin
  marked_for_later: {
    red: { name: 'Marked in Red', does: 'Leaves it bleeding for 6 seconds.', add: [status('bleeding', 6)] },
    absent: {
      name: 'Marked Absent', does: 'Leaves a double of you. They hit it, and it bursts.',
      add: [{ kind: 'decoy', count: 1, seconds: 2.5, spread: 0, to: 'self', burst: [damage('emotional', 0.7, 'smarts'), knock(5)] }],
    },
    good: { name: 'Marked for Good', does: 'Twice as hard on anyone below 35% Health.', effects: { damage: { finish: 2 } } },
  },
  lie_in_wait: {
    over: {
      name: 'The Wait Is Over', does: 'After 3 seconds the dark round you goes off.',
      beside: { shape: later(3.4, 3), heavy: true, shake: 0.4, hitPause: 0.05, effects: [damage('emotional', 1.7, 'smarts'), shove(8)] },
    },
    patience: { name: 'Patience Pays', does: 'You hit harder for 9 seconds, not 5.', effects: { hyped: { seconds: 9 } } },
    rest: { name: 'Lie Back and Mend', does: 'Gives back 10% of your Health.', add: [mend(0.1, { to: 'self' })] },
  },
};

const sidesOf = ({ also, trail }, record) => [record, also, trail].filter(Boolean);
const some = (record, test) => sidesOf(record, record).some(({ effects }) => effects.some(test));
/** The sizes that a Broad Reading makes bigger, by kind of shape. */
export const SIZES = deepFreeze({
  arc: ['range'], cone: ['range'], circle: ['radius'], dash: ['distance'], leap: ['radius'], chain: ['range', 'jumpRange'],
  beam: ['range', 'width'], projectile: ['radius', 'burst', 'range'], line: ['length', 'width'], wave: ['radius'], shadow: ['range'], blink: ['distance'],
});
/** What lasts, and may be made to last longer. Stunned does not: nobody is to be held for good. */
const LASTING = Object.freeze(['slow', 'rush']);
const lasts = ({ kind, id }) => (kind === 'status' && id !== 'stunned') || LASTING.includes(kind);

/**
 * The standard ones. Besides what the others have, `fits(record)` says which skills one is for,
 * `size` makes all it covers so much bigger, and `seconds` all that lasts so much longer.
 */
const STANDARD = {
  expedited: { name: 'Expedited', does: 'Ready again in 30% less time.', cooldown: 0.7, fits: () => true },
  fee_waived: { name: 'Fee Waived', does: 'Costs nothing.', cost: 0, fits: ({ cost }) => cost > 0 },
  punitive: { name: 'Punitive Damages', does: 'Hits 35% harder.', power: 1.35, everywhere: true, fits: (record) => some(record, ({ kind }) => kind === 'damage') },
  broad: { name: 'A Broad Reading', does: 'Covers 30% more ground.', size: 1.3, fits: ({ shape, also }) => Object.hasOwn(SIZES, shape.kind) || Boolean(also) },
  extension: { name: 'Extension Granted', does: 'What it leaves on anyone lasts half as long again.', seconds: 1.5, fits: (record) => some(record, lasts) },
  success_fee: {
    name: 'Success Fee', does: 'A kill with it gives back 6% of your Health.', add: [mend(0.06, { to: 'self', when: 'kill' })],
    fits: ({ hits, effects }) => hits === 'foes' && effects.some(({ kind }) => kind === 'damage'),
  },
};

export const isLasting = lasts;
export const OWN_PROVISOS = deepFreeze(OWN);
export const STANDARD_PROVISOS = Object.freeze(Object.fromEntries(Object.entries(STANDARD).map(([id, entry]) => [id, Object.freeze(entry)])));
