// Floor 9, the Eviction: its monsters as monsters.js describes them. The lease on Lesser Haven is
// up, so what is here has come to empty it: whoever serves the papers, whatever carries the
// wardrobes, and the furniture itself. The Surveyor has moved the line on every visit. The
// Undersigned signed for all of it, and has not read it yet. What a floor's other monsters have
// from the main game is in EVICTION_RECORDS.

import {
  arc, around, bolt, charge, circle, cone, lattice, line, ring, summon, sweep, wave,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const status = (id, seconds) => ({ kind: 'status', id, seconds });
const slow = (seconds) => ({ kind: 'slow', seconds });

export const EVICTION_RECORDS = monsterRecords({
  bailiff: {
    name: 'The Bailiff', level: 33, hp: 290, stats: [26, 10, 23, 9, 7], xp: 112, gold: [66, 90], weak: ['shock'], resist: ['sharp'],
    text: 'A suit of armor with a list. It knocks three times. The door is usually only there for the first two.',
  },
  process_server: {
    name: 'The Process Server', level: 32, hp: 205, stats: [9, 20, 12, 26, 13], xp: 106, gold: [64, 86], weak: ['blunt'], resist: ['emotional'],
    text: 'A heron in a very good hat. It has found people who had stopped existing, and handed them something.',
  },
  removal_golem: {
    name: 'The Removal Golem', level: 34, hp: 340, stats: [28, 6, 25, 6, 9], xp: 118, gold: [70, 96], weak: ['toxic'], resist: ['blunt'],
    text: 'Made of other people\'s wardrobes. It is careful with everything except where it is putting it.',
  },
  flat_packed: {
    name: 'The Flat-Packed Mimic', level: 32, hp: 230, stats: [25, 13, 16, 12, 5], xp: 100, gold: [60, 84], weak: ['fire'], resist: ['toxic'],
    text: 'It was a treasure chest once. It has been taken apart for the move, and one piece is left over.',
  },
  dust_sheet: {
    name: 'The Dust Sheet', level: 33, hp: 215, stats: [18, 17, 11, 23, 16], xp: 104, gold: [62, 84], weak: ['emotional'], resist: ['blunt', 'toxic'],
    text: 'Whatever is under it was told that somebody would come back for it.',
  },
  distressed_chair: {
    name: 'The Distressed Chair', level: 32, hp: 200, stats: [24, 16, 14, 6, 10], xp: 88, gold: [54, 74], weak: ['fire'], resist: ['shock'],
    text: 'Seized with five others against a debt of one table. They have not been told whose table.',
  },
  auction_gavel: {
    name: 'The Unattended Gavel', level: 34, hp: 240, stats: [24, 11, 15, 25, 14], xp: 114, gold: [68, 94], weak: ['sharp'], resist: ['fire'],
    text: 'It has been selling the town for three days with nobody holding it. Do not scratch your nose.',
  },
  the_surveyor: {
    name: 'The Surveyor', level: 37, hp: 940, stats: [26, 19, 20, 25, 11], xp: 650, gold: [480, 600], weak: ['emotional'], resist: ['shock'],
    text: 'Has moved the line three times and has never once been on the wrong side of it.',
  },
  the_undersigned: {
    name: 'The Undersigned', level: 40, hp: 1180, stats: [27, 17, 23, 27, 20], xp: 1900, gold: [1200, 1480], weak: ['sharp'], resist: ['emotional'],
    text: 'Ruled here once. Signed for all of it without reading, and has been too ashamed to come down since.',
  },
});

export const EVICTION_KINDS = {
  // It knocks, and then it is in.
  bailiff: {
    radius: 0.5, speed: 2.2, rest: 1.2, scale: 1.08, armoured: true, potionChance: 0.25,
    moves: {
      possession_order: { name: 'Possession Order', shape: arc(2.6, 0.95), windup: 0.7, recovery: 0.8, to: 2.3, effects: [damage('blunt', 1, 'brawn')] },
      final_knock: {
        name: 'Final Knock', shape: charge(6.5, 1.25, 10, { wallStun: 1.6 }), windup: 0.9, recovery: 1, cooldown: 5, from: 2.4, to: 6.5, force: 9,
        effects: [damage('blunt', 1.05, 'brawn')],
      },
    },
  },
  // What it has served is served again where it fell.
  process_server: {
    radius: 0.36, speed: 2.4, keep: 6.5, rest: 1.5, slips: { near: 2.4, far: 6.5, again: 6 }, potionChance: 0.22,
    moves: {
      by_hand: {
        name: 'By Hand', shape: bolt(6, 12, 0.22, 0.6, { turn: 1.2 }), windup: 0.7, recovery: 0.6, to: 11,
        effects: [damage('emotional', 0.9, 'smarts')],
      },
      deemed_served: {
        name: 'Deemed Served', shape: circle(11, 1.4, { delay: 0.8 }), echo: 1.8, windup: 0.6, recovery: 0.7, cooldown: 7, to: 11,
        effects: [damage('emotional', 0.8, 'smarts'), status('flagged', 5)],
      },
    },
  },
  // It cannot put a wardrobe down and stand up straight at once.
  removal_golem: {
    radius: 0.62, speed: 1.7, rest: 1.3, scale: 1.2, poise: true, topples: { type: 'toxic', move: 'heavy_end', seconds: 2 }, potionChance: 0.35,
    moves: {
      this_way_up: {
        name: 'This Way Up', shape: circle(9, 1.55, { delay: 0.8, lobbed: true }), windup: 0.85, recovery: 0.9, cooldown: 4, from: 2.6, to: 9, force: 6,
        effects: [damage('blunt', 1.05, 'brawn')],
      },
      heavy_end: { name: 'The Heavy End', shape: arc(3, 1.05), windup: 0.85, recovery: 1.4, to: 2.7, force: 8, effects: [damage('blunt', 1.1, 'brawn')] },
    },
  },
  flat_packed: {
    radius: 0.44, speed: 2.7, rest: 1.2, folds: { near: 2.8, seconds: 12, opens: 'some_assembly' }, potionChance: 0.3,
    moves: {
      some_assembly: { name: 'Some Assembly', shape: around(2), windup: 0.65, recovery: 0.9, cooldown: 2, to: 1.8, effects: [damage('sharp', 0.95, 'brawn')] },
      allen_key: { name: 'The Little Bent Key', shape: line(6.5, 0.85), windup: 0.75, recovery: 0.7, cooldown: 2, from: 1.8, to: 6, effects: [damage('sharp', 0.85, 'brawn')] },
    },
  },
  // It keeps its place while anybody looks at it.
  dust_sheet: {
    radius: 0.42, speed: 2.5, rest: 1.3, shy: { watched: 0.45, unwatched: 1.7 }, feeds: 0.5, potionChance: 0.18,
    moves: {
      under_the_sheet: { name: 'Under the Sheet', shape: arc(2.3, 0.9), windup: 0.6, recovery: 0.7, to: 2, effects: [damage('emotional', 0.9, 'smarts')] },
      cold_spot: {
        name: 'A Cold Spot', shape: cone(5.2, 0.45), windup: 0.8, recovery: 0.8, cooldown: 5, from: 1.8, to: 4.8,
        effects: [damage('emotional', 0.7, 'smarts'), slow(1.4)],
      },
    },
  },
  distressed_chair: {
    radius: 0.38, speed: 3, orbit: 4.4, rest: 1.6, chorus: 0.32, potionChance: 0.12,
    moves: {
      pulled_out: { name: 'Pulled Out', shape: charge(6.5, 0.95, 10.5, { wallStun: 1.6 }), windup: 0.7, recovery: 0.9, cooldown: 2, from: 2, to: 6.5, effects: [damage('blunt', 0.75, 'brawn')] },
      rocked_back: { name: 'Rocked Back', shape: around(1.7), windup: 0.55, recovery: 0.7, cooldown: 1.5, to: 1.5, effects: [damage('blunt', 0.75, 'brawn')] },
    },
  },
  // Once, twice, and the third is where it was heading.
  auction_gavel: {
    radius: 0.46, speed: 1.9, keep: 6, rest: 1.6, potionChance: 0.25,
    moves: {
      going_going: {
        name: 'Going, Going, Gone', shape: circle(10, 1.45, { delay: 0.8, marks: 3, spread: 1.8, gap: 0.5 }), windup: 0.7, recovery: 1, cooldown: 3, to: 10, force: 5,
        effects: [damage('blunt', 0.9, 'smarts')],
      },
      lot_closed: { name: 'Lot Closed', shape: around(2.2), windup: 0.75, recovery: 1, cooldown: 4, to: 2, force: 9, effects: [damage('blunt', 0.95, 'brawn')] },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  // Everything it does is a straight line, but the once.
  the_surveyor: {
    radius: 0.6, speed: 2.5, rest: 1.15, boss: true, scale: 1.6, color: 0xffd23f, enrage: 1.2,
    signature: 'by_the_square_foot', opens: 'boundary_line', potionChance: 1,
    moves: {
      boundary_line: {
        name: 'The Boundary Line', shape: line(12, 1.3), windup: 0.85, recovery: 0.8, cooldown: 3, from: 2, to: 11.5,
        effects: [damage('sharp', 1, 'smarts')], trail: { radius: 0.7, duration: 3.5, tick: 1, share: 0.3 },
      },
      rolled_up: { name: 'Rolled Up', shape: arc(3.4, 1), windup: 0.7, recovery: 0.8, cooldown: 1, to: 3.1, force: 7, effects: [damage('blunt', 1.05, 'brawn')] },
      driven_stake: {
        name: 'Driven Stake', shape: circle(9, 2.1), leaps: true, windup: 1, recovery: 1.1, cooldown: 8, from: 3.2, to: 9, force: 7,
        effects: [damage('sharp', 1.05, 'brawn')],
      },
      tape_measure: {
        name: 'The Tape Measure', shape: line(10.5, 1.3), windup: 0.85, recovery: 0.2, cooldown: 9, from: 4, to: 10, force: -16,
        effects: [damage('sharp', 0.4, 'brawn')], then: { move: 'rolled_up' },
      },
      turned_the_corner: {
        name: 'Turned the Corner', shape: sweep(8, 1, 1.15, 2.8, { angles: [0, Math.PI / 2] }), windup: 1, recovery: 1, cooldown: 11, to: 8,
        effects: [damage('shock', 0.9, 'smarts')],
      },
      by_the_square_foot: {
        name: 'By the Square Foot', phase: 2, shape: lattice(6, 2.2, 1.08, { delay: 0.85, gap: 0.8, beats: 4 }), windup: 1.3, recovery: 1.8, cooldown: 20, to: 16,
        effects: [damage('shock', 0.9, 'smarts')],
      },
    },
  },
  the_undersigned: {
    radius: 0.82, speed: 2.2, rest: 1.15, boss: true, scale: 1.8, color: 0xffe9b0, enrage: 1.2,
    signature: 'vacant_possession', opens: 'sign_here', potionChance: 1,
    moves: {
      sign_here: {
        name: 'Sign Here', shape: line(13, 1.7), windup: 0.95, recovery: 0.6, cooldown: 6, from: 2.5, to: 12.5, force: 6,
        effects: [damage('sharp', 1.05, 'smarts')], then: { move: 'initial_each_page', phase: 2 },
      },
      initial_each_page: {
        name: 'And Initial Each Page', shape: circle(12, 1.25, { delay: 0.75, marks: 6, spread: 2.7, gap: 0.22 }), windup: 0.7, recovery: 0.9, cooldown: 7, from: 2, to: 12,
        effects: [damage('emotional', 0.8, 'smarts')],
      },
      in_witness_whereof: { name: 'In Witness Whereof', shape: arc(3.8, 0.95), windup: 0.75, recovery: 0.85, cooldown: 1.2, to: 3.5, force: 8, effects: [damage('blunt', 1.1, 'brawn')] },
      struck_out: {
        name: 'Struck Out', shape: sweep(9, 1.2, 1.05, 3.2, { angles: [0, Math.PI], reverses: true }), windup: 1.15, recovery: 1.1, cooldown: 12, to: 9,
        effects: [damage('sharp', 0.95, 'brawn')], force: 7,
      },
      notice_to_quit: { name: 'Notice to Quit', shape: wave(11, 6.2, 0.8), windup: 0.85, recovery: 0.9, cooldown: 9, to: 9, effects: [damage('emotional', 0.9, 'smarts')] },
      // It cannot be read from over there.
      the_small_print: {
        name: 'The Small Print', hint: 'Go up close to read it', shape: ring(3.4, 13), windup: 1.7, recovery: 1.2, cooldown: 16, to: 13, force: 7,
        effects: [damage('emotional', 1.1, 'smarts')],
      },
      the_addendum: { name: 'The Addendum', shape: summon([['distressed_chair', 'distressed_chair'], ['bailiff']], 3, 2), windup: 1.2, recovery: 0.6, cooldown: 30 },
      vacant_possession: {
        name: 'Vacant Possession', phase: 2, shape: lattice(7, 2.3, 1.14, { delay: 0.85, gap: 0.82, beats: 4 }), windup: 1.4, recovery: 2.4, cooldown: 24, to: 20,
        effects: [damage('emotional', 1, 'smarts')],
      },
    },
  },
};
