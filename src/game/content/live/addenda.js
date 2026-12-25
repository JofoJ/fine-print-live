// The Addenda of The Season: what a sponsor adds to a contestant for the rest of a run. Each
// fills one slot and comes in three rarities, a value for each. `perks` are perk records
// like any other, one for each rarity, which `derive` reads beside those of race, class and gear.

import { deepFreeze } from '../../../core/freeze.js';
import { HASTE_SECONDS } from '../convert.js';

export const RARITIES = Object.freeze(['common', 'uncommon', 'rare']);
export const ADDENDUM_SLOTS = deepFreeze({ attack: 'Attack', dodge: 'Dodge', skill: 'Skill', opening: 'Opening', encore: 'Encore' });
/** All that a sheet has room for in a season: one a slot, and one Joint Venture beside them. */
export const HELD_SLOTS = deepFreeze({ ...ADDENDUM_SLOTS, venture: 'Joint Venture' });
/** The rarity a Joint Venture is held at. It comes in one, which nothing raises. */
export const JOINT = RARITIES.length;

/** The Encore of whoever has signed for none: a shock wave that stops what it hits. */
export const PLAIN_ENCORE = deepFreeze({ act: 'wave', type: 'blunt', power: 2 });

/** How much of the main game's gauge is a second of a rush: see perkRules.js. */
const GAUGE_PER_SECOND = 50;
const percent = (share) => `${Math.round(share * 100)}%`;
/** A third swing hits everyone in reach on one step, and what it sets off comes once. */
const ONCE_A_SWING = 0.3;

/** `values` are by rarity. `perk` and `does` make the record and the words of one; `aside` is Clause's. */
const addendum = (id, name, sponsor, slot, values, perk, does, aside) => [id, {
  id, name, sponsor, slot, perks: values.map(perk), texts: values.map(does), aside,
}];

