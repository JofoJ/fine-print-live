// Floor 6, The Gated Community: its monsters as monsters.js describes them. It is an estate of
// castles with a homeowners association, so what is here is either on the committee, overdue
// for trimming, or has not finished. What a floor's other monsters have from the main game is
// in ESTATE_RECORDS.

import {
  arc, around, bolt, charge, circle, cone, lattice, line, loop, summon, sweep, wave,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const status = (id, seconds) => ({ kind: 'status', id, seconds });
const slow = (seconds) => ({ kind: 'slow', seconds });

export const ESTATE_RECORDS = monsterRecords({
  hedge_knight: {
    name: 'The Hedge Knight', level: 23, hp: 230, stats: [19, 9, 18, 7, 8], xp: 60, gold: [36, 52], weak: ['fire'], resist: ['blunt'],
    text: 'Sworn to the garden, clipped every other Thursday. Under the leaves there is only more hedge.',
  },
  lawn_gnome: {
    name: 'The Lawn Gnome', level: 22, hp: 105, stats: [15, 19, 9, 6, 9], xp: 40, gold: [28, 40], weak: ['blunt'], resist: ['toxic'],
    text: 'One is an ornament. Two is a feature. After that it is a chapter.',
  },
  neighborhood_watch: {
    name: 'Neighborhood Watch', level: 23, hp: 185, stats: [6, 13, 9, 20, 5], xp: 58, gold: [34, 50], weak: ['sharp'], resist: ['emotional'],
    text: 'A great eye, in a high-visibility vest. It has your bins on record.',
  },
  retired_wizard: {
    name: 'The Retired Wizard', level: 24, hp: 180, stats: [6, 12, 8, 21, 12], xp: 62, gold: [38, 54], weak: ['blunt'], resist: ['shock'],
    text: 'He gave up the dark arts for the garden. The garden is also dark arts.',
  },
  crypt_tenant: {
    name: 'The Crypt Tenant', level: 23, hp: 190, stats: [18, 10, 13, 6, 3], xp: 54, gold: [30, 46], weak: ['fire'], resist: ['toxic', 'emotional'],
    text: 'His lease runs until the end of days, with an option to renew.',
  },
  garden_hydra: {
    name: 'The Garden Hydra', level: 24, hp: 275, stats: [17, 7, 15, 13, 2], xp: 66, gold: [40, 56], weak: ['shock'], resist: ['fire'],
    text: 'Cut off one hose and two will grow back. Neither will reach the roses.',
  },
  lawn_unicorn: {
    name: 'The Lawn Unicorn', level: 24, hp: 240, stats: [20, 16, 12, 9, 14], xp: 64, gold: [40, 56], weak: ['toxic'], resist: ['shock'],
    text: 'Pure of heart, and of breeding, and it would like you off the grass.',
  },
  toll_troll: {
    name: 'The Toll Troll', level: 26, hp: 790, stats: [21, 9, 19, 9, 7], xp: 400, gold: [320, 420], weak: ['fire'], resist: ['blunt'],
    text: 'The bridge is free. It is the other side that costs.',
  },
  chairdragon: {
    name: 'The Chairdragon', level: 28, hp: 960, stats: [21, 14, 18, 20, 15], xp: 800, gold: [540, 680], weak: ['sharp'], resist: ['fire'],
    text: 'Chair of the board for four hundred years. She was elected once and has been re-tabled since.',
  },
});

export const ESTATE_KINDS = {
  hedge_knight: {
    radius: 0.48, speed: 2.2, rest: 1.2, armoured: true, rises: { seconds: 2.6, share: 0.35 }, potionChance: 0.25,
    moves: {
      topiary_cut: { name: 'Topiary Cut', shape: arc(2.6, 0.95), windup: 0.65, recovery: 0.75, to: 2.3, effects: [damage('sharp', 0.95, 'brawn')] },
      hedge_your_bets: {
        name: 'Hedge Your Bets', shape: charge(5.5, 1.2, 9, { wallStun: 1.2 }), windup: 0.85, recovery: 0.9, cooldown: 5, from: 2.4, to: 5.5,
        effects: [damage('blunt', 0.95, 'brawn')], force: 7,
      },
    },
  },
  lawn_gnome: {
    radius: 0.3, speed: 3.3, orbit: 4.6, rest: 1.5, chorus: 0.28, potionChance: 0.12,
    moves: {
      thrown_trowel: { name: 'Thrown Trowel', shape: bolt(9, 10, 0.17, 0.4), windup: 0.55, recovery: 0.4, to: 8, effects: [damage('sharp', 0.55, 'brawn')] },
      gone_fishing: {
        name: 'Gone Fishing', shape: line(6.5, 0.8), windup: 0.7, recovery: 0.6, cooldown: 7, from: 2.5, to: 6, force: -10,
        effects: [damage('blunt', 0.4, 'brawn')], then: { move: 'shin_kick' },
      },
      shin_kick: { name: 'Shin Kick', shape: around(1.5), windup: 0.5, recovery: 0.6, cooldown: 1.5, to: 1.4, effects: [damage('blunt', 0.7, 'brawn')] },
    },
  },
  neighborhood_watch: {
    radius: 0.44, speed: 1.9, keep: 7, rest: 1.5, potionChance: 0.2,
    moves: {
      long_look: {
        name: 'A Long Look', shape: line(14, 1.1), windup: 0.95, recovery: 0.8, cooldown: 2, to: 13,
        effects: [damage('shock', 1, 'smarts')],
      },
      twitching_curtain: {
        name: 'Twitching Curtain', shape: sweep(9, 0.75, 1.3, 1.7, { angles: [-0.9] }), windup: 0.85, recovery: 0.8, cooldown: 7, to: 8,
        effects: [damage('shock', 0.85, 'smarts')],
      },
      // Whoever it writes up is easier to hurt.
      written_up: {
        name: 'Written Up', shape: circle(11, 1.4, { delay: 0.75 }), windup: 0.55, recovery: 0.6, cooldown: 9, to: 11,
        effects: [damage('emotional', 0.4, 'smarts'), status('flagged', 6)],
      },
    },
  },
  retired_wizard: {
    radius: 0.36, speed: 1.7, keep: 6, rest: 1.6, slips: { near: 2.6, far: 6.5, again: 5 }, potionChance: 0.25,
    moves: {
      chain_letter: {
        name: 'Chain Letter', shape: bolt(5.5, 11, 0.22, 0.55, { turn: 1.1 }), windup: 0.7, recovery: 0.6, to: 10,
        effects: [damage('emotional', 0.85, 'smarts')],
      },
      weather_permit: {
        name: 'Weather Permit', shape: lattice(3, 2.1, 0.95, { delay: 0.85, gap: 0.8, beats: 2 }), windup: 0.75, recovery: 1.2, cooldown: 8, to: 11,
        effects: [damage('shock', 0.85, 'smarts')],
      },
    },
  },
  crypt_tenant: {
    radius: 0.4, speed: 2.3, rest: 1.1, rises: { seconds: 2.4, share: 0.45 }, folds: { near: 3.2, seconds: 9, opens: 'rent_is_due' }, potionChance: 0.15,
    moves: {
      rent_is_due: { name: 'Rent Is Due', shape: cone(2.7, 0.62), windup: 0.65, recovery: 0.8, to: 2.4, effects: [damage('toxic', 0.9, 'brawn'), status('poisoned', 4)] },
      bone_to_pick: {
        name: 'A Bone to Pick', shape: circle(8, 1.05, { delay: 0.65, lobbed: true }), windup: 0.6, recovery: 0.6, cooldown: 4, from: 2.6, to: 7.5,
        effects: [damage('blunt', 0.75, 'brawn')],
      },
    },
  },
  garden_hydra: {
    radius: 0.6, speed: 1.1, keep: 3.5, rest: 1.5, scale: 1.2, poise: true, spills: { radius: 2, duration: 9 }, potionChance: 0.35,
    moves: {
      // Three hoses, with room between them.
      three_hoses: {
        name: 'Three Hoses', shape: sweep(8, 0.8, 0.95, 2.6, { angles: [-0.75, 0, 0.75] }), windup: 0.95, recovery: 0.9, cooldown: 6, to: 7.5, force: 4,
        effects: [damage('blunt', 0.65, 'smarts'), status('soaked', 6)],
      },
      snap_snap_snap: {
        name: 'Snap, Snap, Snap', shape: circle(5, 1.15, { delay: 0.5, marks: 3, spread: 1.7, gap: 0.3 }), windup: 0.6, recovery: 0.8, to: 4.5,
        effects: [damage('sharp', 0.7, 'brawn')],
      },
    },
  },
  lawn_unicorn: {
    radius: 0.52, speed: 3.2, orbit: 5, rest: 1.3, potionChance: 0.3,
    moves: {
      off_the_grass: {
        name: 'Off the Grass', shape: charge(9.5, 1.3, 11.5, { returns: true, wallStun: 1.6 }), windup: 0.9, recovery: 1, cooldown: 3, from: 2.6, to: 9,
        effects: [damage('sharp', 1.05, 'brawn'), status('bleeding', 4)], force: 8,
      },
      dressage: {
        name: 'Dressage', shape: loop(2.4, 3.8, 1.2, 9.5), windup: 0.75, recovery: 0.9, cooldown: 9, from: 3, to: 7,
        effects: [damage('blunt', 0.85, 'brawn')],
      },
      hoof_and_mouth: { name: 'Rear Up', shape: around(2.2), windup: 0.7, recovery: 0.7, cooldown: 3, to: 2, effects: [damage('blunt', 0.8, 'brawn')] },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  toll_troll: {
    radius: 0.78, speed: 2, rest: 1.2, boss: true, scale: 1.7, color: 0x8ac86a, enrage: 1.2, tolls: { share: 0.12, least: 15 },
    signature: 'the_toll_went_up', opens: 'exact_change', potionChance: 1,
    moves: {
      exact_change: {
        name: 'Exact Change Only', shape: circle(10, 1.35, { delay: 0.75, marks: 4, spread: 2.3, gap: 0.3, lobbed: true }), windup: 0.75, recovery: 0.8, cooldown: 5, from: 2, to: 10,
        effects: [damage('blunt', 0.8, 'brawn')],
      },
      pay_the_troll: { name: 'Pay the Troll', shape: arc(3.4, 1), windup: 0.75, recovery: 0.85, cooldown: 1, to: 3.1, force: 8, effects: [damage('blunt', 1.05, 'brawn')] },
      under_the_bridge: {
        name: 'Under the Bridge', shape: circle(8.5, 2.3), leaps: true, windup: 1.05, recovery: 1.1, cooldown: 8, from: 3.5, to: 8.5, force: 7,
        effects: [damage('blunt', 1.05, 'brawn')], then: { move: 'bridge_shakes', phase: 2 },
      },
      bridge_shakes: { name: 'The Bridge Shakes', shape: wave(9, 6.5, 0.75), windup: 0.6, recovery: 0.9, cooldown: 7, to: 6, effects: [damage('blunt', 0.8, 'brawn')] },
      get_back_here: {
        name: 'Get Back Here', shape: line(10, 1.4), windup: 0.85, recovery: 0.2, cooldown: 9, from: 4, to: 9.5, force: -16,
        effects: [damage('blunt', 0.4, 'brawn')], then: { move: 'pay_the_troll' },
      },
      // The whole lamp post, all the way round and back.
      the_toll_went_up: {
        name: 'The Toll Went Up', phase: 2, shape: sweep(7.5, 1.1, 1.7, 3.9, { angles: [0, Math.PI], reverses: true }), windup: 1.2, recovery: 1.5, cooldown: 14, to: 9,
        effects: [damage('blunt', 1, 'brawn')], force: 8,
      },
    },
  },
  chairdragon: {
    radius: 0.95, speed: 2.2, rest: 1.2, boss: true, scale: 1.75, color: 0xb06aff, enrage: 1.2,
    signature: 'any_other_business', opens: 'opening_remarks', potionChance: 1,
    moves: {
      opening_remarks: {
        name: 'Opening Remarks', shape: sweep(9.5, 1.5, 0.85, 2.2, { angles: [-0.95] }), windup: 1.1, recovery: 1, cooldown: 7, to: 9,
        effects: [damage('fire', 0.95, 'smarts'), status('burning', 3)],
      },
      gavel: { name: 'The Gavel', shape: arc(3.8, 0.8), windup: 0.7, recovery: 0.8, cooldown: 1.2, to: 3.5, force: 7, effects: [damage('blunt', 1.05, 'brawn')] },
      // It is a tail, and it goes all the way round.
      point_of_order: { name: 'Point of Order', shape: around(4), windup: 0.95, recovery: 1, cooldown: 7, to: 3.2, force: 11, effects: [damage('blunt', 0.95, 'brawn')] },
      itemized_fines: {
        name: 'Itemized Fines', shape: circle(12, 1.25, { delay: 0.75, marks: 6, spread: 2.7, gap: 0.22 }), windup: 0.7, recovery: 0.9, cooldown: 6, from: 2, to: 12,
        effects: [damage('emotional', 0.8, 'smarts'), slow(1)],
      },
      // Down the length of the hall, and the floor stays lit behind her.
      motion_to_adjourn: {
        name: 'Motion to Adjourn', shape: line(15, 2.8), windup: 1.1, recovery: 1, cooldown: 13, from: 3, to: 14, force: 8,
        effects: [damage('fire', 1.05, 'smarts')], trail: { radius: 1.1, duration: 5, tick: 1, share: 0.32 },
      },
      minutes_taken: {
        name: 'The Minutes', phase: 2, shape: wave(11, 6, 0.8), windup: 0.85, recovery: 0.9, cooldown: 9, to: 9, effects: [damage('emotional', 0.85, 'smarts')],
      },
      the_committee: {
        name: 'The Committee', shape: summon([['lawn_gnome', 'lawn_gnome'], ['lawn_gnome', 'crypt_tenant']], 3, 2), windup: 1.2, recovery: 0.6, cooldown: 30,
      },
      // Everything on the agenda, one square at a time.
      any_other_business: {
        name: 'Any Other Business', phase: 2, shape: lattice(7, 2.2, 1.1, { delay: 0.85, gap: 0.8, beats: 4 }), windup: 1.4, recovery: 2.4, cooldown: 24, to: 18,
        effects: [damage('fire', 0.95, 'smarts'), status('burning', 3)],
      },
    },
  },
};
