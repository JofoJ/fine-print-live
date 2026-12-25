// Floor 10, Undertow: its monsters as monsters.js describes them. The sea has moved into a temple
// town, and the town has gone on with its services. What is here either took holy orders with the
// water up to its knees, or came in with it and was taken for part of the furniture. The Diving
// Oracle says what comes next. The High Tide is what comes next. What a floor's other monsters
// have from the main game is in UNDERTOW_RECORDS.
//
// Several of them Soak, and the Bell Rope's shock hits the Soaked harder: which of them to
// fight, and on what floor, is the question of every room here.

import {
  aid, arc, around, bolt, charge, circle, hazard, lattice, line, loop, ring, sweep, wave,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const status = (id, seconds) => ({ kind: 'status', id, seconds });
const slow = (seconds) => ({ kind: 'slow', seconds });
const mend = (power) => ({ kind: 'heal', power, stat: 'smarts', seconds: 0 });

export const UNDERTOW_RECORDS = monsterRecords({
  damp_acolyte: {
    name: 'The Damp Acolyte', level: 36, hp: 240, stats: [25, 13, 15, 27, 15], xp: 94, gold: [70, 94], weak: ['shock'], resist: ['blunt'],
    text: 'Has not missed a service since the water came in. Has not been dry for one either.',
  },
  rehoused_hermit: {
    name: 'The Hermit, Rehoused', level: 37, hp: 300, stats: [28, 9, 27, 7, 8], xp: 101, gold: [76, 102], weak: ['blunt'], resist: ['sharp', 'fire'],
    text: 'A crab in a font. It took holy orders for the accommodation.',
  },
  votive_angler: {
    name: 'The Votive Angler', level: 37, hp: 215, stats: [25, 17, 14, 28, 13], xp: 98, gold: [72, 98], weak: ['fire'], resist: ['toxic'],
    text: 'It holds a candle for somebody. It is not particular about whom.',
  },
  live_bell_rope: {
    name: 'The Bell Rope, Live', level: 38, hp: 220, stats: [18, 20, 13, 29, 9], xp: 101, gold: [74, 100], weak: ['toxic'], resist: ['shock'],
    text: 'An eel that rings. The parish asked for a working bell rope and did not say what kind of working.',
  },
  limpet_choir: {
    name: 'The Limpet Choir', level: 36, hp: 200, stats: [26, 8, 20, 22, 18], xp: 78, gold: [58, 80], weak: ['fire'], resist: ['blunt'],
    text: 'Four parts, and nobody has ever moved them. Critics have tried.',
  },
  rose_window: {
    name: 'The Rose Window', level: 37, hp: 210, stats: [12, 14, 9, 28, 20], xp: 96, gold: [72, 96], weak: ['blunt'], resist: ['fire', 'emotional'],
    text: 'A jelly of stained glass. Donated by a family that would like it back, but not enough to come and get it.',
  },
  barnacled_pew: {
    name: 'The Pew, Barnacled', level: 38, hp: 320, stats: [29, 7, 26, 6, 7], xp: 104, gold: [80, 106], weak: ['sharp'], resist: ['toxic'],
    text: 'Seats eight. It has stopped waiting for them to sit down.',
  },
  diving_oracle: {
    name: 'The Diving Oracle', level: 40, hp: 1040, stats: [28, 14, 24, 29, 16], xp: 730, gold: [540, 670], weak: ['sharp'], resist: ['emotional'],
    text: 'Foresaw the flood and bought a bell. Told nobody, and has been insufferable about it since.',
  },
  the_high_tide: {
    name: 'The High Tide', level: 43, hp: 1290, stats: [30, 18, 25, 30, 21], xp: 2150, gold: [1340, 1650], weak: ['shock'], resist: ['emotional'],
    text: 'Comes in twice a day, and has not once been asked. She is early, if anything.',
  },
});

export const UNDERTOW_KINDS = {
  // Whoever it has sprinkled is Soaked before the bell rings.
  damp_acolyte: {
    radius: 0.38, speed: 2.4, rest: 1.3, potionChance: 0.24,
    moves: {
      crook_and_staff: { name: 'By Crook', shape: arc(2.5, 0.9), windup: 0.65, recovery: 0.75, to: 2.2, effects: [damage('blunt', 0.95, 'brawn')] },
      lightly_sprinkled: {
        name: 'Lightly Sprinkled', shape: bolt(6.5, 9, 0.24, 0.6, { angles: [-0.24, 0, 0.24] }), windup: 0.7, recovery: 0.7, cooldown: 5, from: 2.2, to: 8,
        effects: [damage('emotional', 0.6, 'smarts'), status('soaked', 6)],
      },
      damp_blessing: { name: 'A Damp Blessing', shape: aid(9), windup: 1.2, recovery: 0.7, cooldown: 8, effects: [mend(0.5)] },
    },
  },
  // A crab goes sideways, and round you, and comes back to where it began.
  rehoused_hermit: {
    radius: 0.52, speed: 1.9, rest: 1.3, scale: 1.12, armoured: true, folds: { near: 3, seconds: 12, opens: 'room_at_the_font' }, potionChance: 0.3,
    moves: {
      room_at_the_font: { name: 'No Room at the Font', shape: around(2.3), windup: 0.75, recovery: 0.95, cooldown: 2, to: 2, force: 7, effects: [damage('sharp', 1, 'brawn')] },
      the_good_claw: { name: 'The Good Claw', shape: line(4.8, 1.2), windup: 0.8, recovery: 0.9, cooldown: 2.5, from: 1.6, to: 4.4, effects: [damage('sharp', 1.05, 'brawn')] },
      sideways: {
        name: 'Goes About It Sideways', shape: loop(2.2, 3.6, 1.2, 8.5), windup: 0.85, recovery: 1.1, cooldown: 9, from: 2.6, to: 6.5, force: 6,
        effects: [damage('blunt', 0.95, 'brawn')],
      },
    },
  },
  // The candle is lovely. What is holding it is behind it.
  votive_angler: {
    radius: 0.46, speed: 2, keep: 6.5, rest: 1.5, potionChance: 0.24,
    moves: {
      candle_on_a_line: {
        name: 'Light a Candle', shape: line(9.5, 0.95), windup: 0.85, recovery: 0.2, cooldown: 7, from: 3, to: 9, force: -15,
        effects: [damage('emotional', 0.4, 'smarts')], then: { move: 'who_it_was_for' },
      },
      who_it_was_for: { name: 'Who It Was For', shape: arc(2.8, 0.9), windup: 0.7, recovery: 1.1, cooldown: 2, to: 2.4, effects: [damage('sharp', 1.15, 'brawn')] },
      small_flame: {
        name: 'A Small Flame', shape: bolt(4.8, 11, 0.24, 0.6, { turn: 1.1 }), windup: 0.7, recovery: 0.6, from: 2, to: 10,
        effects: [damage('fire', 0.75, 'smarts'), status('burning', 3)],
      },
    },
  },
  // Cut the rope, and it does not ring.
  live_bell_rope: {
    radius: 0.36, speed: 2.1, keep: 5, rest: 1.5, hush: { type: 'sharp', seconds: 2.5 }, potionChance: 0.24,
    moves: {
      rung_once: { name: 'Rung Once', shape: line(9, 1.05), windup: 0.8, recovery: 0.7, cooldown: 2, to: 8.5, effects: [damage('shock', 0.95, 'smarts')] },
      full_peal: {
        name: 'The Full Peal', shape: sweep(7.5, 0.8, 1.15, 2.6, { angles: [0, Math.PI] }), windup: 0.95, recovery: 1, cooldown: 7, to: 7,
        effects: [damage('shock', 0.85, 'smarts')],
      },
    },
  },
  // One begins, and the rest come in after it. The gaps between the notes are the way out.
  limpet_choir: {
    radius: 0.3, speed: 2.3, rest: 1.8, chorus: 0.45, potionChance: 0.12,
    moves: {
      hold_the_note: { name: 'Hold the Note', shape: around(2.1), windup: 0.7, recovery: 0.8, cooldown: 1.5, to: 1.8, force: 4, effects: [damage('emotional', 0.7, 'smarts')] },
      in_the_round: { name: 'Sung in the Round', shape: wave(5.2, 4.6, 0.6), windup: 0.8, recovery: 0.9, cooldown: 8, from: 1.4, to: 5, effects: [damage('emotional', 0.6, 'smarts')] },
    },
  },
  // It lets the light in, and then it lets it out.
  rose_window: {
    radius: 0.44, speed: 1.6, keep: 5.5, rest: 1.6, scale: 1.1, bursts: { move: 'pool_of_light', radius: 2, delay: 0.9, duration: 4 }, potionChance: 0.24,
    moves: {
      coloured_panes: {
        name: 'Five Colored Panes', shape: bolt(4.4, 10, 0.26, 0.55, { angles: [-0.6, -0.3, 0, 0.3, 0.6] }), windup: 0.8, recovery: 0.7, cooldown: 1.5, to: 9,
        effects: [damage('sharp', 0.8, 'smarts')],
      },
      pool_of_light: {
        name: 'A Pool of Light', shape: circle(9, 1.4, { delay: 0.85, duration: 3.5, tick: 1 }), windup: 0.5, recovery: 0.6, cooldown: 6, from: 2, to: 9,
        effects: [damage('fire', 0.42, 'smarts')],
      },
    },
  },
  barnacled_pew: {
    radius: 0.6, speed: 1.8, rest: 1.3, scale: 1.2, poise: true, potionChance: 0.35,
    moves: {
      move_along: {
        name: 'Move Along, Please', shape: charge(8, 2.1, 10, { wallStun: 2.2 }), windup: 0.95, recovery: 1.1, cooldown: 4, from: 2.4, to: 8, force: 9,
        effects: [damage('blunt', 1.05, 'brawn')],
      },
      all_rise: { name: 'All Rise', shape: around(2.5), windup: 0.85, recovery: 1.1, cooldown: 2, to: 2.2, force: 10, effects: [damage('blunt', 1.1, 'brawn')] },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  // It hits where you are going to be. Whoever changes their mind has the better of it.
  diving_oracle: {
    radius: 0.72, speed: 1.9, keep: 3, rest: 1.2, boss: true, scale: 1.6, color: 0xd8a848, enrage: 1.2,
    signature: 'as_foretold', opens: 'where_you_will_be', potionChance: 1,
    moves: {
      where_you_will_be: {
        name: 'Where You Will Be', shape: circle(11, 1.4, { delay: 0.85, marks: 3, spread: 2.1, gap: 0.35 }), leads: 0.9, windup: 0.55, recovery: 0.8, cooldown: 4, from: 2, to: 11,
        effects: [damage('emotional', 0.85, 'smarts')],
      },
      it_will_ring_twice: {
        name: 'It Will Ring Twice', shape: circle(10, 1.7, { delay: 0.85 }), echo: 1.9, windup: 0.6, recovery: 0.8, cooldown: 7, to: 10,
        effects: [damage('shock', 0.9, 'smarts'), slow(1.2)],
      },
      called_beforehand: {
        name: 'Called Beforehand', shape: lattice(6, 2.2, 1.08, { delay: 0.95, gap: 0.85, beats: 3 }), windup: 1, recovery: 2, cooldown: 16, to: 14,
        effects: [damage('emotional', 0.85, 'smarts')],
      },
      down_comes_the_bell: {
        name: 'Down Comes the Bell', shape: circle(9.5, 2.3), leaps: true, windup: 1.05, recovery: 1.1, cooldown: 8, from: 3.5, to: 9.5, force: 7,
        effects: [damage('blunt', 1.05, 'brawn')], then: { move: 'still_ringing', phase: 2 },
      },
      still_ringing: { name: 'Still Ringing', shape: wave(9.5, 6.2, 0.75), windup: 0.65, recovery: 0.9, cooldown: 8, to: 6, effects: [damage('blunt', 0.8, 'brawn')] },
      length_of_chain: {
        name: 'A Length of Chain', shape: sweep(7.5, 1, 1.1, 2.9, { angles: [0, Math.PI], reverses: true }), windup: 1.05, recovery: 1.1, cooldown: 12, to: 7.5, force: 6,
        effects: [damage('blunt', 0.9, 'brawn')],
      },
      brass_rim: { name: 'The Brass Rim', shape: arc(3.3, 1), windup: 0.7, recovery: 0.8, cooldown: 1.2, to: 3, force: 7, effects: [damage('blunt', 1.05, 'brawn')] },
      // All of it is drawn at once, and it is done in the order it was drawn. There is no second reading.
      as_foretold: {
        name: 'As Foretold', hint: 'It lands in the order it is drawn', phase: 2, shape: circle(11, 1.5, { delay: 1.7, marks: 9, spread: 3, gap: 0.42 }), windup: 1.2, recovery: 2.6, cooldown: 20, to: 14,
        effects: [damage('emotional', 1.05, 'smarts')],
      },
    },
  },
  // She is in, and then she is out. Who minds the door meanwhile is in `leaves`, in the order they come:
  // small, as whoever beats all of them has her back at once. A quarter of her Health is a visit: tide.js.
  the_high_tide: {
    radius: 0.9, speed: 2.1, rest: 1.1, boss: true, scale: 1.8, color: 0x3fc6b4, enrage: 1.2,
    ebbs: {
      low: 12, high: 22, most: 3, share: 0.25, leaves: [['limpet_choir', 'limpet_choir'], ['damp_acolyte', 'limpet_choir'], ['limpet_choir', 'limpet_choir', 'limpet_choir']],
    },
    signature: 'spring_tide', opens: 'pillars_of_water', potionChance: 1,
    moves: {
      // From one wall to the other, with a way through it. In the second half another comes behind it.
      the_next_wave: {
        name: 'The Next Wave', windup: 1.1, recovery: 0.6, cooldown: 19, to: 24, force: 7,
        shape: hazard('shelves', { looks: 'swell', count: 1, more: 1, radius: 0.6, speed: 3.6, gap: 2.2, life: 20 }),
        effects: [damage('blunt', 1, 'brawn'), status('soaked', 6)],
      },
      pillars_of_water: {
        name: 'Pillars of the Community', shape: circle(12, 1.35, { delay: 0.8, marks: 6, spread: 2.7, gap: 0.24 }), windup: 0.7, recovery: 0.9, cooldown: 6, from: 2, to: 12,
        effects: [damage('blunt', 0.85, 'smarts'), status('soaked', 6)],
      },
      // It pulls less hard than anybody walks, as long as they do walk.
      going_out_with_her: {
        name: 'Taken Out With Her', windup: 1, recovery: 0.4, cooldown: 24, to: 24, force: 9,
        shape: hazard('well', { looks: 'eddy', count: 1, radius: 1.6, speed: 0, pull: 2.2, life: 8 }),
        effects: [damage('blunt', 0.9, 'smarts')],
      },
      the_whole_shore: {
        name: 'The Whole Shore', shape: sweep(9.5, 1.3, 0.95, 3.4, { angles: [0, Math.PI], reverses: true }), windup: 1.15, recovery: 1.2, cooldown: 12, to: 9.5, force: 7,
        effects: [damage('blunt', 1, 'brawn')],
      },
      shoulder_of_water: {
        name: 'A Shoulder of Water', shape: arc(3.9, 0.95), windup: 0.75, recovery: 0.85, cooldown: 1.5, to: 3.6, force: 9,
        effects: [damage('blunt', 1.1, 'brawn')], then: { move: 'and_the_backwash', phase: 2 },
      },
      and_the_backwash: { name: 'And the Backwash', shape: line(8, 2), windup: 0.7, recovery: 0.9, cooldown: 7, from: 1, to: 7.5, force: -9, effects: [damage('blunt', 0.8, 'brawn')] },
      // It comes in further than it ever has, and has to go back out again. The one dry place then is beside her.
      spring_tide: {
        name: 'Spring Tide', hint: 'Roll through it, then stand close to her', phase: 2, shape: wave(15, 6, 0.85, { pause: { at: 3.4, seconds: 0.6 } }), windup: 1.4, recovery: 0.9, cooldown: 26, to: 20, force: 7,
        effects: [damage('blunt', 1, 'smarts'), status('soaked', 6)], then: { move: 'back_out_again' },
      },
      back_out_again: {
        name: 'And Back Out Again', hint: 'Stand close to her', shape: ring(3.6, 20), windup: 2.4, recovery: 1.5, to: 0, force: 9,
        effects: [damage('blunt', 1.35, 'smarts')],
      },
    },
  },
};
