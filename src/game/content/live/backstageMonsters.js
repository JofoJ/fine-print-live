// Floor 8, Backstage: its monsters as monsters.js describes them. They are what the show is made
// with and never lets anybody see: rigging, stand-ins, half a horse. The Prop Master has kept
// one of everything that was ever used on a contestant, and fights with what this run has met:
// his moves with a `prop` are only made if propKit.js has it out. What a floor's other monsters
// have from the main game is in BACKSTAGE_RECORDS.

import {
  arc, around, bolt, charge, circle, cone, hazard, lattice, line, summon, sweep, wave,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const status = (id, seconds) => ({ kind: 'status', id, seconds });
const slow = (seconds) => ({ kind: 'slow', seconds });

export const BACKSTAGE_RECORDS = monsterRecords({
  counterweight: {
    name: 'The Counterweight', level: 30, hp: 300, stats: [25, 7, 20, 6, 5], xp: 90, gold: [56, 78], weak: ['sharp'], resist: ['blunt'],
    text: 'Whenever something on the show goes up, this comes down. It has started to take the credit.',
  },
  limelight: {
    name: 'The Limelight', level: 30, hp: 205, stats: [8, 13, 11, 25, 14], xp: 86, gold: [54, 74], weak: ['shock'], resist: ['fire'],
    text: 'It finds whoever the show is about and stays on them. Nobody has asked it to stop, and lived.',
  },
  stand_in: {
    name: 'The Stand-In', level: 29, hp: 235, stats: [19, 17, 14, 19, 12], xp: 84, gold: [52, 72], weak: ['emotional'], resist: ['sharp'],
    text: 'Has your height, your walk, and whatever you did last. It has been told it is only until you are back.',
  },
  trapdoor: {
    name: 'The Trapdoor', level: 29, hp: 250, stats: [23, 14, 17, 7, 6], xp: 82, gold: [50, 70], weak: ['blunt'], resist: ['shock'],
    text: 'Opens for anybody. It is how it gets to know people.',
  },
  pantomime_half: {
    name: 'The Pantomime Half', level: 29, hp: 220, stats: [22, 15, 15, 5, 11], xp: 78, gold: [46, 66], weak: ['fire'], resist: ['emotional'],
    text: 'The back of the horse. The front left to do serious work, and is also here, and is also the back.',
  },
  breakaway: {
    name: 'The Breakaway', level: 29, hp: 190, stats: [22, 12, 8, 8, 9], xp: 72, gold: [44, 62], weak: ['blunt'], resist: ['toxic'],
    text: 'Made of sugar glass, to be thrown through. It comes apart exactly once, and a little after you think.',
  },
  safety_curtain: {
    name: 'The Safety Curtain', level: 31, hp: 340, stats: [23, 6, 24, 9, 4], xp: 96, gold: [60, 82], weak: ['toxic'], resist: ['fire', 'sharp'],
    text: 'Four tons of iron, between the audience and whatever is happening. You are whatever is happening.',
  },
  dress_rehearsal: {
    name: 'The Dress Rehearsal', level: 33, hp: 880, stats: [25, 17, 19, 23, 18], xp: 500, gold: [380, 480], weak: ['fire'], resist: ['emotional'],
    text: 'It is all of the show, with nobody watching. Anything that goes wrong is gone through again.',
  },
  prop_master: {
    name: 'The Prop Master', level: 36, hp: 1080, stats: [25, 16, 21, 25, 17], xp: 1400, gold: [920, 1140], weak: ['emotional'], resist: ['blunt'],
    text: 'He has signed out one of everything that was ever used on you, and would like it all back.',
  },
});

/** What he has kept. `prop` is the boss it was last seen with, and each is a smaller one of what that boss did. */
const PROP_MOVES = {
  prop_red_pen: {
    prop: 'performance_review', name: 'One Red Pen', shape: cone(5, 0.65), windup: 0.8, recovery: 0.8, cooldown: 4, to: 4.4,
    effects: [damage('emotional', 1.05, 'smarts')],
  },
  prop_golf_cart: {
    prop: 'regional_manager', name: 'One Golf Cart, Runs', shape: charge(9, 1.4, 11, { returns: true }), windup: 0.9, recovery: 1, cooldown: 7, from: 2.6, to: 9, force: 8,
    effects: [damage('blunt', 0.95, 'brawn')],
  },
  prop_whistle: {
    prop: 'mall_cop', name: 'One Whistle', shape: wave(9, 6, 0.75, { pause: { at: 3, seconds: 0.55 } }), windup: 0.8, recovery: 0.8, cooldown: 7, to: 7,
    effects: [damage('emotional', 0.85, 'smarts')],
  },
  prop_conga_line: {
    prop: 'combo_meal', name: 'Conga Line, Used', windup: 1, recovery: 0.6, cooldown: 22, to: 14, force: 6,
    shape: hazard('train', { looks: 'dancer', count: 6, spacing: 0.95, radius: 0.42, speed: 3.3, turn: 1.5, life: 8 }),
    effects: [damage('blunt', 0.6, 'brawn')],
  },
  prop_fair_carts: {
    prop: 'ride_operator', name: 'Two Loose Carts', windup: 1, recovery: 0.6, cooldown: 24, to: 20, force: 6,
    shape: hazard('orbit', { looks: 'cart', count: 2, orbit: 5, radius: 0.6, speed: 3.6, spin: 1, life: 12 }),
    effects: [damage('blunt', 0.8, 'brawn')],
  },
  prop_follow_light: {
    prop: 'ringmaster', name: 'One Following Light', windup: 0.8, recovery: 0.5, cooldown: 20, to: 20,
    shape: hazard('hunt', { looks: 'spotlight', count: 1, radius: 1.15, speed: 2.6, dwell: 0.75, life: 10 }), effects: [damage('emotional', 0.6, 'smarts')],
  },
  prop_drawers: {
    prop: 'the_index', name: 'Drawers A to E', shape: bolt(8, 12, 0.26, 0.55, { angles: [-0.6, -0.3, 0, 0.3, 0.6] }), windup: 0.8, recovery: 0.8, cooldown: 5, from: 2, to: 11,
    effects: [damage('sharp', 0.75, 'brawn')],
  },
  prop_bookcase: {
    prop: 'head_librarian', name: 'One Bookcase, Falling', shape: line(7, 2.6), windup: 1, recovery: 1, cooldown: 7, from: 1.5, to: 6.5, force: 6,
    effects: [damage('blunt', 1.15, 'brawn')],
  },
  prop_gloves: {
    prop: 'customs_officer', name: 'Three Rubber Gloves', shape: sweep(7.5, 0.9, 1, 2.8, { angles: [0, (Math.PI * 2) / 3, (-Math.PI * 2) / 3] }), windup: 1, recovery: 0.9, cooldown: 11, to: 7.5,
    effects: [damage('toxic', 0.75, 'brawn')],
  },
  prop_gravity: {
    prop: 'autopilot', name: 'Gravity, Slightly Used', windup: 1, recovery: 0.4, cooldown: 26, to: 24, force: 10,
    shape: hazard('well', { looks: 'well', count: 1, radius: 1.5, speed: 0, pull: 2, life: 8 }), effects: [damage('blunt', 0.85, 'smarts')],
  },
  prop_lamp_post: {
    prop: 'toll_troll', name: 'One Lamp Post', shape: sweep(6.5, 1.1, 1.5, 3.4, { angles: [0], reverses: true }), windup: 1.1, recovery: 1.1, cooldown: 11, to: 6.5, force: 8,
    effects: [damage('blunt', 0.95, 'brawn')],
  },
  prop_dragon: {
    prop: 'chairdragon', name: 'Dragon, Front Half', shape: line(13, 2.4), windup: 1.1, recovery: 1, cooldown: 12, from: 3, to: 12, force: 7,
    effects: [damage('fire', 1, 'smarts')], trail: { radius: 1.05, duration: 4.5, tick: 1, share: 0.3 },
  },
  prop_spare_arms: {
    prop: 'factory_reset', name: 'Three Left Arms', shape: line(10, 1.25, { angles: [-0.55, 0, 0.55], through: true }), windup: 1, recovery: 1.2, cooldown: 7, from: 2.5, to: 9.5,
    effects: [damage('shock', 0.95, 'smarts')],
  },
  prop_claw: {
    prop: 'out_of_order', name: 'One Claw, No Refunds', shape: line(10, 1.4), windup: 0.9, recovery: 0.2, cooldown: 9, from: 3.5, to: 9.5, force: -16,
    effects: [damage('blunt', 0.4, 'brawn')], then: { move: 'measure_twice' },
  },
  prop_same_song: {
    prop: 'headliner', name: 'The Same Song', shape: circle(12, 1.4, { delay: 0.85, marks: 4, spread: 2.5, gap: 0.3 }), echo: 2.2, windup: 0.9, recovery: 1.1, cooldown: 11, to: 12,
    effects: [damage('emotional', 0.75, 'smarts')],
  },
  prop_searchlights: {
    prop: 'kingpin', name: 'Searchlights, Hired', shape: sweep(11, 1.05, 0.75, 3.2, { angles: [0, Math.PI] }), windup: 1.1, recovery: 1, cooldown: 13, to: 10.5,
    effects: [damage('shock', 0.85, 'smarts')],
  },
};

export const BACKSTAGE_KINDS = {
  // It comes down where you were, and cannot go up again for a while.
  counterweight: {
    radius: 0.52, speed: 1.9, rest: 1.1, scale: 1.1, poise: true, topples: { type: 'sharp', move: 'what_goes_up', seconds: 2 }, potionChance: 0.25,
    moves: {
      what_goes_up: {
        name: 'What Goes Up', shape: circle(8.5, 1.9), leaps: true, windup: 1, recovery: 2, cooldown: 4, from: 2.4, to: 8.5, force: 8,
        effects: [damage('blunt', 1.25, 'brawn')],
      },
      swing_out: { name: 'Swing Out', shape: arc(2.6, 0.9), windup: 0.7, recovery: 0.8, to: 2.3, effects: [damage('blunt', 0.9, 'brawn')] },
    },
  },
  limelight: {
    radius: 0.42, speed: 1.8, keep: 7.5, rest: 1.6, potionChance: 0.25,
    moves: {
      found_you: {
        name: 'Found You', windup: 0.8, recovery: 0.5, cooldown: 13, to: 16,
        shape: hazard('hunt', { looks: 'spotlight', count: 1, radius: 1.05, speed: 2.3, dwell: 0.8, life: 8 }), effects: [damage('fire', 0.7, 'smarts')],
      },
      full_beam: { name: 'Full Beam', shape: line(13, 1.05), windup: 0.95, recovery: 0.8, cooldown: 2, to: 12, effects: [damage('fire', 1, 'smarts')] },
    },
  },
  // What it does is what was last done to it.
  stand_in: {
    radius: 0.38, speed: 2.9, orbit: 3.6, rest: 1.4, potionChance: 0.2,
    moves: {
      your_line: { name: 'Your Line', shape: line(7, 0.95), borrows: true, windup: 0.8, recovery: 0.7, cooldown: 2, to: 7, effects: [damage('emotional', 0.85, 'smarts')] },
      missed_cue: { name: 'Missed Cue', shape: arc(2.3, 0.85), windup: 0.55, recovery: 0.7, to: 2, effects: [damage('blunt', 0.85, 'brawn')] },
    },
  },
  trapdoor: {
    radius: 0.5, speed: 1.7, rest: 1.2, folds: { near: 2.4, seconds: 14, opens: 'mind_the_gap' }, potionChance: 0.2,
    moves: {
      mind_the_gap: { name: 'Mind the Gap', shape: around(2.1), windup: 0.7, recovery: 1.1, cooldown: 3, to: 1.9, force: -6, effects: [damage('blunt', 1.05, 'brawn')] },
      off_its_hinge: { name: 'Off Its Hinge', shape: line(5, 1.3), windup: 0.75, recovery: 0.8, from: 1.4, to: 4.7, effects: [damage('blunt', 0.85, 'brawn')] },
    },
  },
  // Count them. When one goes, so do the others, a moment later.
  pantomime_half: {
    radius: 0.44, speed: 3, orbit: 4.8, rest: 1.6, chorus: 0.4, potionChance: 0.14,
    moves: {
      after_you: { name: 'After You', shape: charge(7, 1.05, 10.5, { wallStun: 1.6 }), windup: 0.75, recovery: 0.9, cooldown: 2, from: 2, to: 7, effects: [damage('blunt', 0.8, 'brawn')] },
      hind_legs: { name: 'Hind Legs', shape: around(1.8), windup: 0.55, recovery: 0.7, cooldown: 2, to: 1.6, effects: [damage('blunt', 0.75, 'brawn')] },
    },
  },
  breakaway: {
    radius: 0.4, speed: 3, rest: 1.2, bursts: { move: 'sugar_glass', delay: 0.85 }, potionChance: 0.12,
    moves: {
      chair_shot: { name: 'Chair Shot', shape: arc(2.3, 0.85), windup: 0.6, recovery: 0.7, to: 2, effects: [damage('blunt', 0.85, 'brawn')] },
      sugar_glass: {
        name: 'Sugar Glass', shape: around(2), windup: 0.75, recovery: 0.8, cooldown: 6, to: 1.8, effects: [damage('sharp', 0.85, 'brawn'), status('bleeding', 3)],
      },
    },
  },
  // Only its front is iron.
  safety_curtain: {
    radius: 0.6, speed: 1.7, between: true, rest: 1.3, scale: 1.1, armoured: true, potionChance: 0.3,
    moves: {
      comes_down: { name: 'Curtain Down', shape: line(3.4, 2.4), windup: 0.85, recovery: 1.1, to: 3, force: 7, effects: [damage('blunt', 1.05, 'brawn')] },
      iron_draft: { name: 'A Cold Draft', shape: cone(6, 0.45), windup: 0.85, recovery: 0.8, cooldown: 5, from: 2, to: 5.6, force: 9, effects: [damage('blunt', 0.55, 'brawn'), slow(1.2)] },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  // All of it is done twice, and the second time is where the first was.
  dress_rehearsal: {
    radius: 0.66, speed: 2.3, rest: 1.2, boss: true, scale: 1.6, color: 0xff8a6a, enrage: 1.2,
    signature: 'with_feeling', opens: 'run_it_again', potionChance: 1,
    moves: {
      run_it_again: {
        name: 'Run It Again', shape: circle(11, 1.4, { delay: 0.8, marks: 3, spread: 2.3, gap: 0.3 }), echo: 2, windup: 0.7, recovery: 0.9, cooldown: 5, from: 2, to: 11,
        effects: [damage('emotional', 0.8, 'smarts')],
      },
      from_the_top: {
        name: 'From the Top', shape: charge(9, 1.4, 11, { returns: true }), windup: 0.9, recovery: 1, cooldown: 7, from: 2.8, to: 9, force: 8,
        effects: [damage('blunt', 0.95, 'brawn')],
      },
      quick_change: { name: 'Quick Change', shape: arc(3.4, 1), windup: 0.7, recovery: 0.2, cooldown: 1.5, to: 3.1, effects: [damage('sharp', 0.8, 'brawn')], then: { move: 'quicker_change' } },
      quicker_change: { name: 'Quicker Change', shape: around(3.1), windup: 0.7, recovery: 1, to: 0, force: 8, effects: [damage('sharp', 0.9, 'brawn')] },
      block_it_out: {
        name: 'Block It Out', shape: sweep(7.5, 1, 1.3, 3.4, { angles: [0], reverses: true }), windup: 1, recovery: 1, cooldown: 11, to: 7.5, force: 6,
        effects: [damage('blunt', 0.9, 'brawn')],
      },
      with_feeling: {
        name: 'Again, With Feeling', phase: 2, shape: circle(12, 1.5, { delay: 0.85, marks: 6, spread: 2.8, gap: 0.26 }), echo: 2.6, windup: 1.1, recovery: 1.5, cooldown: 15, to: 13,
        effects: [damage('emotional', 0.85, 'smarts')],
      },
    },
  },
  prop_master: {
    radius: 0.72, speed: 2.3, rest: 1.15, boss: true, scale: 1.7, color: 0xffb04a, enrage: 1.2,
    signature: 'strike_the_set', opens: 'taking_inventory', potionChance: 1,
    moves: {
      taking_inventory: {
        name: 'Taking Inventory', shape: circle(12, 1.3, { delay: 0.8, marks: 5, spread: 2.6, gap: 0.24, lobbed: true }), windup: 0.75, recovery: 0.9, cooldown: 8, from: 2, to: 12,
        effects: [damage('blunt', 0.8, 'brawn')],
      },
      measure_once: { name: 'Measure Once', shape: arc(3.6, 0.95), windup: 0.7, recovery: 0.8, cooldown: 1.2, to: 3.3, force: 7, effects: [damage('sharp', 1.05, 'brawn')] },
      measure_twice: { name: 'Measure Twice', shape: around(3.2), windup: 0.85, recovery: 1.1, cooldown: 6, to: 2.8, force: 9, effects: [damage('sharp', 1.05, 'brawn')] },
      ...PROP_MOVES,
      breakages_paid: { name: 'Breakages Paid For', shape: summon([['breakaway'], ['breakaway', 'breakaway']], 2, 2), windup: 1.2, recovery: 0.6, cooldown: 30 },
      // The set goes round, and what was on it comes down.
      strike_the_set: {
        name: 'Strike the Set', phase: 2, cues: true, shape: lattice(7, 2.3, 1.12, { delay: 0.85, gap: 0.85, beats: 4 }), windup: 1.4, recovery: 2.2, cooldown: 24, to: 20,
        effects: [damage('blunt', 0.9, 'brawn')],
      },
    },
  },
};
