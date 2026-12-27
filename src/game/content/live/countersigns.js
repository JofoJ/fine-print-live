// The countersign of every class: what lands with a skill of the other contract while this
// class's glow is still on the hands. See countersign.js for when. Twenty-four short records of
// effects the game has, so that any two classes play together without a word written for the pair.
//   does     what it does, in plain words
//   self     it is for the caster, and lands on it or round it; the rest land on the foe a skill
//            is meant for, or round the caster if there is none
// Its shape is a circle unless it says otherwise. Nothing here waits: it is felt as the skill lands.

import { deepFreeze } from '../../../core/freeze.js';

// Everything there is to tune is in this file, and nothing else goes by what the numbers are now.

/** How long a glow lasts, in seconds: the time there is to answer it with a skill of the other contract. */
export const GLOW_SECONDS = 4;
/** Turn all of them up or down: it scales what they deal and what they heal. */
export const COUNTERSIGN_WEIGHT = 1;
/** How far from the caster the foe may be that one lands on. */
export const COUNTERSIGN_REACH = 9;

const damage = (type, power, stat, more = {}) => ({ kind: 'damage', type, power: power * COUNTERSIGN_WEIGHT, stat, ...more });
const status = (id, seconds) => ({ kind: 'status', id, seconds, to: 'target' });
const onSelf = (id, seconds) => ({ kind: 'status', id, seconds, to: 'self' });
const slow = (seconds) => ({ kind: 'slow', seconds, to: 'target' });
const pull = (reach, gap) => ({ kind: 'pull', reach, gap });
const rush = (seconds) => ({ kind: 'rush', seconds, to: 'self' });
const hasten = (seconds) => ({ kind: 'hasten', seconds, to: 'self' });
const give = (bars) => ({ kind: 'restore', hp: 0, mp: 0, sp: 0, ...bars, to: 'self' });
const heal = (power) => ({ kind: 'heal', power: power * COUNTERSIGN_WEIGHT, stat: 'smarts', seconds: 0 });
const interrupt = { kind: 'interrupt' };
const round = (radius) => ({ kind: 'circle', radius, range: COUNTERSIGN_REACH });
const SELF = { kind: 'self' };

