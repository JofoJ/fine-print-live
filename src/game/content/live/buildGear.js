// Gear that makes a way of playing rather than bigger numbers, for Floors 2 and 3; what
// lateGear.js has for Floors 4 to 6, blocksGear.js for Floor 7, backstageGear.js for Floor 8, lastGear.js for Floor 9, undertowGear.js for Floor 10 and orbitGear.js for Floor 11 and holdingGear.js for Floor 12 is joined to it here. Each
// piece has one perk; `ways` says which ways of playing it pays, and CLASS_WAYS which ways
// a class plays in, besides its damage types and stats, which gearFit.js reads off its
// skills. The perks are read through `derive` like any other.

import { BACKSTAGE_PERKS, BACKSTAGE_PIECES } from './backstageGear.js';
import { BOOKED_PERKS, BOOKED_PIECES } from './bookedGear.js';
import { BLOCKS_PERKS, BLOCKS_PIECES } from './blocksGear.js';
import { GLASSHOUSE_PERKS, GLASSHOUSE_PIECES } from './glasshouseGear.js';
import { HOLDING_PERKS, HOLDING_PIECES } from './holdingGear.js';
import { KITCHEN_PERKS, KITCHEN_PIECES } from './kitchenGear.js';
import { LAST_PERKS, LAST_PIECES } from './lastGear.js';
import { LATE_PERKS, LATE_PIECES } from './lateGear.js';
import { ORBIT_PERKS, ORBIT_PIECES } from './orbitGear.js';
import { UNDERTOW_PERKS, UNDERTOW_PIECES } from './undertowGear.js';

const PRICES = { 2: { uncommon: 90, rare: 180 }, 3: { uncommon: 160, rare: 320, epic: 700 } };

const piece = (id, name, floor, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor, price: PRICES[floor][rarity], stats, perk, ways, ...rest,
});

