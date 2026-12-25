// Floor 7, The Blocks: its monsters as monsters.js describes them. Three gangs hold two blocks
// each. The Void Warranties are fitted with parts nobody made for them, hit hard and short out.
// Exact Change are machines that take coins, slow and very tough. The Static Choir sing, from as
// far off as they can. The Stringer films all three and belongs to none. What a floor's other
// monsters have from the main game is in BLOCKS_RECORDS; who holds which block is in turf.js.

import {
  aid, arc, around, bolt, charge, circle, cone, hazard, lattice, line, loop, ring, summon, sweep, wave,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const status = (id, seconds) => ({ kind: 'status', id, seconds });
const slow = (seconds) => ({ kind: 'slow', seconds });
const mend = (power) => ({ kind: 'heal', power, stat: 'smarts', seconds: 0 });

export const BLOCKS_RECORDS = monsterRecords({
  // ---- The Void Warranties ---------------------------------------------------
  aftermarket: {
    name: 'The Aftermarket', level: 27, hp: 285, stats: [22, 9, 17, 6, 7], xp: 74, gold: [44, 62], weak: ['shock'], resist: ['blunt'],
    text: 'Four arms, three makers, and one of them is still in the box.',
  },
  tinkerer: {
    name: 'The Tinkerer', level: 27, hp: 170, stats: [8, 13, 9, 22, 9], xp: 70, gold: [44, 60], weak: ['shock'], resist: ['toxic'],
    text: 'Any repair lasts until he has turned the corner. He walks quickly.',
  },
  extended_warranty: {
    name: 'Extended Warranty', level: 29, hp: 360, stats: [23, 12, 18, 12, 10], xp: 170, gold: [130, 180], weak: ['shock'], resist: ['blunt'],
    text: 'Covers one death. The holder has asked us to stress the word one.',
  },
  factory_reset: {
    name: 'Factory Reset', level: 30, hp: 780, stats: [24, 11, 20, 18, 8], xp: 380, gold: [280, 360], weak: ['shock'], resist: ['blunt'],
    text: 'Everything he was born with has been replaced. He keeps the originals in a jar, and wins arguments with it.',
  },
  // ---- Exact Change ----------------------------------------------------------
  vendetta: {
    name: 'Vendetta', level: 28, hp: 330, stats: [23, 6, 20, 8, 5], xp: 78, gold: [50, 70], weak: ['blunt'], resist: ['sharp'],
    text: 'It took a coin in the spring and gave nothing. It has felt guilty ever since, and taken it out on others.',
  },
  expired_meter: {
    name: 'The Expired Meter', level: 27, hp: 215, stats: [14, 10, 14, 21, 6], xp: 72, gold: [48, 66], weak: ['blunt'], resist: ['emotional'],
    text: 'You are parked. It does not matter that you are standing up.',
  },
  keep_the_change: {
    name: 'Keep the Change', level: 29, hp: 470, stats: [23, 10, 20, 16, 8], xp: 170, gold: [150, 200], weak: ['blunt'], resist: ['fire'],
    text: 'Forty minutes at sixty degrees. Pockets are emptied for you.',
  },
  out_of_order: {
    name: 'Out of Order', level: 30, hp: 840, stats: [23, 10, 20, 20, 9], xp: 380, gold: [300, 380], weak: ['blunt'], resist: ['sharp'],
    text: 'The sign has been on it for eleven years. The sign is how it gets people to come closer.',
  },
  // ---- The Static Choir ------------------------------------------------------
  backup_singer: {
    name: 'The Backup Singer', level: 27, hp: 165, stats: [8, 15, 9, 21, 16], xp: 70, gold: [42, 58], weak: ['toxic'], resist: ['emotional'],
    text: 'Has never once been asked to go first. When one of them comes in, count.',
  },
  feedback: {
    name: 'Feedback', level: 28, hp: 270, stats: [12, 6, 17, 22, 8], xp: 76, gold: [46, 64], weak: ['sharp'], resist: ['emotional'],
    text: 'A stack of speakers that has heard itself, and disagrees. It is only plugged in at one end.',
  },
  opening_act: {
    name: 'The Opening Act', level: 29, hp: 380, stats: [12, 16, 14, 23, 18], xp: 170, gold: [130, 180], weak: ['toxic'], resist: ['emotional'],
    text: 'On before the band, for nineteen years, to people looking for the bar.',
  },
  headliner: {
    name: 'The Headliner', level: 30, hp: 730, stats: [13, 17, 16, 24, 21], xp: 380, gold: [280, 360], weak: ['toxic'], resist: ['emotional'],
    text: 'She does one song. It is the length of the evening, and there is an encore.',
  },
  // ---- Nobody's --------------------------------------------------------------
  stringer: {
    name: 'The Stringer', level: 26, hp: 135, stats: [16, 20, 9, 17, 9], xp: 60, gold: [38, 54], weak: ['blunt'], resist: ['shock'],
    text: 'Sells the footage to all three gangs, and to a woman who collects them.',
  },
  kingpin: {
    name: 'The Kingpin', level: 32, hp: 840, stats: [23, 16, 19, 23, 24], xp: 1100, gold: [720, 900], weak: ['shock'], resist: ['emotional'],
    text: 'His face is on every screen in the city. He has not been seen to blink on any of them.',
  },
});

export const BLOCKS_KINDS = {
  aftermarket: {
    radius: 0.52, speed: 2.4, rest: 1.2, scale: 1.1, poise: true, topples: { type: 'shock', move: 'over_spec', seconds: 2.2 }, potionChance: 0.25,
    moves: {
      spare_arm: { name: 'Spare Arm', shape: arc(2.7, 0.95), windup: 0.65, recovery: 0.75, to: 2.4, effects: [damage('blunt', 0.9, 'brawn')] },
      // More than any of it was built for: it stands and vents for a long while after.
      over_spec: {
        name: 'Over Spec', shape: line(5.4, 1.7), windup: 0.95, recovery: 1.9, cooldown: 5, from: 1.2, to: 5, force: 8,
        effects: [damage('blunt', 1.2, 'brawn')],
      },
    },
  },
  tinkerer: {
    radius: 0.36, speed: 2.3, keep: 6.5, behind: true, rest: 1.5, hush: { type: 'shock', seconds: 3 }, potionChance: 0.25,
    moves: {
      field_repair: { name: 'Field Repair', shape: aid(9), windup: 1.2, recovery: 0.6, cooldown: 7, effects: [mend(0.65)] },
      hot_solder: {
        name: 'Hot Solder', shape: bolt(7, 10, 0.2, 0.5), windup: 0.65, recovery: 0.5, to: 9,
        effects: [damage('fire', 0.7, 'smarts'), status('burning', 3)],
      },
    },
  },
  extended_warranty: {
    radius: 0.52, speed: 2.3, rest: 1.1, scale: 1.25, poise: true, rises: { seconds: 2.8, share: 0.55 }, potionChance: 1,
    moves: {
      covered_parts: { name: 'All Covered Parts', shape: arc(3, 1), windup: 0.75, recovery: 0.9, to: 2.7, force: 6, effects: [damage('blunt', 0.85, 'brawn')] },
      existing_damage: {
        name: 'Pre-Existing Damage', shape: charge(7.5, 1.3, 10.5, { wallStun: 1.8 }), windup: 0.9, recovery: 0.9, cooldown: 5, from: 2.6, to: 7.5, force: 8,
        effects: [damage('blunt', 1.05, 'brawn')],
      },
      small_parts: {
        name: 'Small Parts', shape: bolt(8, 10, 0.22, 0.5, { angles: [-0.32, 0, 0.32] }), windup: 0.7, recovery: 0.6, cooldown: 4, from: 3, to: 9,
        effects: [damage('shock', 0.65, 'smarts')],
      },
    },
  },

  vendetta: {
    radius: 0.58, speed: 1.3, rest: 1.3, scale: 1.1, poise: true, topples: { type: 'blunt', move: 'tipping_point', seconds: 2.4 }, potionChance: 0.35,
    moves: {
      selection_c4: {
        name: 'Selection C4', shape: circle(9, 1.1, { delay: 0.75, marks: 3, spread: 2, gap: 0.3, lobbed: true }), windup: 0.6, recovery: 0.7, cooldown: 3, from: 2.2, to: 9,
        effects: [damage('blunt', 0.7, 'brawn')],
      },
      // It goes over on its face, and takes its time getting up.
      tipping_point: {
        name: 'Tipping Point', shape: line(3.2, 1.8), windup: 1, recovery: 2, cooldown: 2, to: 2.9, force: 7,
        effects: [damage('blunt', 1.3, 'brawn')],
      },
    },
  },
  // It never moves. What it does lands everywhere but beside it.
  expired_meter: {
    radius: 0.34, speed: 0, rest: 2.1, poise: true, potionChance: 0.25,
    moves: {
      time_is_up: {
        name: 'Time Is Up', shape: ring(2.1, 6.8), windup: 1.15, recovery: 0.9, cooldown: 4, to: 7, effects: [damage('shock', 1, 'smarts')],
      },
      wheel_clamp: {
        name: 'Wheel Clamp', shape: circle(13, 1.25, { delay: 0.8 }), windup: 0.5, recovery: 0.6, from: 2.4, to: 13,
        effects: [damage('blunt', 0.4, 'smarts'), slow(1.4)],
      },
    },
  },
  keep_the_change: {
    radius: 0.62, speed: 1.7, rest: 1.2, scale: 1.25, poise: true, spills: { radius: 2.2, duration: 9 }, potionChance: 1,
    moves: {
      spin_cycle: {
        name: 'Spin Cycle', shape: loop(2.2, 3.6, 1.3, 8.5), windup: 0.9, recovery: 1.1, cooldown: 7, from: 2.4, to: 6.5, force: 7,
        effects: [damage('blunt', 1, 'brawn')],
      },
      heavy_rinse: {
        name: 'Heavy Rinse', shape: cone(6.5, 0.45), windup: 0.85, recovery: 0.7, cooldown: 4, to: 6, force: 6,
        effects: [damage('blunt', 0.7, 'brawn'), status('soaked', 6)],
      },
      loose_change: {
        name: 'Loose Change', shape: circle(9, 1, { delay: 0.75, marks: 4, spread: 2.2, gap: 0.22, lobbed: true }), windup: 0.6, recovery: 0.7, cooldown: 3, from: 2, to: 9,
        effects: [damage('blunt', 0.7, 'brawn')],
      },
    },
  },

  backup_singer: {
    radius: 0.34, speed: 2.5, keep: 6, rest: 1.7, chorus: 0.35, potionChance: 0.16,
    moves: {
      ooh: { name: 'Ooh', shape: bolt(6.5, 10, 0.22, 0.5), windup: 0.65, recovery: 0.5, to: 9, effects: [damage('emotional', 0.65, 'smarts')] },
      aah: {
        name: 'Aah', shape: circle(10, 1.2, { delay: 0.8 }), windup: 0.5, recovery: 0.6, cooldown: 5, to: 10,
        effects: [damage('emotional', 0.6, 'smarts'), status('demoralized', 4)],
      },
    },
  },
  // Cut the cable, and it has nothing to say.
  feedback: {
    radius: 0.55, speed: 0.9, keep: 4.5, rest: 1.4, scale: 1.1, poise: true, hush: { type: 'sharp', seconds: 3 }, potionChance: 0.3,
    moves: {
      the_squeal: { name: 'The Squeal', shape: cone(7, 0.5), windup: 0.9, recovery: 0.8, to: 6.5, effects: [damage('emotional', 0.95, 'smarts')] },
      again_louder: {
        name: 'Again, Louder', shape: circle(10, 1.6, { delay: 0.8 }), echo: 1.7, windup: 0.6, recovery: 0.8, cooldown: 6, to: 10,
        effects: [damage('blunt', 0.75, 'smarts')],
      },
    },
  },
  opening_act: {
    radius: 0.42, speed: 2.5, keep: 4, rest: 1.2, scale: 1.2, poise: true, potionChance: 1,
    moves: {
      warm_up: {
        name: 'Warming Up the Room', shape: wave(8, 6, 0.75, { pause: { at: 2.8, seconds: 0.55 } }), windup: 0.8, recovery: 0.8, cooldown: 5, to: 6.5,
        effects: [damage('emotional', 0.85, 'smarts')],
      },
      mic_drop: {
        name: 'Mic Drop', shape: circle(9, 1.55, { delay: 0.75, lobbed: true }), windup: 0.55, recovery: 0.7, to: 9,
        effects: [damage('blunt', 0.95, 'smarts')],
      },
      one_more_song: { name: 'One More Song', shape: summon([['backup_singer']], 2, 1), windup: 1.1, recovery: 0.5, cooldown: 14 },
    },
  },

  stringer: {
    radius: 0.32, speed: 3.4, orbit: 5, rest: 1.6, potionChance: 0.14,
    moves: {
      // Whoever is in the picture is easier to hurt.
      red_eye: {
        name: 'Red-Eye Reduction', shape: cone(5.4, 0.45), windup: 0.75, recovery: 0.6, cooldown: 4, to: 5.2,
        effects: [damage('shock', 0.45, 'smarts'), status('flagged', 5)],
      },
      exclusive: {
        name: 'Exclusive', shape: charge(6.5, 0.9, 11), windup: 0.65, recovery: 0.8, cooldown: 2, from: 2, to: 6.5, effects: [damage('blunt', 0.75, 'brawn')],
      },
    },
  },

  // ---- Leaders ---------------------------------------------------------------
  factory_reset: {
    radius: 0.78, speed: 2.1, rest: 1.5, boss: true, scale: 1.6, color: 0xff7a3a, enrage: 1.2,
    signature: 'restore_defaults', opens: 'recall_notice', topples: { type: 'shock', move: 'assembly_line', seconds: 1.6 }, potionChance: 1,
    moves: {
      recall_notice: {
        name: 'Recall Notice', shape: bolt(8, 12, 0.28, 0.6, { angles: [-0.5, -0.25, 0, 0.25, 0.5] }), windup: 0.85, recovery: 0.8, cooldown: 4, from: 2, to: 11,
        effects: [damage('blunt', 0.75, 'brawn')],
      },
      both_left_arms: { name: 'Both Left Arms', shape: arc(3.5, 1.05), windup: 0.75, recovery: 0.2, cooldown: 3, to: 3.2, force: 6, effects: [damage('blunt', 0.6, 'brawn')], then: { move: 'and_the_right' } },
      and_the_right: { name: 'And the Right', shape: around(3.1), windup: 0.75, recovery: 1.3, to: 0, force: 9, effects: [damage('blunt', 0.7, 'brawn')] },
      assembly_line: {
        name: 'Assembly Line', shape: line(11, 1.3, { angles: [-0.55, 0, 0.55], through: true }), windup: 1, recovery: 1.6, cooldown: 7, from: 2.5, to: 10,
        effects: [damage('shock', 1, 'smarts')],
      },
      drop_test: {
        name: 'Drop Test', shape: circle(9, 2.2), leaps: true, windup: 1.05, recovery: 1, cooldown: 8, from: 3.5, to: 9, force: 7,
        effects: [damage('blunt', 1.05, 'brawn')],
      },
      // He holds the button in for five seconds. Hurt him enough and he lets go of it.
      restore_defaults: {
        name: 'Restore Defaults', hint: 'Hit him until he lets go of the button', shape: around(1.4), hits: 'self', phase: 2, windup: 5, recovery: 0.6, cooldown: 32, breakable: { share: 0.03, stun: 3 },
        effects: [mend(1.7)],
      },
    },
  },
  out_of_order: {
    radius: 0.82, speed: 1.6, rest: 1.2, boss: true, scale: 1.65, color: 0xffd23a, enrage: 1.2,
    signature: 'attract_mode', opens: 'insert_coin', potionChance: 1,
    moves: {
      insert_coin: {
        name: 'Insert Coin', shape: circle(11, 1.35, { delay: 0.75, marks: 4, spread: 2.4, gap: 0.28, lobbed: true }), windup: 0.7, recovery: 0.8, cooldown: 4, from: 2, to: 11,
        effects: [damage('blunt', 0.8, 'brawn')],
      },
      // Nobody has ever won anything from it. It has won several people.
      the_claw: {
        name: 'The Claw', shape: line(10, 1.4), windup: 0.9, recovery: 0.2, cooldown: 8, from: 3.5, to: 9.5, force: -16,
        effects: [damage('blunt', 0.4, 'brawn')], then: { move: 'tilt' },
      },
      tilt: { name: 'Tilt', shape: around(3.3), windup: 0.9, recovery: 1.1, cooldown: 2, to: 2.9, force: 9, effects: [damage('blunt', 1.15, 'brawn')] },
      high_score: {
        name: 'New High Score', shape: lattice(5, 2.2, 1.08, { delay: 0.85, gap: 0.8, beats: 3 }), windup: 0.9, recovery: 1.8, cooldown: 12, to: 14,
        effects: [damage('shock', 0.85, 'smarts')],
      },
      attract_mode: {
        name: 'Attract Mode', phase: 2, shape: sweep(9, 0.95, 0.85, 4.2, { angles: [0, Math.PI / 2, Math.PI, -Math.PI / 2], reverses: true }), windup: 1.2, recovery: 1.3, cooldown: 16, to: 11,
        effects: [damage('shock', 0.9, 'smarts')],
      },
    },
  },
  headliner: {
    radius: 0.55, speed: 2.5, keep: 4, rest: 1.2, boss: true, scale: 1.55, color: 0xff5ad0, enrage: 1.2,
    signature: 'the_encore', opens: 'first_number', potionChance: 1,
    moves: {
      first_number: {
        name: 'The First Number', shape: wave(10, 6.2, 0.75, { pause: { at: 3.2, seconds: 0.6 } }), windup: 0.85, recovery: 0.8, cooldown: 6, to: 8,
        effects: [damage('emotional', 0.85, 'smarts')],
      },
      high_note: { name: 'The High Note', shape: line(14, 1.2), windup: 0.9, recovery: 0.8, cooldown: 3, to: 13, effects: [damage('emotional', 1.05, 'smarts')] },
      crowd_work: {
        name: 'Crowd Work', shape: circle(11, 1.25, { delay: 0.75, marks: 3, spread: 2.1, gap: 0.3 }), leads: 0.8, windup: 0.55, recovery: 0.7, cooldown: 5, from: 2, to: 11,
        effects: [damage('emotional', 0.75, 'smarts'), status('demoralized', 4)],
      },
      off_the_stage: { name: 'Off the Stage', shape: arc(3, 1), windup: 0.6, recovery: 0.8, cooldown: 2, to: 2.7, force: 11, effects: [damage('blunt', 0.9, 'smarts')] },
      the_backing: { name: 'The Backing Vocals', shape: summon([['backup_singer', 'backup_singer']], 2, 1), windup: 1.2, recovery: 0.6, cooldown: 26 },
      follow_spot: {
        name: 'Follow Spot', phase: 2, windup: 0.8, recovery: 0.4, cooldown: 18, to: 20,
        shape: hazard('hunt', { looks: 'spotlight', count: 1, radius: 1.15, speed: 2.6, dwell: 0.75, life: 10 }), effects: [damage('emotional', 0.6, 'smarts')],
      },
      // All of it again, where it was the first time.
      the_encore: {
        name: 'The Encore', phase: 2, shape: circle(12, 1.5, { delay: 0.85, marks: 5, spread: 2.7, gap: 0.3 }), echo: 2.4, windup: 1, recovery: 1.4, cooldown: 14, to: 12,
        effects: [damage('emotional', 0.85, 'smarts')],
      },
    },
  },

  // ---- The boss --------------------------------------------------------------
  kingpin: {
    radius: 0.72, speed: 2.3, rest: 1.3, boss: true, scale: 1.7, color: 0xffc23a, enrage: 1.2,
    signature: 'protection_money', opens: 'opening_offer', potionChance: 1,
    moves: {
      opening_offer: {
        name: 'An Opening Offer', shape: circle(12, 1.3, { delay: 0.8, marks: 5, spread: 2.6, gap: 0.24, lobbed: true }), windup: 0.75, recovery: 0.9, cooldown: 6, from: 2, to: 12,
        effects: [damage('blunt', 0.8, 'brawn')],
      },
      the_cane: { name: 'The Cane', shape: arc(3.6, 0.95), windup: 0.7, recovery: 0.8, cooldown: 2, to: 3.3, force: 7, effects: [damage('blunt', 0.95, 'brawn')] },
      shake_on_it: {
        name: 'Shake on It', shape: line(10, 1.4), windup: 0.85, recovery: 0.2, cooldown: 9, from: 4, to: 9.5, force: -16,
        effects: [damage('emotional', 0.4, 'smarts')], then: { move: 'firm_grip' },
      },
      firm_grip: { name: 'A Firm Grip', shape: around(3), windup: 1, recovery: 1.1, cooldown: 4, to: 2.6, force: 9, effects: [damage('blunt', 0.9, 'brawn')] },
      going_down: {
        name: 'Going Down', shape: circle(10, 2.4), leaps: true, windup: 1.05, recovery: 1, cooldown: 9, from: 3.5, to: 10, force: 7,
        effects: [damage('blunt', 1.05, 'brawn')], then: { move: 'floor_below', phase: 2 },
      },
      floor_below: { name: 'The Floor Below', shape: wave(10, 6.3, 0.75), windup: 0.65, recovery: 0.9, cooldown: 8, to: 6, effects: [damage('blunt', 0.7, 'brawn')] },
      // Every light on the roof, looking for one person.
      searchlights: {
        name: 'Searchlights', shape: sweep(12, 1.1, 0.7, 3.6, { angles: [0, (Math.PI * 2) / 3, (-Math.PI * 2) / 3] }), windup: 1.1, recovery: 1, cooldown: 14, to: 11,
        effects: [damage('shock', 0.9, 'smarts')],
      },
      city_planning: {
        name: 'City Planning', phase: 2, shape: lattice(7, 2.3, 1.12, { delay: 0.85, gap: 0.8, beats: 4 }), windup: 1.1, recovery: 2.2, cooldown: 22, to: 18,
        effects: [damage('shock', 0.85, 'smarts')],
      },
      // Each one that lands takes a share of the gold on you, and he is the better for it. What is in the bank is not on you.
      protection_money: {
        name: 'Protection Money', phase: 2, shape: circle(12, 1.45, { delay: 0.85, marks: 4, spread: 2.4, gap: 0.4 }), windup: 0.9, recovery: 1.1, cooldown: 12, to: 12,
        effects: [damage('emotional', 0.8, 'smarts'), { kind: 'levy', share: 0.15, least: 25, mends: 0.03 }],
      },
      friends_in_low_places: {
        name: 'Friends in Low Places', shape: summon([['stringer'], ['stringer', 'stringer']], 2, 1), windup: 1.2, recovery: 0.6, cooldown: 32,
      },
    },
  },
};
