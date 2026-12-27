// The gear of Floor 12, in the same form as orbitGear.js has it for Floor 11: seven pieces that make
// a way of playing, one of them the boss's, and a weapon. Things a village would have, with a little
// of the show's magic got into them. They leave the floor with whoever wears them, so none is one of
// the three machines.
//
// Six of the eight do something nothing before them did, each by a key of oddPerks.js:
//   stance    standing your ground: less harm, and those near are pushed off it
//   rain      a skill brings its own rain. For whoever has a use for Soaked: a Tidecaller who is an
//             Electrician as well has two
//   limelight the next enemy hit stands in the light, and everybody hits it harder, partners too
//   cover     something solid at your back
//   alternate a skill of another school than the last. For any two classes on one contestant, and it
//             keeps time with Countersigned (countersign.js); one class has its general skills for it
//   claim     ground that is yours for a while. The boss's
//
// Where each belongs, for `gear` in the `loot` of the floor's rooms:
//   The Turnip Barn     charged_turnip       The Revolving Mill   force_field_smock
//   The Lost Flock      following_lantern    The Lit Beans        raining_hat
//   The Show Castle     both_hands           The Rigging Yard     wall_backed_boots
//   The Deed Hall       held_over_deed, from the Receiver and no crate
// The crook is the shop's.

const PRICES = { uncommon: 1440, rare: 2870, epic: 6000 };

const piece = (id, name, kind, rarity, perk, ways, stats, text, rest = {}) => ({
  id, name, text, kind, rarity, floor: 12, price: PRICES[rarity], stats, perk, ways, ...rest,
});

export const HOLDING_PIECES = [
  piece('force_field_smock', 'Force-Field Smock', 'body', 'rare', 'not_going_anywhere', ['shield', 'thorns', 'hurt', 'crowd'], { grit: 9, brawn: 2 },
    'Embroidered by hand, round something that hums. Do not iron the hum.', { hp: 70 }),
  piece('raining_hat', 'Hat With Its Own Rain', 'head', 'rare', 'chance_of_rain', ['soaked', 'cast'], { smarts: 7, reflex: 3 },
    'A sensible brim, and a small cloud that has taken against everybody but you.'),
  piece('following_lantern', 'Lantern That Follows', 'trinket', 'rare', 'in_the_limelight', ['crit', 'opener', 'ailments', 'heal'], { reflex: 6, charm: 4 },
    'It was meant to show you the way. It prefers to point at people.'),
  piece('wall_backed_boots', 'Back-to-the-Wall Boots', 'feet', 'rare', 'something_solid', ['shield', 'crowd', 'third', 'dot'], { grit: 6, reflex: 4 },
    'They have been leaned on for generations, and have learned how it is done.'),
  piece('both_hands', 'Handshake, Both Hands', 'trinket', 'rare', 'two_trades', ['cast', 'echo', 'heal', 'third', 'kill'], { brawn: 5, smarts: 5 },
    'A bargain, struck and kept in a jar. Each hand still thinks that it got the better of the other.'),
  piece('charged_turnip', 'Turnip, Fully Charged', 'trinket', 'uncommon', 'root_power', ['items', 'crowd'], { smarts: 4, grit: 3 },
    'Grown beside something it should not have been grown beside. It is delicious, and it is not for eating.'),
  piece('held_over_deed', 'Deed, Held Over', 'trinket', 'epic', 'still_here', ['cast', 'crowd', 'shield', 'dot', 'heal', 'kill'], { brawn: 8, charm: 8 },
    'It is for a piece of ground, and does not say which. It was thought safer to let the ground decide.'),
];

export const HOLDING_WEAPONS = Object.fromEntries([
  {
    id: 'beaming_crook', name: 'Crook With a Beam', text: 'For bringing back whatever has wandered off. It does not have to be a sheep, and it does not have to agree.',
    kind: 'weapon', rarity: 'rare', floor: 12, price: PRICES.rare, attack: { type: 'shock' }, stats: { charm: 8, brawn: 2 }, perk: 'one_flock',
  },
].map((gear) => [gear.id, gear]));

export const HOLDING_ATTACKS = {
  beaming_crook: { kind: 'lash', stat: 'charm', power: 3.3 },
};

export const HOLDING_PERKS = {
  not_going_anywhere: {
    name: 'Not Going Anywhere', stance: { after: 1, taken: 0.8, every: 2, power: 1.5 },
    text: 'Stand still for a second and you take 20% less, and every 2 seconds whoever is near you is thrown back. Attacking is not walking. Nor is leaning.',
  },
  chance_of_rain: {
    name: 'Chance of Rain', rain: { every: 5 },
    text: 'Every 5 seconds, a skill brings rain down where you aim it, and every enemy under it is Soaked. The chance is one in one.',
  },
  in_the_limelight: {
    name: 'In the Limelight', limelight: { every: 8, seconds: 4 },
    text: 'Every 8 seconds, the next enemy you hit is Flagged for 4 seconds, and takes 25% more from everybody. It had always wanted to be seen.',
  },
  something_solid: {
    name: 'Something Solid', cover: { reach: 0.8, dealt: 1.2, taken: 0.85 },
    text: 'Beside a wall, a pillar or anything else that stands, you deal 20% more and take 15% less. It has your back. That is the arrangement.',
  },
  two_trades: {
    name: 'Two Trades', alternate: { dealt: 1.25, seconds: 3 },
    text: 'A skill of another school than your last one has you deal 25% more for 3 seconds. General skills are a school. They were surprised, too.',
  },
  root_power: {
    name: 'Root Power', triggers: [{ on: 'item', type: 'shock', power: 4, radius: 4.4, every: 1 }], itemSave: 0.2,
    text: 'Each item you use also sends lightning into everyone near you, and one in five is not used up. It was very good soil.',
  },
  still_here: {
    name: 'Still Here', claim: { every: 7, power: 0.5, dealt: 1.25 },
    text: 'Every 7 seconds, a skill claims the ground you stand on for 5. It hurts enemies who stand there, and you deal 25% more from it. It is a very short lease.',
  },
  one_flock: {
    name: 'One Flock', joined: { seconds: 5, share: 0.22, most: 3 },
    text: 'Enemies you hit are joined for 5 seconds, and 22% of each hit on one is dealt to the others. Whither one goes, so do they all.',
  },
};
