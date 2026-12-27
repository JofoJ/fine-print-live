// Floor 4, the Archive: its monsters as monsters.js describes them. It is a library after
// closing: things here are quiet, and what is written down is what hurts. None of them is in
// the main game, so what a floor's other monsters have from there is in ARCHIVE_RECORDS.

import {
  arc, around, bolt, charge, circle, cone, hazard, lattice, line, summon, sweep, wave,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const status = (id, seconds) => ({ kind: 'status', id, seconds });
const slow = (seconds) => ({ kind: 'slow', seconds });

export const ARCHIVE_RECORDS = monsterRecords({
  loose_page: {
    name: 'Loose Page', level: 15, hp: 95, stats: [10, 14, 5, 9, 2], xp: 28, gold: [10, 18], weak: ['fire'], resist: ['blunt'],
    text: 'Torn out in a hurry, by somebody who did not want it read. It would like to be read.',
  },
  grimoire: {
    name: 'The Grimoire', level: 16, hp: 230, stats: [12, 8, 11, 15, 4], xp: 58, gold: [26, 40], weak: ['sharp'], resist: ['fire'],
    text: 'Bound in something that had opinions. Reads aloud, whether or not anybody has asked.',
  },
  ink_blot: {
    name: 'Ink Blot', level: 15, hp: 190, stats: [13, 7, 9, 10, 1], xp: 48, gold: [20, 32], weak: ['shock'], resist: ['sharp', 'toxic'],
    text: 'Tell us what you see in it. It is going to do the same with you.',
  },
  bookend: {
    name: 'The Bookend', level: 16, hp: 260, stats: [15, 6, 15, 3, 2], xp: 56, gold: [26, 40], weak: ['blunt'], resist: ['sharp', 'fire'],
    text: 'One of a pair. The other one is behind you, and holds up the other end of the argument.',
  },
  shusher: {
    name: 'The Shusher', level: 16, hp: 200, stats: [8, 10, 9, 15, 8], xp: 54, gold: [26, 40], weak: ['emotional'], resist: ['shock'],
    text: 'A junior librarian on a trial period. The trial is of the public.',
  },
  reading_lamp: {
    name: 'Reading Lamp', level: 16, hp: 165, stats: [7, 10, 8, 15, 3], xp: 50, gold: [24, 38], weak: ['blunt'], resist: ['fire', 'emotional'],
    text: 'Green glass, brass neck, one bulb. It has seen what people do to library books.',
  },
  footnote: {
    name: 'The Footnote', level: 15, hp: 130, stats: [6, 13, 6, 14, 6], xp: 42, gold: [18, 30], weak: ['toxic'], resist: ['emotional'],
    text: 'Small, at the bottom of things, and the only part of it that is binding.',
  },
  the_index: {
    name: 'The Index', level: 18, hp: 640, stats: [16, 9, 14, 13, 4], xp: 320, gold: [240, 320], weak: ['fire'], resist: ['sharp'],
    text: 'Forty thousand cards in two hundred drawers. You are under U, for Unreturned.',
  },
  head_librarian: {
    name: 'The Head Librarian', level: 20, hp: 760, stats: [13, 12, 13, 17, 14], xp: 620, gold: [420, 540], weak: ['shock'], resist: ['emotional'],
    text: 'She has not raised her voice in four hundred years. She has not needed to.',
  },
});

export const ARCHIVE_KINDS = {
  loose_page: {
    radius: 0.32, speed: 3.3, orbit: 3.2, rest: 1.8, chorus: 0.45, potionChance: 0.1,
    moves: {
      // One goes, and then the rest of the chapter.
      paper_dive: {
        name: 'Paper Dive', shape: charge(3.8, 0.7, 10), windup: 0.55, recovery: 0.55, to: 3.8, effects: [damage('sharp', 0.55, 'reflex')],
      },
    },
  },
  grimoire: {
    radius: 0.5, speed: 1.9, rest: 1.2, scale: 1.15, poise: true, potionChance: 0.25,
    moves: {
      snap_shut: { name: 'Snap Shut', shape: arc(2.3, 0.7), windup: 0.6, recovery: 0.8, to: 2, effects: [damage('blunt', 1, 'brawn')] },
      read_aloud: {
        name: 'Read Aloud', shape: cone(7.5, 0.34), windup: 0.95, recovery: 0.8, cooldown: 3, from: 2, to: 7,
        effects: [damage('fire', 0.8, 'smarts'), status('burning', 3)],
      },
      chapter_and_verse: {
        name: 'Chapter and Verse', shape: circle(9, 1.2, { delay: 0.75, marks: 3, spread: 2.2, gap: 0.3 }), windup: 0.5, recovery: 0.7, cooldown: 7, from: 3, to: 9,
        effects: [damage('fire', 0.65, 'smarts')],
      },
    },
  },
  ink_blot: {
    radius: 0.5, speed: 2.1, rest: 1.4, splits: true, spills: { radius: 1.5, duration: 7, ink: true }, potionChance: 0.2,
    moves: {
      blot: {
        name: 'Blot', shape: circle(4.6, 1.35), leaps: true, windup: 0.8, recovery: 0.8, to: 4.6,
        effects: [damage('toxic', 0.75, 'brawn')], leaves: { radius: 1.4, duration: 7, ink: true },
      },
      run_dry: {
        name: 'Fountain Pen', shape: bolt(5.6, 10, 0.24, 0.5), windup: 0.65, recovery: 0.5, cooldown: 4, from: 3, to: 9,
        effects: [damage('toxic', 0.6, 'smarts'), slow(1.5)],
      },
    },
  },
  bookend: {
    radius: 0.52, speed: 2, keep: 3.5, rest: 1.3, scale: 1.15, poise: true, chorus: 0.7, potionChance: 0.3,
    moves: {
      // The one that walks into a wall has been put back on the shelf for a while.
      hold_the_shelf: {
        name: 'Hold the Shelf', shape: charge(8.5, 1.1, 11, { wallStun: 1.8 }), windup: 0.85, recovery: 0.8, cooldown: 2, from: 2, to: 8,
        effects: [damage('blunt', 1, 'brawn')], force: 8,
      },
      marble_slam: { name: 'Marble Slam', shape: around(2.3), windup: 0.75, recovery: 0.8, to: 2, effects: [damage('blunt', 0.95, 'brawn')] },
    },
  },
  shusher: {
    radius: 0.38, speed: 2.6, keep: 4.5, rest: 1.3, potionChance: 0.25,
    moves: {
      // A cast that is under way when it arrives is over.
      shush: {
        name: 'Shush', shape: wave(6.5, 6.5, 0.7), windup: 0.8, recovery: 0.6, cooldown: 6, to: 6,
        effects: [damage('emotional', 0.45, 'smarts'), status('stunned', 0.6)],
      },
      overdue_notice: {
        name: 'Overdue Notice', shape: bolt(6.5, 10, 0.2, 0.45, { angles: [-0.22, 0.22] }), windup: 0.65, recovery: 0.5, to: 9,
        effects: [damage('emotional', 0.7, 'smarts')],
      },
      date_stamp: { name: 'Date Stamp', shape: arc(1.9, 0.7), windup: 0.5, recovery: 0.6, cooldown: 2, to: 1.8, effects: [damage('blunt', 0.8, 'smarts')] },
    },
  },
  reading_lamp: {
    radius: 0.36, speed: 1.7, keep: 5.5, rest: 1.5, scale: 1.1, potionChance: 0.25,
    bursts: { move: 'hot_bulb', radius: 1.9, delay: 0.8, duration: 2.6 },
    moves: {
      reading_light: {
        name: 'Reading Light', shape: sweep(8.5, 0.8, 1.05, 2), windup: 0.85, recovery: 0.8, cooldown: 3, to: 8, effects: [damage('fire', 0.85, 'smarts')],
      },
      hot_bulb: {
        name: 'Hot Bulb', shape: circle(8, 1.2, { delay: 0.8, duration: 3, tick: 1, lobbed: true }), windup: 0.5, recovery: 0.5, cooldown: 5, from: 2, to: 8,
        effects: [damage('fire', 0.4, 'smarts')],
      },
    },
  },
  footnote: {
    radius: 0.3, speed: 2.9, keep: 6, behind: true, rest: 1.7, potionChance: 0.15,
    moves: {
      see_below: {
        name: 'See Below', shape: circle(10, 1.15, { delay: 0.85, marks: 2, spread: 1.7, gap: 0.45 }), windup: 0.45, recovery: 0.5, to: 10,
        effects: [damage('emotional', 0.7, 'smarts')],
      },
      ibid: {
        name: 'Ibid.', shape: circle(9, 1, { delay: 0.7 }), leads: 0.9, windup: 0.4, recovery: 0.4, cooldown: 4, from: 2, to: 9,
        effects: [damage('emotional', 0.65, 'smarts'), slow(1.2)],
      },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  the_index: {
    radius: 0.7, speed: 2, rest: 1.1, boss: true, scale: 1.55, color: 0xd8a24a, enrage: 1.2,
    signature: 'every_drawer', opens: 'pull_a_drawer', potionChance: 1,
    moves: {
      pull_a_drawer: {
        name: 'Pull a Drawer', shape: bolt(8, 11, 0.3, 0.6, { angles: [-0.5, -0.25, 0, 0.25, 0.5] }), windup: 0.85, recovery: 0.8, cooldown: 3, from: 2, to: 10,
        effects: [damage('blunt', 0.75, 'brawn')],
      },
      // It finds you, then everything you are mentioned in.
      look_you_up: {
        name: 'Look You Up', shape: line(10, 1.1), windup: 0.85, recovery: 0.3, cooldown: 5, to: 9,
        effects: [damage('sharp', 0.9, 'brawn')], then: { move: 'cross_reference' },
      },
      cross_reference: {
        name: 'Cross-Reference', shape: line(10, 1.1, { angles: [-Math.PI / 4, Math.PI / 4], through: true }), windup: 0.7, recovery: 0.9, to: 0,
        effects: [damage('sharp', 0.9, 'brawn')],
      },
      filed_under_you: {
        name: 'Filed Under You', shape: cone(8, 0.42), windup: 0.9, recovery: 0.2, cooldown: 9, from: 3, to: 7.5, force: -15,
        effects: [damage('emotional', 0.35, 'smarts')], then: { move: 'close_the_drawer' },
      },
      close_the_drawer: {
        name: 'Close the Drawer', shape: around(2.9), windup: 0.95, recovery: 1.1, cooldown: 2, to: 2.5, effects: [damage('blunt', 1.15, 'brawn')],
      },
      every_drawer: {
        name: 'Every Drawer at Once', phase: 2, windup: 1.2, recovery: 1.1, cooldown: 13, to: 12,
        shape: bolt(6.5, 12, 0.3, 0.6, { angles: Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6) }),
        effects: [damage('blunt', 0.85, 'brawn')],
      },
    },
  },
  head_librarian: {
    radius: 0.55, speed: 2.2, keep: 3.5, rest: 1.4, boss: true, scale: 1.6, color: 0x4fae8a, enrage: 1.2,
    signature: 'closing_time', opens: 'reshelving', potionChance: 1,
    moves: {
      // A wall of shelves crosses the room with one gap in it, and in the second half another comes after it.
      reshelving: {
        name: 'Reshelving', windup: 1.1, recovery: 0.6, cooldown: 17, to: 24, force: 7,
        shape: hazard('shelves', { looks: 'shelf', count: 1, more: 1, radius: 0.6, speed: 3.3, gap: 2.1, life: 20 }),
        effects: [damage('blunt', 1.1, 'smarts')],
      },
      the_ruler: { name: 'The Ruler', shape: arc(3, 1), windup: 0.65, recovery: 0.8, cooldown: 1.5, to: 2.7, force: 7, effects: [damage('sharp', 1, 'smarts')] },
      inside_voice: {
        name: 'Inside Voice', shape: wave(9, 6, 0.7, { pause: { at: 3, seconds: 0.6 } }), windup: 0.85, recovery: 0.9, cooldown: 9, to: 7,
        effects: [damage('emotional', 0.75, 'smarts'), slow(2)],
      },
      heavy_reading: {
        name: 'Heavy Reading', shape: lattice(7, 2.1, 1.05, { delay: 0.85, gap: 0.85, beats: 4 }), windup: 0.9, recovery: 2.2, cooldown: 15, to: 14,
        effects: [damage('blunt', 0.75, 'smarts')],
      },
      final_notice: {
        name: 'Final Notice', phase: 2, windup: 0.8, recovery: 0.4, cooldown: 15, to: 20,
        shape: hazard('hunt', { looks: 'spotlight', count: 1, radius: 1.15, speed: 2.5, dwell: 0.75, life: 10 }), effects: [damage('emotional', 0.6, 'smarts')],
      },
      returns: {
        name: 'The Returns Trolley', shape: summon([['loose_page', 'loose_page'], ['footnote', 'loose_page']], 3, 2), windup: 1.2, recovery: 0.6, cooldown: 30,
      },
      // The bell is slow. Hurt her enough and it does not ring; roll as it does, and it is only a bell.
      closing_time: {
        name: 'Closing Time', shape: around(18), phase: 2, windup: 4.5, recovery: 1, cooldown: 36, to: 24, force: 9, breakable: { share: 0.035, stun: 3 },
        hint: 'Hit her to stop the bell, or roll as it rings',
        effects: [damage('emotional', 1.7, 'smarts')],
      },
    },
  },
};
