// Floor 11, Low Orbit: its monsters as monsters.js describes them. They are what keeps a station
// going, and has gone on doing it with nobody to ask. Each is worth fighting one way up the gravity
// switch and not the other, or does something about the switch itself: that is what the floor is about.
//
//   better light   the Ballast, Dinner, the Lapsed Satellite
//   better heavy   the Suit, the Vacuum, the Slack Tether
//   the switch     the Night Shift, who puts it back how it was
//
// What a kind may have here that no other floor's has, all of it answered for by src/game/gravity.js:
//   grips      it is thrown no further in a light room than in one with its weight
//   floats     it is thrown further still, and has no guard while its room is light
//   slamStun   how long it is stunned by being thrown into something solid, where a boss is not
//   counts     it counts down out loud, and at nothing makes the `light` or the `heavy` of two moves
// And a move:
//   when       'light' or 'heavy': it is only made while its room is so
//   throws     the switch of its room goes over as it lands: to 'light', 'heavy', 'other', or 'start', how
//              it was before anybody had touched it. With `needs`, it is not made unless it would
//   recoils    how hard it throws whoever makes it back, in a light room
// And a circle that `falls` stays up longer in a light room, as one that is lobbed does.

import {
  arc, around, bolt, charge, circle, cone, lattice, line, ring, summon, sweep, wave,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const slow = (seconds) => ({ kind: 'slow', seconds });

/** For MONSTER_TUNING.FLOORS and KINDS, when the floor is let in: nothing reads them here. A boss's Health is all in `kinds`. */
export const ORBIT_TUNING = Object.freeze({
  floor: Object.freeze({ health: 13.4, damage: 2.2, helps: 13.4, boss: Object.freeze({ health: 1, damage: 2.55 }) }),
  kinds: Object.freeze({ freeze_dried_dinner: 0.65, life_support: 16, mission_control: 20 }),
});

// For a contestant who arrives at about level 48 and leaves at about 51, with one class. Such a one
// hits some 8% harder than on coming to Floor 10, and has some 8% more Health. All the XP that the monsters of the floor
// are worth takes 48 to 51, and so does all but that of the two optional rooms.
export const ORBIT_RECORDS = monsterRecords({
  unoccupied_suit: {
    name: 'The Unoccupied Suit', level: 39, hp: 260, stats: [28, 15, 19, 9, 10], xp: 100, gold: [76, 102], weak: ['sharp'], resist: ['toxic'],
    text: 'It went out for a walk and came back by itself. It has not been asked about this, and would rather not be.',
  },
  the_vacuum: {
    name: 'The Vacuum', level: 39, hp: 245, stats: [27, 11, 18, 12, 6], xp: 102, gold: [78, 104], weak: ['shock'], resist: ['emotional'],
    text: 'Issued to clean the station. There is a great deal more of it outside, and they have been in touch.',
  },
  slack_tether: {
    name: 'The Slack Tether', level: 39, hp: 225, stats: [28, 18, 14, 11, 9], xp: 100, gold: [74, 100], weak: ['fire'], resist: ['blunt'],
    text: 'It was attached to somebody. It would like to be again, and is not particular.',
  },
  the_ballast: {
    name: 'The Ballast', level: 40, hp: 320, stats: [30, 7, 27, 6, 5], xp: 108, gold: [86, 114], weak: ['emotional'], resist: ['sharp', 'blunt'],
    text: 'Carried at enormous expense, so that the station would weigh something. It has let that go to its head.',
  },
  freeze_dried_dinner: {
    name: 'Dinner, Freeze-Dried', level: 39, hp: 200, stats: [25, 19, 11, 6, 12], xp: 72, gold: [60, 82], weak: ['fire'], resist: ['toxic'],
    text: 'Serves four. Keeps for ninety years. Has kept for ninety-one, and wishes to be let out of the bag.',
  },
  lapsed_satellite: {
    name: 'The Lapsed Satellite', level: 40, hp: 215, stats: [11, 17, 15, 29, 10], xp: 102, gold: [78, 106], weak: ['blunt'], resist: ['shock'],
    text: 'Its subscription ran out. It still goes round, and looks in at every window as it passes.',
  },
  night_shift: {
    name: 'The Night Shift', level: 40, hp: 235, stats: [18, 17, 17, 26, 15], xp: 104, gold: [80, 108], weak: ['emotional'], resist: ['fire'],
    text: 'There are sixteen nights a day up here. It has worked all of them, and it likes things left where they were.',
  },
  life_support: {
    name: 'Life Support', level: 43, hp: 1070, stats: [31, 15, 25, 27, 14], xp: 730, gold: [610, 750], weak: ['shock'], resist: ['toxic'],
    text: 'Breathing is included. It has begun to keep a list of who does the most of it.',
  },
  mission_control: {
    name: 'Mission Control', level: 46, hp: 1340, stats: [30, 17, 25, 32, 20], xp: 2150, gold: [1500, 1840], weak: ['emotional'], resist: ['shock'],
    text: 'Forty headsets, all of them live, and nobody under any. It counts down to everything. Lately, to you.',
  },
});

export const ORBIT_KINDS = {
  // With its weight it is slow and close. Light, it takes one small step, and is on you.
  unoccupied_suit: {
    radius: 0.44, speed: 2.6, rest: 1.3, scale: 1.05, potionChance: 0.2,
    moves: {
      left_glove: { name: 'The Left Glove', shape: arc(2.4, 0.85), windup: 0.6, recovery: 0.7, to: 2.1, force: 4, effects: [damage('blunt', 0.9, 'brawn')] },
      small_step: {
        name: 'One Small Step', when: 'light', shape: circle(8, 1.7), leaps: true, windup: 0.95, recovery: 1.2, cooldown: 4, from: 2.4, to: 8, force: 7,
        effects: [damage('blunt', 1.05, 'brawn')],
      },
    },
  },
  // A pull, and then what the pull was for. Light, the pull brings you all the way.
  the_vacuum: {
    radius: 0.46, speed: 2.4, rest: 1.3, potionChance: 0.2,
    moves: {
      nature_abhors: {
        name: 'Nature Abhors You', shape: cone(6.5, 0.5), windup: 0.85, recovery: 0.2, cooldown: 5, from: 2.8, to: 6, force: -8,
        effects: [damage('blunt', 0.35, 'brawn')], then: { move: 'full_bag' },
      },
      full_bag: { name: 'The Full Bag', shape: around(2.2), windup: 0.65, recovery: 1.1, cooldown: 2, to: 1.9, force: 5, effects: [damage('toxic', 0.95, 'brawn'), slow(1)] },
    },
  },
  slack_tether: {
    radius: 0.38, speed: 2.1, keep: 6.5, rest: 1.5, potionChance: 0.2,
    moves: {
      reeled_in: {
        name: 'Reeled In', shape: line(10, 0.9), windup: 0.9, recovery: 0.3, cooldown: 4, from: 3.4, to: 9.4, force: -11,
        effects: [damage('blunt', 0.5, 'brawn')], then: { move: 'end_of_the_rope' },
      },
      end_of_the_rope: { name: 'The End of the Rope', shape: arc(2.8, 1.1), windup: 0.65, recovery: 0.9, cooldown: 1.5, to: 2.4, force: 6, effects: [damage('sharp', 0.95, 'brawn')] },
    },
  },
  // With its weight it is the hardest thing in the room to shift. Without, the easiest.
  the_ballast: {
    radius: 0.6, speed: 1.6, rest: 1.35, scale: 1.15, armoured: true, poise: true, floats: true, potionChance: 0.3,
    moves: {
      dead_weight: {
        name: 'Dead Weight', when: 'heavy', shape: wave(6.5, 6, 0.75), windup: 0.95, recovery: 1.1, cooldown: 5, to: 5.4, force: 7,
        effects: [damage('blunt', 1, 'brawn')],
      },
      leans_on_you: { name: 'It Leans', shape: line(3.3, 1.8), windup: 0.8, recovery: 0.9, to: 2.9, force: 6, effects: [damage('blunt', 1.05, 'brawn')] },
    },
  },
  // Never one at a time. One wide blow in a light room, and none at a time.
  freeze_dried_dinner: {
    radius: 0.34, speed: 3.2, orbit: 2.8, rest: 1.7, potionChance: 0.1,
    moves: {
      just_add_you: { name: 'Just Add You', shape: charge(4.2, 0.75, 9), windup: 0.55, recovery: 0.7, cooldown: 1, from: 1, to: 4, force: 3, effects: [damage('blunt', 0.65, 'brawn')] },
      frozen_inside: { name: 'Still Frozen Inside', shape: around(1.5), windup: 0.6, recovery: 0.7, cooldown: 4, to: 1.4, effects: [damage('sharp', 0.6, 'brawn'), slow(1)] },
    },
  },
  // Everything it sends down stays up longer in a light room, and it cannot get far from a wall.
  lapsed_satellite: {
    radius: 0.42, speed: 2.2, keep: 7, rest: 1.5, slips: { near: 2.2, again: 7, far: 6 }, potionChance: 0.22,
    moves: {
      low_battery: { name: 'Low Battery', shape: bolt(8, 12, 0.22, 0.5), windup: 0.65, recovery: 0.6, to: 11, effects: [damage('shock', 0.85, 'smarts')] },
      deorbit: {
        name: 'Deorbited', shape: circle(10, 1.35, { delay: 0.8, marks: 3, spread: 2.3, gap: 0.25, falls: true }), windup: 0.6, recovery: 0.8, cooldown: 5, from: 2, to: 10, force: 5,
        effects: [damage('fire', 0.8, 'smarts')],
      },
    },
  },
  // It only minds the switch once you have touched it.
  night_shift: {
    radius: 0.4, speed: 2.8, orbit: 4.2, rest: 1.4, hush: { type: 'emotional', seconds: 4 }, potionChance: 0.22,
    moves: {
      as_you_were: {
        name: 'As You Were', throws: 'start', needs: true, shape: around(1.2), windup: 1.5, recovery: 0.6, cooldown: 9, to: 20, effects: [],
      },
      clocking_off: { name: 'Clocking Off', shape: arc(2.3, 0.85), windup: 0.6, recovery: 0.7, to: 2, effects: [damage('blunt', 0.85, 'brawn')] },
      not_my_department: { name: 'Not My Department', shape: bolt(6.5, 9, 0.24, 0.6), windup: 0.7, recovery: 0.6, cooldown: 2, from: 2, to: 8.5, effects: [damage('emotional', 0.8, 'smarts')] },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  // Out, and in. In a light room each breath out throws it back as well, and a wall behind it stuns it.
  life_support: {
    radius: 0.7, speed: 2, rest: 1.2, boss: true, scale: 1.6, color: 0x8ae8ff, enrage: 1.2, slamStun: 1.8,
    signature: 'holding_its_breath', opens: 'breathe_out', potionChance: 1,
    moves: {
      breathe_out: {
        name: 'Breathe Out', shape: cone(7.5, 0.6), windup: 1, recovery: 1, cooldown: 4, to: 7, force: 10, recoils: 12, hint: 'Light, it throws itself back too',
        effects: [damage('blunt', 0.9, 'brawn')],
      },
      breathe_in: {
        name: 'Breathe In', shape: cone(8, 0.7), windup: 0.9, recovery: 0.2, cooldown: 8, from: 3.2, to: 7.5, force: -10,
        effects: [damage('blunt', 0.35, 'brawn')], then: { move: 'filter_change' },
      },
      filter_change: { name: 'Filter Change', shape: around(3), windup: 0.75, recovery: 1.1, cooldown: 5, to: 2.7, force: 8, effects: [damage('toxic', 1, 'brawn')] },
      all_eleven_vents: {
        name: 'All Eleven Vents', shape: lattice(6, 2.4, 1.1, { delay: 0.85, gap: 0.85, beats: 3 }), windup: 1, recovery: 1.3, cooldown: 13, to: 16,
        effects: [damage('toxic', 0.8, 'smarts')],
      },
      // It lets the room go light, and then lets go.
      holding_its_breath: {
        name: 'Holding Its Breath', phase: 2, throws: 'light', shape: wave(11, 6.5, 0.8), windup: 1.4, recovery: 1.6, cooldown: 18, to: 12, force: 8, recoils: 8,
        effects: [damage('blunt', 0.95, 'brawn')],
      },
    },
  },
  // Always counting down. What comes at nothing is for the switch to say.
  mission_control: {
    radius: 0.76, speed: 1.8, rest: 1.1, boss: true, scale: 1.75, color: 0xff6a4a, enrage: 1.2,
    counts: { from: 14, enraged: 10, light: 'liftoff', heavy: 'splashdown' },
    signature: 'skipping_a_few', opens: 'go_no_go', potionChance: 1,
    moves: {
      go_no_go: { name: 'Go, No-Go', shape: ring(2.5, 6.5), windup: 1, recovery: 0.9, cooldown: 5, to: 6, force: 5, effects: [damage('emotional', 0.95, 'smarts')] },
      abort_button: { name: 'The Abort Button', shape: arc(3.5, 1), windup: 0.7, recovery: 0.9, cooldown: 1.2, to: 3.2, force: 7, effects: [damage('blunt', 1, 'brawn')] },
      say_your_status: {
        name: 'Say Your Status', shape: line(11, 1, { angles: [-0.5, 0, 0.5] }), windup: 0.9, recovery: 0.8, cooldown: 4, from: 2, to: 10.5,
        effects: [damage('shock', 0.9, 'smarts')],
      },
      slight_delay: {
        name: 'A Slight Delay', shape: circle(12, 1.35, { delay: 0.8, marks: 4, spread: 2.5, gap: 0.24 }), echo: 2.4, windup: 0.8, recovery: 1, cooldown: 9, from: 2, to: 12,
        effects: [damage('emotional', 0.75, 'smarts')],
      },
      minor_anomaly: {
        name: 'A Minor Anomaly', shape: circle(12, 1.45, { delay: 0.85, marks: 5, spread: 2.8, gap: 0.22, falls: true }), windup: 0.8, recovery: 1, cooldown: 9, from: 2, to: 12, force: 6,
        effects: [damage('fire', 0.8, 'smarts')],
      },
      launch_window: {
        name: 'The Launch Window', shape: sweep(8.5, 1, 1.15, 3.2, { angles: [0, Math.PI], reverses: true }), windup: 1.1, recovery: 1, cooldown: 13, to: 8.5, force: 6,
        effects: [damage('shock', 0.85, 'smarts')],
      },
      polling_the_desks: {
        name: 'Polling the Desks', shape: summon([['night_shift'], ['unoccupied_suit', 'unoccupied_suit']], 2, 2), windup: 1.2, recovery: 0.6, cooldown: 30,
      },
      // What comes at nothing. Neither is ever picked: `to` is 0, and the count promises it.
      liftoff: {
        name: 'Liftoff', when: 'light', shape: wave(15, 7, 0.9), windup: 1.4, recovery: 2, to: 0, force: 13, hint: 'Keep some floor behind you',
        effects: [damage('blunt', 0.95, 'brawn')],
      },
      splashdown: {
        name: 'Splashdown', when: 'heavy', shape: lattice(8, 2.3, 1.12, { delay: 0.85, gap: 0.85, beats: 4 }), windup: 1.4, recovery: 2, to: 0, hint: 'It falls on every other square',
        effects: [damage('fire', 0.95, 'smarts')],
      },
      // Ten, nine, four.
      skipping_a_few: {
        name: 'Skipping a Few', phase: 2, throws: 'other', shape: around(4), windup: 1.3, recovery: 1.5, cooldown: 22, to: 5, force: 8,
        effects: [damage('blunt', 1, 'brawn')],
      },
    },
  },
};
