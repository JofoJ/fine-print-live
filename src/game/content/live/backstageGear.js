// The gear of Floor 8, in the same form as lateGear.js has it for Floors 4 to 6: nine pieces
// that make a way of playing, one of them the boss's, and two weapons.

const PRICES = { uncommon: 620, rare: 1240, epic: 2650 };

const piece = (id, name, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor: 8, price: PRICES[rarity], stats, perk, ways, ...rest,
});
const weapon = (id, name, type, stats, text) => ({
  id, name, text, kind: 'weapon', rarity: 'rare', floor: 8, price: PRICES.rare, attack: { type }, stats,
});

export const BACKSTAGE_PIECES = [
  piece('borrowed_tomorrow', 'Tomorrow, Borrowed', 'trinket', 'rare', 'due_yesterday', ['cast', 'kill', 'echo'], { smarts: 4, charm: 2 },
    'You will have to give it back. You already have, and it was fine.'),
  piece('housebroken_storm', 'Storm, Housebroken', 'body', 'rare', 'rolling_front', ['dodge', 'soaked', 'crowd'], { reflex: 4, grit: 2 },
    'It goes out twice a day. In between it sits very close to you and growls at metal.', { hp: 30 }),
  piece('small_moon_crown', 'Crown of a Small Moon', 'head', 'rare', 'high_tide', ['crit', 'kill', 'crowd'], { brawn: 3, reflex: 3 },
    'The moon is still attached. It is no trouble. Please avoid harbors.'),
  piece('third_law_boots', 'Boots of the Third Law', 'feet', 'rare', 'equal_and_opposite', ['hurt', 'thorns', 'shield'], { grit: 5, brawn: 1 },
    'For every action there are the boots.', { hp: 25 }),
  piece('patient_star', 'Star, Very Patient', 'trinket', 'rare', 'long_exposure', ['ailments', 'dot', 'burning', 'poisoned', 'bleeding'], { smarts: 5, reflex: 1 },
    'It has been looking at you for four billion years, and is nearly ready to say something.'),
  piece('spare_heartbeat', 'Heartbeat, Spare', 'trinket', 'rare', 'second_rhythm', ['heal', 'hurt', 'shield'], { grit: 3, charm: 3 },
    'Goes in beside the other one. They were shy at first. Now they finish each other.'),
  piece('overheard_spell', 'Spell, Overheard', 'trinket', 'uncommon', 'hearsay', ['cast', 'opener'], { smarts: 3 },
    'Somebody else was casting it. You were only nearby, with your ears open.'),
  piece('reluctant_helm', 'Helm of Second Guesses', 'head', 'uncommon', 'on_reflection', ['opener', 'third', 'kill'], { brawn: 2, charm: 1 },
    'Asks if you are sure. It is a good helm, and has seen a lot of people who were.'),
  piece('pocketed_big_bang', 'Big Bang, Pocketed', 'trinket', 'epic', 'let_there_be', ['cast', 'kill', 'crowd', 'burning', 'crit', 'heal'], { smarts: 4, brawn: 4 },
    'All of everything, before it got out of hand. Keep the button done up.'),
];

export const BACKSTAGE_WEAPONS = Object.fromEntries([
  weapon('last_word', 'Sword With the Last Word', 'sharp', { reflex: 5, charm: 1 }, 'You may say whatever you like to it. Go on. It is waiting.'),
  weapon('folding_sunrise', 'Sunrise, Folding', 'fire', { smarts: 5, grit: 1 }, 'Opens with a flick. Birds will sing. Do not open it facing yourself, or east.'),
].map((gear) => [gear.id, gear]));

export const BACKSTAGE_ATTACKS = {
  last_word: { kind: 'blade', stat: 'reflex', power: 2.3 },
  folding_sunrise: { kind: 'ranged', stat: 'smarts', power: 2.2 },
};

export const BACKSTAGE_PERKS = {
  due_yesterday: {
    name: 'Due Yesterday', freeCast: 0.12, killCooldown: 1,
    text: 'Your skills have a 12% chance to cost nothing, and each kill takes 1 second off your cooldowns. It will all be settled later.',
  },
  rolling_front: {
    name: 'Rolling Front', triggers: [{ on: 'dodge', type: 'shock', power: 2.7, radius: 3.8, every: 4 }], walkMult: 1.06,
    text: 'Every 4 seconds, a dodge leaves lightning where you were, and you walk 6% faster. It has been told not to do that indoors.',
  },
  high_tide: {
    name: 'High Tide', crit: 0.12, critMult: 2.1, momentum: 0.03,
    text: '12% of your hits are critical and deal 110% more, and each kill and combo adds 3% to your damage for the fight.',
  },
  equal_and_opposite: {
    name: 'Equal and Opposite', triggers: [{ on: 'hurt', type: 'blunt', power: 2.7, radius: 3.8, every: 2 }], rollMult: 1.1,
    text: 'When an enemy hits you, everyone near you is hit as hard, and your dodge goes further. It is only fair.',
  },
  long_exposure: {
    name: 'Long Exposure', perStatus: 0.1, dotMult: 1.2,
    text: 'You deal 10% more for each ailment on your target, and your lasting damage is 20% higher. Hold still. Longer than that.',
  },
  second_rhythm: {
    name: 'Second Rhythm', healMult: 1.25, regen: 0.004,
    text: 'Your heals are 25% stronger, and your Health slowly comes back. You may now dance to two songs.',
  },
  hearsay: {
    name: 'Hearsay', triggers: [{ on: 'cast', type: 'emotional', power: 0.9, radius: 7, bolts: 2, every: 1 }],
    text: 'Each skill you use also throws a bolt at the 2 nearest enemies. You are fairly sure that is how it went.',
  },
  on_reflection: {
    name: 'On Reflection', opener: 1.5, killCooldown: 0.5,
    text: 'Your first hit on an enemy deals 50% more, and each kill takes half a second off your cooldowns. You were right the first time.',
  },
  let_there_be: {
    name: 'Let There Be', triggers: [
      { on: 'swap', type: 'fire', power: 3.2, radius: 5.2, every: 4 },
      { on: 'kill', type: 'fire', power: 2.4, radius: 4, every: 0 },
    ],
    text: 'When you change skill bars, it all begins again around you, and what you kill goes the same way. Please stand well back from the start of time.',
  },
};
