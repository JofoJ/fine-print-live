// The gear of Floor 14, in the same form as glasshouseGear.js has it for Floor 13: eleven pieces that
// make a way of playing, one of them the boss's, and a weapon. Each is the wrong size: made for
// somebody much larger or much smaller than whoever has it now. None of it is of the kitchen: it
// leaves the floor with whoever wears it.
//
// Seven of the twelve do something no piece before them did, each by a key of oddPerks.js:
//   far      the further off an enemy is, the harder your hits. The weapon's, which is long
//   tread    now and then a hit of yours brings down a foot where it landed. The boss's
//   crowded  each enemy near you makes you larger, and what you deal with you
//   small    a dodge makes you small, and what hits you then does less
//   kept     Health you are healed past full is kept, and comes back as you are hit
//   fall     what you kill falls on the nearest enemy, and the larger it was, the harder
//   large    every fifth aimed skill is done over, at full strength
// And `rollHit`, which was only ever a format's, is a pair of boots'.
//
// Where each belongs, for `gear` in the `loot` of the floor's rooms. A crate gives one with no class
// what it says, and anybody else a piece as rare that is likely to suit them:
//   The Spice Rack        palm_dragon          The Hob            drawn_thunder
//   The Cutlery Drawer    giant_medal          The Fruit Bowl     scale_crown
//   The Cookery Books     fine_print_lens      The Cold Shelf     ogre_coat
//   The Draining Board    pixie_slippers
//   The Dinner Table      loose_footstep, from the Second Helping and no crate
// The Mouse in Residence gives a rare, by BOSS_GEAR. The rest and the hatpin are the shop's.

const PRICES = { uncommon: 2050, rare: 4070, epic: 8500 };

const piece = (id, name, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor: 14, price: PRICES[rarity], stats, perk, ways, ...rest,
});

export const KITCHEN_PIECES = [
  piece('scale_crown', 'Crown, to Scale', 'head', 'rare', 'quite_a_crowd', ['crowd', 'hurt', 'thorns', 'shield'], { grit: 7, brawn: 5 },
    'Made to the measure of the room. No room has been the same size since.'),
  piece('fine_print_lens', 'Monocle, Microscopic', 'head', 'rare', 'the_fine_print', ['crit', 'kill', 'third', 'opener'], { reflex: 8, smarts: 4 },
    'For reading the part they hoped you would skip.'),
  piece('pixie_slippers', 'Slippers, Pixie Fit', 'feet', 'rare', 'easily_overlooked', ['dodge', 'hurt', 'soaked', 'heal'], { reflex: 7, charm: 5 },
    'They fit. Do not ask them how, or which of you changed.'),
  piece('oversized_boots', 'Boots, Nine Sizes Up', 'feet', 'rare', 'coming_through', ['dodge', 'crowd', 'kill', 'slowed'], { brawn: 7, grit: 5 },
    'You are in the left one. The right one is following.'),
  piece('ogre_coat', "Coat, Ogre's Cast-Off", 'body', 'rare', 'room_for_more', ['heal', 'shield', 'items', 'hurt'], { grit: 9, charm: 4 },
    'The pockets go down a long way. There is a light on in one of them.', { hp: 90 }),
  piece('giant_medal', "Medal, Giant-Killer's", 'trinket', 'rare', 'harder_they_fall', ['kill', 'crowd', 'opener', 'poisoned'], { brawn: 7, reflex: 5 },
    'Awarded for the second giant. The first was put down to luck.'),
  piece('palm_dragon', 'Dragon, Palm-Sized', 'trinket', 'rare', 'small_fires', ['burning', 'cast', 'dot', 'ailments'], { smarts: 8, charm: 4 },
    'Fully grown, and tired of being asked.'),
  piece('drawn_thunder', 'Thunder, Full Size', 'trinket', 'rare', 'drawn_to_scale', ['cast', 'echo', 'soaked', 'crit'], { smarts: 8, reflex: 4 },
    'What you have been hearing until now was the model.'),
  piece('family_flask', 'Flask, Family Size', 'trinket', 'uncommon', 'serves_eight', ['items', 'heal'], { charm: 5, grit: 4 },
    'Holds enough for everybody. Nobody has told everybody.'),
  piece('fun_ambition', 'Ambition, Fun Size', 'trinket', 'uncommon', 'goes_a_long_way', ['crit', 'kill', 'cast'], { reflex: 5, charm: 4 },
    'The full size was found to keep people up at night.'),
  piece('loose_footstep', 'Footstep, Unattended', 'trinket', 'epic', 'mind_your_head', ['crowd', 'crit', 'cast', 'kill', 'third', 'shield'], { brawn: 10, smarts: 10 },
    'Left behind by somebody too large to notice. It still knows where it was going.'),
];

