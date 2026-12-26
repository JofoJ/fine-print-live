// The Addenda of The Season: what a sponsor adds to a contestant for the rest of a run. Each
// comes in three rarities, a value for each. A sponsor has one for every slot, which takes the place
// of what was there, and three Endorsements, which take no slot and add up. `perks` are perk records
// like any other, one for each rarity, which `derive` reads beside those of race, class and gear.

import { deepFreeze } from '../../../core/freeze.js';
import { HASTE_SECONDS } from '../convert.js';

export const RARITIES = Object.freeze(['common', 'uncommon', 'rare']);
export const ADDENDUM_SLOTS = deepFreeze({ attack: 'Attack', dodge: 'Dodge', skill: 'Skill', opening: 'Opening', encore: 'Encore' });
/** What an Addendum without a slot is called. On a sheet it stands under its own id, so any number fit. */
export const ENDORSEMENT = 'Endorsement';
/** The rarity a Joint Venture is held at. It comes in one, which nothing raises. */
export const JOINT = RARITIES.length;

/** The Encore of whoever has signed for none: a shock wave that stops what it hits. */
export const PLAIN_ENCORE = deepFreeze({ act: 'wave', type: 'blunt', power: 2 });

/** How much of the main game's gauge is a second of a rush: see perkRules.js. */
const GAUGE_PER_SECOND = 50;
const percent = (share) => `${Math.round(share * 100)}%`;
/** A third swing hits everyone in reach on one step, and what it sets off comes once. */
const ONCE_A_SWING = 0.3;
/** What a turn of a status is worth, for a perk that adds turns: see derive.js. */
const STATUS_TURN_SECONDS = 3;
/** What thorns are multiplied by: see classPerks.js. */
const THORNS_FACTOR = 8;
/** Points of `dodge` that take one off a dodge's Stamina: see derive.js. */
const DODGE_PER_STAMINA = 0.04;

