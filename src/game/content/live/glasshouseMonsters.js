// Floor 13, The Glasshouse: its monsters as monsters.js describes them. The garden of a starship did very
// well while everybody slept, and its gardeners are still at it. They are kind to anything with leaves, and
// they have whoever comes down as a pest. A plant is `plant`: it mends in the growth, and the Can waters it.
// Each has one thing to learn:
//
//   the Climber                  takes hold down a line, and reels in whoever was standing in a good place
//   the Bulb, Delayed            is under the ring before it is over it
//   the Snapdragon, Full Size    breathes fire, and what it breathes over is clear of growth for a while
//   the Nodding Poppy            is no trouble at all, for two seconds
//   the Pruner                   has two blades and then a rest
//   the Watering Can, Heavy      waters the others, unless it is hit hard while it pours
//   the Dimmer                   turns its back on everybody to put a lamp out, and minds what is said to it
//
// The Head Gardener has all of them to look after. The Perennial is beaten once for each bed that is dark:
// src/game/perennial.js. What `dims` and `digs` is in src/game/gardeners.js.

import {
  aid, arc, around, bolt, charge, circle, cone, dim, hazard, line, ring, summon, sweep,
} from './moveShapes.js';
import { monsterRecords } from './monsterRecords.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const slow = (seconds) => ({ kind: 'slow', seconds });
const status = (id, seconds) => ({ kind: 'status', id, seconds });

// For a contestant who arrives at 56, with one class or two.
export const GLASSHOUSE_RECORDS = monsterRecords({
  the_climber: {
    name: 'The Climber', level: 43, hp: 235, stats: [31, 16, 16, 18, 12], xp: 112, gold: [84, 112], weak: ['fire'], resist: ['blunt'],
    text: 'It was given a trellis, and then a wall, and then a deck. It would like to be given you.',
  },
  delayed_bulb: {
    name: 'Bulb, Delayed', level: 43, hp: 205, stats: [28, 17, 15, 14, 9], xp: 84, gold: [64, 88], weak: ['blunt'], resist: ['toxic'],
    text: 'Planted for the spring of the wrong century. It has been waiting under the floor to say so.',
  },
  full_snapdragon: {
    name: 'Snapdragon, Full Size', level: 44, hp: 290, stats: [30, 13, 20, 28, 16], xp: 118, gold: [90, 120], weak: ['sharp'], resist: ['fire'],
    text: 'The packet showed the actual size. Nobody on the ship read the packet.',
  },
  nodding_poppy: {
    name: 'The Nodding Poppy', level: 43, hp: 240, stats: [22, 11, 17, 29, 22], xp: 110, gold: [82, 110], weak: ['fire'], resist: ['emotional'],
    text: 'It agrees with everything you say. By the end of the sentence you are asleep.',
  },
  the_pruner: {
    name: 'The Pruner', level: 44, hp: 255, stats: [32, 23, 15, 12, 8], xp: 114, gold: [86, 114], weak: ['shock'], resist: ['sharp'],
    text: 'It takes a little off the end of things. It has been doing so for three hundred years.',
  },
  heavy_can: {
    name: 'Watering Can, Heavy', level: 45, hp: 345, stats: [31, 7, 28, 24, 14], xp: 126, gold: [94, 124], weak: ['shock'], resist: ['fire', 'sharp'],
    text: 'Forty litres, two legs and a schedule. The schedule does not have you on it.',
  },
  the_dimmer: {
    name: 'The Dimmer', level: 44, hp: 230, stats: [17, 18, 16, 30, 13], xp: 112, gold: [84, 112], weak: ['emotional'], resist: ['shock'],
    text: 'It goes round putting out lamps that somebody left on. It would rather not be shouted at.',
  },
  head_gardener: {
    name: 'The Head Gardener', level: 48, hp: 1260, stats: [34, 13, 29, 28, 20], xp: 820, gold: [690, 850], weak: ['blunt'], resist: ['sharp'],
    text: 'It has raised nine thousand roses and buried two captains. It thinks better of the roses.',
  },
  the_perennial: {
    name: 'The Perennial', level: 51, hp: 1950, stats: [33, 14, 27, 35, 26], xp: 2550, gold: [1740, 2120], weak: ['fire'], resist: ['toxic'],
    text: 'It has died every year since the ship set out. It has never once let that be the end of it.',
  },
});

