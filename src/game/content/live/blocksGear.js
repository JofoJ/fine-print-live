// The gear of Floor 7, in the same form as lateGear.js has it for Floors 4 to 6: nine pieces
// that make a way of playing, one of them the boss's, and two weapons.

const PRICES = { uncommon: 500, rare: 1000, epic: 2150 };

const piece = (id, name, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor: 7, price: PRICES[rarity], stats, perk, ways, ...rest,
});
const weapon = (id, name, type, stats, text) => ({
  id, name, text, kind: 'weapon', rarity: 'rare', floor: 7, price: PRICES.rare, attack: { type }, stats,
});

export const BLOCKS_PIECES = [
  piece('tethered_comet', 'Comet, Tethered', 'trinket', 'rare', 'close_approach', ['cast', 'burning', 'crowd'], { smarts: 4, brawn: 1 },
    'Comes round every seventy-six years, or whenever you change your mind.'),
  piece('load_bearing_halo', 'Halo, Load-Bearing', 'head', 'rare', 'under_pressure', ['hurt', 'thorns', 'shield', 'heal'], { grit: 4, charm: 1 },
    'Please do not take it off. It is holding up more than you.', { hp: 30 }),
  piece('folded_mail', 'Mail, Twice Folded', 'body', 'rare', 'folded_space', ['kill', 'crowd', 'cast'], { brawn: 4, reflex: 1 },
    'Folded once along the middle, and once along a direction we would rather not point in.', { hp: 25 }),
  piece('unannounced_boots', 'Boots, Unannounced', 'feet', 'rare', 'no_forwarding', ['dodge', 'soaked', 'crowd'], { reflex: 5 },
    'The thunder arrives first. The boots have always been sorry about that.'),
  piece('devoted_lodestone', 'Lodestone, Devoted', 'trinket', 'rare', 'mutual_attraction', ['ailments', 'cast', 'crowd'], { smarts: 3, charm: 2 },
    'It points at whoever it loves. It has loved several people through several walls.'),
  piece('single_die', 'Die With One Side', 'trinket', 'rare', 'sure_thing', ['crit', 'opener', 'third'], { reflex: 3, brawn: 2 },
    'It always comes up. Nobody has established what.'),
  piece('optimistic_flask', 'Flask, Half Full', 'trinket', 'uncommon', 'house_measure', ['items', 'heal', 'poisoned'], { grit: 2, smarts: 1 },
    'It has been empty since the war. It would like you to focus on the positive.'),
  piece('slow_lantern', 'Lantern of Slow Light', 'head', 'uncommon', 'late_arrival', ['ailments', 'dot', 'burning', 'bleeding'], { smarts: 2, charm: 1 },
    'The light left it some time ago, and will be along shortly.'),
  piece('pocket_eclipse', 'Eclipse, Pocket Size', 'trinket', 'epic', 'totality', ['cast', 'kill', 'crowd', 'crit', 'dodge'], { smarts: 4, brawn: 3 },
    'Do not look at it directly. It is shy, and also it will blind you.'),
];

export const BLOCKS_WEAPONS = Object.fromEntries([
  weapon('chained_moon', 'Moon on a Chain', 'blunt', { brawn: 4, grit: 2 }, 'Swing it and the sea moves a little. The sea has written to us about this.'),
  weapon('quiet_thunder', 'Thunder, Suppressed', 'shock', { smarts: 5, reflex: 1 }, 'All of the lightning, and a polite cough where the noise was.'),
].map((gear) => [gear.id, gear]));

export const BLOCKS_ATTACKS = {
  chained_moon: { kind: 'heavy', stat: 'brawn', power: 2.8 },
  quiet_thunder: { kind: 'ranged', stat: 'smarts', power: 1.95 },
};

export const BLOCKS_PERKS = {
  close_approach: {
    name: 'Close Approach', triggers: [{ on: 'swap', type: 'fire', power: 2.6, radius: 4, every: 3 }],
    text: 'When you change skill bars, the comet passes through whoever is near you. It does not count as a visit.',
  },
  under_pressure: {
    name: 'Under Pressure', triggers: [{ on: 'hurt', type: 'blunt', power: 2.3, radius: 3.6, every: 2 }], regen: 0.003,
    text: 'When an enemy hits you, the weight of it goes back out around you, and your Health slowly returns.',
  },
  folded_space: {
    name: 'Folded Space', momentum: 0.05, killCooldown: 0.8,
    text: 'Each kill and each combo adds 5% to your damage for the fight, up to 30%, and each kill takes 0.8 seconds off your cooldowns.',
  },
  no_forwarding: {
    name: 'No Forwarding Address', triggers: [{ on: 'dodge', type: 'shock', power: 2.4, radius: 3.4, every: 4 }], rollMult: 1.15,
    text: 'Every 4 seconds, a dodge leaves thunder where you were, and your dodge goes further. You were never here.',
  },
  mutual_attraction: {
    name: 'Mutual Attraction', joined: { seconds: 5, share: 0.3, most: 4 },
    text: 'Enemies you hit are joined for 5 seconds, and 30% of each hit on one is dealt to the others. They are very close now.',
  },
  sure_thing: {
    name: 'Sure Thing', crit: 0.12, critMult: 2.1,
    text: '12% of your hits are critical, and your critical hits deal 110% more. The odds have been spoken to.',
  },
  house_measure: {
    name: 'House Measure', healMult: 1.15, triggers: [{ on: 'item', type: 'toxic', power: 2.4, radius: 4, every: 1 }],
    text: 'Your heals are 15% stronger, and using something from your belt splashes enemies near you. Drink responsibly, near them.',
  },
  late_arrival: {
    name: 'Late Arrival', perStatus: 0.08, dotMult: 1.15,
    text: 'You deal 8% more for each ailment on your target, and your lasting damage is 15% higher. It gets there in the end.',
  },
  totality: {
    name: 'Totality', triggers: [
      { on: 'cast', type: 'emotional', power: 0.35, radius: 7, bolts: 3, every: 1 },
      { on: 'kill', type: 'emotional', power: 2.5, radius: 4.2, every: 0 },
    ],
    text: 'Each skill you use throws the dark at the 3 nearest enemies, and what you kill goes out over a wide area, with everything near it.',
  },
};
