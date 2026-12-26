// The gear of Floor 13, in the same form as orbitGear.js has it for Floor 11: eleven pieces that
// make a way of playing, one of them the boss's, and a weapon. Each is an amount of time, of a size
// that can be carried. None of it is of the garden or the ship: they leave the floor with whoever
// wears them.
//
// Five of the twelve do something nothing before them did, each by a key of oddPerks.js:
//   late    each swing cuts the same ground again, a while after. The weapon's: it is played by where
//           enemies are going to be, not where they are
//   defer   part of each hit comes afterwards, and a kill lets you off what is left of it
//   minute  a dodge leaves ground that Slows and hurts whoever is on it
//   undo    nearly gone, you have the Health you had a few seconds before
//   again   a change of bars does your last aimed skill over, where you face now. The boss's
//
// Where each belongs, for `gear` in the `loot` of the floor's rooms. A crate gives one with no class
// what it says, and anybody else a piece as rare that is likely to suit them:
//   The Seed Library      stolen_hour          The Long Border       brimmed_midnight
//   The Mushroom Decks    long_afternoon       The Orchard, Sideways worn_yesterday
//   The Lily Tanks        moments_notice       The Compost Core      hundred_year_nap
//   The Night Garden      folded_years, from the Perennial and no crate
// The Head Gardener gives a rare, by BOSS_GEAR. The other four and the scythe are the shop's.

const PRICES = { uncommon: 1720, rare: 3420, epic: 7150 };

const piece = (id, name, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor: 13, price: PRICES[rarity], stats, perk, ways, ...rest,
});

export const GLASSHOUSE_PIECES = [
  piece('stolen_hour', 'Hour, Stolen', 'trinket', 'rare', 'time_off', ['kill', 'opener', 'cast', 'crit'], { reflex: 6, charm: 5 },
    'Somebody is still looking for it. They have been late for everything since.'),
  piece('worn_yesterday', 'Yesterday, Worn Twice', 'body', 'rare', 'see_me_tomorrow', ['hurt', 'shield', 'thorns', 'kill'], { grit: 9, brawn: 3 },
    'A little loose at the elbows. Everything that was going to happen to it has.', { hp: 80 }),
  piece('moments_notice', "Moment's Notice", 'feet', 'rare', 'slow_minute', ['dodge', 'slowed', 'crowd'], { reflex: 6, grit: 4 },
    'Soft boots, always packed. They leave before you do, and hold the door.'),
  piece('nick_of_time', 'Nick of Time', 'trinket', 'rare', 'as_you_were', ['shield', 'hurt', 'heal', 'thorns'], { grit: 7, brawn: 4 },
    'It is a very small nick. You would have to know exactly where to look, and when.'),
  piece('long_afternoon', 'Afternoon, Crowned', 'head', 'rare', 'it_drags_on', ['ailments', 'dot', 'poisoned', 'bleeding', 'burning'], { smarts: 7, charm: 4 },
    'Heavy, warm and golden. Under it, nothing seems to be nearly over.'),
  piece('brimmed_midnight', 'Midnight, With a Brim', 'head', 'rare', 'stroke_of_twelve', ['cast', 'echo', 'soaked'], { smarts: 8, reflex: 3 },
    'It keeps the sun off. It keeps all of the sun off.'),
  piece('hundred_year_nap', 'Nap, a Hundred Years', 'trinket', 'rare', 'well_rested', ['heal', 'crowd'], { charm: 7, grit: 4 },
    'Best taken a minute at a time. The last owner did not read that part, and sends regards.'),
  piece('early_boots', 'Boots, a Day Early', 'feet', 'rare', 'already_there', ['kill', 'crowd', 'crit', 'third'], { brawn: 6, reflex: 5 },
    'You will catch up with them. They have put the kettle on.'),
  piece('split_second', 'Second, Split', 'trinket', 'uncommon', 'both_halves', ['echo', 'cast', 'crit'], { smarts: 5, reflex: 3 },
    'A clean break. Each half insists that it is the whole one.'),
  piece('pocket_eternity', 'Eternity, Pocket Size', 'trinket', 'uncommon', 'plenty_more', ['items', 'crowd'], { smarts: 4, grit: 4 },
    'The full size is available. Delivery is expected.'),
  piece('folded_years', 'Thousand Years, Folded', 'trinket', 'epic', 'once_more', ['cast', 'echo', 'crit', 'soaked', 'crowd', 'heal'], { smarts: 9, reflex: 9 },
    'Folded very small, by somebody with all the patience in the world. It would like to open out.'),
];

