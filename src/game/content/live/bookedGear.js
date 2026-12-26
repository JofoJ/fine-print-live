// The gear of Floor 15, in the same form as kitchenGear.js has it for Floor 14: eleven pieces that
// make a way of playing, one of them the boss's, and a weapon. Each is a prize: something a person
// wins, takes home, and has no idea what to do with. None of it is of the Haven or of either show:
// it leaves the floor with whoever wears it.
//
// Six of the twelve do something no piece before them did, each by a key of oddPerks.js:
//   other     your hits do more to anybody but the one you hit last
//   firsts    the first hit on each enemy takes time off your cooldowns
//   applause  three enemies hit in one moment are applauded, in Health and MP
//   lap       a skill leaves a mark where you stood, and coming back to it goes off
//   sendback  now and then half of a hit goes back to whoever it came from
//   wheel     skills win something, four things in turn. The boss's
// And `swingHaste`, which was only ever a format's, is the weapon's.
//
// Where each belongs, for `gear` in the `loot` of the floor's rooms. A crate gives one with no class
// what it says, and anybody else a piece as rare that is likely to suit them:
//   the flock    first_ribbon       the hedge    cosmic_tiara
//   the mill     victory_boots      the troll    second_prize_armor
//   the bean     years_luck         the armour   immortal_goldfish
//   the crier    canned_applause    the band     runner_up_crown
//   the stage    prize_wheel, from the Other Host and no crate
// The Warm-Up gives a rare, by BOSS_GEAR. The rest and the scissors are the shop's.

const PRICES = { uncommon: 2440, rare: 4840, epic: 10100 };

const piece = (id, name, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor: 15, price: PRICES[rarity], stats, perk, ways, ...rest,
});

export const BOOKED_PIECES = [
  piece('runner_up_crown', "Crown, Runner-Up's", 'head', 'rare', 'close_second', ['crowd', 'cast', 'third', 'dot'], { brawn: 5, smarts: 8 },
    'It says "nearly" all the way round, in very good gold.'),
  piece('cosmic_tiara', 'Tiara, Miss Multiverse', 'head', 'rare', 'winning_smile', ['ailments', 'dot', 'cast', 'heal'], { charm: 8, smarts: 5 },
    'There were infinite contestants. It went to somebody very like you.'),
  piece('victory_boots', 'Boots, Victory Lap', 'feet', 'rare', 'one_more_lap', ['dodge', 'cast', 'crowd', 'soaked'], { reflex: 8, charm: 5 },
    'They know the way round. They have no other way.'),
  piece('second_prize_armor', 'Armor, Second Prize', 'body', 'rare', 'right_back', ['shield', 'thorns', 'hurt', 'slowed'], { grit: 9, brawn: 5 },
    'First prize was not needing it.', { hp: 100 }),
  piece('first_ribbon', 'Ribbon, First Place', 'trinket', 'rare', 'first_come', ['opener', 'crowd', 'cast', 'stun'], { reflex: 8, brawn: 5 },
    'It does not say in what. People have been very polite about it.'),
  piece('years_luck', "Luck, a Year's Supply", 'trinket', 'rare', 'lucky_streak', ['crit', 'kill', 'bleeding'], { reflex: 8, smarts: 5 },
    'Best before the end. It does not say of what.'),
  piece('immortal_goldfish', 'Goldfish, Immortal', 'trinket', 'rare', 'still_swimming', ['kill', 'hurt', 'heal', 'poisoned'], { grit: 8, charm: 5 },
    'Won at a fair, in a realm that has since ended. It has not noticed.'),
  piece('canned_applause', 'Applause, Canned', 'trinket', 'rare', 'standing_ovation', ['crowd', 'burning', 'heal', 'third'], { charm: 8, grit: 5 },
    'A live audience, in brine. They are clapping to be let out.'),
  piece('lifetime_ambrosia', 'Ambrosia, for Life', 'trinket', 'uncommon', 'help_yourself', ['items', 'heal'], { charm: 5, grit: 5 },
    'One jar a month until you die. With this in you, that is a lot of jars.'),
  piece('third_slippers', 'Slippers, Third Place', 'feet', 'uncommon', 'on_the_podium', ['dodge', 'kill'], { reflex: 6, brawn: 4 },
    'Solid bronze. They have never been worn indoors twice.'),
  piece('prize_wheel', 'Wheel, Always Wins', 'trinket', 'epic', 'every_one_a_winner', ['cast', 'heal', 'crit', 'crowd', 'ailments', 'shield'], { smarts: 11, charm: 11 },
    'It has never once lost. Nobody thought to ask who to.'),
];

