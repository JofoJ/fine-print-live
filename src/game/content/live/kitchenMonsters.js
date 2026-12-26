// Floor 14, The Giant's Kitchen: its monsters as monsters.js describes them. Whoever comes in here is as tall as
// a thimble, and so is everybody else who lives here. The vermin know what the Cook's steps mean and run for
// cover (`scuttles`: cook.js); the food does not, and is put back on the board. Each has one thing to learn:
//
//   the Silverfish, Knighted     comes a long way in a straight line, and then it has to turn round
//   the Larder Moth              goes to whatever is brightest: do not be on fire
//   a Peppercorn, One of Many    goes off where it is beaten to, so send it back among the others
//   the Jelly, Not Yet Set       only wobbles at a blunt blow, until something has chilled it
//   the Lid, Unattached          turns everything from in front, for as long as it has somebody to stand before
//   the Gingerbread, Embittered  throws what comes off it
//   the Whisk, Overworked        goes round wider and wider, and then the room does
//
// What they do besides their moves is in src/game/larder.js. The Mouse in Residence is after the same cover as you
// are. Second Helping is a pie, and has to be cleared up as it is eaten: src/game/helpings.js.

import {
  arc, around, bolt, charge, circle, hazard, line, summon, wave, whirl,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const slow = (seconds) => ({ kind: 'slow', seconds });
const status = (id, seconds) => ({ kind: 'status', id, seconds });

// For a contestant who arrives at 59, with two classes.
export const KITCHEN_RECORDS = monsterRecords({
  knighted_silverfish: {
    name: 'The Silverfish, Knighted', level: 46, hp: 245, stats: [33, 22, 15, 14, 16], xp: 118, gold: [88, 116], weak: ['blunt'], resist: ['sharp'],
    text: 'It was knighted by a mouse with a fork. It has never asked what the fork was for.',
  },
  larder_moth: {
    name: 'The Larder Moth', level: 46, hp: 225, stats: [22, 24, 13, 30, 18], xp: 114, gold: [84, 112], weak: ['fire'], resist: ['toxic'],
    text: 'It has given its life to one bulb. The bulb has never written back.',
  },
  loose_peppercorn: {
    name: 'Peppercorn, One of Many', level: 46, hp: 200, stats: [29, 20, 12, 22, 9], xp: 78, gold: [58, 80], weak: ['blunt'], resist: ['fire'],
    text: 'There were four hundred in the jar. It would like you to meet the others.',
  },
  unset_jelly: {
    name: 'Jelly, Not Yet Set', level: 47, hp: 330, stats: [32, 6, 24, 18, 24], xp: 128, gold: [96, 126], weak: ['sharp'], resist: ['blunt'],
    text: 'It was told two hours in the cold. That was a long time ago, and nobody has looked.',
  },
  unattached_lid: {
    name: 'The Lid, Unattached', level: 47, hp: 300, stats: [32, 10, 28, 12, 20], xp: 124, gold: [92, 122], weak: ['shock'], resist: ['fire', 'sharp'],
    text: 'Every pot in this kitchen has a lid that fits. It has stopped bringing it up.',
  },
  bitter_gingerbread: {
    name: 'Gingerbread, Embittered', level: 47, hp: 275, stats: [31, 16, 18, 20, 11], xp: 120, gold: [90, 118], weak: ['toxic'], resist: ['emotional'],
    text: 'Somebody iced a smile on it. That was not a question.',
  },
  overworked_whisk: {
    name: 'The Whisk, Overworked', level: 48, hp: 270, stats: [33, 21, 17, 13, 8], xp: 122, gold: [92, 120], weak: ['shock'], resist: ['blunt'],
    text: 'It does the eggs, the cream, the batter and the Tuesdays. It would love to sit down.',
  },
  resident_mouse: {
    name: 'The Mouse in Residence', level: 51, hp: 1340, stats: [36, 22, 24, 29, 27], xp: 900, gold: [750, 920], weak: ['shock'], resist: ['emotional'],
    text: 'He has papers for the third shelf down. He signed them himself, and one of the witnesses was cheese.',
  },
  second_helping: {
    name: 'The Second Helping', level: 54, hp: 2060, stats: [36, 9, 30, 35, 24], xp: 2750, gold: [1880, 2290], weak: ['sharp'], resist: ['fire'],
    text: 'You cannot leave the table until it is finished. It has given this some thought.',
  },
});

export const KITCHEN_KINDS = {
  // ---- Vermin ----------------------------------------------------------------
  // The lance is for a cocktail. The armour is his own.
  knighted_silverfish: {
    radius: 0.4, speed: 2.6, keep: 5, rest: 1.5, scuttles: true, bows: { move: 'tilts_at_you', softer: 1.5 }, potionChance: 0.2,
    moves: {
      tilts_at_you: { name: 'Tilts at You', shape: charge(9.5, 1, 12), windup: 0.95, recovery: 1.6, cooldown: 3, from: 2.6, to: 9, force: 7, effects: [damage('sharp', 0.86, 'brawn')] },
      a_point_of_honour: { name: 'A Point of Honour', shape: line(3.2, 0.8), windup: 0.6, recovery: 0.8, cooldown: 1, to: 2.9, effects: [damage('sharp', 0.7, 'brawn')] },
    },
  },
  // Put yourself out.
  larder_moth: {
    radius: 0.38, speed: 2.5, keep: 5.5, rest: 1.6, scuttles: true, drawn: { pace: 1.5 }, potionChance: 0.22,
    moves: {
      dusting_of_flour: {
        name: 'A Dusting of Flour', shape: circle(9, 2.1, { delay: 0.85, duration: 4.5, tick: 0.75 }), windup: 0.6, recovery: 0.7, cooldown: 6, from: 2, to: 9,
        force: 0, effects: [damage('toxic', 0.2, 'smarts'), slow(0.9)],
      },
      drops_a_little_more: { name: 'And a Little More', shape: circle(9, 1.35, { delay: 0.8, marks: 2, spread: 1.9 }), windup: 0.5, recovery: 0.8, cooldown: 2.5, from: 2, to: 9, effects: [damage('blunt', 0.68, 'smarts')] },
      beats_about_the_bulb: { name: 'Beats About the Bulb', shape: around(2.1), windup: 0.65, recovery: 0.8, cooldown: 1, to: 1.9, effects: [damage('emotional', 0.72, 'smarts')] },
    },
  },

  // ---- Food ------------------------------------------------------------------
  // It is small, it is round, and it is not alone.
  loose_peppercorn: {
    radius: 0.28, speed: 3.2, orbit: 3.2, rest: 1.7, sentOn: { speed: 12, range: 9, radius: 0.45, burst: 1.9, share: 0.6 }, potionChance: 0.1,
    moves: {
      rolls_in_uninvited: { name: 'Rolls In Uninvited', shape: charge(5, 0.7, 9), windup: 0.7, recovery: 0.7, cooldown: 2.5, from: 1.4, to: 5, effects: [damage('blunt', 0.55, 'brawn')] },
      freshly_ground: { name: 'Freshly Ground', shape: around(1.9), spent: true, windup: 1.05, recovery: 0.5, cooldown: 6, to: 1.5, force: 5, effects: [damage('fire', 0.8, 'brawn'), status('burning', 3)] },
    },
  },
  // It is not being difficult. It has not been finished.
  unset_jelly: {
    radius: 0.58, speed: 1.35, rest: 1.5, scale: 1.15, sets: { seconds: 7 }, potionChance: 0.28,
    moves: {
      wobbles_over: { name: 'Wobbles Over', shape: circle(6.5, 2), leaps: true, windup: 1.1, recovery: 1.2, cooldown: 4, from: 2.4, to: 6.5, effects: [damage('blunt', 0.84, 'brawn'), slow(1.5)] },
      spreads_itself: { name: 'Spreads Itself Around', shape: around(2.7), windup: 0.9, recovery: 1, cooldown: 1.5, to: 2.4, effects: [damage('blunt', 0.76, 'brawn'), slow(1.5)] },
    },
  },
  // It only wants to be of use to somebody.
  unattached_lid: {
    radius: 0.52, speed: 2.1, rest: 1.7, scale: 1.1, between: true, deflects: { half: 1.25, turn: 1.5 }, potionChance: 0.26,
    moves: {
      puts_a_lid_on_it: { name: 'Puts a Lid on It', shape: circle(5, 1.75), leaps: true, windup: 1, recovery: 1.5, cooldown: 4.5, to: 5, effects: [damage('blunt', 0.84, 'brawn')] },
      rattles_at_you: { name: 'Rattles at You', shape: arc(2.3, 0.85), windup: 0.65, recovery: 1.1, cooldown: 1.5, to: 2.1, force: 6, effects: [damage('blunt', 0.66, 'brawn')] },
    },
  },
  // You are welcome to a piece of it. You are welcome to all of them.
  bitter_gingerbread: {
    radius: 0.44, speed: 2.1, rest: 1.6, scale: 1.05, crumbles: { at: [0.75, 0.5, 0.25], move: 'parts_with_an_arm', quicker: 0.16 }, potionChance: 0.24,
    moves: {
      swings_what_is_left: { name: 'Swings What Is Left', shape: arc(2.5, 0.8), windup: 0.65, recovery: 0.8, cooldown: 1, to: 2.3, effects: [damage('blunt', 0.76, 'brawn')] },
      parts_with_an_arm: {
        name: 'Parts With an Arm', shape: circle(10, 1.6, { delay: 0.85, lobbed: true }), windup: 0.45, recovery: 0.6, cooldown: 7, from: 2.6, to: 10, effects: [damage('blunt', 0.74, 'brawn')],
      },
    },
  },
  // Stand well back, and then stand very near.
  overworked_whisk: {
    radius: 0.4, speed: 2.8, rest: 1.5, potionChance: 0.22,
    moves: {
      to_soft_peaks: { name: 'To Soft Peaks', shape: whirl(0.5, 4.2, 1.3, 9.5, 3, 2), windup: 1.05, recovery: 0.2, cooldown: 7, to: 4.6, force: 6, effects: [damage('blunt', 0.62, 'brawn')] },
      lightly_beaten: { name: 'Lightly Beaten', shape: arc(2.4, 0.75), windup: 0.55, recovery: 0.8, cooldown: 1, to: 2.2, effects: [damage('blunt', 0.7, 'brawn')] },
      gets_into_a_corner: { name: 'Gets Into the Corners', shape: line(4.6, 1), windup: 0.75, recovery: 0.8, cooldown: 3, from: 2.2, to: 4.4, effects: [damage('blunt', 0.72, 'brawn')] },
    },
  },

  // ---- Bosses ----------------------------------------------------------------
  // There is one thimble, one fork, and a place to hide for one.
  resident_mouse: {
    radius: 0.7, speed: 2.5, rest: 1, boss: true, scale: 1.6, color: 0xc89a6a, enrage: 1.2, scuttles: true, boarded: 4,
    signature: 'rest_of_the_set', opens: 'forked_tongue', potionChance: 1,
    moves: {
      forked_tongue: { name: 'Forked Tongue', shape: line(5.6, 1.1), windup: 0.85, recovery: 0.1, cooldown: 3, to: 5.2, force: 2, effects: [damage('sharp', 0.64, 'brawn')], then: { move: 'twice_forked' } },
      twice_forked: { name: 'Twice Forked', shape: line(5.6, 1.1), windup: 0.6, recovery: 0.1, to: 0, force: 2, effects: [damage('sharp', 0.64, 'brawn')], then: { move: 'thrice_with_feeling' } },
      thrice_with_feeling: { name: 'Thrice, With Feeling', shape: line(7.2, 1.3), windup: 0.75, recovery: 1.4, to: 0, force: 7, effects: [damage('sharp', 0.82, 'brawn')] },
      best_china: {
        name: 'Best China', hint: 'Stand between two plates', shape: hazard('lanes', { looks: 'plate', count: 2, more: 1, radius: 0.55, speed: 4.6, step: 2.9, life: 20 }), windup: 1.2, recovery: 0.9, cooldown: 13,
        effects: [damage('blunt', 0.76, 'smarts')],
      },
      under_glass: {
        name: 'Under Glass', shape: circle(15, 1.7, { delay: 1.05 }), windup: 0.6, recovery: 0.7, cooldown: 6, from: 2, to: 15, force: 0, effects: [damage('blunt', 0.78, 'smarts'), status('stunned', 0.8)],
      },
      mind_the_tail: { name: 'Mind the Tail', shape: around(2.9), windup: 0.85, recovery: 0.9, cooldown: 2.5, to: 2.5, force: 8, effects: [damage('blunt', 0.88, 'brawn')] },
      arise_sir_fish: { name: 'Arise, Sir Fish', shape: summon([['knighted_silverfish']], 2, 1), windup: 1.3, recovery: 0.8, cooldown: 26 },
      rest_of_the_set: {
        name: 'The Rest of the Set', hint: 'Keep going: they land where you were', phase: 2, shape: circle(15, 1.6, { delay: 1, marks: 5, spread: 2.7, gap: 0.24 }), windup: 0.9, recovery: 1.4, cooldown: 17, to: 15,
        force: 0, effects: [damage('blunt', 0.76, 'smarts'), status('stunned', 0.8)],
      },
    },
  },
  // As wide as a pond, and it has been standing.
  second_helping: {
    radius: 1, speed: 0.9, rest: 1.1, boss: true, scale: 1.65, color: 0xe08a3a, enrage: 1.12,
    helpings: { pieces: 10, back: 0.25, second: 0.33, each: 0.05, after: 4 },
    signature: 'somebody_elses_spoon', opens: 'gravy_down_the_middle', potionChance: 1,
    moves: {
      gravy_down_the_middle: {
        name: 'Gravy Down the Middle', shape: line(13, 1.3), trail: { radius: 0.75, duration: 5, tick: 1, share: 0.3 }, windup: 0.95, recovery: 0.6, cooldown: 4, from: 1.4, to: 12.5, effects: [damage('blunt', 0.46, 'brawn'), slow(1.2)],
        then: { move: 'and_down_both_sides', phase: 2 },
      },
      and_down_both_sides: { name: 'And Down Both Sides', still: true, shape: line(13, 1.3, { angles: [-0.42, 0.42] }), windup: 0.8, recovery: 0.9, to: 0, effects: [damage('blunt', 0.46, 'brawn'), slow(1.2)] },
      lets_off_steam: { name: 'Lets Off Steam', hint: 'Roll through it as it comes', shape: wave(9.5, 5.2, 0.9), windup: 1.1, recovery: 1, cooldown: 8, to: 8.5, effects: [damage('fire', 0.41, 'smarts'), status('burning', 3)] },
      four_of_the_twenty: {
        name: 'Four of the Twenty', shape: bolt(5, 15, 0.32, 0.75, { angles: [-2.1, -0.75, 0.75, 2.1], turn: 1.35 }), windup: 1, recovery: 0.9, cooldown: 9, from: 1.5, to: 14, effects: [damage('sharp', 0.37, 'smarts')],
      },
      mind_the_spoon: { name: 'Mind the Spoon', shape: circle(17, 2.2, { delay: 1.15 }), windup: 0.65, recovery: 0.9, cooldown: 5, from: 1.5, to: 17, force: 8, effects: [damage('blunt', 0.58, 'brawn')] },
      too_near_the_crust: { name: 'Too Near the Crust', shape: around(3.1), windup: 0.95, recovery: 1, cooldown: 2.5, to: 2.7, force: 8, effects: [damage('blunt', 0.52, 'brawn')] },
      somebody_elses_spoon: {
        name: 'And Somebody Else\'s Spoon', hint: 'One spoon after another: keep walking', phase: 2, shape: circle(17, 2, { delay: 1.1, marks: 4, spread: 3.2, gap: 0.45 }), windup: 1, recovery: 1.5, cooldown: 18, to: 17, force: 8,
        effects: [damage('blunt', 0.53, 'brawn')],
      },
    },
  },
};
