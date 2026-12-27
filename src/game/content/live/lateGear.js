// The gear of Floors 4 to 6, in the same form as buildGear.js has it for Floors 2 and 3:
// nine pieces a floor that make a way of playing, one of them the boss's, and two weapons.
// These also go off at three moments the earlier ones do not: `swap`, as the wearer changes
// to the other bar of skills, `item`, as they use something from the belt, and `hurt`, as a
// monster hits them.

const PRICES = { 4: { uncommon: 230, rare: 450, epic: 950 }, 5: { uncommon: 310, rare: 620, epic: 1300 }, 6: { uncommon: 400, rare: 800, epic: 1700 } };

const piece = (id, name, floor, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor, price: PRICES[floor][rarity], stats, perk, ways, ...rest,
});
const weapon = (id, name, floor, type, stats, text) => ({
  id, name, text, kind: 'weapon', rarity: 'rare', floor, price: PRICES[floor].rare, attack: { type }, stats,
});

export const LATE_PIECES = [
  piece('quill_of_afterthought', 'Quill of Afterthought', 4, 'trinket', 'rare', 'postscript', ['cast', 'echo', 'ailments'], { smarts: 3 },
    'It has finished your letter for you. It has also finished two of your friendships.'),
  piece('second_shadow', 'Shadow, Second Copy', 4, 'feet', 'rare', 'filed_in_duplicate', ['cast', 'heal'], { reflex: 2, smarts: 2 },
    'Fastens at the heel. The first shadow has asked not to be seated near it.'),
  piece('hourglass_plate', 'Hourglass Plate', 4, 'body', 'rare', 'time_served', ['kill', 'crowd', 'shield'], { grit: 3, brawn: 1 },
    'The sand runs upward while you are winning. Do not lie down in it.', { hp: 15 }),
  piece('meteor_buckle', 'Buckle, Still Falling', 4, 'trinket', 'rare', 'impact_site', ['dodge', 'crowd', 'burning'], { reflex: 3 },
    'It has been falling for nine thousand years, and has only paused to hold your trousers up.'),
  piece('twin_moons', 'Moons, Matching Pair', 4, 'trinket', 'rare', 'high_and_low', ['crit', 'opener'], { reflex: 2, charm: 1 },
    'Sold as a pair. Tides may occur near glasses of water and emotional people.'),
  piece('long_visor', 'Visor of Long Sleeves', 4, 'head', 'rare', 'arms_length', ['third', 'thorns', 'bleeding'], { brawn: 2, reflex: 1 },
    'Through it, everything is slightly closer to your sword. The visor does the moving.'),
  piece('wisp_candle', 'Candle With a Memory', 4, 'trinket', 'uncommon', 'burning_question', ['third', 'burning', 'ailments'], { smarts: 1, charm: 1 },
    'It remembers everyone who has blown it out, and roughly where they live.'),
  piece('early_slippers', 'Slippers, Ahead of You', 4, 'feet', 'uncommon', 'prior_arrival', ['dodge', 'kill', 'slowed'], { reflex: 2 },
    'You have not left yet. The slippers are looking around, and say it is fine.'),
  piece('crown_two_minds', 'Crown of Two Minds', 4, 'head', 'epic', 'second_opinion', ['cast', 'crowd', 'echo', 'heal', 'ailments'], { smarts: 3, charm: 2 },
    'One mind for each occasion. They take it in shifts, and leave each other notes.'),

  piece('returned_jetpack', 'Jetpack, Returned Once', 5, 'body', 'rare', 'rapid_departure', ['dodge', 'burning', 'crowd'], { reflex: 3, grit: 1 },
    'The reason for return was given as "height".'),
  piece('spare_planets', 'Belt of Spare Planets', 5, 'trinket', 'rare', 'minor_bodies', ['kill', 'crowd', 'hurt', 'dot'], { brawn: 2, reflex: 2 },
    'Two are inhabited. They have been told it is weather.'),
  piece('overpacked_vest', 'Vest, Overpacked', 5, 'body', 'rare', 'excess_contents', ['items'], { smarts: 3 },
    'There is a pocket for everything, and everything is under pressure.', { hp: 20 }),
  piece('optional_boots', 'Boots, Weight Optional', 5, 'feet', 'rare', 'local_gravity', ['dodge', 'crowd', 'soaked', 'stun', 'slowed'], { grit: 2, reflex: 2 },
    'Gravity may be switched off at the ankle. Other people will be affected.'),
  piece('sealed_helmet', 'Helmet, Mostly Sealed', 5, 'head', 'rare', 'hull_breach', ['hurt', 'thorns', 'shield'], { grit: 3 },
    'Rated for deep space, shallow space, and one very bad afternoon.', { hp: 20 }),
  piece('overfull_battery', 'Battery, Overfull', 5, 'trinket', 'rare', 'arc_fault', ['cast', 'soaked'], { smarts: 3 },
    'Holds one hundred and forty percent. The forty is looking for a way out.'),
  piece('next_week_clock', 'Clock From Next Week', 5, 'trinket', 'uncommon', 'ahead_of_time', ['cast', 'opener', 'heal', 'echo'], { smarts: 2 },
    'Accurate, eventually. It winces at appointments you have not made.'),
  piece('hindsight_goggles', 'Goggles of Hindsight', 5, 'head', 'uncommon', 'saw_it_coming', ['opener', 'crit'], { reflex: 2 },
    'Shows you what you should have done, moments before you have to do it.'),
  piece('leashed_wormhole', 'Wormhole, on a Leash', 5, 'trinket', 'epic', 'short_way_round', ['cast', 'crowd', 'kill', 'stun', 'heal'], { smarts: 3, brawn: 3 },
    'It answers to its name, from both ends, at slightly different times.'),

  piece('loaned_scale', 'Dragon Scale, on Loan', 6, 'body', 'rare', 'open_flame', ['hurt', 'shield', 'thorns', 'burning'], { grit: 4, brawn: 1 },
    'The dragon would like it back in the condition it was lent. It was lent in a hurry.', { hp: 25 }),
  piece('phoenix_cape', 'Cape, Reborn Weekly', 6, 'body', 'rare', 'returning_guest', ['hurt', 'heal', 'dodge'], { grit: 2, charm: 2 },
    'Do not wash. Do not iron. Do not mourn. It will be back on Thursday.', { hp: 15 }),
  piece('contested_crown', 'Crown, Still Contested', 6, 'head', 'rare', 'rising_claim', ['kill', 'crowd', 'cast', 'crit'], { charm: 3, brawn: 2 },
    'Four people say it is theirs. Three of them are no longer saying it.'),
  piece('seven_loafers', 'Seven-League Loafers', 6, 'feet', 'rare', 'long_stride', ['dodge', 'cast', 'opener'], { reflex: 4 },
    'All seven leagues are now included. Please choose a direction before you stand up.'),
  piece('kind_mirror', 'Mirror, Flattering', 6, 'trinket', 'rare', 'better_likeness', ['dodge', 'hurt', 'opener', 'heal'], { charm: 3, reflex: 1 },
    'The one in the glass is taller than you, and does more of the work.'),
  piece('daisy_chain', 'Chain of Consequences', 6, 'trinket', 'rare', 'in_turn', ['ailments', 'cast', 'crit', 'shield'], { smarts: 2, charm: 2 },
    'Each link was somebody\'s idea. Pull one and find out whose.'),
  piece('kindly_chalice', 'Chalice, Well Meant', 6, 'trinket', 'rare', 'to_your_health', ['heal'], { grit: 2, smarts: 2 },
    'Refills itself, looks at you with concern, and refills itself again.'),
  piece('heirloom_grudge', 'Grudge, Heirloom', 6, 'trinket', 'uncommon', 'as_previously_stated', ['ailments', 'dot', 'poisoned', 'bleeding'], { charm: 2, smarts: 1 },
    'Handed down through nine generations. Nobody remembers the soup it was about.'),
  piece('captive_sun', 'Sun, Lightly Used', 6, 'trinket', 'epic', 'day_shift', ['kill', 'crowd', 'burning', 'crit', 'dot'], { smarts: 3, brawn: 3 },
    'One previous solar system. It has some light left in it, and some views.'),
];

