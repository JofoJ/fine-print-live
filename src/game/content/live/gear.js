// Weapons in Live. LIVE_GEAR holds the two that belong to Live, as whole records
// in the copied records' shape; their `attack` names only a damage type.
// WEAPON_ATTACKS adds to every weapon, by id, what the main game has no word
// for: how it swings (kind), the stat it may use besides Brawn, and its damage
// power against bare hands' 1. A weapon with no entry is not live.

export const LIVE_GEAR = {
  brass_knuckles: {
    id: 'brass_knuckles',
    name: 'Knuckles, Mostly Brass',
    text: 'Assayed at sixty percent brass. The rest declined to be identified.',
    kind: 'weapon',
    rarity: 'common',
    floor: 1,
    price: 30,
    attack: { type: 'blunt' },
    stats: { grit: 1 },
  },
  preheated_gauntlets: {
    id: 'preheated_gauntlets',
    name: 'Gauntlets, Preheated',
    // The last full stop is escaped, or purity.test.mjs takes the word before it for the browser global.
    text: 'Preheated for your comfort. Comfort is defined in a separate document\u002E',
    kind: 'weapon',
    rarity: 'uncommon',
    floor: 1,
    price: 90,
    attack: { type: 'fire' },
    stats: { brawn: 1 },
  },
};

// The kinds: fists, blade, heavy, spear, ranged.
export const WEAPON_ATTACKS = {
  brass_knuckles: { kind: 'fists', stat: 'brawn', power: 1.15 },
  preheated_gauntlets: { kind: 'fists', stat: 'brawn', power: 1.25 },
  dull_dagger: { kind: 'blade', stat: 'brawn', power: 1.15 },
  starter_club: { kind: 'heavy', stat: 'brawn', power: 1.7 },
  tide_staff: { kind: 'spear', stat: 'brawn', power: 1.25 },
  stun_baton: { kind: 'blade', stat: 'smarts', power: 1.25 },
  ooze_sprayer: { kind: 'ranged', stat: 'smarts', power: 1.1 },
  warm_sword: { kind: 'blade', stat: 'brawn', power: 1.4 },
  opinion_horn: { kind: 'ranged', stat: 'charm', power: 1.1 },
  warhammer_dented: { kind: 'heavy', stat: 'brawn', power: 2 },
  spear_shortened: { kind: 'spear', stat: 'brawn', power: 1.35 },
  arc_lance: { kind: 'spear', stat: 'smarts', power: 1.5 },
  mostly_fire_wand: { kind: 'ranged', stat: 'smarts', power: 1.35 },
  swung_shield: { kind: 'heavy', stat: 'brawn', power: 2.1 },
  sceptre_of_applause: { kind: 'ranged', stat: 'charm', power: 1.6 },
};