const ENTRIES = {
  bouncer: {
    does: 'Drags everyone near them into a heap.', shape: round(4.5),
    effects: [damage('blunt', 0.4, 'grit'), pull(4.5, 0.3), interrupt], heavy: true,
  },
  crossing_guard: {
    does: 'Shields you for 2 seconds and stops them where they stand.', shape: round(2.4),
    effects: [damage('blunt', 0.6, 'grit'), slow(2), onSelf('shielded', 2)],
  },
  forklift_operator: {
    does: 'A dropped load: heavy, and they crawl out from under it.', shape: round(2.2),
    effects: [damage('blunt', 1, 'brawn'), slow(2.5)], heavy: true,
  },
  courier: {
    does: 'Takes a second off every cooldown and puts you at a run.', self: true, shape: SELF,
    effects: [hasten(1), rush(2)],
  },
  repo_agent: {
    does: 'A quick cut that takes their moment away, and 5 Stamina with it.', shape: round(1.6),
    effects: [damage('sharp', 0.9, 'reflex'), interrupt, give({ sp: 5 })],
  },
  line_cook: {
    does: 'A chop and a splash of hot oil.', shape: round(2),
    effects: [damage('sharp', 0.45, 'brawn'), damage('fire', 0.45, 'brawn')],
  },
  barber: {
    does: 'One close cut, always critical, that bleeds.', shape: round(1.2),
    effects: [damage('sharp', 0.6, 'reflex', { crit: true }), status('bleeding', 3)],
  },
  electrician: {
    does: 'A spark that jumps to three more.', shape: { kind: 'chain', range: COUNTERSIGN_REACH, jumps: 3, jumpRange: 4.5 },
    effects: [damage('shock', 0.55, 'smarts')],
  },
  exterminator: {
    does: 'A puff of poison.', shape: round(2.8),
    effects: [damage('toxic', 0.35, 'smarts'), status('poisoned', 4)],
  },
  pyrotechnician: {
    does: 'A small explosion, and they burn.', shape: round(2.4),
    effects: [damage('fire', 0.6, 'smarts'), status('burning', 3)],
  },
  notary: {
    does: 'A seal on the floor: they lose heart, and pace.', shape: round(2.6),
    effects: [damage('emotional', 0.5, 'smarts'), status('demoralized', 5), slow(1.5)],
  },
  auditor: {
    does: 'Flags everyone round them, for the skill it lands with.', shape: round(3),
    effects: [damage('emotional', 0.35, 'smarts'), status('flagged', 5)],
  },
  day_trader: {
    does: 'A blow of any kind at all, and whatever comes with it.', shape: round(1.8),
    effects: [damage('random', 0.8, 'charm')],
  },
  process_server: {
    does: 'A knife in them, half as deep again from behind.', shape: round(1.2),
    effects: [damage('sharp', 0.9, 'reflex', { behind: 1.5 }), status('flagged', 4)],
  },
  temp: {
    does: 'Something small, and 5 MP and 5 Stamina for your trouble.', shape: round(1.8),
    effects: [damage('blunt', 0.5, 'smarts'), give({ mp: 5, sp: 5 })],
  },
  paramedic: {
    does: 'Ground that heals you, where you come to rest.', self: true, hits: 'allies',
    shape: { kind: 'circle', radius: 2.4, range: 0, duration: 3, tick: 1 }, effects: [heal(0.06)],
  },
  lifeguard: {
    does: 'A splash that soaks them.', shape: round(3),
    effects: [damage('blunt', 0.4, 'grit'), status('soaked', 6)],
  },
  pharmacist: {
    does: 'A dose for them and one for you: you hit harder for 4 seconds.', shape: round(1.8),
    effects: [damage('toxic', 0.45, 'smarts'), onSelf('hyped', 4)],
  },
  grief_counselor: {
    does: 'Takes something out of them and gives you a little of it.', shape: round(2.2),
    effects: [damage('emotional', 0.6, 'smarts'), give({ share: 0.025 })],
  },
  roadie: {
    does: 'Feedback: a blast that stuns for a moment.', shape: round(2.4),
    effects: [damage('shock', 0.5, 'charm'), status('stunned', 0.5)],
  },
  influencer: {
    does: 'Everyone looks. They lose heart and you find your stride.', shape: round(2.6),
    effects: [damage('emotional', 0.55, 'charm'), status('demoralized', 3), rush(2)],
  },
  auctioneer: {
    does: 'The gavel, on their head.', shape: round(1.6),
    effects: [damage('blunt', 1, 'charm'), interrupt], heavy: true,
  },
  stunt_double: {
    does: 'A hard landing, up to twice as hard the more hurt you are.', shape: round(2),
    effects: [damage('blunt', 0.65, 'brawn', { missing: 1 })], heavy: true,
  },
  rodeo_clown: {
    does: 'Leaves a likeness of you behind that they go for, and that bursts.', self: true, shape: SELF,
    effects: [{
      kind: 'decoy', count: 1, seconds: 2, spread: 0, to: 'self',
      burst: [damage('emotional', 0.7, 'reflex'), status('demoralized', 3)],
    }],
  },
};

export const countersignId = (cls) => `countersign_${cls}`;

/** Class id -> its countersign, a record as attacks.js wants it. Its `cls` gives it its colour. */
export const COUNTERSIGNS = deepFreeze(Object.fromEntries(Object.entries(ENTRIES).map(([cls, { self = false, heavy = false, ...entry }]) => [cls, {
  id: countersignId(cls), name: 'Countersigned', cls, self, heavy, hits: self ? 'self' : 'foes', hitPause: heavy ? 0.06 : 0.04,
  shake: heavy ? 0.35 : 0.2, aoe: true, strikes: null, ...entry,
}])));

const BY_ID = new Map(Object.values(COUNTERSIGNS).map((record) => [record.id, record]));
/** The countersign with this id, or null. */
export const countersignById = (id) => BY_ID.get(id) ?? null;
