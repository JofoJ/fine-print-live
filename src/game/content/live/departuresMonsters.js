// Floor 5, Departures: its monsters as monsters.js describes them. It is a starport where every
// ship has been delayed since it opened, so what is here has been waiting, or is why. None of
// them is in the main game; what a floor's other monsters have from there is in DEPARTURES_RECORDS.

import {
  arc, around, bolt, charge, circle, cone, hazard, lattice, line, ring, summon, sweep, wave,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const status = (id, seconds) => ({ kind: 'status', id, seconds });
const slow = (seconds) => ({ kind: 'slow', seconds });

export const DEPARTURES_RECORDS = monsterRecords({
  carry_on: {
    name: 'The Carry-On', level: 19, hp: 190, stats: [15, 13, 10, 4, 3], xp: 46, gold: [28, 42], weak: ['fire'], resist: ['blunt'],
    text: 'It fits in the overhead locker. The previous owner fits in it.',
  },
  scanner_drone: {
    name: 'Scanner Drone', level: 19, hp: 170, stats: [7, 13, 8, 16, 2], xp: 50, gold: [30, 44], weak: ['blunt'], resist: ['toxic'],
    text: 'It has looked through everything you own and formed an opinion.',
  },
  unattended_bag: {
    name: 'The Unattended Bag', level: 18, hp: 105, stats: [15, 6, 6, 8, 1], xp: 40, gold: [18, 30], weak: ['sharp'], resist: ['emotional'],
    text: 'Nobody packed it. Somebody has asked it to hold something for them.',
  },
  gate_agent: {
    name: 'The Gate Agent', level: 20, hp: 210, stats: [9, 11, 10, 16, 12], xp: 58, gold: [34, 48], weak: ['shock'], resist: ['emotional'],
    text: 'An android with one smile. It is sorry for the inconvenience in forty languages.',
  },
  grey_tourist: {
    name: 'The Grey Tourist', level: 19, hp: 185, stats: [8, 14, 8, 15, 7], xp: 50, gold: [30, 44], weak: ['fire'], resist: ['shock'],
    text: 'Eleven light years, for the local color. It would like you in the picture.',
  },
  jet_lag: {
    name: 'Jet Lag', level: 20, hp: 175, stats: [6, 12, 7, 17, 9], xp: 52, gold: [30, 44], weak: ['emotional'], resist: ['blunt', 'sharp'],
    text: 'What is left of a passenger who crossed nine time zones and was only met in eight.',
  },
  cargo_loader: {
    name: 'The Cargo Loader', level: 20, hp: 290, stats: [18, 6, 17, 5, 2], xp: 62, gold: [36, 52], weak: ['toxic'], resist: ['blunt'],
    text: 'Two arms, one magnet, and a sticker that says THIS WAY UP. It has never been the right way up.',
  },
  customs_officer: {
    name: 'The Customs Officer', level: 22, hp: 720, stats: [17, 13, 15, 14, 8], xp: 380, gold: [280, 370], weak: ['sharp'], resist: ['toxic'],
    text: 'Six arms, six stamps, and one form, which you have filled in wrong.',
  },
  autopilot: {
    name: 'The Autopilot', level: 24, hp: 860, stats: [16, 14, 15, 18, 6], xp: 720, gold: [480, 600], weak: ['blunt'], resist: ['shock'],
    text: 'It has been in charge of every flight since the pilots were delayed. It has landed all of them here.',
  },
});

export const DEPARTURES_KINDS = {
  carry_on: {
    radius: 0.42, speed: 3, rest: 1.2, folds: { near: 2.8, seconds: 11, opens: 'overhead_locker' }, potionChance: 0.18,
    moves: {
      snap_open: { name: 'Snap Open', shape: arc(2, 0.75), windup: 0.55, recovery: 0.6, to: 1.8, effects: [damage('sharp', 0.85, 'brawn'), status('bleeding', 3)] },
      overhead_locker: {
        name: 'Overhead Locker', shape: circle(5.5, 1.35), leaps: true, windup: 0.75, recovery: 0.8, cooldown: 4, from: 1.6, to: 5.5,
        effects: [damage('blunt', 0.95, 'brawn')],
      },
    },
  },
  scanner_drone: {
    radius: 0.38, speed: 2.4, keep: 5, rest: 1.4, hush: { type: 'blunt', seconds: 2.5 }, potionChance: 0.18,
    moves: {
      // Two beams, one each way: go round with them, or through.
      full_body_scan: {
        name: 'Full Body Scan', shape: sweep(8.5, 0.7, 1.15, 2.6, { angles: [0, Math.PI] }), windup: 0.9, recovery: 0.8, cooldown: 4, to: 8,
        effects: [damage('shock', 0.85, 'smarts')],
      },
      random_selection: {
        name: 'Random Selection', shape: circle(9, 1.1, { delay: 0.8, marks: 4, spread: 2.3, gap: 0.2 }), windup: 0.45, recovery: 0.5, to: 9,
        effects: [damage('shock', 0.65, 'smarts')],
      },
    },
  },
  unattended_bag: {
    radius: 0.44, speed: 1.75, rest: 0.4, potionChance: 0.1,
    // It goes off wherever it is stopped, and is no friend of whoever is standing there.
    bursts: { move: 'please_report', delay: 1.1 }, // Time to step away from it, for one who beat it at arm's length.
    moves: {
      please_report: {
        name: 'Please Report It', shape: around(2.9), hits: 'all', spent: true, windup: 1.5, recovery: 0.1, to: 1.9, force: 9,
        effects: [damage('fire', 1.4, 'brawn'), status('stunned', 0.9)],
      },
    },
  },
  gate_agent: {
    radius: 0.38, speed: 2.5, keep: 5.5, rest: 1.3, potionChance: 0.25,
    moves: {
      now_boarding: {
        name: 'Now Boarding', shape: around(10), hits: 'others', windup: 1.1, recovery: 0.5, cooldown: 11,
        effects: [{ kind: 'hasten', seconds: 6 }],
      },
      gate_change: {
        name: 'Gate Change', shape: bolt(7.5, 11, 0.2, 0.5, { angles: [-0.3, 0, 0.3] }), windup: 0.7, recovery: 0.5, to: 9,
        effects: [damage('emotional', 0.7, 'smarts')],
      },
      final_call: {
        name: 'Final Call', shape: line(11, 1.3), windup: 0.9, recovery: 0.6, cooldown: 6, from: 3, to: 10,
        effects: [damage('emotional', 0.95, 'smarts'), status('demoralized', 4)],
      },
    },
  },
  grey_tourist: {
    radius: 0.34, speed: 3, orbit: 4.2, rest: 1.5, potionChance: 0.18,
    moves: {
      say_cheese: {
        name: 'Say Cheese', shape: cone(6.5, 0.42), windup: 0.85, recovery: 0.9, cooldown: 5, to: 6,
        effects: [damage('shock', 0.45, 'smarts'), status('stunned', 1)],
      },
      souvenir: {
        name: 'Take a Souvenir', shape: line(8, 1), windup: 0.75, recovery: 0.5, cooldown: 6, from: 2.6, to: 7.5, force: -12,
        effects: [damage('emotional', 0.6, 'smarts')], then: { move: 'pocket_it' },
      },
      pocket_it: { name: 'Pocket It', shape: arc(2.1, 0.8), windup: 0.55, recovery: 0.7, cooldown: 2, to: 1.9, effects: [damage('blunt', 0.8, 'smarts')] },
    },
  },
  jet_lag: {
    radius: 0.36, speed: 2.1, keep: 5.5, rest: 1.5, potionChance: 0.2,
    moves: {
      // It lands where you were, and then again where you were, once you have come back.
      already_tomorrow: {
        name: 'Already Tomorrow', shape: circle(10, 1.5, { delay: 0.8 }), echo: 1.7, windup: 0.5, recovery: 0.6, to: 10,
        effects: [damage('emotional', 0.8, 'smarts'), slow(1.2)],
      },
      lost_hours: {
        name: 'Lost Hours', shape: circle(9, 1.05, { delay: 0.8, marks: 3, spread: 2, gap: 0.25 }), echo: 1.9, windup: 0.6, recovery: 0.7, cooldown: 7, from: 2, to: 9,
        effects: [damage('toxic', 0.6, 'smarts')],
      },
    },
  },
  cargo_loader: {
    radius: 0.62, speed: 1.8, rest: 1.3, scale: 1.25, poise: true, topples: { type: 'toxic', move: 'heavy_lifting', seconds: 2 }, potionChance: 0.35,
    moves: {
      heavy_lifting: {
        name: 'Heavy Lifting', shape: charge(7.5, 1.4, 9.5, { wallStun: 1.6 }), windup: 0.95, recovery: 1, cooldown: 4, from: 2.4, to: 7,
        effects: [damage('blunt', 1.05, 'brawn')], force: 9,
      },
      cargo_magnet: {
        name: 'Cargo Magnet', shape: cone(8, 0.5), windup: 0.9, recovery: 0.2, cooldown: 7, from: 3, to: 7.5, force: -15,
        effects: [damage('shock', 0.3, 'brawn')], then: { move: 'drop_it' },
      },
      drop_it: { name: 'Handle With Care', shape: around(2.7), windup: 0.95, recovery: 1.1, cooldown: 2, to: 2.3, effects: [damage('blunt', 1.15, 'brawn')] },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  customs_officer: {
    radius: 0.66, speed: 2.3, rest: 1, boss: true, scale: 1.55, color: 0x4fd0e8, enrage: 1.2,
    signature: 'all_six_arms', opens: 'anything_to_declare', potionChance: 1,
    moves: {
      anything_to_declare: {
        name: 'Anything to Declare?', shape: bolt(7, 11, 0.24, 0.5, { angles: [-0.5, -0.25, 0, 0.25, 0.5] }), windup: 0.75, recovery: 0.7, cooldown: 3, from: 2, to: 10,
        effects: [damage('emotional', 0.7, 'smarts')],
      },
      // One stamp for each arm, and each a little further round.
      in_triplicate: {
        name: 'In Triplicate, Twice', shape: circle(9, 1.25, { delay: 0.7, marks: 6, spread: 2.5, gap: 0.24 }), windup: 0.65, recovery: 0.8, cooldown: 5, to: 9,
        effects: [damage('blunt', 0.75, 'brawn')],
      },
      rubber_stamp: { name: 'Rubber Stamp', shape: arc(3.2, 1.05), windup: 0.65, recovery: 0.8, cooldown: 1.2, to: 2.9, force: 7, effects: [damage('blunt', 1, 'brawn')] },
      this_way_please: {
        name: 'Step This Way, Please', shape: line(9, 1.4), windup: 0.85, recovery: 0.2, cooldown: 9, from: 3, to: 8.5, force: -15,
        effects: [damage('emotional', 0.4, 'smarts')], then: { move: 'rubber_stamp' },
      },
      all_six_arms: {
        name: 'All Six Arms', phase: 2, shape: sweep(7, 0.85, 0.72, 3, { angles: Array.from({ length: 6 }, (_, i) => (i * Math.PI) / 3), reverses: true }),
        windup: 1.2, recovery: 1.3, cooldown: 14, to: 9, effects: [damage('sharp', 0.8, 'brawn')],
      },
    },
  },
  autopilot: {
    radius: 0.7, speed: 1.9, keep: 3.5, rest: 1.3, boss: true, scale: 1.6, color: 0x5fe0ff, enrage: 1.2,
    signature: 'brace_for_impact', opens: 'holding_pattern', potionChance: 1,
    moves: {
      // Ships that have been waiting to land, going round the pad.
      holding_pattern: {
        name: 'Holding Pattern', windup: 1.1, recovery: 0.6, cooldown: 24, to: 24, force: 6,
        shape: hazard('orbit', { looks: 'shuttle', count: 3, more: 1, orbit: 5.4, radius: 0.65, speed: 3.7, spin: 1, life: 15 }),
        effects: [damage('blunt', 0.95, 'brawn')],
      },
      runway_lights: {
        name: 'Runway Lights', shape: lattice(7, 2.1, 1.05, { delay: 0.8, gap: 0.8, beats: 4 }), windup: 0.9, recovery: 2.2, cooldown: 15, to: 14,
        effects: [damage('shock', 0.75, 'smarts')],
      },
      reverse_thrust: {
        name: 'Reverse Thrust', shape: cone(7.5, 0.5), windup: 0.85, recovery: 0.9, cooldown: 4, to: 7, force: 9,
        effects: [damage('fire', 0.85, 'smarts'), status('burning', 3)],
      },
      light_turbulence: {
        name: 'Light Turbulence', shape: wave(10, 6.5, 0.7), windup: 0.75, recovery: 0.8, cooldown: 7, to: 8,
        effects: [damage('blunt', 0.8, 'brawn')],
      },
      // It pulls less hard than anybody walks. Whoever stops to do something else is on their way to the middle.
      local_gravity_restored: {
        name: 'Gravity, Restored', windup: 1, recovery: 0.4, cooldown: 26, to: 24, force: 10,
        shape: hazard('well', { looks: 'well', count: 1, radius: 1.5, speed: 0, pull: 2, life: 9 }),
        effects: [damage('blunt', 0.9, 'smarts')],
      },
      ground_crew: {
        name: 'Ground Crew', shape: summon([['carry_on', 'carry_on'], ['scanner_drone', 'carry_on']], 3, 2), windup: 1.2, recovery: 0.6, cooldown: 32,
      },
      // The one safe place is beside it.
      brace_for_impact: {
        name: 'Brace for Impact', hint: 'Stand close to it', phase: 2, shape: ring(3.4, 26), windup: 3.2, recovery: 1.2, cooldown: 30, to: 26, force: 9,
        effects: [damage('fire', 1.6, 'smarts')],
      },
    },
  },
};