export const GLASSHOUSE_KINDS = {
  // Hold a good place, and it will have you out of it.
  the_climber: {
    radius: 0.42, speed: 1.9, keep: 6, rest: 1.5, plant: true, potionChance: 0.2,
    moves: {
      growing_attached: {
        name: 'Growing Attached', shape: line(9.5, 1), windup: 0.9, recovery: 0.15, cooldown: 5, from: 3, to: 9, force: -13,
        effects: [damage('blunt', 0.3, 'brawn')], then: { move: 'very_attached' },
      },
      very_attached: { name: 'Very Attached Indeed', shape: around(2.3), windup: 0.75, recovery: 0.9, cooldown: 3, to: 2.1, force: 5, effects: [damage('blunt', 0.75, 'brawn'), slow(1.2)] },
      a_creeping_doubt: { name: 'A Creeping Doubt', shape: circle(9, 1.4, { delay: 0.8 }), windup: 0.55, recovery: 0.7, cooldown: 3.5, to: 9, effects: [damage('sharp', 0.75, 'brawn')] },
    },
  },
  // Watch the ring, and not the hole it left.
  delayed_bulb: {
    radius: 0.34, speed: 2.7, orbit: 3.4, rest: 1.9, plant: true, potionChance: 0.12,
    moves: {
      comes_up_anyway: { name: 'Comes Up Anyway', shape: circle(8.5, 1.45), digs: true, windup: 1.25, recovery: 1, cooldown: 3.5, from: 1.6, to: 8.5, force: 6, effects: [damage('blunt', 0.8, 'brawn')] },
      sprouts_an_opinion: { name: 'Sprouts an Opinion', shape: arc(1.9, 0.8), windup: 0.55, recovery: 0.6, to: 1.7, effects: [damage('sharp', 0.65, 'brawn')] },
    },
  },
  // Where it has breathed there is a path. Stand it where a path is wanted.
  full_snapdragon: {
    radius: 0.5, speed: 1.8, keep: 2.6, rest: 1.6, scale: 1.1, plant: true, potionChance: 0.24,
    moves: {
      breathes_out: {
        name: 'Breathes Out', shape: cone(5.6, 0.5), windup: 1, recovery: 1, cooldown: 4, to: 5.2, effects: [damage('fire', 0.75, 'smarts'), status('burning', 4)],
      },
      snaps_at_you: { name: 'Snaps at You', shape: arc(2.5, 0.7), windup: 0.6, recovery: 0.8, cooldown: 1.5, to: 2.3, effects: [damage('sharp', 0.8, 'brawn')] },
    },
  },
  // Nothing in it hurts much. That is how it gets anybody to stay.
  nodding_poppy: {
    radius: 0.42, speed: 1.6, keep: 5.5, rest: 1.7, plant: true, potionChance: 0.24,
    moves: {
      just_five_minutes: {
        name: 'Just Five Minutes', shape: circle(8.5, 2.2, { delay: 0.8, duration: 6, tick: 0.5, lulls: { ticks: 5, seconds: 1.1 } }), windup: 0.6, recovery: 0.7, cooldown: 7, to: 8.5,
        force: 0, effects: [damage('emotional', 0.12, 'smarts'), slow(0.8)],
      },
      nods_firmly: { name: 'Nods Firmly', shape: line(3.6, 1.2), windup: 0.75, recovery: 0.9, cooldown: 1.5, to: 3.3, effects: [damage('blunt', 0.8, 'brawn')] },
      loose_petal: { name: 'One Loose Petal', shape: bolt(6, 10, 0.24, 0.6), windup: 0.65, recovery: 0.6, cooldown: 2.5, from: 3, to: 9.5, effects: [damage('emotional', 0.65, 'smarts')] },
    },
  },
  // Whatever you were about to say, it has taken the end off.
  the_pruner: {
    radius: 0.42, speed: 2.9, rest: 1.7, potionChance: 0.2,
    moves: {
      one_off_the_end: {
        name: 'One Off the End', shape: arc(2.7, 0.75), windup: 0.55, recovery: 0.1, cooldown: 1, to: 2.4, force: 2, effects: [damage('sharp', 0.5, 'brawn'), { kind: 'interrupt' }],
        then: { move: 'one_off_the_side' },
      },
      one_off_the_side: { name: 'And One Off the Side', shape: arc(3.1, 1.1), windup: 0.45, recovery: 1.5, to: 0, effects: [damage('sharp', 0.6, 'brawn'), { kind: 'interrupt' }] },
      light_pruning: { name: 'A Light Pruning', shape: charge(5.5, 0.9, 10), windup: 0.75, recovery: 1, cooldown: 5, from: 2.8, to: 5.4, effects: [damage('sharp', 0.7, 'brawn')] },
    },
  },
  // The plants first. Then, if there is any left, you.
  heavy_can: {
    radius: 0.56, speed: 1.7, rest: 1.4, scale: 1.1, armoured: true, potionChance: 0.3,
    moves: {
      when_dry_to_touch: {
        name: 'When Dry to the Touch', hint: 'Hit it hard and nothing gets watered', shape: aid(5, { plants: true }), windup: 1.6, recovery: 0.8, cooldown: 8,
        breakable: { share: 0.1, stun: 1.8 }, effects: [{ kind: 'heal', power: 0.55, stat: 'smarts', seconds: 0 }],
      },
      a_good_soaking: {
        name: 'A Good Soaking', shape: cone(4.4, 0.45), windup: 0.85, recovery: 0.8, cooldown: 4, to: 4, force: 6, effects: [damage('blunt', 0.6, 'brawn'), status('soaked', 6)],
        leaves: { radius: 1.7, duration: 5 },
      },
      set_down_heavily: { name: 'Set Down Heavily', shape: around(2.3), windup: 0.8, recovery: 1, cooldown: 1.5, to: 2.1, effects: [damage('blunt', 0.85, 'brawn')] },
    },
  },
  // It has its back to you for as long as it takes. Say something.
  the_dimmer: {
    radius: 0.38, speed: 2.5, keep: 5, rest: 1.6, hush: { type: 'emotional', seconds: 4 }, potionChance: 0.22,
    moves: {
      saving_electricity: { name: 'Saving Electricity', dims: true, hits: 'others', shape: dim(1.5), windup: 1.8, recovery: 0.8, cooldown: 7, effects: [] },
      a_dim_view: { name: 'Takes a Dim View', shape: line(9, 0.95), windup: 0.8, recovery: 0.7, cooldown: 1.5, from: 1.6, to: 8.5, effects: [damage('emotional', 0.8, 'smarts')] },
      mind_the_step: { name: 'Mind the Step', shape: around(2), windup: 0.65, recovery: 0.8, cooldown: 3, to: 1.8, effects: [damage('shock', 0.7, 'smarts')] },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  // It is very sorry about all this, up to a point, and the point is half its Health.
  head_gardener: {
    radius: 0.72, speed: 1.7, rest: 1.2, boss: true, scale: 1.7, color: 0x9ad86a, enrage: 1.2,
    signature: 'not_on_the_lawn', opens: 'deadheading', potionChance: 1,
    moves: {
      deadheading: { name: 'Deadheading', shape: arc(4.1, 1.25), windup: 0.95, recovery: 1, cooldown: 1.5, to: 3.7, force: 7, effects: [damage('sharp', 0.72, 'brawn')] },
      tidy_edges: {
        name: 'Tidy Edges', hint: 'Stand close to it, and then do not', shape: ring(3.1, 9), windup: 1.15, recovery: 0.1, cooldown: 8, to: 8.5, effects: [damage('blunt', 0.66, 'brawn')],
        then: { move: 'and_then_the_middle' },
      },
      and_then_the_middle: { name: 'And Then the Middle', shape: around(3.3), windup: 0.9, recovery: 1.2, to: 0, force: 7, effects: [damage('blunt', 0.72, 'brawn')] },
      trowel_with_regret: {
        name: 'Trowel, With Regret', shape: line(11, 1.1, { angles: [-0.4, 0, 0.4] }), windup: 0.85, recovery: 0.7, cooldown: 4, from: 2.4, to: 10.5, effects: [damage('sharp', 0.6, 'smarts')],
        then: { move: 'trowel_without', phase: 2 },
      },
      trowel_without: { name: 'Trowel, Without', still: true, shape: line(11, 1.1, { angles: [-0.2, 0.2] }), windup: 0.7, recovery: 0.9, to: 0, effects: [damage('sharp', 0.66, 'smarts')] },
      mind_the_seedlings: { name: 'Mind the Seedlings', shape: summon([['delayed_bulb', 'delayed_bulb', 'delayed_bulb']], 2, 2), windup: 1.4, recovery: 0.8, cooldown: 24 },
      lights_out_please: {
        name: 'Lights Out, Please', hint: 'Hit it hard and the lamps stay on', dims: true, hits: 'others', shape: dim(0, { all: true }), windup: 3, recovery: 1, cooldown: 22,
        breakable: { share: 0.06, stun: 2.2 }, effects: [],
      },
      not_on_the_lawn: {
        name: 'Not on the Lawn', phase: 2, shape: sweep(9, 1.1, 1, 3.2, { angles: [0, Math.PI], reverses: true }), windup: 1.3, recovery: 2, cooldown: 20, to: 11, force: 8,
        effects: [damage('blunt', 0.6, 'brawn')],
      },
    },
  },
  // It goes nowhere. It has five places to be.
  the_perennial: {
    radius: 0.85, speed: 0, rest: 1.1, boss: true, scale: 1.75, color: 0xff7ab8, enrage: 1.15, plant: true,
    perennial: { share: 0.45, times: 3, after: 3 },
    signature: 'in_full_bloom', opens: 'rooted_objection', potionChance: 1,
    moves: {
      rooted_objection: {
        name: 'Rooted Objection', shape: line(13, 1.15, { angles: [-0.55, 0, 0.55] }), windup: 0.95, recovery: 0.7, cooldown: 3, from: 1.2, to: 12.5, effects: [damage('blunt', 0.62, 'brawn')],
        then: { move: 'deeper_objection', phase: 2 },
      },
      deeper_objection: { name: 'A Deeper Objection', still: true, shape: line(13, 1.15, { angles: [-0.27, 0.27] }), windup: 0.75, recovery: 0.8, to: 0, effects: [damage('blunt', 0.62, 'brawn')] },
      loves_you_not: {
        name: 'Loves You, Loves You Not', shape: circle(17, 1.45, { delay: 0.85, marks: 5, spread: 2.5, gap: 0.22 }), echo: 2.1, windup: 0.7, recovery: 1, cooldown: 8, to: 17,
        effects: [damage('emotional', 0.6, 'smarts')],
      },
      hay_fever: {
        name: 'Hay Fever', hint: 'Find the gap and be in it', shape: hazard('shelves', { looks: 'pollen', count: 1, more: 1, radius: 0.6, speed: 3.7, gap: 2.2, life: 20 }), windup: 1.2, recovery: 1, cooldown: 15,
        effects: [damage('toxic', 0.62, 'smarts')],
      },
      under_the_flower: { name: 'Too Near the Flower', shape: around(3), windup: 0.95, recovery: 1, cooldown: 2.5, to: 2.7, force: 8, effects: [damage('sharp', 0.78, 'brawn')] },
      dark_early_here: { name: 'It Gets Dark Early Here', shape: summon([['the_dimmer']], 3, 1), windup: 1.3, recovery: 0.7, cooldown: 26 },
      in_full_bloom: {
        name: 'In Full Bloom', hint: 'Stand right under it, and then do not', phase: 2, shape: ring(3.2, 14), windup: 1.7, recovery: 0.1, cooldown: 22, to: 14, effects: [damage('emotional', 0.72, 'smarts')],
        then: { move: 'closes_at_dusk' },
      },
      closes_at_dusk: { name: 'And Closes at Dusk', shape: around(3.4), windup: 1, recovery: 1.5, to: 0, force: 9, effects: [damage('sharp', 0.78, 'brawn')] },
    },
  },
};
