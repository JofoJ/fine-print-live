// The gear a floor gives, besides what its crates and Parcels hold. Floor 1's crates have
// none, so the first floor is not fought bare-handed: its first cleared room offers a
// choice of weapon, and after that every second one gives a piece.
//
// `choice` is what the first room offers. `room`, `key` and `exit` are what a piece is
// drawn from: for an ordinary room, the mini-boss's and the boss's. `shop` is on sale
// besides what the copied shop has. What is on sale is in none of the others.

import { deepFreeze } from '../../../core/freeze.js';

export const FLOOR_GEAR = deepFreeze({
  1: {
    choice: ['dull_dagger', 'starter_club', 'ooze_sprayer'],
    room: [
      'hood_of_mystery', 'secondhand_cloak', 'marching_boots',
      'ring_strength', 'wizard_bookmark', 'two_tailed_coin', 'vip_wristband',
    ],
    key: [
      'psychic_circlet', 'force_vest', 'hover_slippers',
      'ember_charm', 'static_keychain', 'whetstone_pendant', 'spare_lung',
    ],
    exit: [
      'warm_sword', 'opinion_horn', 'ogre_helm', 'sponsor_plate',
      'dragonscale_fob', 'left_earbud', 'laminated_clover', 'medic_badge',
      'occupied_boots', 'undertow_sandals',
    ],
    shop: ['support_rock', 'preheated_gauntlets', 'spare_battery'],
  },
});

/** The kind of weapon that makes the most of what each race is born with. */
export const RACE_WEAPONS = Object.freeze({
  human: 'blade', mallrat: 'blade', gargoyle: 'heavy', mothfolk: 'ranged', bog_goblin: 'ranged',
  animatronic: 'heavy', trenchcoat_bees: 'blade', stock_model: 'ranged', closet_skeleton: 'blade',
  potted_dryad: 'heavy', off_brand_mascot: 'heavy', overdue_ghost: 'ranged',
});