/** `values` are by rarity. `perk` and `does` make the record and the words of one; `aside` is Clause's. */
const addendum = (id, name, sponsor, slot, values, perk, does, aside) => [id, {
  id, name, sponsor, slot, endorsement: false, perks: values.map(perk), texts: values.map(does), aside,
}];
/** The same for one that takes no slot. */
const endorsement = (id, name, sponsor, values, perk, does, aside) => {
  const [, record] = addendum(id, name, sponsor, id, values, perk, does, aside);
  return [id, { ...record, endorsement: true }];
};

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
  endorsement('old_money', 'Old Money', 'duchess', [1.15, 1.22, 1.32],
    (comboMult) => ({ comboMult }),
    (n) => `Your combos deal ${percent(n - 1)} more.`, 'It has always been in the family. So has the lightning.'),
  endorsement('lingering_weather', 'Lingering Weather', 'duchess', [2, 3, 4.5],
    (seconds) => ({ statusTurns: seconds / STATUS_TURN_SECONDS }),
    (n) => `What you leave on enemies lasts ${n} seconds longer. Being stunned does not.`, 'She does not do short visits.'),
  endorsement('static_build_up', 'Static Build-Up', 'duchess', [0.03, 0.045, 0.06],
    (mpRegen) => ({ mpRegen }),
    (n) => `You regain ${percent(n * 10 / 3)} of your MP every 10 seconds.`, 'Shuffle your feet. Carpet is best.'),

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
  endorsement('where_it_hurts', 'Where It Hurts', 'vex', [1.8, 2.1, 2.5],
    (critMult) => ({ critMult }),
    (n) => `Your critical hits deal ${percent(n - 1)} more, rather than 50%.`, 'She has a chart. It is well worn.'),
  endorsement('bend_your_knees', 'Bend Your Knees', 'vex', [2, 3, 4],
    (stamina) => ({ dodge: stamina * DODGE_PER_STAMINA }),
    (n) => `Dodging costs ${n} less Stamina.`, 'She has said it five times now.'),
  endorsement('on_a_roll', 'On a Roll', 'vex', [0.04, 0.06, 0.08],
    (momentum) => ({ momentum }),
    (n) => `Each kill and each combo adds ${percent(n)} to your damage until the fight ends, up to 30%.`, 'Do not look down. Do not look anywhere.'),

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
  endorsement('equal_and_opposite', 'Equal and Opposite', 'kindly_void', [1, 1.5, 2.2],
    (times) => ({ thorns: times / THORNS_FACTOR }),
    (n) => `Enemies who hit you from up close take ${percent(n)} of that hit back.`, 'It is only being fair.'),
  endorsement('more_of_you', 'More of You', 'kindly_void', [1.08, 1.12, 1.18],
    (hpMult) => ({ hpMult }),
    (n) => `Your maximum Health is ${percent(n - 1)} higher.`, 'It had some spare. Do not ask whose.'),
  endorsement('a_quiet_word', 'A Quiet Word', 'kindly_void', [1, 1.5, 2],
    (shield) => ({ triggers: [{ on: 'cast', type: 'emotional', shield, every: 4 }] }),
    (n) => `Every 4 seconds, using a skill leaves you Shielded for ${n} ${n === 1 ? 'second' : 'seconds'}.`, 'The word is "careful".'),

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
  endorsement('full_volume', 'Full Volume', 'brazen_choir', [1.15, 1.22, 1.32],
    (aoeMult) => ({ aoeMult }),
    (n) => `Skills that strike an area deal ${percent(n - 1)} more.`, 'There is no other setting.'),
  endorsement('popular_demand', 'By Popular Demand', 'brazen_choir', [1.2, 1.35, 1.55],
    (encoreRate) => ({ encoreRate }),
    (n) => `Your Encore charges ${percent(n - 1)} faster.`, 'The demand was measured in the front row.'),
  endorsement('final_chord', 'Final Chord', 'brazen_choir', [0.6, 0.85, 1.15],
    (power) => ({ triggers: [{ on: 'kill', type: 'blunt', power, radius: 2.4, every: 0 }] }),
    (n) => `Enemies you finish go off with a blast, at ${percent(n)} power.`, 'They were flat. Now they are flatter.'),

  addendum('leaking_flask', 'Leaking Flask', 'grubb', 'attack', [5, 6, 8],
    (seconds) => ({ leaves: [{ id: 'poisoned', seconds }] }),
    (n) => `Your third hit leaves enemies Poisoned for ${n} seconds.`, 'The cork is an optional extra.'),
  addendum('dropped_bottle', 'Dropped Bottle', 'grubb', 'dodge', [3, 4, 6],
    (seconds) => ({ triggers: [{ on: 'dodge', type: 'toxic', power: 0.4, radius: 2.4, leaves: { id: 'poisoned', seconds }, every: 0, combos: true }] }),
    (n) => `Each dodge breaks a bottle behind you, at 40% power. It leaves enemies Poisoned for ${n} seconds.`, 'You break it, they bought it.'),
  addendum('side_effects', 'Side Effects', 'grubb', 'skill', [0.1, 0.14, 0.2],
    (perStatus) => ({ perStatus }),
    (n) => `Your hits deal ${percent(n)} more for each ailment the enemy has, up to four.`, 'The leaflet folds out to nine feet.'),
  addendum('morning_dose', 'Morning Dose', 'grubb', 'opening', [0.06, 0.09, 0.13],
    (heal) => ({ triggers: [{ on: 'live', type: 'toxic', heal, every: 0 }] }),
    (n) => `As a fight begins, you heal ${percent(n)} of your Health.`, 'Take with food. Take with anything.'),
  addendum('last_orders', 'Last Orders', 'grubb', 'encore', [1.7, 2.3, 3],
    (power) => ({ encore: { act: 'wave', type: 'toxic', power, leaves: { id: 'poisoned', seconds: 8 }, heal: 0.2 } }),
    (n) => `You heal 20% of your Health, and everyone within 5 metres is thrown back at ${percent(n)} power and Poisoned for 8 seconds.`, 'One for you. The rest for them.'),
  endorsement('daughters_recipe', 'The Daughter\u2019s Recipe', 'grubb', [1.25, 1.4, 1.6],
    (itemMult) => ({ itemMult }),
    (n) => `Potions, food and drink give you ${percent(n - 1)} more.`, 'She found out what the first ingredient was.'),
  endorsement('extra_strength', 'Extra Strength', 'grubb', [1.3, 1.5, 1.8],
    (dotMult) => ({ dotMult }),
    (n) => `Poisoned, Burning and Bleeding deal ${percent(n - 1)} more.`, 'The first strength was a trial.'),
  endorsement('it_is_catching', 'It Is Catching', 'grubb', [0.3, 0.45, 0.6],
    (power) => ({ triggers: [{ on: 'kill', type: 'toxic', power, radius: 2.6, leaves: { id: 'poisoned', seconds: 5 }, every: 0 }] }),
    (n) => `Enemies you finish burst, at ${percent(n)} power. The burst leaves the rest Poisoned for 5 seconds.`, 'They were going to share it anyway.'),

  addendum('second_hand_blade', 'Second-Hand Blade', 'ossuary', 'attack', [5, 6, 8],
    (seconds) => ({ leaves: [{ id: 'bleeding', seconds }] }),
    (n) => `Your third hit leaves enemies Bleeding for ${n} seconds.`, 'One previous owner. He is still attached.'),
  addendum('bone_to_pick', 'Bone to Pick', 'ossuary', 'dodge', [1, 2, 3],
    (bolts) => ({ triggers: [{ on: 'dodge', type: 'sharp', power: 0.5, radius: 6, bolts, leaves: { id: 'bleeding', seconds: 4 }, every: 0, combos: true }] }),
    (n) => `Each dodge throws a bone at the ${n === 1 ? 'nearest enemy' : `${n} nearest enemies`}, at 50% power. It leaves them Bleeding for 4 seconds.`, 'She would like them back, eventually.'),
  addendum('estate_sale', 'Estate Sale', 'ossuary', 'skill', [1.35, 1.55, 1.8],
    (execute) => ({ execute }),
    (n) => `Your hits deal ${percent(n - 1)} more to enemies under 30% Health.`, 'Everything must go. Them first.'),
  addendum('reading_of_the_will', 'Reading of the Will', 'ossuary', 'opening', [0.12, 0.16, 0.22],
    (cull) => ({ triggers: [{ on: 'live', type: 'sharp', cull, every: 0 }] }),
    (n) => `As a fight begins, every enemy loses ${percent(n)} of its Health. A boss loses a third of that.`, 'They have been left less than they hoped.'),
  addendum('final_viewing', 'Final Viewing', 'ossuary', 'encore', [1.6, 2.1, 2.7],
    (power) => ({ encore: { act: 'verdict', type: 'sharp', power, missing: 1, leaves: { id: 'bleeding', seconds: 8 } } }),
    (n) => `Every enemy is struck at ${percent(n)} power, up to double the less Health it has, and left Bleeding for 8 seconds.`, 'Please form an orderly line. It moves.'),
  endorsement('hand_me_downs', 'Hand-Me-Downs', 'ossuary', [0.015, 0.022, 0.032],
    (killHeal) => ({ killHeal }),
    (n) => `Each enemy you finish heals you by ${(n * 100).toFixed(1)}% of your Health.`, 'They were nearly finished with it.'),
  endorsement('quick_burial', 'Quick Burial', 'ossuary', [0.6, 0.9, 1.3],
    (killCooldown) => ({ killCooldown }),
    (n) => `Each enemy you finish takes ${n} seconds off your cooldowns.`, 'There is a queue. There is always a queue.'),
  endorsement('deep_cuts', 'Deep Cuts', 'ossuary', [1.12, 1.18, 1.26],
    (sharp) => ({ dealt: { sharp, blunt: sharp } }),
    (n) => `Your sharp and blunt damage is ${percent(n - 1)} higher.`, 'On the prices as well. Mostly on them.'),

  addendum('flammable_contents', 'Flammable Contents', 'unit_7', 'attack', [4, 5, 7],
    (seconds) => ({ leaves: [{ id: 'burning', seconds }] }),
    (n) => `Your third hit leaves enemies Burning for ${n} seconds.`, 'The label is on the inside.'),
  addendum('left_on_the_doorstep', 'Left on the Doorstep', 'unit_7', 'dodge', [1.4, 1.9, 2.5],
    (power) => ({ triggers: [{ on: 'dodge', type: 'fire', power, radius: 2.8, delay: 0.9, leaves: { id: 'burning', seconds: 4 }, every: 1.2, combos: true }] }),
    (n) => `Each dodge leaves a crate behind. A second later it goes up, at ${percent(n)} power, and leaves enemies Burning for 4 seconds.`, 'You were out. They were not.'),
  addendum('bulk_rate', 'Bulk Rate', 'unit_7', 'skill', [0.06, 0.085, 0.12],
    (crowded) => ({ crowded }),
    (n) => `Your hits deal ${percent(n)} more for each other enemy that is up, to five.`, 'It cannot quote for one.'),
  addendum('everyone_gets_one', 'Everyone Gets One', 'unit_7', 'opening', [0.6, 0.85, 1.15],
    (power) => ({ triggers: [{ on: 'live', type: 'fire', power, radius: 1, shells: 24, leaves: { id: 'burning', seconds: 4 }, every: 0 }] }),
    (n) => `As a fight begins, a crate lands on every enemy, at ${percent(n)} power, and leaves them Burning for 4 seconds.`, 'Nobody ordered these. Everybody signed.'),
  addendum('bulk_delivery', 'Bulk Delivery', 'unit_7', 'encore', [0.6, 0.8, 1.05],
    (power) => ({ encore: { act: 'shells', type: 'fire', power, count: 24, leaves: { id: 'burning', seconds: 4 } } }),
    (n) => `Two dozen crates come down across the room, at ${percent(n)} power each, and leave enemies Burning for 4 seconds.`, 'There is no smaller size.'),
  endorsement('rounded_up', 'Rounded Up', 'unit_7', [1, 2, 3],
    (parcelItems) => ({ parcelItems }),
    (n) => `Every Parcel you open has ${n} more ${n === 1 ? 'item' : 'items'} in it.`, 'To the nearest pallet.'),
  endorsement('overstock', 'Overstock', 'unit_7', [0.2, 0.3, 0.42],
    (itemSave) => ({ itemSave }),
    (n) => `${percent(n)} of the time, an item you use is not used up.`, 'It sent two. It always sends two.'),
  endorsement('chain_of_custody', 'Chain of Custody', 'unit_7', [0.4, 0.55, 0.75],
    (power) => ({ triggers: [{ on: 'kill', type: 'fire', power, radius: 2.6, leaves: { id: 'burning', seconds: 4 }, every: 0 }] }),
    (n) => `Enemies you finish catch fire, at ${percent(n)} power, and leave those near them Burning for 4 seconds.`, 'Each must sign for the next.'),

  addendum('weight_of_gold', 'Weight of Gold', 'murn', 'attack', [0.03, 0.045, 0.06],
    (richDealt) => ({ richDealt }),
    (n) => `Your swings deal ${(n * 100).toFixed(1).replace('.0', '')}% more for every 50 gold on you, up to 400 gold.`, 'He suggests a sock.'),
  addendum('exit_fee', 'Exit Fee', 'murn', 'dodge', [4, 6, 8],
    (seconds) => ({ triggers: [{ on: 'evaded', type: 'blunt', status: { id: 'flagged', seconds }, radius: 4, every: 0, shows: true }] }),
    (n) => `Dodging through an attack leaves every enemy within 4 metres Flagged for ${n} seconds.`, 'They left the contract early.'),
  addendum('late_fee', 'Late Fee', 'murn', 'skill', [2, 3, 5],
    (bolts) => ({ triggers: [{ on: 'cast', type: 'blunt', power: 0.25, radius: 7, bolts, leaves: { id: 'flagged', seconds: 4 }, every: 0.5 }] }),
    (n) => `Using a skill also throws a coin at the ${n} nearest enemies, at 25% power. It leaves them Flagged for 4 seconds.`, 'It was due before they were born.'),
  addendum('opening_balance', 'Opening Balance', 'murn', 'opening', [5, 7, 10],
    (seconds) => ({ triggers: [{ on: 'live', type: 'blunt', status: { id: 'flagged', seconds }, every: 0 }] }),
    (n) => `As a fight begins, every enemy is Flagged for ${n} seconds.`, 'They have been in the red since breakfast.'),
  addendum('hostile_takeover', 'Hostile Takeover', 'murn', 'encore', [1.5, 2, 2.6],
    (power) => ({ encore: { act: 'verdict', type: 'blunt', power, rich: 1 / 8 } }),
    (n) => `Every enemy is struck at ${percent(n)} power, and more for every 50 gold on you: double with 400.`, 'The bridge has been informed.'),
  endorsement('compound_interest', 'Compound Interest', 'murn', [0.08, 0.12, 0.17],
    (interestRate) => ({ interestRate }),
    (n) => `Clearing a room pays you ${percent(n)} of the gold on you, up to 50.`, 'It compounds whether you are in or not.'),
  endorsement('preferred_rates', 'Preferred Rates', 'murn', [0.85, 0.75, 0.65],
    (priceMult) => ({ priceMult }),
    (n) => `Everything in the shop costs ${percent(1 - n)} less.`, 'He owns the shop. He owns the word "shop".'),
  endorsement('small_claims', 'Small Claims', 'murn', [2, 3, 4],
    (pickpocket) => ({ pickpocket }),
    (n) => `Your first hit on each enemy knocks ${n} gold out of it.`, 'All of them are small. There are many.'),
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
  venture('bedside_manner', 'Bedside Manner', ['kindly_void', 'grubb'],
    { shieldHeal: 0.015 },
    'In a fight, being Shielded heals you by 1.5% of your Health a second.', 'It holds your hand. She holds the spoon.'),
  venture('gas_leak', 'Gas Leak', ['grubb', 'brazen_choir'],
    { burstLeaves: { id: 'poisoned', seconds: 5 } },
    'All that your Addenda set off also leaves enemies Poisoned for 5 seconds.', 'The twelfth cannon has been told to stop humming.'),
  venture('cause_of_death', 'Cause of Death', ['grubb', 'ossuary'],
    { perStatus: 0.12, dotSpread: true },
    'Your hits deal 12% more for each ailment the enemy has, and Poisoned passes to another when its holder falls.', 'Both have filled in the form. The answers differ.'),
  venture('cut_to_the_bone', 'Cut to the Bone', ['vex', 'ossuary'],
    { critLeaves: { id: 'bleeding', seconds: 5 } },
    'Your critical hits leave enemies Bleeding for 5 seconds.', 'Vex finds the spot. Madame Ossuary finds a buyer.'),
  venture('estate_tax', 'Estate Tax', ['ossuary', 'murn'],
    { foreclose: 0.12 },
    'An enemy left with less than 12% of its Health by your hit is finished. A boss is not.', 'They split it down the middle. Both middles.'),
  venture('pressure_cooker', 'Pressure Cooker', ['duchess', 'unit_7'],
    { steam: 1.5 },
    'Fire on a Soaked enemy deals half as much again, rather than less.', 'Neither read the other\u2019s safety leaflet. There is only one leaflet.'),
  venture('buy_one_get_one', 'Buy One, Get One', ['unit_7', 'brazen_choir'],
    { shellMult: 2 },
    'Every shell and crate that your Addenda bring down comes down twice.', 'Unit 7 wept. It was coolant.'),
  venture('volume_discount', 'Volume Discount', ['unit_7', 'murn'],
    { killGold: 3, killCooldown: 0.5 },
    'Each enemy you finish pays 3 gold and takes half a second off your cooldowns.', 'The discount is applied to them.'),
  venture('loyalty_card', 'Loyalty Card', ['grubb', 'murn'],
    { killHeal: 0.01, itemSave: 0.25, itemMult: 1.25 },
    'Items give a quarter more and are kept a quarter of the time, and each enemy you finish heals you by 1%.', 'The tenth one is free. Nobody has reached the tenth.'),
]));