export const BOOKED_WEAPONS = Object.fromEntries([
  {
    id: 'ribbon_scissors', name: 'Scissors, Ceremonial', text: 'For opening things. They have opened a bridge, a bakery and a duke.',
    kind: 'weapon', rarity: 'rare', floor: 15, price: PRICES.rare, attack: { type: 'sharp' }, stats: { reflex: 10, charm: 3 }, perk: 'declared_open',
  },
].map((gear) => [gear.id, gear]));

export const BOOKED_ATTACKS = {
  ribbon_scissors: { kind: 'twin', stat: 'reflex', power: 1.95 },
};

/** No figure here has a point in it: `perkFact`, which leaves the joke off, would take that for the end of a sentence. */
export const BOOKED_PERKS = {
  close_second: {
    name: 'A Close Second', other: { dealt: 1.2 },
    text: 'Your hits do 20% more to anybody but the one you hit last. It is nothing personal. It is second place.',
  },
  winning_smile: {
    name: 'The Winning Smile', perStatus: 0.11, freeCast: 0.12,
    text: 'Each status on an enemy makes your hits on it 11% harder, and 12% of your skills cost no MP. Hold it. Hold it.',
  },
  one_more_lap: {
    name: 'One More Lap', lap: { every: 5, power: 5.5, mp: 10 }, walkMult: 1.08,
    text: 'You walk 8% faster. Every 5 seconds a skill leaves a mark: go, and come back to it, for a blast and 10 MP. The tape is for photographs.',
  },
  right_back: {
    name: 'Right Back at You', sendback: { every: 4, taken: 0.5, power: 5 },
    text: 'Every 4 seconds, a hit does half as much to you, and the other half goes back where it came from, faster. It was addressed to them.',
  },
  first_come: {
    name: 'First Come, First Served', firsts: { hasten: 1 }, opener: 1.45,
    text: 'Your first hit on each enemy is 45% harder, and takes 1 second off your cooldowns. Nobody remembers who hit them second.',
  },
  lucky_streak: {
    name: 'On a Lucky Streak', crit: 0.14, killCooldown: 0.8,
    text: '14% of your hits are critical, and each kill takes nearly a second off your cooldowns. Do not count it. It can tell.',
  },
  still_swimming: {
    name: 'Still Swimming', cheatDeath: true, killHeal: 0.04,
    text: 'Each kill gives you 4% of your Health, and once in a fight what would end you does not. It has already forgotten.',
  },
  standing_ovation: {
    name: 'Standing Ovation', applause: { least: 3, hp: 0.03, mp: 8, every: 2 },
    text: 'Hit 3 enemies in one moment and you are applauded, for 3% of your Health and 8 MP, every 2 seconds at most. Bow. It helps the lid.',
  },
  help_yourself: {
    name: 'Help Yourself', itemMult: 1.35, regen: 0.005,
    text: 'What your items restore is 35% more, and your Health comes back slowly by itself. There is another jar behind this one.',
  },
  on_the_podium: {
    name: 'On the Podium', onDodge: 0.35, rollMult: 1.15,
    text: 'Your dodge goes 15% further, and each one takes a little off your cooldowns. Wave to whoever came fourth.',
  },
  every_one_a_winner: {
    name: 'Every One a Winner', wheel: { every: 2, power: 6, hp: 0.08, mp: 20, hasten: 2 },
    text: 'Every 2 seconds a skill of yours wins, in turn: a blast where you aim, 8% Health, 20 MP, 2 seconds off your cooldowns. No refunds.',
  },
  declared_open: {
    name: 'Declared Open', swingHaste: 0.05,
    text: 'Each enemy that a swing of yours hits takes a little off your cooldowns. A few words first. They have been waived.',
  },
};