export const ADDENDA = deepFreeze(Object.fromEntries([
  addendum('damp_handshake', 'Damp Handshake', 'duchess', 'attack', [4, 5, 7],
    (seconds) => ({ leaves: [{ id: 'soaked', seconds }] }),
    (n) => `Your third hit leaves enemies Soaked for ${n} seconds.`, 'Gloves are considered an insult.'),
  addendum('loose_connection', 'Loose Connection', 'duchess', 'dodge', [1, 1.4, 1.8],
    (power) => ({ triggers: [{ on: 'dodge', type: 'shock', power, radius: 2.4, every: 0, combos: true }] }),
    (n) => `Each dodge leaves a burst of shock behind, at ${percent(n)} power.`, 'Do not have it looked at.'),
  addendum('billed_by_the_bolt', 'Billed by the Bolt', 'duchess', 'skill', [2, 3, 4],
    (bolts) => ({ triggers: [{ on: 'cast', type: 'shock', power: 0.35, radius: 7, bolts, every: 0.5, combos: true }] }),
    (n) => `Using a skill also throws lightning at the ${n} nearest enemies.`, 'Itemized. Every one of them.'),
  addendum('weather_advisory', 'Weather Advisory', 'duchess', 'opening', [6, 8, 11],
    (seconds) => ({ triggers: [{ on: 'live', type: 'shock', status: { id: 'soaked', seconds }, every: 0 }] }),
    (n) => `As a fight begins, every enemy is Soaked for ${n} seconds.`, 'It was sunny until you signed.'),
  addendum('grand_overture', 'Grand Overture', 'duchess', 'encore', [2, 2.7, 3.5],
    (power) => ({ encore: { act: 'lightning', type: 'shock', power } }),
    (n) => `Lightning strikes every enemy at ${percent(n)} power, and jumps from each Soaked one to the next at half that.`, 'Ear protection is an Addendum of its own.'),

  addendum('second_opinion', 'Second Opinion', 'vex', 'attack', [0.12, 0.17, 0.23],
    (crit) => ({ crit }),
    (n) => `${percent(n)} of your hits are critical, for half as much again.`, 'Vex asked for one once. Once.'),
  addendum('missed_appointment', 'Missed Appointment', 'vex', 'dodge', [1, 1.5, 2],
    (seconds) => ({ onDodge: seconds / HASTE_SECONDS }),
    (n) => `Dodging through an attack takes ${n} ${n === 1 ? 'second' : 'seconds'} off your cooldowns.`, 'The fee is still payable by them.'),
  addendum('first_impression', 'First Impression', 'vex', 'skill', [1.35, 1.5, 1.7],
    (opener) => ({ opener }),
    (n) => `Your first hit on each enemy deals ${percent(n - 1)} more. Leave one alone for 5 seconds and it counts again.`, 'You only get several.'),
  addendum('professional_entrance', 'Professional Entrance', 'vex', 'opening', [4, 5, 7],
    (seconds) => ({ startGauge: seconds * GAUGE_PER_SECOND }),
    (n) => `For the first ${n} seconds of a fight you move faster and your cooldowns run twice as fast.`, 'Walk in as if you were paid to.'),
  addendum('curtain_call', 'Curtain Call', 'vex', 'encore', [1.6, 2.2, 2.8],
    (power) => ({ encore: { act: 'curtain', type: 'sharp', power } }),
    (n) => `You vanish, then strike each enemy once from behind. Each strike is critical, at ${percent(n)} power.`, 'Take the bow after. Not during.'),

  addendum('gentle_suggestion', 'Gentle Suggestion', 'kindly_void', 'attack', [3, 4, 5],
    (reach) => ({ triggers: [{ on: 'third', type: 'emotional', pull: reach, radius: reach, every: ONCE_A_SWING }] }),
    (n) => `Your third hit pulls in every enemy within ${n} metres.`, 'It only suggests. They do come, though.'),
  addendum('polite_absence', 'Polite Absence', 'kindly_void', 'dodge', [1.6, 2.2, 3],
    (dodgeShield) => ({ dodgeShield }),
    (n) => `Each dodge leaves you Shielded for ${n} seconds.`, 'The Void sat in for you.'),
  addendum('sympathy_pains', 'Sympathy Pains', 'kindly_void', 'skill', [0.4, 0.55, 0.75],
    (grudge) => ({ grudge }),
    (n) => `After a hit lands on you, your next skill that strikes enemies deals ${percent(n)} more.`, 'It felt that too. Now they will.'),
  addendum('warm_welcome', 'Warm Welcome', 'kindly_void', 'opening', [5, 7, 9],
    (seconds) => ({ triggers: [{ on: 'live', type: 'emotional', status: { id: 'taunted', seconds }, shield: seconds, every: 0 }] }),
    (n) => `As a fight begins, every enemy comes for you, and you are Shielded for ${n} seconds.`, 'It told them you were lonely.'),
  addendum('void_says_hello', 'The Void Says Hello', 'kindly_void', 'encore', [2.6, 3.5, 4.5],
    (power) => ({ encore: { act: 'well', type: 'emotional', power } }),
    (n) => `A well opens ahead of you, drags in the whole room and shuts on it, at ${percent(n)} power.`, 'It has been practising the greeting.'),

  addendum('heavy_percussion', 'Heavy Percussion', 'brazen_choir', 'attack', [0.8, 1.1, 1.5],
    (power) => ({ triggers: [{ on: 'third', type: 'blunt', power, radius: 2.2, every: ONCE_A_SWING }] }),
    (n) => `Your third hit sets off a blast where it lands, at ${percent(n)} power.`, 'You are the drum. No: they are.'),
  addendum('recoil', 'Recoil', 'brazen_choir', 'dodge', [2, 2.7, 3.5],
    (power) => ({ triggers: [{ on: 'dodge', type: 'blunt', power, radius: 2.8, every: 3 }] }),
    (n) => `Every 3 seconds, a dodge fires a cannon at your feet, at ${percent(n)} power.`, 'Aimed at the floor. Mostly.'),
  addendum('twelve_part_harmony', 'Twelve-Part Harmony', 'brazen_choir', 'skill', [0.15, 0.21, 0.28],
    (echo) => ({ echo, echoAll: true }),
    (n) => `Skills that strike enemies repeat at half strength ${percent(n)} of the time.`, 'Each of the twelve wanted a go.'),
  addendum('opening_salvo', 'Opening Salvo', 'brazen_choir', 'opening', [2, 3, 4],
    (shells) => ({ triggers: [{ on: 'live', type: 'blunt', power: 1.5, radius: 1.2, shells, every: 0 }] }),
    (n) => `As a fight begins, a shell lands on each of ${n} enemies.`, 'Knocking was considered.'),
  addendum('full_broadside', 'Full Broadside', 'brazen_choir', 'encore', [1, 1.35, 1.75],
    (power) => ({ encore: { act: 'shells', type: 'blunt', power } }),
    (n) => `Twelve shells come down across the room, at ${percent(n)} power each.`, 'One for each cannon. None were spared.'),
]));