/** Where a sheet may hold an Addendum of one sponsor's: a slot, or an Endorsement's own place. */
export const OWN_PLACES = deepFreeze({
  ...ADDENDUM_SLOTS, ...Object.fromEntries(Object.values(ADDENDA).filter((each) => each.endorsement).map(({ id }) => [id, ENDORSEMENT])),
});
/** All that a sheet has room for in a season, by where it is held: one a slot, one Joint Venture, and every Endorsement. */
export const HELD_SLOTS = deepFreeze({ ...ADDENDUM_SLOTS, venture: 'Joint Venture', ...OWN_PLACES });

/** The Joint Ventures a sponsor could bring to these sheets: both its partner's Addenda and its own are held, and no Venture is. */
export function venturesFor(sponsor, sheets) {
  const givers = ({ addenda = {} }) => new Set(Object.values(addenda).map(({ id }) => ADDENDA[id]?.sponsor));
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
    name, sponsor, sponsors: [sponsor], slot: OWN_PLACES[slot], rarity: RARITIES[rarity],
    kind: `${OWN_PLACES[slot]}, ${RARITIES[rarity]}`, does: texts[rarity], aside,
  };
}

/** Who gives Addenda in a season. */
export const ADDENDUM_SPONSORS = Object.freeze([...new Set(Object.values(ADDENDA).map(({ sponsor }) => sponsor))]);

/** Whether two sponsors have a Joint Venture between them. */
export const arePartners = (one, other) => Object.values(JOINT_VENTURES).some(({ sponsors }) => sponsors.includes(one) && sponsors.includes(other) && one !== other);

/** The perk records of the Addenda a sheet holds, in the slots' order. The show's sheets hold none. */
export function addendumPerks({ addenda = {} }) {
  return Object.keys(HELD_SLOTS).filter((slot) => addenda[slot])
    .map((slot) => JOINT_VENTURES[addenda[slot].id]?.perk ?? ADDENDA[addenda[slot].id].perks[addenda[slot].rarity]);
}