export const LATE_WEAPONS = Object.fromEntries([
  weapon('well_read_blade', 'Blade, Well Read', 4, 'sharp', { reflex: 3, smarts: 1 }, 'It has read about you. It thought the middle dragged.'),
  weapon('inkwell_wand', 'Wand, Fully Charged', 4, 'toxic', { smarts: 3, charm: 1 }, 'The charges are listed on the reverse, along with the witnesses.'),
  weapon('comet_mallet', 'Comet on a Stick', 5, 'fire', { brawn: 4 }, 'The stick is under warranty. The comet has made its own arrangements.'),
  weapon('polite_raygun', 'Ray Gun, Apologetic', 5, 'shock', { smarts: 3, reflex: 1 }, 'Says sorry each time. It has never sounded more sincere, or fired any less.'),
  weapon('formal_lance', 'Lance, Formal Wear', 6, 'blunt', { brawn: 3, grit: 2 }, 'For weddings, funerals, and the brief period in between.'),
  weapon('thirsty_heirloom', 'Sword That Hums', 6, 'sharp', { reflex: 4, brawn: 1 }, 'It hums one tune. You will know the words by the end of the corridor.'),
].map((gear) => [gear.id, gear]));

export const LATE_ATTACKS = {
  well_read_blade: { kind: 'blade', stat: 'reflex', power: 1.6 },
  inkwell_wand: { kind: 'ranged', stat: 'smarts', power: 1.5 },
  comet_mallet: { kind: 'heavy', stat: 'brawn', power: 2.4 },
  polite_raygun: { kind: 'ranged', stat: 'smarts', power: 1.7 },
  formal_lance: { kind: 'spear', stat: 'brawn', power: 1.85 },
  thirsty_heirloom: { kind: 'blade', stat: 'reflex', power: 1.9 },
};