const PIECES = [
  piece('occupied_boots', 'Boots, Still Occupied', 2, 'feet', 'rare', 'understudy', ['dodge', 'hurt', 'opener', 'heal'], { charm: 1, reflex: 1 },
    'Whoever is in there already knows the steps, and is waiting for you to miss one.'),
  piece('undertow_sandals', 'Sandals With a Tide', 2, 'feet', 'rare', 'low_tide', ['dodge', 'crowd', 'soaked', 'stun'], { reflex: 1, smarts: 1 },
    'High water is at six and at half past. Please dry the floor behind you.'),
  piece('used_orrery', 'Orrery, Slightly Used', 2, 'trinket', 'rare', 'in_orbit', ['kill', 'crowd', 'hurt', 'dot'], { reflex: 1, brawn: 1 },
    'Three of the planets are missing. The other three have been sharpened.'),
  piece('megaphone_helm', 'Helm With a Megaphone', 2, 'head', 'rare', 'carrying_voice', ['third', 'thorns', 'echo', 'crit'], { brawn: 1, charm: 1 },
    'Tested in a library. It is no longer a library.'),
  piece('ember_jar', 'Jar of Angry Embers', 2, 'trinket', 'uncommon', 'short_temper', ['third', 'burning'], { smarts: 1 },
    'Kept angry for freshness. Do not apologize to them. They can tell.'),
  piece('pocket_raincloud', 'Raincloud, Housebroken', 2, 'trinket', 'uncommon', 'local_shower', ['soaked'], { reflex: 1 },
    'It follows you, it rains on others, and it has never once been thanked.'),
  piece('basilisk_tooth', 'Basilisk Tooth, Loose', 2, 'trinket', 'uncommon', 'second_hand_venom', ['poisoned'], { grit: 1 },
    'The basilisk has a claim number and is prepared to wait.'),
  piece('donated_fang', 'Fang, Freely Donated', 2, 'trinket', 'rare', 'open_wound', ['third', 'bleeding', 'crit'], { reflex: 1 },
    'The donor signed the form. The signature has been described as frantic.'),
  piece('thunder_sandals', 'Sandals, Thunderous', 2, 'feet', 'rare', 'loud_exit', ['dodge'], { reflex: 2 },
    'Breathable, lightweight, and audible from the next floor.'),
  piece('loud_crown', 'Crown of Loud Endings', 2, 'head', 'rare', 'going_off', ['kill', 'crowd'], { smarts: 1, brawn: 1 },
    'Previous monarchs ruled briefly, and over a wide area.'),
  piece('probation_familiar', 'Familiar, On Probation', 2, 'trinket', 'rare', 'supervised_biting', ['cast'], { smarts: 1, charm: 1 },
    'One more incident and it goes back to the summoner. There have been two.'),
  piece('thorny_mail', 'Mail, Slightly Thorny', 2, 'body', 'rare', 'keep_off', ['thorns', 'shield'], { grit: 2 },
    'The thorns are on the outside. Please confirm this before each use.'),
  piece('second_halo', 'Halo, Second-Hand', 2, 'head', 'rare', 'side_effects_may_vary', ['heal'], { smarts: 1, grit: 1 },
    'One careful owner, since promoted. Some of the light may still be theirs.'),
  piece('bad_news_cloak', 'Cloak of Bad News', 2, 'body', 'rare', 'and_another_thing', ['ailments'], { smarts: 1, charm: 1 },
    'It has several more items to read out, and it will be reading all of them.'),
  piece('mirror_plate', 'Plate, Fully Mirrored', 3, 'body', 'rare', 'return_to_sender', ['shield', 'dodge'], { grit: 3 },
    'Objects in the plate are closer than they appear, and angrier.'),
  piece('repeating_hat', 'Hat That Says It Twice', 3, 'head', 'rare', 'said_twice', ['echo'], { charm: 2, smarts: 1 },
    'It says it twice. It says it twice.'),
  piece('borrowed_heart', 'Heart, On a Short Loan', 3, 'trinket', 'rare', 'overdue', ['hurt'], { brawn: 2 },
    'Interest is charged nightly. Missed payments are felt at once.'),
  piece('headsman_monocle', "Headsman's Monocle", 3, 'head', 'rare', 'first_and_last', ['opener', 'crit'], { reflex: 2, brawn: 1 },
    'Ground for a man who only ever needed to look twice.'),
  piece('bottomless_bandolier', 'Bandolier, Bottomless', 3, 'body', 'rare', 'plenty_more', ['items'], { smarts: 2 },
    'Do not reach for the bottom. It has started reaching back.', { hp: 10 }),
  piece('near_miss_spurs', 'Spurs of Near Misses', 3, 'feet', 'rare', 'missed_me', ['dodge'], { reflex: 3 },
    'They jingle at everything that almost happened to you.'),
  piece('plague_censer', 'Censer of Long Coughs', 3, 'trinket', 'rare', 'it_lingers', ['poisoned', 'burning', 'bleeding', 'dot'], { smarts: 2 },
    'Swing gently. Breathe through your mouth. Do not breathe through your mouth.'),
  piece('storm_mantle', 'Mantle of Loose Storms', 3, 'body', 'rare', 'loose_storms', ['cast', 'soaked'], { smarts: 3 },
    'The storms are no longer attached. They have asked to stay on as consultants.'),
  piece('ceremonial_cuffs', 'Handcuffs, Ceremonial', 3, 'trinket', 'epic', 'joined_parties', ['ailments', 'cast', 'crit', 'shield'], { charm: 2, smarts: 2 },
    'They were cut from a longer ribbon at the opening of something regrettable.'),
  piece('pocket_star', 'Star, Not Fully Grown', 3, 'trinket', 'epic', 'growing_pains', ['kill', 'crowd'], { smarts: 2, brawn: 2 },
    'Keep away from children, curtains, and any planet you are fond of.'),
];

export const BUILD_GEAR = Object.fromEntries([...PIECES, ...LATE_PIECES, ...BLOCKS_PIECES, ...BACKSTAGE_PIECES, ...LAST_PIECES, ...UNDERTOW_PIECES, ...ORBIT_PIECES, ...HOLDING_PIECES, ...GLASSHOUSE_PIECES, ...KITCHEN_PIECES, ...BOOKED_PIECES].map((gear) => [gear.id, gear]));

/**
 * `leaves` is what the third swing leaves on whoever it hits. A `trigger` goes off at a
 * moment, `on` a dodge, a kill, a cast, a heal, a swap of bars, an item used or a hit
 * taken, at most once in `every` seconds: a burst
 * of `power` within `radius`, or with `bolts` a bolt at each of so many enemies within it.
 * One `on` a heal deals `share` of what was healed. Without a `type` it is of the first
 * damage type its wearer's class deals. No trigger sets off a combo, a crit or a leech.
 */
