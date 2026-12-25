// The gear of Floor 9, in the same form as lateGear.js has it for Floors 4 to 6: nine pieces
// that make a way of playing, one of them the boss's, and two weapons.

const PRICES = { uncommon: 780, rare: 1560, epic: 3300 };

const piece = (id, name, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor: 9, price: PRICES[rarity], stats, perk, ways, ...rest,
});
const weapon = (id, name, type, stats, text) => ({
  id, name, text, kind: 'weapon', rarity: 'rare', floor: 9, price: PRICES.rare, attack: { type }, stats,
});

export const LAST_PIECES = [
  piece('caught_horizon', 'Horizon, Caught', 'trinket', 'rare', 'last_light', ['crit', 'opener', 'kill'], { reflex: 4, brawn: 3 },
    'It always kept its distance. You have caught up with it, and neither of you had planned for this.'),
  piece('woken_mountain', 'Mountain, Woken', 'body', 'rare', 'moved_to_act', ['hurt', 'thorns', 'shield', 'crowd'], { grit: 6, brawn: 2 },
    'It slept through eleven ages of the world. You leaned on it.', { hp: 40 }),
  piece('folded_sea', 'Sea, Folded Twice', 'trinket', 'rare', 'spring_tide', ['cast', 'soaked', 'echo'], { smarts: 5, charm: 2 },
    'All of it is in there, whales included. Do not unfold it to check.'),
  piece('comet_spurs', 'Spurs, Comet-Struck', 'feet', 'rare', 'near_approach', ['dodge', 'burning', 'crowd'], { reflex: 5, grit: 2 },
    'You come back round every seventy-six years, or every four seconds, depending on the knees.'),
  piece('known_endings', 'Hood of Known Endings', 'head', 'rare', 'spoiled_it', ['ailments', 'dot', 'poisoned', 'bleeding', 'opener'], { smarts: 4, charm: 3 },
    'It has seen how everybody finishes. It is very good about not looking at you when it says so.'),
  piece('resting_phoenix', 'Phoenix, Semi-Retired', 'trinket', 'rare', 'one_more_time', ['heal', 'hurt', 'shield'], { charm: 4, grit: 3 },
    'Has agreed to one more, and has been saying that since the first.'),
  piece('pocket_gravity', 'Gravity, Pocket Size', 'trinket', 'uncommon', 'close_attraction', ['dodge', 'crowd', 'slowed'], { brawn: 2, reflex: 2 },
    'Things fall towards it. So, a little, do people. It is not used to being asked out.'),
  piece('cap_thinks_back', 'Cap That Thinks Back', 'head', 'uncommon', 'two_heads', ['cast', 'kill', 'echo'], { smarts: 3, charm: 1 },
    'It finishes your thoughts for you. It says that somebody has to.'),
  piece('spare_universe', 'Universe, Spare', 'trinket', 'epic', 'everything_else', ['cast', 'kill', 'crowd', 'crit', 'heal', 'echo'], { smarts: 5, brawn: 5 },
    'In case of the other one. It has a you in it, who got here a little sooner and is waiting to hear how it goes.'),
];

export const LAST_WEAPONS = Object.fromEntries([
  weapon('moon_hammer', 'Hammer, Formerly a Moon', 'blunt', { brawn: 6, grit: 1 }, 'The tides still try to follow it. Swing it well away from the coast.'),
  weapon('staff_awake', 'Staff, Fully Awake', 'emotional', { charm: 5, smarts: 2 }, 'It has not slept for nine hundred years, and it has thoughts about your posture.'),
].map((gear) => [gear.id, gear]));

export const LAST_ATTACKS = {
  moon_hammer: { kind: 'heavy', stat: 'brawn', power: 3.2 },
  staff_awake: { kind: 'ranged', stat: 'charm', power: 2.45 },
};

export const LAST_PERKS = {
  last_light: {
    name: 'Last Light', crit: 0.13, opener: 1.4,
    text: '13% of your hits are critical, and your first hit on an enemy deals 40% more. It is always golden hour where you are standing.',
  },
  moved_to_act: {
    name: 'Moved to Act', triggers: [{ on: 'hurt', type: 'blunt', power: 3.2, radius: 4, every: 2 }], resist: ['blunt'],
    text: 'When an enemy hits you, the ground throws back everyone near you, and blunt hits hurt you half as much. It was comfortable.',
  },
  spring_tide: {
    name: 'Spring Tide', triggers: [{ on: 'cast', type: 'shock', power: 1.1, radius: 7.5, bolts: 3, every: 1 }], freeCast: 0.1,
    text: 'Each skill you use also throws a bolt at the 3 nearest enemies, and 10% of your skills cost nothing. The moon has been informed.',
  },
  near_approach: {
    name: 'Near Approach', triggers: [{ on: 'dodge', type: 'fire', power: 3.2, radius: 4, every: 4 }], walkMult: 1.07,
    text: 'Every 4 seconds, a dodge leaves a crater of fire where you were, and you walk 7% faster. Observers are advised to look away.',
  },
  spoiled_it: {
    name: 'Spoiled It', perStatus: 0.11, dotMult: 1.25,
    text: 'You deal 11% more for each ailment on your target, and your lasting damage is 25% higher. You both know how this goes.',
  },
  one_more_time: {
    name: 'One More Time', cheatDeath: true, healMult: 1.2,
    text: 'Once a fight, a hit that would down you leaves you at 1 Health, and your heals are 20% stronger. It is definitely the last one.',
  },
  close_attraction: {
    name: 'Close Attraction', dragBack: { every: 1.3 }, rollMult: 1.08,
    text: 'A dodge drags the enemies near you to where you left from, and your dodge goes further. They would say they were only passing.',
  },
  two_heads: {
    name: 'Two Heads', speedMult: 1.07, killCooldown: 0.6,
    text: 'You move and recharge 7% faster, and each kill takes 0.6 seconds off your cooldowns. One of you is doing all the work.',
  },
  everything_else: {
    name: 'Everything Else', triggers: [
      { on: 'swap', type: null, power: 3.8, radius: 5.4, every: 4 },
      { on: 'cast', type: null, power: 0.8, radius: 7.5, bolts: 3, every: 1 },
    ],
    text: 'When you change skill bars, a second universe opens around you, and your skills throw a bolt out of it at the 3 nearest enemies.',
  },
};