export const LATE_PERKS = {
  postscript: {
    name: 'Postscript', triggers: [{ on: 'swap', type: null, power: 1, radius: 8, bolts: 4, every: 3 }],
    text: 'When you change skill bars, a bolt goes out at each of the 4 nearest enemies. There was one more thing.',
  },
  filed_in_duplicate: {
    name: 'Filed in Duplicate', freeCast: 0.18,
    text: 'Your skills have an 18% chance to cost nothing. The other shadow is being billed.',
  },
  time_served: {
    name: 'Time Served', killCooldown: 1.2,
    text: 'Each kill takes 1.2 seconds off your cooldowns. The sand would like some of the credit.',
  },
  impact_site: {
    name: 'Impact Site', triggers: [{ on: 'dodge', type: 'fire', power: 1.9, radius: 3.2, every: 4 }],
    text: 'Every 4 seconds, a dodge leaves a crater where you were. Residents nearby were given no notice.',
  },
  high_and_low: {
    name: 'High and Low', crit: 0.1, critMult: 2,
    text: '10% of your hits are critical, and your critical hits deal double damage. Both moons are watching.',
  },
  arms_length: {
    name: "Arm's Length", reach: true, dealt: { blunt: 1.08, sharp: 1.08 },
    text: 'Your swings reach a third further, and you deal 8% more blunt and sharp damage. Personal space has been revised.',
  },
  burning_question: {
    name: 'Burning Question', leaves: [{ id: 'burning', seconds: 4 }, { id: 'demoralized', seconds: 3 }],
    text: 'Your third swing leaves them Burning and Demoralized. The question was about their choices.',
  },
  prior_arrival: {
    name: 'Prior Arrival', speedMult: 1.08,
    text: 'You move and recharge 8% faster. Your feet have been here for some time.',
  },
  second_opinion: {
    name: 'Second Opinion', triggers: [{ on: 'swap', type: null, power: 2.2, radius: 4.2, every: 4 }], killCooldown: 0.6,
    text: 'When you change skill bars, a wide burst goes off around you. Each kill takes 0.6 seconds off your cooldowns. It agrees with the first.',
  },

  rapid_departure: {
    name: 'Rapid Departure', triggers: [{ on: 'dodge', type: 'fire', power: 1.2, radius: 2.8, every: 0.8 }],
    text: 'Fire goes off where you dodge from. You left in something of a hurry.',
  },
  minor_bodies: {
    name: 'Minor Bodies', orbit: { power: 0.6, more: 2, most: 10 },
    text: 'A kill sets three small planets circling you for 5 seconds, and each kill keeps them circling longer.',
  },
  excess_contents: {
    name: 'Excess Contents', triggers: [{ on: 'item', type: 'blunt', power: 2.6, radius: 4, every: 0.5 }], itemSave: 0.2,
    text: 'A burst goes off around you when you use an item, and 20% of your items are not used up. Contents may have shifted.',
  },
  local_gravity: {
    name: 'Local Gravity', dragBack: { every: 1.5 }, walkMult: 1.05,
    text: 'A dodge drags the enemies near you to where you left from, and you walk 5% faster. It is only gravity to them.',
  },
  hull_breach: {
    name: 'Hull Breach', triggers: [{ on: 'hurt', type: 'blunt', power: 1.6, radius: 3.4, every: 2 }],
    text: 'When an enemy hits you, a burst throws back everyone near you. Please stand clear of the hole.',
  },
  arc_fault: {
    name: 'Arc Fault', triggers: [{ on: 'cast', type: 'shock', power: 0.55, radius: 7, bolts: 4, every: 1 }],
    text: 'Each skill you use also throws lightning at the 4 nearest enemies. This has been classed as a feature.',
  },
  ahead_of_time: {
    name: 'Ahead of Time', startGauge: 300, dealt: { shock: 1.08, emotional: 1.08 },
    text: 'You start each fight in a rush for 6 seconds, and deal 8% more shock and emotional damage. You were already late.',
  },
  saw_it_coming: {
    name: 'Saw It Coming', opener: 1.5,
    text: 'Your first hit on an enemy deals 50% more. The goggles will not say what they saw.',
  },
  short_way_round: {
    name: 'Short Way Round', triggers: [{ on: 'swap', type: 'shock', power: 2.8, radius: 5, every: 4 }], onDodge: 0.2,
    text: 'When you change skill bars, space folds around you with a crack. Each hit you dodge takes 1 second off your cooldowns. The scenery was not missed.',
  },

  open_flame: {
    name: 'Open Flame', triggers: [{ on: 'hurt', type: 'fire', power: 2, radius: 3.6, every: 2 }], resist: ['fire'],
    text: 'When an enemy hits you, fire goes off around you, and fire hurts you half as much. The scale takes it personally.',
  },
  returning_guest: {
    name: 'Returning Guest', cheatDeath: true, regen: 0.004,
    text: 'Once a fight, a hit that would down you leaves you at 1 Health, and your Health slowly comes back. See you next week.',
  },
  rising_claim: {
    name: 'Rising Claim', momentum: 0.05,
    text: 'Each kill and each combo adds 5% to your damage for the fight, up to 30%. The other claimants have been informed.',
  },
  long_stride: {
    name: 'Long Stride', walkMult: 1.12, rollMult: 1.2,
    text: 'You walk 12% faster, and your dodge goes further. Mind the next county.',
  },
  better_likeness: {
    name: 'Better Likeness', understudy: { every: 3, seconds: 3, power: 2.2 },
    text: 'A dodge leaves a likeness of you behind. Monsters go for it, and it bursts among them. It was wearing it better.',
  },
  in_turn: {
    name: 'In Turn', joined: { seconds: 4, share: 0.25, most: 4 },
    text: 'Enemies you hit are joined for 4 seconds, and a quarter of each hit on one is dealt to the others. One thing led to another.',
  },
  to_your_health: {
    name: 'To Your Health', healMult: 1.15, triggers: [{ on: 'heal', type: 'emotional', share: 2, radius: 4, every: 1 }],
    text: 'Your heals are 15% stronger, and when you are healed, enemies near you are hurt by it. It was a toast, technically.',
  },
  as_previously_stated: {
    name: 'As Previously Stated', perStatus: 0.08, dotMult: 1.1,
    text: 'You deal 8% more for each ailment on your target, and your lasting damage is 10% higher. It was about the soup.',
  },
  day_shift: {
    name: 'Day Shift', triggers: [{ on: 'kill', type: 'fire', power: 2.4, radius: 4, every: 0 }], dealt: { fire: 1.15 },
    text: 'What you kill goes up like noon, over a wide area, and you deal 15% more fire damage. Sunglasses are your own affair.',
  },
};