export const KITCHEN_WEAPONS = Object.fromEntries([
  {
    id: 'titan_hatpin', name: "Hatpin, a Titan's", text: 'It kept a hat on through two wars and a wedding. The hat still asks after it.',
    kind: 'weapon', rarity: 'rare', floor: 14, price: PRICES.rare, attack: { type: 'sharp' }, stats: { brawn: 10, reflex: 2 }, perk: 'keep_your_distance',
  },
].map((gear) => [gear.id, gear]));

export const KITCHEN_ATTACKS = {
  titan_hatpin: { kind: 'spear', stat: 'brawn', power: 3 },
};

/** No figure here has a point in it: `perkFact`, which leaves the joke off, would take that for the end of a sentence. */
export const KITCHEN_PERKS = {
  quite_a_crowd: {
    name: 'Quite a Crowd', crowded: { reach: 5, each: 0.07, most: 5 },
    text: 'Each enemy near you makes you a little larger, and your hits 7% harder, for up to 5 of them. You were told to fill the room.',
  },
  the_fine_print: {
    name: 'The Fine Print', crit: 0.15, execute: 1.45,
    text: '15% of your hits are critical, and you deal 45% more to anyone below 30% Health. It was there the whole time, at the bottom.',
  },
  easily_overlooked: {
    name: 'Easily Overlooked', small: { every: 4, seconds: 2, taken: 0.5 }, walkMult: 1.1,
    text: 'You walk 10% faster. Every 4 seconds, a dodge makes you small for 2 seconds, and what hits you does half as much. Do not stop to wave.',
  },
  coming_through: {
    name: 'Coming Through', rollHit: { power: 2, hasten: 0.4 }, rollMult: 1.15,
    text: 'Your dodge goes 15% further, hits whoever it goes through, and each one shortens your cooldowns. They were on the left.',
  },
  room_for_more: {
    name: 'Room for More', kept: { most: 0.25 }, healMult: 1.15,
    text: 'Your heals are 15% stronger. What is left over at full Health is kept, up to a quarter of it, and comes back as you are hit. Mind the lining.',
  },
  harder_they_fall: {
    name: 'The Harder They Fall', fall: { share: 0.25, reach: 6 },
    text: 'What you kill falls on the nearest enemy, for 25% of the Health it had when it was whole. Nobody ever looks up.',
  },
  small_fires: {
    name: 'Small Fires', triggers: [{ on: 'cast', type: 'fire', power: 1.5, radius: 8, bolts: 1, every: 2 }], leaves: [{ id: 'burning', seconds: 5 }],
    text: 'Every 2 seconds, a skill you use sets it on the nearest enemy, and your third swing leaves them Burning. It aims for the eyebrows.',
  },
  drawn_to_scale: {
    name: 'Drawn to Scale', large: { nth: 5, share: 1 },
    text: 'Every fifth aimed skill you use is done over, just as strong, for nothing. A ring under you says when. The other four were for size.',
  },
  serves_eight: {
    name: 'Serves Eight', itemMult: 1.35, healMult: 1.2,
    text: 'What your items restore is 35% more, and your heals are 20% stronger. The other seven never came.',
  },
  goes_a_long_way: {
    name: 'Goes a Long Way', crit: 0.1, onKill: { mp: 6 },
    text: '10% of your hits are critical, and each kill gives you 6 MP. It would like the corner office, and brought a corner.',
  },
  mind_your_head: {
    name: 'Mind Your Head', tread: { every: 4, power: 2.7 },
    text: 'Every 4 seconds, a hit of yours brings down a very large foot on whoever it hit, and on all who are near them. It does not look first.',
  },
  keep_your_distance: {
    name: 'Keep Your Distance', far: { from: 1, to: 4, dealt: 1.2 },
    text: 'The further off an enemy is, the harder your hits, by up to 20%. It was made for somebody who could reach.',
  },
};