const PERKS = {
  understudy: {
    name: 'Understudy', understudy: { every: 4, seconds: 3, power: 1.1 },
    text: 'A dodge leaves a likeness of you behind. Monsters go for it, and it bursts among them. It has learned all your lines.',
  },
  low_tide: {
    name: 'Low Tide', dragBack: { every: 2.5 },
    text: 'A dodge drags the enemies near you to where you left from. Swim between the flags.',
  },
  in_orbit: {
    name: 'In Orbit', orbit: { power: 0.35, more: 2, most: 8 },
    text: 'A kill sets three blades circling you for 5 seconds, and each kill keeps them circling longer. Keep your arms inside.',
  },
  carrying_voice: {
    name: 'Carrying Voice', carry: { power: 0.9 },
    text: 'Your third swing sends a wall of noise ahead of it, through everyone in the way. It carries.',
  },
  joined_parties: {
    name: 'Joined Parties', joined: { seconds: 4, share: 0.2, most: 3 },
    text: 'Enemies you hit are joined for 4 seconds, and a fifth of each hit on one is dealt to the others. None of them read it first.',
  },
  short_temper: {
    name: 'Short Temper', leaves: [{ id: 'burning', seconds: 3 }],
    text: 'Your third swing sets them alight. The embers had been meaning to bring something up.',
  },
  local_shower: {
    name: 'Local Shower', leaves: [{ id: 'soaked', seconds: 4 }],
    text: 'Your third swing leaves them Soaked, and shock hits the Soaked harder. Towels are sold separately, by nobody.',
  },
  second_hand_venom: {
    name: 'Second-Hand Venom', leaves: [{ id: 'poisoned', seconds: 4 }],
    text: 'Your third swing poisons them. It is mostly venom. The rest is principle.',
  },
  open_wound: {
    name: 'Open Wound', leaves: [{ id: 'bleeding', seconds: 4 }], crit: 0.1,
    text: 'Your third swing leaves them Bleeding, and 10% of your hits are critical. Closing the wound is not covered.',
  },
  loud_exit: {
    name: 'Loud Exit', triggers: [{ on: 'dodge', type: 'shock', power: 1, radius: 2.4, every: 0.8 }],
    text: 'Thunder goes off where you dodge from. It was going to say something anyway.',
  },
  going_off: {
    name: 'Going Off', triggers: [{ on: 'kill', type: 'fire', power: 1, radius: 2.6, every: 0 }],
    text: 'What you kill explodes, and may set off the next. Endings should be noticed.',
  },
  supervised_biting: {
    name: 'Supervised Biting', triggers: [{ on: 'cast', type: null, power: 0.6, radius: 8, bolts: 1, every: 0.5 }],
    text: 'Each skill you use also sends a bolt at the nearest enemy. This is its community service.',
  },
  keep_off: {
    name: 'Keep Off', thorns: 0.12,
    text: 'Whoever hits you up close is hurt for it. The mail does not consider this personal.',
  },
  side_effects_may_vary: {
    name: 'Side Effects May Vary', triggers: [{ on: 'heal', type: 'emotional', share: 1.5, radius: 3, every: 1 }],
    text: 'When you are healed, enemies near you are hurt by it. They were hoping it would go the other way.',
  },
  and_another_thing: {
    name: 'And Another Thing', perStatus: 0.06,
    text: 'You deal 6% more for each ailment on your target. It is reading from a list.',
  },
  return_to_sender: {
    name: 'Return to Sender', guardMult: 0.25, guardGauge: 0.2,
    text: 'A dodge leaves you Shielded, and a hit on your Shield takes 1 second off your cooldowns. Postage was paid by the other party.',
  },
  said_twice: {
    name: 'Said Twice', echo: 0.2,
    text: '20% of your aimed skills repeat at half strength. This was also said yesterday.',
  },
  overdue: {
    name: 'Overdue', lowHpDealt: 1.3, killHeal: 0.05,
    text: 'Below half Health you deal 30% more, and each kill gives back 5% of your Health. The lender is watching with interest.',
  },
  first_and_last: {
    name: 'First and Last', opener: 1.35, execute: 1.2,
    text: 'Your first hit on an enemy deals 35% more, and hits on one below 30% Health deal 20% more. The middle is left to you.',
  },
  plenty_more: {
    name: 'Plenty More', itemMult: 1.2, itemSave: 0.15,
    text: 'Items you use do 20% more, and 15% of them are not used up. Nobody has asked where they come from.',
  },
  missed_me: {
    name: 'Missed Me', onDodge: 0.3,
    text: 'Each hit you dodge takes 1.5 seconds off your cooldowns. The spurs keep score, out loud.',
  },
  it_lingers: {
    name: 'It Lingers', dotMult: 1.15, dotSpread: true,
    text: 'Your Burning, Bleeding and Poisoned deal 15% more, and Poisoned moves on when its host goes down. Travel broadens the cough.',
  },
  loose_storms: {
    name: 'Loose Storms', triggers: [{ on: 'cast', type: 'shock', power: 0.25, radius: 7, bolts: 3, every: 1 }],
    text: 'Each skill you use also throws lightning at the 3 nearest enemies. The mantle calls this delegating.',
  },
  growing_pains: {
    name: 'Growing Pains', triggers: [{ on: 'kill', type: 'fire', power: 1.7, radius: 3.6, every: 0 }], onKill: { mp: 5 },
    text: 'What you kill explodes over a wide area, and each kill gives you 5 MP. It is going through a phase.',
  },
};
export const BUILD_PERKS = Object.fromEntries(Object.entries({ ...PERKS, ...LATE_PERKS, ...BLOCKS_PERKS, ...BACKSTAGE_PERKS, ...LAST_PERKS, ...UNDERTOW_PERKS, ...ORBIT_PERKS, ...HOLDING_PERKS, ...GLASSHOUSE_PERKS, ...KITCHEN_PERKS, ...BOOKED_PERKS }).map(([id, perk]) => [id, { id, ...perk }]));

