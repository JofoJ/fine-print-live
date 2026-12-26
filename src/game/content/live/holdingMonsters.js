// Floor 12, Holding Over: its monsters as monsters.js describes them. The lease ran out three floors ago
// and nobody left, so the show has sent for the Receiver, who is to take possession of all of it, politely.
// Whoever is here is the Receiver's, or was the village's and has been taken on. Each has one thing to learn:
//
//   the Goose, Deputized         tags whoever it hits, and the others come for the tag. A roll takes it off
//   the Turnip, Misfiled         screams if it is let. Hit it hard enough first and it does not
//   the Overcareful Porter       carries off a gadget or a field, and puts it down where it is beaten
//   Next in Line                 one at a time. Whoever waits their turn has no guard up
//   the Autocue                  can be stood between the lines of, and can be turned to read for the other side
//   the Sincere Regret           says so long before, and bows for a good while after
//   the Loose Ribbon             leaves ribbon where it has been, which is no place to stand
//
// What the Second-in-Possession does, it does twice. The Receiver takes the room, a lot at a time:
// src/game/possession.js. The tag, the porter's load, the queue and the turning are in src/game/removers.js.

import {
  arc, around, bolt, charge, circle, claim, cone, lattice, line, ring, sweep, wave,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const slow = (seconds) => ({ kind: 'slow', seconds });

// For a contestant who arrives at 51 or 52, with one class or two.
export const HOLDING_RECORDS = monsterRecords({
  deputized_goose: {
    name: 'The Goose, Deputized', level: 41, hp: 215, stats: [27, 21, 13, 24, 6], xp: 104, gold: [78, 106], weak: ['sharp'], resist: ['emotional'],
    text: 'It bit people for nothing for nine years. The Receiver has given it a badge, and a target.',
  },
  misfiled_turnip: {
    name: 'The Turnip, Misfiled', level: 41, hp: 190, stats: [24, 8, 16, 26, 18], xp: 80, gold: [62, 84], weak: ['fire'], resist: ['toxic'],
    text: 'Sold as a turnip. It is a mandrake, and will scream, unless somebody hits it hard enough first.',
  },
  careful_porter: {
    name: 'The Overcareful Porter', level: 42, hp: 290, stats: [30, 12, 21, 10, 14], xp: 110, gold: [84, 112], weak: ['blunt'], resist: ['shock'],
    text: 'Has never dropped anything. Has never been seen to put anything down, either.',
  },
  next_in_line: {
    name: 'Next in Line', level: 41, hp: 225, stats: [29, 15, 17, 15, 12], xp: 88, gold: [66, 90], weak: ['toxic'], resist: ['sharp'],
    text: 'It took a number. It would not dream of hitting you before its turn.',
  },
  the_autocue: {
    name: 'The Autocue', level: 42, hp: 230, stats: [16, 14, 15, 30, 17], xp: 108, gold: [82, 110], weak: ['shock'], resist: ['blunt'],
    text: 'The show left it behind with one page in it. It reads that to whoever it is pointed at.',
  },
  sincere_regret: {
    name: 'The Sincere Regret', level: 43, hp: 330, stats: [33, 7, 26, 8, 22], xp: 118, gold: [90, 120], weak: ['emotional'], resist: ['blunt', 'sharp'],
    text: 'An ogre with flowers. It is sorry about this, and it has had to say so four times today.',
  },
  loose_ribbon: {
    name: 'The Loose Ribbon', level: 42, hp: 220, stats: [28, 20, 14, 18, 11], xp: 106, gold: [80, 108], weak: ['fire'], resist: ['blunt'],
    text: 'Forty yards of it, for going round things. It has got away, and is going round things.',
  },
  second_in_possession: {
    name: 'The Second-in-Possession', level: 46, hp: 1180, stats: [32, 16, 26, 29, 17], xp: 760, gold: [650, 800], weak: ['sharp'], resist: ['fire'],
    text: 'One coat, two ghosts. The first has possession of it. The second is next, and does everything he does.',
  },
  the_receiver: {
    name: 'The Receiver', level: 49, hp: 1800, stats: [32, 17, 26, 34, 28], xp: 2350, gold: [1620, 1980], weak: ['shock'], resist: ['emotional'],
    text: 'Appointed to take all of this into good hands. It has brought a great many of them.',
  },
});

export const HOLDING_KINDS = {
  // Whoever it bites or badges is come for, until they roll, or it is beaten.
  deputized_goose: {
    radius: 0.36, speed: 3.1, orbit: 4, rest: 1.5, tags: 6, potionChance: 0.2,
    moves: {
      tagged_for_removal: {
        name: 'Tagged for Removal', shape: bolt(7, 10, 0.22, 0.55), windup: 0.7, recovery: 0.6, cooldown: 4, from: 2.2, to: 9,
        effects: [damage('sharp', 0.6, 'smarts')],
      },
      in_its_capacity: { name: 'In an Official Capacity', shape: charge(4.4, 0.85, 9.5), windup: 0.6, recovery: 0.8, cooldown: 1.5, from: 0.8, to: 4.2, effects: [damage('blunt', 0.75, 'brawn')] },
      reads_you_the_honk: { name: 'Reads You the Honk', shape: cone(4.6, 0.5), windup: 0.7, recovery: 0.8, cooldown: 6, to: 4.2, effects: [damage('emotional', 0.75, 'smarts')] },
    },
  },
  // It has to be let finish. Nobody has to let it.
  misfiled_turnip: {
    radius: 0.36, speed: 2.3, rest: 1.9, folds: { near: 2.8, seconds: 10, opens: 'pulled_up' }, potionChance: 0.14,
    moves: {
      pulled_up: { name: 'Pulled Up', shape: around(1.7), windup: 0.6, recovery: 0.8, cooldown: 3, to: 1.6, effects: [damage('blunt', 0.65, 'brawn')] },
      full_scream: {
        name: 'The Part With the Scream', hint: 'Hit it hard and it does not get to scream', shape: around(5), windup: 2, recovery: 1.1, cooldown: 8, to: 4.4, breakable: { share: 0.16, stun: 1.8 },
        effects: [damage('emotional', 0.9, 'smarts'), slow(1.2)],
      },
      root_and_all: { name: 'Root and All', shape: line(4.4, 0.9), windup: 0.65, recovery: 0.7, cooldown: 1.5, from: 1, to: 4, effects: [damage('sharp', 0.65, 'brawn')] },
    },
  },
  careful_porter: {
    radius: 0.48, speed: 2.5, rest: 1.35, scale: 1.08, carries: { keep: 5.5 }, potionChance: 0.28,
    moves: {
      let_me_take_that: { name: 'Let Me Take That', takes: true, shape: arc(2.6, 0.9), windup: 0.7, recovery: 0.8, to: 2.3, effects: [damage('blunt', 0.75, 'brawn')] },
      nothing_left_lying: { name: 'Nothing Left Lying About', lifts: true, shape: around(4.2), windup: 0.9, recovery: 0.8, cooldown: 7, to: 12, effects: [damage('blunt', 0.45, 'brawn')] },
      mind_your_backs: {
        name: 'Mind Your Backs', shape: charge(6.5, 1.2, 9.5, { wallStun: 1.8 }), windup: 0.85, recovery: 1, cooldown: 4.5, from: 2.4, to: 6.5, force: 8,
        effects: [damage('blunt', 0.72, 'brawn')],
      },
    },
  },
  // They come one at a time, and the rest stand in line for it.
  next_in_line: {
    radius: 0.38, speed: 2.8, rest: 1, queues: { softer: 1.6, gap: 1.15 }, potionChance: 0.16,
    moves: {
      number_called: { name: 'Your Number, Called', shape: arc(2.5, 0.95), windup: 0.55, recovery: 0.6, to: 2.2, effects: [damage('sharp', 0.6, 'brawn')] },
      excuse_me: { name: 'Excuse Me', shape: line(5.6, 1), windup: 0.7, recovery: 0.7, cooldown: 2.5, from: 1.8, to: 5.2, force: 5, effects: [damage('blunt', 0.4, 'brawn')] },
    },
  },
  // The first page has you on a line, and the second has you between two.
  the_autocue: {
    radius: 0.44, speed: 1.9, keep: 6.5, rest: 1.6, turns: true, potionChance: 0.24,
    moves: {
      read_between: {
        name: 'Read Between the Lines', shape: line(11, 1, { rows: [-2.3, 0, 2.3] }), windup: 0.95, recovery: 0.1, cooldown: 4, from: 1.5, to: 10.5,
        effects: [damage('emotional', 0.62, 'smarts')], then: { move: 'and_over_the_page' },
      },
      and_over_the_page: {
        name: 'And Over the Page', still: true, shape: line(11, 1, { rows: [-3.45, -1.15, 1.15, 3.45] }), windup: 0.8, recovery: 0.9, cooldown: 3, to: 0,
        effects: [damage('emotional', 0.62, 'smarts')],
      },
      hit_your_mark: { name: 'Hit Your Mark', shape: circle(9, 1.4, { delay: 0.8 }), windup: 0.55, recovery: 0.7, cooldown: 5, to: 9, effects: [damage('shock', 0.85, 'smarts')] },
    },
  },
  // It means every word of it, and there are a great many before it gets there.
  sincere_regret: {
    radius: 0.62, speed: 1.8, rest: 1.4, scale: 1.2, poise: true, bows: { move: 'sorry_about_this', softer: 1.4 }, potionChance: 0.35,
    moves: {
      sorry_about_this: {
        name: 'So Sorry About This', shape: circle(9, 3.3), leaps: true, windup: 2.3, recovery: 2.6, cooldown: 8, to: 9, force: 10,
        effects: [damage('emotional', 0.85, 'brawn')],
      },
      with_deepest: { name: 'With Deepest Sympathy', shape: arc(3, 1.05), windup: 0.85, recovery: 1, to: 2.7, force: 7, effects: [damage('blunt', 0.7, 'brawn')] },
    },
  },
  loose_ribbon: {
    radius: 0.38, speed: 2.7, orbit: 4.6, rest: 1.5, potionChance: 0.2,
    moves: {
      cordoned_off: {
        name: 'Cordoned Off', shape: line(9.5, 1), windup: 0.8, recovery: 0.7, cooldown: 3.5, from: 1.4, to: 9, effects: [damage('sharp', 0.8, 'brawn')],
        trail: { radius: 0.7, duration: 6, tick: 1, share: 0.32 },
      },
      done_up_in_a_bow: { name: 'Done Up in a Bow', shape: around(2.1), windup: 0.65, recovery: 0.8, cooldown: 3, to: 1.9, effects: [damage('sharp', 0.8, 'brawn'), slow(1.2)] },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  // There and back, and then again: where the first has struck, the second is about to.
  second_in_possession: {
    radius: 0.66, speed: 2.3, rest: 1.2, boss: true, scale: 1.6, color: 0x9ab8ff, enrage: 1.2,
    signature: 'both_at_once', opens: 'joint_and_several', potionChance: 1,
    moves: {
      first_refusal: {
        name: 'First Refusal', shape: arc(3.4, 0.95), windup: 0.75, recovery: 0.1, cooldown: 1.5, to: 3.1, force: 4, effects: [damage('sharp', 0.66, 'brawn')], then: { move: 'second_refusal' },
      },
      second_refusal: { name: 'And Second Refusal', shape: around(3.4), windup: 0.75, recovery: 1.1, to: 0, force: 7, effects: [damage('sharp', 0.66, 'brawn')] },
      joint_and_several: {
        name: 'Joint', shape: line(11, 1.2, { angles: [-0.42, 0, 0.42] }), windup: 0.9, recovery: 0.1, cooldown: 5, from: 1.5, to: 10.5,
        effects: [damage('shock', 0.75, 'smarts')], then: { move: 'and_several' },
      },
      and_several: { name: 'And Several', still: true, shape: line(11, 1.2, { angles: [-0.63, -0.21, 0.21, 0.63] }), windup: 0.8, recovery: 0.9, to: 0, effects: [damage('shock', 0.75, 'smarts')] },
      taken_as_read: {
        name: 'Taken as Read, Twice', shape: circle(11, 1.5, { delay: 0.85, marks: 4, spread: 2.5, gap: 0.24 }), echo: 2.2, windup: 0.6, recovery: 1, cooldown: 8, from: 2, to: 11,
        effects: [damage('emotional', 0.72, 'smarts')],
      },
      right_of_way: {
        name: 'Right of Way, and Back', shape: charge(8, 1.4, 9.5, { returns: true }), windup: 0.95, recovery: 1.1, cooldown: 9, from: 2.6, to: 8, force: 7,
        effects: [damage('blunt', 0.52, 'brawn')],
      },
      both_at_once: {
        name: 'Both at Once', hint: 'Every other square first, and then the rest', phase: 2, shape: lattice(7, 2.3, 1.12, { delay: 0.85, gap: 0.85, beats: 4 }), windup: 1.3, recovery: 2, cooldown: 20, to: 16,
        effects: [damage('emotional', 0.75, 'smarts')],
      },
    },
  },
  // Every lot it has is one fewer to stand on. Whoever minds a lot can be beaten for it.
  the_receiver: {
    radius: 0.78, speed: 2, rest: 1.1, boss: true, scale: 1.8, color: 0xd8485a, enrage: 1.2,
    perExtra: 1.3, // Two do more than 1.6 times the harm of one, and would have beaten it before it holds three lots.
    possesses: { claim: 'possession_is_taken', every: 9, most: [1, 2, 3], below: [0.75, 0.45], minder: 'next_in_line', health: 0.35, share: 0.012, gold: 8 },
    signature: 'every_hand_there_is', opens: 'possession_is_taken', potionChance: 1,
    moves: {
      possession_is_taken: {
        name: 'Possession Is Taken', hint: 'Beat whoever minds a lot and it is yours', shape: claim(), windup: 2, recovery: 0.6, to: 0, force: 5, effects: [damage('emotional', 0.42, 'smarts')],
      },
      after_you: { name: 'After You', shape: arc(3.7, 0.95), windup: 0.75, recovery: 0.9, cooldown: 1.2, to: 3.4, force: 8, effects: [damage('sharp', 0.62, 'brawn')] },
      firm_handshake: {
        name: 'A Firm Handshake', shape: line(9.5, 1.2), windup: 0.9, recovery: 0.2, cooldown: 9, from: 3.6, to: 9, force: -13, effects: [damage('blunt', 0.3, 'brawn')], then: { move: 'after_you' },
      },
      sign_here_and_there: {
        name: 'If You Would Sign Here', shape: line(12, 1.1, { angles: [-0.5, 0, 0.5] }), windup: 0.9, recovery: 0.8, cooldown: 4, from: 2, to: 11.5,
        effects: [damage('sharp', 0.58, 'smarts')], then: { move: 'and_here', phase: 2 },
      },
      and_here: { name: 'And Here', still: true, shape: line(12, 1.1, { angles: [-0.25, 0.25] }), windup: 0.75, recovery: 0.8, to: 0, effects: [damage('sharp', 0.58, 'smarts')] },
      many_hands: {
        name: 'Many Hands', shape: circle(12, 1.35, { delay: 0.85, marks: 6, spread: 2.7, gap: 0.22 }), windup: 0.75, recovery: 1, cooldown: 8, from: 1.5, to: 12,
        effects: [damage('blunt', 0.46, 'smarts')],
      },
      an_arms_length: {
        name: 'Kept at Arm\'s Length', shape: ring(2.6, 7), windup: 1.05, recovery: 0.9, cooldown: 10, to: 6.5, force: 6, effects: [damage('emotional', 0.6, 'smarts')],
      },
      no_rush: { name: 'There Is No Rush', shape: wave(12, 5.6, 0.8), windup: 0.9, recovery: 0.9, cooldown: 12, to: 9, effects: [damage('emotional', 0.55, 'smarts')] },
      every_hand_there_is: {
        name: 'Every Hand There Is', phase: 2, shape: sweep(9.5, 1, 0.95, 3.3, { angles: [0, Math.PI / 2, Math.PI, -Math.PI / 2], reverses: true }), windup: 1.4, recovery: 2, cooldown: 24, to: 12, force: 6,
        effects: [damage('blunt', 0.5, 'brawn')],
      },
    },
  },
};
