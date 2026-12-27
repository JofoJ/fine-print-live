// The gear of Floor 11, in the same form as lateGear.js has it for Floors 4 to 6: nine pieces
// that make a way of playing, one of them the boss's, and two weapons. All of it ought to weigh
// nothing, and is sold by weight. None of it is of the station.
//
// Where each piece belongs, for `gear` in the `loot` of lowOrbit.js. A crate gives one with no class
// what it says, and anybody else a piece as rare that is likely to suit them:
//   The Reheating Bay    sworn_silence        The Tomato Module    solid_moonlight
//   The Mandatory Gym    pound_of_luck        Sock Recovery        boxed_second_thought
//   The Big Window       half_ounce_thunder   The Unlit Module     forty_pound_breeze
//   The Breathing Room   net_mercy            The Big Board        ton_of_nothing, from Mission Control and no crate
// The helm of thin air and both weapons are the shop's.

const PRICES = { uncommon: 1160, rare: 2320, epic: 4850 };

const piece = (id, name, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor: 11, price: PRICES[rarity], stats, perk, ways, ...rest,
});
const weapon = (id, name, type, stats, text) => ({
  id, name, text, kind: 'weapon', rarity: 'rare', floor: 11, price: PRICES.rare, attack: { type }, stats,
});

export const ORBIT_PIECES = [
  piece('pound_of_luck', 'Luck, by the Pound', 'trinket', 'rare', 'heavy_favorite', ['crit', 'opener', 'kill'], { reflex: 6, brawn: 3 },
    'It was weighed twice. It came out better the second time.'),
  piece('forty_pound_breeze', 'Breeze, Forty Pounds', 'body', 'rare', 'prevailing_wind', ['hurt', 'thorns', 'shield', 'crowd'], { grit: 8, brawn: 2 },
    'It used to go wherever it liked. Now it goes where you go, and has asked people to make room.', { hp: 60 }),
  piece('sworn_silence', 'Silence, per Ounce', 'head', 'rare', 'awkward_pause', ['ailments', 'dot', 'poisoned', 'bleeding', 'burning'], { smarts: 6, charm: 3 },
    'Eleven ounces of it, from a very old library. They have been unable to report the theft.'),
  piece('solid_moonlight', 'Boots, Solid Moonlight', 'feet', 'rare', 'traveling_light', ['dodge', 'soaked', 'crowd'], { reflex: 7, grit: 2 },
    'Moonlight weighs nothing. These are nine pounds each, and the merchant would not discuss it.'),
  piece('half_ounce_thunder', 'Thunder, Half an Ounce', 'trinket', 'rare', 'audible_from_here', ['cast', 'soaked', 'echo'], { smarts: 6, charm: 3 },
    'A little goes a long way. Most of it is still going.'),
  piece('net_mercy', 'Mercy, Net Weight', 'trinket', 'rare', 'small_mercies', ['heal', 'hurt', 'shield'], { charm: 5, grit: 4 },
    'Weighed without the box. It was mostly box.'),
  piece('thin_air_helm', 'Helm of Thin Air', 'head', 'uncommon', 'breathtaking', ['third', 'ailments', 'kill'], { brawn: 4, reflex: 2 },
    'It holds a quarter of a pound of air, and will tell you which quarter.'),
  piece('boxed_second_thought', 'Second Thought, Boxed', 'trinket', 'uncommon', 'think_again', ['cast', 'echo', 'opener'], { smarts: 4, charm: 2 },
    'Do not open it. No, go on. No.'),
  piece('ton_of_nothing', 'Nothing, by the Ton', 'trinket', 'epic', 'comes_to_nothing', ['cast', 'kill', 'crowd', 'crit', 'heal', 'echo'], { smarts: 7, brawn: 7 },
    'There is a great deal of it. It took eleven giants to carry it in, and they went home looking thoughtful.'),
];

export const ORBIT_WEAPONS = Object.fromEntries([
  weapon('eleven_pound_grudge', 'Grudge, Eleven Pounds', 'blunt', { brawn: 8, grit: 1 }, 'You have carried it this far. It goes round and round, and it always ends up in the same place.'),
  weapon('full_weight_rumor', 'Rumor, Full Weight', 'emotional', { smarts: 7, reflex: 2 }, 'It has been repeated by everybody it passed through, and has put on a little each time.'),
].map((gear) => [gear.id, gear]));

export const ORBIT_ATTACKS = {
  eleven_pound_grudge: { kind: 'flail', stat: 'brawn', power: 3.5 },
  full_weight_rumor: { kind: 'ranged', stat: 'smarts', power: 2.85 },
};

export const ORBIT_PERKS = {
  heavy_favorite: {
    name: 'Heavy Favorite', crit: 0.15, opener: 1.5,
    text: '15% of your hits are critical, and your first hit on an enemy deals 50% more. The odds have been leaned on.',
  },
  // The one piece that has to do with how far anybody goes: `pushMult` is in CombatSystem.hurt.
  prevailing_wind: {
    name: 'Prevailing Wind', pushMult: 1.2, triggers: [{ on: 'hurt', type: 'blunt', power: 4.2, radius: 4.4, every: 2 }],
    text: 'Whoever you push goes a fifth further, and when an enemy hits you, a gust throws back everyone near you. It used to do leaves.',
  },
  awkward_pause: {
    name: 'Awkward Pause', perStatus: 0.13, dotMult: 1.35,
    text: 'You deal 13% more for each ailment on your target, and your lasting damage is 35% higher. Nobody likes to speak first.',
  },
  traveling_light: {
    name: 'Traveling Light', triggers: [{ on: 'dodge', type: 'shock', power: 4.2, radius: 4.4, every: 4 }], walkMult: 1.09,
    text: 'Every 4 seconds, a dodge leaves a flash where you were, and you walk 9% faster. It is the other kind of light.',
  },
  audible_from_here: {
    name: 'Audible From Here', triggers: [{ on: 'cast', type: 'shock', power: 1.4, radius: 7.5, bolts: 3, every: 1 }], freeCast: 0.13,
    text: 'Each skill you use also sends thunder at the 3 nearest enemies, and 13% of your skills cost nothing. It does carry.',
  },
  small_mercies: {
    name: 'Small Mercies', healMult: 1.3, regen: 0.005,
    text: 'Your heals are 30% stronger, and your Health slowly comes back. They add up. That is how they are sold.',
  },
  breathtaking: {
    name: 'Breathtaking', leaves: [{ id: 'demoralized', seconds: 4 }], execute: 1.25,
    text: 'Your third swing leaves them Demoralized, and you deal 25% more to one below 30% Health. It does not give the breath back.',
  },
  think_again: {
    name: 'Think Again', echo: 0.22, killCooldown: 0.6,
    text: '22% of your aimed skills repeat at half strength, and each kill takes 0.6 seconds off your cooldowns. You were going to do that anyway.',
  },
  comes_to_nothing: {
    name: 'It All Comes to Nothing', triggers: [
      { on: 'swap', type: null, power: 5, radius: 5.8, every: 4 },
      { on: 'cast', type: null, power: 1, radius: 7.5, bolts: 3, every: 1 },
    ],
    text: 'When you change skill bars, a very large nothing opens around you, and your skills throw a bolt of it at the 3 nearest enemies.',
  },
};