/** What each class plays for. A piece of gear with one of these among its `ways` suits it. */
export const CLASS_WAYS = {
  bouncer: ['shield', 'thorns', 'crowd'],
  crossing_guard: ['shield', 'thorns', 'dodge'],
  forklift_operator: ['crowd', 'slowed'],
  courier: ['dodge', 'kill', 'cast'],
  repo_agent: ['opener', 'stun', 'kill'],
  line_cook: ['third', 'burning', 'bleeding'],
  barber: ['crit', 'third', 'bleeding'],
  electrician: ['soaked', 'cast', 'crowd'],
  exterminator: ['poisoned', 'dot', 'crowd'],
  pyrotechnician: ['burning', 'crowd'],
  notary: ['ailments', 'cast'],
  auditor: ['ailments', 'cast'],
  day_trader: ['crit', 'cast'],
  process_server: ['opener', 'kill', 'crit'],
  temp: ['cast', 'ailments'],
  paramedic: ['heal', 'shield'],
  lifeguard: ['soaked', 'heal'],
  pharmacist: ['items', 'poisoned'],
  grief_counselor: ['heal', 'ailments'],
  roadie: ['cast', 'crowd', 'heal'],
  influencer: ['kill', 'crowd'],
  auctioneer: ['echo', 'cast'],
  stunt_double: ['hurt', 'thorns'],
  rodeo_clown: ['dodge', 'soaked', 'crowd'],
};

/** From Floor 2 on, how rare the pieces of a floor's mini-boss and boss are, by the role of the room. On Floor 7 each gang's leader is one, and its lieutenant half of one. */
export const BOSS_GEAR = { 2: { key: 'rare', exit: 'rare' }, 3: { key: 'rare', exit: 'epic' }, 4: { key: 'rare', exit: 'epic' }, 5: { key: 'rare', exit: 'epic' }, 6: { key: 'rare', exit: 'epic' }, 7: { home: 'rare', outpost: 'uncommon', exit: 'epic' }, 8: { key: 'rare', exit: 'epic' }, 9: { key: 'rare', exit: 'epic' }, 10: { key: 'rare', exit: 'epic' }, 11: { key: 'rare', exit: 'epic' }, 12: { key: 'rare', exit: 'epic' }, 13: { key: 'rare', exit: 'epic' }, 14: { key: 'rare', exit: 'epic' }, 15: { key: 'rare', exit: 'epic' } };
