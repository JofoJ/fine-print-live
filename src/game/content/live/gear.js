// LIVE_GEAR holds the gear that belongs to Live, as whole records in the copied records'
// shape: weapons, whose `attack` names only a damage type, and what Floor 1 has to wear.
// WEAPON_ATTACKS adds to every weapon, by id, what the main game has no word
// for: how it swings (kind), the stat it may use besides Brawn, and its damage
// power against bare hands' 1. `pace` multiplies how long its swings take, beyond what
// its kind does. A weapon with no entry is not live.

import { BACKSTAGE_ATTACKS, BACKSTAGE_WEAPONS } from './backstageGear.js';
import { BOOKED_ATTACKS, BOOKED_WEAPONS } from './bookedGear.js';
import { BLOCKS_ATTACKS, BLOCKS_WEAPONS } from './blocksGear.js';
import { EARLY_ATTACKS, EARLY_WEAPONS } from './earlyArms.js';
import { LAST_ATTACKS, LAST_WEAPONS } from './lastGear.js';
import { LATE_ATTACKS, LATE_WEAPONS } from './lateGear.js';
import { GLASSHOUSE_ATTACKS, GLASSHOUSE_WEAPONS } from './glasshouseGear.js';
import { KITCHEN_ATTACKS, KITCHEN_WEAPONS } from './kitchenGear.js';
import { HOLDING_ATTACKS, HOLDING_WEAPONS } from './holdingGear.js';
import { ORBIT_ATTACKS, ORBIT_WEAPONS } from './orbitGear.js';
import { UNDERTOW_ATTACKS, UNDERTOW_WEAPONS } from './undertowGear.js';

export const LIVE_GEAR = {
  ...EARLY_WEAPONS,
  ...LATE_WEAPONS,
  ...BLOCKS_WEAPONS,
  ...BACKSTAGE_WEAPONS,
  ...LAST_WEAPONS,
  ...UNDERTOW_WEAPONS,
  ...ORBIT_WEAPONS,
  ...HOLDING_WEAPONS,
  ...GLASSHOUSE_WEAPONS,
  ...KITCHEN_WEAPONS,
  ...BOOKED_WEAPONS,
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
    text: 'Preheated for your comfort. Comfort is defined in a separate agreement.',
    kind: 'weapon',
    rarity: 'uncommon',
    floor: 1,
    price: 90,
    attack: { type: 'fire' },
    stats: { brawn: 1 },
  },
  hood_of_mystery: {
    id: 'hood_of_mystery',
    name: 'Hood of Slight Mystery',
    text: 'Hides your identity from anyone who has not already watched the show. Everyone has watched the show.',
    kind: 'head',
    rarity: 'common',
    floor: 1,
    price: 30,
    stats: { reflex: 1, charm: 1 },
  },
  secondhand_cloak: {
    id: 'secondhand_cloak',
    name: 'Cloak, Partly Invisible',
    text: 'The hem has vanished, as advertised. The remainder is awaiting a second spell.',
    kind: 'body',
    rarity: 'common',
    floor: 1,
    price: 35,
    stats: { reflex: 1 },
    hp: 10,
  },
  marching_boots: {
    id: 'marching_boots',
    name: 'Three-League Boots',
    text: 'Sold as a set of seven. The other four leagues are available to subscribers.',
    kind: 'feet',
    rarity: 'common',
    floor: 1,
    price: 30,
    stats: { reflex: 1, brawn: 1 },
  },
  psychic_circlet: {
    id: 'psychic_circlet',
    name: 'Circlet, Semi-Psychic',
    text: 'Hears the first half of every thought. The second half is usually the important one.',
    kind: 'head',
    rarity: 'uncommon',
    floor: 1,
    price: 90,
    stats: { smarts: 2 },
    mp: 6,
  },
  force_vest: {
    id: 'force_vest',
    name: 'Force Vest, One Bar Left',
    text: 'Projects a full field for as long as the battery lasts. The battery has been told about you.',
    kind: 'body',
    rarity: 'uncommon',
    floor: 1,
    price: 90,
    stats: { grit: 1 },
    hp: 15,
  },
  hover_slippers: {
    id: 'hover_slippers',
    name: 'Hover Slippers, Low',
    text: 'You will float a hair above the ground. The ground considers this a technicality.',
    kind: 'feet',
    rarity: 'uncommon',
    floor: 1,
    price: 90,
    stats: { reflex: 2 },
    sp: 6,
  },
};

// The kinds are those of ../../swings.js.
export const WEAPON_ATTACKS = {
  ...EARLY_ATTACKS,
  ...LATE_ATTACKS,
  ...BLOCKS_ATTACKS,
  ...BACKSTAGE_ATTACKS,
  ...LAST_ATTACKS,
  ...UNDERTOW_ATTACKS,
  ...ORBIT_ATTACKS,
  ...HOLDING_ATTACKS,
  ...GLASSHOUSE_ATTACKS,
  ...KITCHEN_ATTACKS,
  ...BOOKED_ATTACKS,
  brass_knuckles: { kind: 'fists', stat: 'brawn', power: 1.15 },
  preheated_gauntlets: { kind: 'fists', stat: 'brawn', power: 1.25 },
  dull_dagger: { kind: 'blade', stat: 'brawn', power: 1.02, pace: 0.85 },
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