/** What two sponsors add between them, for whoever holds an Addendum of each: one a run, beside the slots. */
const venture = (id, name, sponsors, perk, does, aside) => [id, { id, name, sponsors, sponsor: sponsors[0], slot: 'venture', perk, does, aside }];

export const JOINT_VENTURES = deepFreeze(Object.fromEntries([
  venture('slippery_when_grounded', 'Slippery When Grounded', ['duchess', 'vex'],
    { triggers: [{ on: 'evaded', type: 'shock', status: { id: 'soaked', seconds: 5 }, radius: 4, every: 0, charge: true }] },
    'Dodging through an attack Soaks every enemy within 4 metres, and your next hit is shock.', 'Vex moves. The Duchess mops.'),
  venture('resonant_frequency', 'Resonant Frequency', ['duchess', 'brazen_choir'],
    { burstType: 'shock' },
    'Your Encore, and all that your Addenda set off, is shock, and conducts through the Soaked.', 'They found the note. It was the building\u2019s.'),
  venture('after_you', 'After You', ['kindly_void', 'vex'],
    { freeRoll: 1.5 },
    'A hit that lands on you readies your dodge. That one is free, and goes half as far again.', 'No, please. They insist.'),
  venture('come_closer', 'Come Closer', ['kindly_void', 'brazen_choir'],
    { pullMult: 2 },
    'Enemies you pull take double from your next blast or skill within 4 seconds.', 'Closer. A little more. There.'),
]));

/** The Joint Ventures a sponsor could bring to these sheets: both its partner's Addenda and its own are held, and no Venture is. */
export function venturesFor(sponsor, sheets) {
  const givers = ({ addenda = {} }) => new Set(Object.keys(ADDENDUM_SLOTS).map((slot) => ADDENDA[addenda[slot]?.id]?.sponsor));
  return Object.values(JOINT_VENTURES).filter(({ sponsors }) => sponsors.includes(sponsor)
    && sheets.every((sheet) => !sheet.addenda?.venture && sponsors.every((each) => givers(sheet).has(each))));
}

/** The record of an Addendum or a Joint Venture. */
export const addendumById = (id) => ADDENDA[id] ?? JOINT_VENTURES[id];

/**
 * A held or offered { id, rarity } as a player reads it: { name, sponsor, sponsors, slot, rarity, kind, does,
 * aside }, all words but the ids of who gives it. `kind` is its slot and rarity in one.
 */
export function readAddendum({ id, rarity }) {
  const joint = JOINT_VENTURES[id];
  if (joint) return { ...joint, slot: HELD_SLOTS.venture, rarity: 'joint', kind: HELD_SLOTS.venture };
  const { name, sponsor, slot, texts, aside } = ADDENDA[id];
  return {
    name, sponsor, sponsors: [sponsor], slot: ADDENDUM_SLOTS[slot], rarity: RARITIES[rarity],
    kind: `${ADDENDUM_SLOTS[slot]}, ${RARITIES[rarity]}`, does: texts[rarity], aside,
  };
}

/** Who gives Addenda in a season. */
export const ADDENDUM_SPONSORS = Object.freeze([...new Set(Object.values(ADDENDA).map(({ sponsor }) => sponsor))]);

/** The perk records of the Addenda a sheet holds, in the slots' order. The show's sheets hold none. */
export function addendumPerks({ addenda = {} }) {
  return Object.keys(HELD_SLOTS).filter((slot) => addenda[slot])
    .map((slot) => JOINT_VENTURES[addenda[slot].id]?.perk ?? ADDENDA[addenda[slot].id].perks[addenda[slot].rarity]);
}
