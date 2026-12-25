// The gear of Floor 10, in the same form as lateGear.js has it for Floors 4 to 6: nine pieces
// that make a way of playing, one of them the boss's, and two weapons. All of it was promised
// to somebody, and none of it is of the sea.

const PRICES = { uncommon: 940, rare: 1880, epic: 3950 };

const piece = (id, name, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor: 10, price: PRICES[rarity], stats, perk, ways, ...rest,
});
const weapon = (id, name, type, stats, text) => ({
  id, name, text, kind: 'weapon', rarity: 'rare', floor: 10, price: PRICES.rare, attack: { type }, stats,
});

export const UNDERTOW_PIECES = [
  piece('second_hand_destiny', 'Destiny, Second-Hand', 'trinket', 'rare', 'meant_for_another', ['crit', 'kill', 'opener'], { reflex: 5, brawn: 3 },
    'It was meant for somebody else, who had plans that week. It says you are much better.'),
  piece('misfiled_birthright', 'Birthright, Misfiled', 'body', 'rare', 'heir_apparent', ['hurt', 'thorns', 'shield', 'crowd'], { grit: 7, brawn: 2 },
    'You were the rightful heir all along. The letter went to somebody two villages over, who has been very good about it.', { hp: 50 }),
  piece('owed_rabbit_hat', 'Hat With a Rabbit Owed', 'head', 'rare', 'it_will_be_along', ['cast', 'soaked', 'echo'], { smarts: 6, charm: 2 },
    'The rabbit was promised for the second act. It is in there. It wants to know what sort of crowd it is.'),
  piece('promised_jet_boots', 'Jet Boots, As Promised', 'feet', 'rare', 'the_future_as_shown', ['dodge', 'burning', 'crowd'], { reflex: 6, grit: 2 },
    'Everybody was going to have these by now. Everybody else does. They thought you knew.'),
  piece('sworn_vengeance', 'Vengeance, Sworn', 'trinket', 'rare', 'sworn_over', ['ailments', 'dot', 'poisoned', 'bleeding', 'burning'], { smarts: 5, charm: 3 },
    'Sworn on a hilltop, by somebody else, about somebody else. It is not fussy.'),
  piece('deferred_ending', 'Happy Ending, Deferred', 'trinket', 'rare', 'ever_after', ['heal', 'hurt', 'shield'], { charm: 4, grit: 4 },
    'You still get one. It has been moved, and the new date is a great comfort to everybody but you.'),
  piece('chosen_helm', 'Helm of the Chosen One', 'head', 'uncommon', 'one_of_nine', ['opener', 'third', 'kill'], { brawn: 3, charm: 2 },
    'There is a number inside it. You had been told there would not be a number.'),
  piece('half_a_kingdom', 'Kingdom, Half Of', 'trinket', 'uncommon', 'the_other_half', ['items', 'heal'], { grit: 3, smarts: 2 },
    'As offered to anybody who saw to the dragon. The other half has the well, the road, and the dragon.'),
  piece('last_wish', 'Wish, One Left', 'trinket', 'epic', 'be_careful_with_it', ['cast', 'kill', 'crowd', 'crit', 'heal', 'echo'], { smarts: 6, brawn: 6 },
    'The first two went on a sandwich, and on a better sandwich. The lamp has asked you to think.'),
];

export const UNDERTOW_WEAPONS = Object.fromEntries([
  weapon('overdue_comeuppance', 'Comeuppance, Overdue', 'sharp', { brawn: 7, grit: 1 }, 'Everybody always said you would get it one day. It has a very good edge.'),
  weapon('lightning_on_its_word', 'Lightning, On Its Word', 'shock', { reflex: 6, charm: 2 }, 'It has promised never to strike the same place twice. It did not say a word about people.'),
].map((gear) => [gear.id, gear]));

export const UNDERTOW_ATTACKS = {
  overdue_comeuppance: { kind: 'heavy', stat: 'brawn', power: 3.45 },
  lightning_on_its_word: { kind: 'blade', stat: 'reflex', power: 2.7 },
};

export const UNDERTOW_PERKS = {
  meant_for_another: {
    name: 'Meant for Another', crit: 0.14, momentum: 0.04,
    text: '14% of your hits are critical, and each kill and combo adds 4% to your damage for the fight. Somebody else was going to be great.',
  },
  heir_apparent: {
    name: 'Heir Apparent', triggers: [{ on: 'hurt', type: 'blunt', power: 3.7, radius: 4.2, every: 2 }], resist: ['sharp'],
    text: 'When an enemy hits you, your ancestors throw back everyone near you, and sharp hits hurt you half as much. They have waited so long.',
  },
  it_will_be_along: {
    name: 'It Will Be Along', triggers: [{ on: 'cast', type: 'emotional', power: 1.25, radius: 7.5, bolts: 3, every: 1 }], freeCast: 0.12,
    text: 'Each skill you use also pulls out something for the 3 nearest enemies, and 12% of your skills cost nothing. None of it is the rabbit.',
  },
  the_future_as_shown: {
    name: 'The Future, As Shown', triggers: [{ on: 'dodge', type: 'fire', power: 3.7, radius: 4.2, every: 4 }], walkMult: 1.08,
    text: 'Every 4 seconds, a dodge leaves a launch site where you were, and you walk 8% faster. Results in the picture were typical.',
  },
  sworn_over: {
    name: 'Sworn Over', perStatus: 0.12, dotMult: 1.3,
    text: 'You deal 12% more for each ailment on your target, and your lasting damage is 30% higher. You will not rest. You may sit.',
  },
  ever_after: {
    name: 'Ever After', healMult: 1.25, triggers: [{ on: 'heal', type: 'emotional', share: 2.6, radius: 4.6, every: 1 }],
    text: 'Your heals are 25% stronger, and when you are healed, enemies near you are hurt by it. It was going to be happy for somebody.',
  },
  one_of_nine: {
    name: 'One of Nine', opener: 1.6, killCooldown: 0.7,
    text: 'Your first hit on an enemy deals 60% more, and each kill takes 0.7 seconds off your cooldowns. The other eight send their best.',
  },
  the_other_half: {
    name: 'The Other Half', itemMult: 1.3, itemSave: 0.2,
    text: 'Items you use do 30% more, and 20% of them are not used up. The treasury was in your half. It was a cupboard.',
  },
  be_careful_with_it: {
    name: 'Be Careful With It', triggers: [
      { on: 'swap', type: null, power: 4.4, radius: 5.6, every: 4 },
      { on: 'kill', type: null, power: 2.9, radius: 4.2, every: 0 },
    ],
    text: 'When you change skill bars, what you wished for happens around you, and what you kill gets a little of it too. You did say everybody.',
  },
};
