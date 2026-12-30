// Floor 15, Lesser Haven: Double Booked: its monsters as monsters.js describes them. They are the other show's crew, No
// Strings: rounded, bright, padded, and far too pleased. None of them is broken, and none of them is unkind. Each has
// one thing to learn, seen on the floor before it lands:
//
//   the Goody Bag, Insistent     gives you something: knock it back to the bag before its ring has run down
//   the Mascot, Affectionate     holds whoever it reaches, until they roll out of it or a friend hits it
//   the Choreographer, Keen      counts in the rest, who only start on its beat: beat it first
//   the Letter O, Load-Bearing   goes and stands between you and whoever you hit last
//   the Balloon Man, Generous    hands out balloons: whoever has one is thrown twice as far, and hits harder
//
// and the two stars, one of whom walks on where both shows are booked:
//
//   the Hoofer, Twice Nightly    dances down a line that is all drawn before the first step
//   the Soprano, Unabridged      is the only thing in the room that gets louder, unless somebody stops a note
//
// What they do besides their moves is in src/game/noStrings.js. The Warm-Up Act is two people and one microphone:
// src/game/doubleAct.js. The Other Host has the applause, a Wheel and the lights: src/game/otherHost.js.

import {
  aid, arc, around, charge, circle, cone, dance, line, ring, summon, wave,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const slow = (seconds) => ({ kind: 'slow', seconds });

// For a contestant who arrives at 62, with one class or two.
export const BOOKED_RECORDS = monsterRecords({
  goody_bag: {
    name: 'The Goody Bag, Insistent', level: 60, hp: 250, stats: [28, 17, 17, 32, 26], xp: 124, gold: [92, 122], weak: ['sharp'], resist: ['emotional'],
    text: 'There is something in it for everybody. It has been told that nobody asked.',
  },
  fond_mascot: {
    name: 'The Mascot, Affectionate', level: 61, hp: 330, stats: [34, 10, 24, 14, 33], xp: 134, gold: [100, 132], weak: ['fire'], resist: ['blunt'],
    text: 'Nobody has ever got to the end of one of its hugs. It thinks that is a record.',
  },
  keen_choreographer: {
    name: 'The Choreographer, Keen', level: 60, hp: 250, stats: [20, 24, 17, 33, 24], xp: 126, gold: [94, 124], weak: ['toxic'], resist: ['sharp'],
    text: 'Has never raised a voice, a hand or an objection. Everything else goes up on five.',
  },
  load_bearing_letter: {
    name: 'The Letter O, Load-Bearing', level: 62, hp: 360, stats: [34, 6, 28, 10, 18], xp: 136, gold: [102, 134], weak: ['shock'], resist: ['blunt', 'emotional'],
    text: 'It came down off the front of the ship. The sign says N Strings now, and leans.',
  },
  balloon_man: {
    name: 'The Balloon Man, Generous', level: 61, hp: 260, stats: [25, 16, 18, 32, 28], xp: 130, gold: [96, 128], weak: ['sharp'], resist: ['toxic'],
    text: 'One each, and no pushing. He weighs less than he did when he started.',
  },
  nightly_hoofer: {
    name: 'The Hoofer, Twice Nightly', level: 62, hp: 400, stats: [35, 30, 20, 22, 30], xp: 190, gold: [150, 190], weak: ['blunt'], resist: ['fire'],
    text: 'Leg by leg, the best insured person in this country.',
  },
  unabridged_soprano: {
    name: 'The Soprano, Unabridged', level: 62, hp: 400, stats: [18, 12, 22, 35, 34], xp: 190, gold: [150, 190], weak: ['emotional'], resist: ['shock'],
    text: 'She was asked to give them a verse. There are forty, and she has only ever stopped for flowers.',
  },
  the_warm_up: {
    name: 'The Warm-Up Act', level: 64, hp: 1400, stats: [35, 16, 29, 32, 26], xp: 980, gold: [820, 990], weak: ['shock'], resist: ['toxic'],
    text: 'Two people, one microphone and most of a joke. They have been on for eleven hours.',
  },
  rest_of_the_act: {
    name: 'The Rest of the Act', level: 64, hp: 1400, stats: [35, 16, 29, 32, 26], xp: 0, gold: [0, 0], weak: ['shock'], resist: ['toxic'],
    text: 'The one who knows how it ends.',
  },
  the_other_host: {
    name: 'The Other Host', level: 66, hp: 2200, stats: [35, 18, 30, 36, 40], xp: 2950, gold: [2020, 2460], weak: ['sharp'], resist: ['emotional'],
    text: 'Delighted. Simply delighted. He has read your file, and thinks you are being wasted where you are.',
  },
});

export const BOOKED_KINDS = {
  // Leave it, and it goes off. Send it back, and it goes off there.
  goody_bag: {
    radius: 0.46, speed: 2.1, keep: 5.5, rest: 1.6, scale: 1.05, potionChance: 0.24,
    moves: {
      something_for_you: {
        name: 'A Little Something for You', shape: circle(10, 2.3, { delay: 3, lobbed: true, placed: 1.9 }), sentBack: { share: 0.3, radius: 2.3 }, windup: 0.6, recovery: 0.8, cooldown: 5, from: 1.6, to: 10,
        force: 8, effects: [damage('emotional', 1, 'smarts')],
      },
      many_happy_returns: { name: 'Many Happy Returns', shape: cone(4.4, 0.5), windup: 0.75, recovery: 0.8, cooldown: 2.5, to: 4, effects: [damage('emotional', 0.68, 'smarts')] },
      no_really_have_it: { name: 'No, Really, Have It', shape: around(2), windup: 0.65, recovery: 0.8, cooldown: 1.5, to: 1.8, force: 6, effects: [damage('blunt', 0.68, 'brawn')] },
    },
  },
  // It is slow, and it is quite sure.
  fond_mascot: {
    radius: 0.58, speed: 2.1, rest: 1.5, scale: 1.15, holds: { by: 'arms_wide_open', squeeze: 'and_a_bit_longer', seconds: 2.4, every: 0.7, let: 1.3 }, potionChance: 0.3,
    moves: {
      arms_wide_open: { name: 'Arms Wide Open', shape: charge(6.4, 1.5, 4.2), windup: 0.95, recovery: 1.1, cooldown: 4, from: 1.2, to: 6, force: 0, effects: [damage('emotional', 0.3, 'brawn')] },
      and_a_bit_longer: { name: 'And a Bit Longer', cued: true, shape: around(1.5), windup: 0.5, recovery: 0.8, to: 0, force: 0, effects: [damage('emotional', 0.26, 'brawn')] },
      pat_on_the_back: { name: 'A Pat on the Back', shape: arc(2.6, 0.9), windup: 0.75, recovery: 0.9, cooldown: 1.5, to: 2.3, force: 9, effects: [damage('blunt', 0.76, 'brawn')] },
    },
  },
  // And five, and six, and.
  keen_choreographer: {
    radius: 0.38, speed: 2.8, keep: 6, rest: 1.7, keepsTime: { every: 2.5, open: 0.5, out: 1.8 }, potionChance: 0.24,
    moves: {
      places_everybody: { name: 'Places, Everybody', shape: circle(9, 1.4, { delay: 0.85, marks: 3, spread: 2, gap: 0.3 }), windup: 0.6, recovery: 0.8, cooldown: 4, from: 1.5, to: 9, effects: [damage('emotional', 0.62, 'smarts')] },
      and_five_six: { name: 'And Five, Six', shape: arc(2.4, 0.8), windup: 0.6, recovery: 0.8, cooldown: 1, to: 2.2, effects: [damage('sharp', 0.68, 'brawn')] },
    },
  },
  // Go round. It is mostly hole, and will still be in the way.
  load_bearing_letter: {
    radius: 0.74, speed: 2.5, rest: 1.6, scale: 1.15, poise: true, between: true, wards: true, bows: { move: 'leans_right_on_you', softer: 1.5 }, potionChance: 0.3,
    moves: {
      leans_right_on_you: { name: 'Leans Right on You', shape: line(3.6, 1.9), windup: 1.1, recovery: 1.9, cooldown: 3.5, to: 3.3, force: 6, effects: [damage('blunt', 0.95, 'brawn'), slow(1.2)] },
      rolls_right_over: { name: 'Rolls Right Over', shape: charge(6, 1.3, 7.5), windup: 0.95, recovery: 1.1, cooldown: 6, from: 2.6, to: 6, force: 7, effects: [damage('blunt', 0.8, 'brawn')] },
    },
  },
  balloon_man: {
    radius: 0.42, speed: 2.4, keep: 6, rest: 1.5, potionChance: 0.24,
    moves: {
      one_each_no_pushing: { name: 'One Each, No Pushing', hint: 'Whoever has a balloon is thrown twice as far', shape: aid(9, { lacks: 'balloon' }), gives: 14, windup: 1.1, recovery: 0.6, cooldown: 4.5, effects: [] },
      squeaks_it_at_you: { name: 'Squeaks It at You', shape: line(8.5, 0.95), windup: 0.75, recovery: 0.7, cooldown: 2, from: 1.6, to: 8, effects: [damage('emotional', 0.72, 'smarts')] },
      makes_you_a_dog: { name: 'Makes You a Dog', shape: around(2), windup: 0.65, recovery: 0.8, cooldown: 2, to: 1.8, force: 6, effects: [damage('blunt', 0.68, 'brawn')] },
    },
  },

  // ---- The stars ---------------------------------------------------------------
  // Every step of it is on the floor before she takes the first.
  nightly_hoofer: {
    radius: 0.4, speed: 3, orbit: 4.4, rest: 1.5, scale: 1.12, poise: true, bows: { move: 'down_the_whole_line', softer: 1.5 }, potionChance: 0.5,
    moves: {
      down_the_whole_line: { name: 'Down the Whole Line', shape: dance(4, 5.2, 1.2, 10.5), windup: 1.35, recovery: 1.9, cooldown: 6, from: 1, to: 9, force: 6, effects: [damage('sharp', 0.66, 'brawn')] },
      one_high_kick: { name: 'One High Kick', shape: arc(2.8, 0.85), windup: 0.6, recovery: 0.8, cooldown: 1.2, to: 2.5, force: 8, effects: [damage('blunt', 0.78, 'brawn')] },
      spins_on_the_spot: { name: 'Spins on the Spot', shape: around(2.4), windup: 0.75, recovery: 0.9, cooldown: 3.5, to: 2.1, effects: [damage('sharp', 0.76, 'brawn')] },
    },
  },
  // Hit her hard as she breathes in, and she has to start again from the quiet part.
  unabridged_soprano: {
    radius: 0.52, speed: 1.6, keep: 5, rest: 1.5, scale: 1.12, poise: true, louder: { most: 4, wider: 0.18, harder: 0.13 }, potionChance: 0.5,
    moves: {
      one_long_note: {
        name: 'One Long Note', hint: 'Hit her hard and she starts again quietly', shape: wave(6, 5.6, 0.8), grows: true, windup: 1.3, recovery: 1, cooldown: 3.5, to: 9, breakable: { share: 0.1, stun: 1.8 },
        effects: [damage('emotional', 0.6, 'smarts')],
      },
      hits_the_top_c: {
        name: 'Hits the Top C', hint: 'Hit her hard and she starts again quietly', shape: cone(4.6, 0.42), grows: true, windup: 1, recovery: 0.9, cooldown: 2.5, to: 5.5, breakable: { share: 0.1, stun: 1.8 }, effects: [damage('emotional', 0.72, 'smarts')],
      },
      flowers_no_flowers: { name: 'Flowers? For Me?', shape: circle(9, 1.4, { delay: 0.8, marks: 2, spread: 1.9 }), windup: 0.6, recovery: 0.8, cooldown: 3, from: 2, to: 9, effects: [damage('blunt', 0.68, 'smarts')] },
    },
  },

  // ---- Bosses --------------------------------------------------------------------
  // Whoever has the microphone cannot be touched. There is one microphone.
  the_warm_up: {
    radius: 0.56, speed: 2.4, rest: 1.15, boss: true, scale: 1.5, color: 0x4fe0d8, enrage: 1.15,
    act: { partner: 'rest_of_the_act', holds: [6, 4.6], flight: 1.25, lost: 4.5, dazed: 1.6 },
    signature: 'is_this_thing_on', opens: 'have_you_heard_it', potionChance: 1,
    moves: {
      have_you_heard_it: {
        name: 'Stop Us If You Know This', mic: true, shape: line(12, 1.1, { angles: [-0.5, 0, 0.5] }), windup: 0.95, recovery: 0.7, cooldown: 2, from: 1, to: 11.5, effects: [damage('emotional', 0.62, 'smarts')],
      },
      two_men_walk_in: {
        name: 'Two Men Walk In', mic: true, shape: circle(13, 1.5, { delay: 0.95, marks: 4, spread: 2.5, gap: 0.25 }), windup: 0.6, recovery: 0.9, cooldown: 5, from: 1, to: 13, effects: [damage('emotional', 0.6, 'smarts')],
      },
      minds_the_time: { name: 'Minds the Time', mic: false, shape: arc(3.3, 0.95), windup: 0.8, recovery: 0.9, cooldown: 1.5, to: 3, force: 6, effects: [damage('blunt', 0.68, 'brawn')] },
      cane_from_the_wings: { name: 'The Cane From the Wings', mic: false, shape: line(8, 1.1), windup: 0.9, recovery: 0.9, cooldown: 5, from: 2.4, to: 7.5, force: -11, effects: [damage('blunt', 0.42, 'brawn')] },
      is_this_thing_on: {
        name: 'Is This Thing On', hint: 'Roll through it as it comes', phase: 2, shape: wave(11, 5.4, 0.9), windup: 1.2, recovery: 1.2, cooldown: 16, to: 11, effects: [damage('shock', 0.6, 'smarts')],
      },
    },
  },
  rest_of_the_act: {
    radius: 0.62, speed: 2.4, rest: 1.15, boss: true, scale: 1.5, color: 0xff7ac0, enrage: 1.15,
    act: { partner: 'the_warm_up', second: true }, potionChance: 0,
    moves: {
      and_that_was_the_horse: {
        name: 'And That Was the Horse', mic: true, shape: line(12, 1.1, { angles: [-0.25, 0.25] }), windup: 0.85, recovery: 0.8, cooldown: 2, from: 1, to: 11.5, effects: [damage('emotional', 0.62, 'smarts')],
      },
      wait_for_the_laugh: { name: 'Waits for the Laugh', mic: true, shape: ring(2.8, 7.5), windup: 1.15, recovery: 0.9, cooldown: 6, to: 7, effects: [damage('emotional', 0.62, 'smarts')] },
      falls_over_it: { name: 'Falls Over It on Purpose', mic: false, shape: circle(7, 2.1), leaps: true, windup: 1.05, recovery: 1.2, cooldown: 4, from: 1.6, to: 7, force: 7, effects: [damage('blunt', 0.72, 'brawn')] },
      a_big_foam_hand: { name: 'One Big Foam Hand', mic: false, shape: arc(2.9, 1.05), windup: 0.75, recovery: 0.9, cooldown: 1.2, to: 2.6, force: 8, effects: [damage('blunt', 0.64, 'brawn')] },
    },
  },
  // He would like you to know that you are doing wonderfully.
  the_other_host: {
    radius: 0.78, speed: 2.1, rest: 1.1, boss: true, scale: 1.75, color: 0xff7ac0, enrage: 1.15,
    hosts: { most: 3, his: 0.67, theirs: 9, again: 1.1, bow: 'takes_his_bow', slows: 3.2, shown: 1.6, wheel: 4.6, lights: 3 },
    bows: { move: 'takes_his_bow', softer: 1.5 },
    signature: 'take_the_lights_too', opens: 'lovely_to_meet_you', potionChance: 1,
    moves: {
      lovely_to_meet_you: { name: 'Lovely to Meet You', shape: arc(3.7, 0.95), windup: 0.85, recovery: 0.9, cooldown: 1.5, to: 3.4, force: 8, effects: [damage('blunt', 0.62, 'brawn')] },
      and_you_and_you: {
        name: 'And You, and You', shape: line(13, 1.15, { angles: [-0.5, 0, 0.5] }), windup: 0.95, recovery: 0.7, cooldown: 4, from: 1.4, to: 12.5, effects: [damage('emotional', 0.54, 'smarts')], then: { move: 'and_not_forgetting', phase: 2 },
      },
      and_not_forgetting: { name: 'And Not Forgetting You', still: true, shape: line(13, 1.15, { angles: [-0.25, 0.25] }), windup: 0.75, recovery: 0.9, to: 0, effects: [damage('emotional', 0.54, 'smarts')] },
      prizes_for_everybody: {
        name: 'Prizes for Everybody', shape: circle(16, 1.5, { delay: 0.95, marks: 5, spread: 2.7, gap: 0.24 }), windup: 0.7, recovery: 0.9, cooldown: 8, from: 1.5, to: 16, effects: [damage('blunt', 0.48, 'smarts')],
      },
      a_warm_welcome: { name: 'A Very Warm Welcome', hint: 'Roll through it as it comes', shape: wave(11, 5.3, 0.9), windup: 1.1, recovery: 1, cooldown: 10, to: 9.5, effects: [damage('emotional', 0.48, 'smarts')] },
      this_one_is_from_me: {
        name: 'This One Is From Me', hint: 'Knock it back before the ring runs down', shape: circle(15, 2.5, { delay: 3, lobbed: true, placed: 2 }), sentBack: { share: 0.022, radius: 2.4 }, windup: 0.7, recovery: 0.8, cooldown: 13, from: 1.6, to: 15,
        force: 8, effects: [damage('emotional', 0.8, 'smarts')],
      },
      round_it_goes: { name: 'Round It Goes', hint: 'Hit the Wheel as it slows and it goes on by one', hits: 'self', spins: true, shape: around(1.6), windup: 1.1, recovery: 0.7, cooldown: 24, effects: [] },
      please_welcome: { name: 'Please Welcome, Tonight', shape: summon([['nightly_hoofer'], ['unabridged_soprano']], 2, 1), windup: 1.4, recovery: 0.8, cooldown: 34 },
      takes_his_bow: { name: 'Takes His Bow', cued: true, hits: 'self', shape: around(1.4), windup: 0.46, recovery: 5, to: 0, effects: [] },
      take_the_lights_too: {
        name: 'Take the Lights, Too', phase: 2, darkens: true, shape: around(4.2), windup: 1.9, recovery: 1.2, to: 0, force: 9, effects: [damage('emotional', 0.5, 'smarts')],
      },
    },
  },
};