export const GLASSHOUSE_WEAPONS = Object.fromEntries([
  {
    id: 'late_scythe', name: 'Scythe, Fashionably Late', text: 'It has never once arrived when it said it would, and everybody has always waited.',
    kind: 'weapon', rarity: 'rare', floor: 13, price: PRICES.rare, attack: { type: 'sharp' }, stats: { reflex: 9, brawn: 2 }, perk: 'grand_entrance',
  },
].map((gear) => [gear.id, gear]));

export const GLASSHOUSE_ATTACKS = {
  late_scythe: { kind: 'heavy', stat: 'reflex', power: 2.05 },
};

/** No figure here has a point in it: `perkFact`, which leaves the joke off, would take that for the end of a sentence. */
export const GLASSHOUSE_PERKS = {
  time_off: {
    name: 'Time Off', killCooldown: 0.8, opener: 1.55,
    text: 'Each kill takes nearly a second off your cooldowns, and your first hit on an enemy deals 55% more. Nobody has missed it yet.',
  },
  see_me_tomorrow: {
    name: 'See Me Tomorrow', defer: { share: 0.35, over: 4 },
    text: '35% of what a hit takes from you comes over the next 4 seconds instead, and a kill lets you off the rest. It is only putting it off.',
  },
  slow_minute: {
    name: 'A Slow Minute', minute: { every: 8, power: 0.2 },
    text: 'Every 8 seconds, a dodge leaves a slow minute behind, which for 3 seconds Slows and hurts whoever is in it. They feel all sixty.',
  },
  as_you_were: {
    name: 'As You Were', undo: { below: 0.3, back: 4, every: 45 },
    text: 'Below 30% Health, you have back the Health you had 4 seconds before, once every 45 seconds. Nobody saw anything.',
  },
  it_drags_on: {
    name: 'It Drags On', dotMult: 1.35, statusTurns: 0.5, perStatus: 0.1,
    text: 'Your ailments last half as long again, your lasting damage is 35% higher, and each ailment on a target is 10% more from you. It is still today.',
  },
  stroke_of_twelve: {
    name: 'Stroke of Twelve', triggers: [{ on: 'cast', type: 'emotional', power: 0.45, radius: 7.5, bolts: 3, every: 1 }], freeCast: 0.1,
    text: 'Each skill you use also strikes the 3 nearest enemies, and 10% of your skills cost nothing. It has only ever counted to three.',
  },
  well_rested: {
    name: 'Well Rested', healMult: 1.3, triggers: [{ on: 'heal', type: 'emotional', share: 3, radius: 4.8, every: 1 }],
    text: 'Your heals are 30% stronger, and what you heal goes out as harm to everyone near you. They were having a lovely one.',
  },
  already_there: {
    name: 'Already There', triggers: [{ on: 'kill', type: 'sharp', power: 2.8, radius: 4.4, every: 0 }], walkMult: 1.1,
    text: 'What you kill bursts and cuts everyone around it, and you walk 10% faster. You are remembered in places you have yet to go.',
  },
  both_halves: {
    name: 'Both Halves', echo: 0.24, crit: 0.08,
    text: '24% of your aimed skills repeat at half strength, and 8% of your hits are critical. Neither half will apologize first.',
  },
  plenty_more: {
    name: 'Plenty More', triggers: [{ on: 'item', type: 'blunt', power: 4.4, radius: 4.6, every: 1 }], itemSave: 0.22,
    text: 'Each item you use sends a very long time into everyone near you, and 22% are not used up. You will never see the back of it.',
  },
  once_more: {
    name: 'Once More', again: { every: 3, share: 2 },
    text: 'Every 3 seconds, a change of skill bars repeats your last aimed skill where you face, twice as strong, for nothing. It never gets old.',
  },
  grand_entrance: {
    name: 'A Grand Entrance', late: { after: 1.1, share: 1 },
    text: 'A second after each swing, it cuts the same ground again, just as hard, wherever you are by then. You need not wait up.',
  },
};
