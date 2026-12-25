// The gear a floor gives, besides what its crates and Parcels hold. Floor 1's crates have
// none, so the first floor need not be fought bare-handed: a rack by its entrance and its
// first cleared room each offer a choice of weapon, dealt from earlyArms.js, and after that
// every second room gives a piece, and at times a weapon with it.
//
// `room`, `key` and `exit` are what a piece is drawn from: for an ordinary room, along with
// the weapons a run has left over, the mini-boss's and the boss's. `shop` is on sale
// besides what the copied shop has and its stall of weapons. What is on sale is in none of the others.

import { deepFreeze } from '../../../core/freeze.js';

export const FLOOR_GEAR = deepFreeze({
  1: {
    room: [
      'hood_of_mystery', 'secondhand_cloak', 'marching_boots',
      'ring_strength', 'wizard_bookmark', 'two_tailed_coin', 'vip_wristband', 'brass_knuckles',
    ],
    key: [
      'psychic_circlet', 'force_vest', 'hover_slippers',
      'ember_charm', 'static_keychain', 'whetstone_pendant', 'spare_lung',
      'fate_shears', 'chained_orrery', 'temple_bell', 'loaded_geode',
    ],
    exit: [
      'warm_sword', 'opinion_horn', 'leashed_flare', 'lent_halo', 'ogre_helm', 'sponsor_plate',
      'dragonscale_fob', 'left_earbud', 'laminated_clover', 'medic_badge',
      'occupied_boots', 'undertow_sandals',
    ],
    shop: ['support_rock', 'preheated_gauntlets', 'spare_battery'],
  },
});

/** The kind of weapon that makes the most of what each race is born with. Others of its style are as good: see ../../arms.js. */
export const RACE_WEAPONS = Object.freeze({
  human: 'blade', mallrat: 'blade', gargoyle: 'heavy', mothfolk: 'ranged', bog_goblin: 'ranged',
  animatronic: 'heavy', trenchcoat_bees: 'blade', stock_model: 'ranged', closet_skeleton: 'blade',
  potted_dryad: 'heavy', off_brand_mascot: 'heavy', overdue_ghost: 'ranged',
});
