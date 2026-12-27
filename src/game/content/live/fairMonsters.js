// Floor 3, the Fairgrounds: its monsters as monsters.js describes them. Rides go round and
// games are rigged, so most of these have a rule of their own to be learned.

import {
  arc, around, bolt, circle, cone, hazard, line, loop, ring, summon, sweep,
} from './moveShapes.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const status = (id, seconds) => ({ kind: 'status', id, seconds });
const slow = (seconds) => ({ kind: 'slow', seconds });
const hasten = (seconds) => ({ kind: 'hasten', seconds, to: 'target' });

export const FAIR_KINDS = {
  ticket_taker: {
    radius: 0.42, speed: 2.7, rest: 1.1, potionChance: 0.2,
    moves: {
      punch_ticket: { shape: arc(1.9, 0.75), share: 0.33, windup: 0.5, recovery: 0.6, to: 1.7 },
      // Whoever backs off is who it hits: the way out of it is in.
      no_reentry: { shape: ring(2.3, 7), share: 0.8, windup: 1, recovery: 0.8, cooldown: 5, from: 2, to: 6.5 },
    },
  },
  prize_plush: {
    radius: 0.65, speed: 2, rest: 1.2, scale: 1.4, poise: true, shy: { watched: 0.35, unwatched: 2.1 }, potionChance: 0.3,
    moves: {
      smother: { shape: circle(4.6, 1.6), leaps: true, share: 0.55, windup: 0.9, recovery: 1, to: 4.6 },
      button_eyes: { shape: cone(7, 0.35), share: 0.8, windup: 0.85, recovery: 0.6, cooldown: 5, from: 1.5, to: 6.5 },
    },
  },
  fried_thing: {
    radius: 0.38, speed: 2.2, keep: 4.5, rest: 1.9, potionChance: 0.2,
    bursts: { move: 'hot_oil', radius: 1.9, delay: 0.8, duration: 2 },
    moves: {
      hot_oil: {
        shape: circle(8, 1.25, { delay: 0.8, duration: 4, tick: 1, lobbed: true }), share: 0.28, windup: 0.55, recovery: 0.5, cooldown: 4, to: 8,
      },
      heartburn: { shape: bolt(4.8, 10, 0.24, 0.5, { turn: 0.7 }), share: 0.42, windup: 0.65, recovery: 0.5, to: 9 },
    },
  },
  carousel_horse: {
    radius: 0.46, speed: 3.4, keep: 4, rest: 1.4, scale: 1.15, potionChance: 0.2,
    moves: {
      trample: { shape: loop(1.7, 3.4, 1, 10.5, { wallStun: 1.2 }), windup: 0.8, recovery: 0.7, from: 2, to: 7 },
      up_and_down: {
        shape: circle(6, 1.4), leaps: true, share: 0.75, windup: 0.8, recovery: 0.7, cooldown: 4, to: 6, effects: [damage('blunt', 1, 'brawn')],
      },
    },
  },
  barker: {
    radius: 0.38, speed: 2.5, keep: 6, rest: 1.3, potionChance: 0.3,
    moves: {
      step_right_up: { shape: around(12), hits: 'others', windup: 1, recovery: 0.5, cooldown: 9, effects: [hasten(5)] },
      everyone_wins: { shape: around(7), hits: 'allies', windup: 0.9, recovery: 0.4, cooldown: 12 },
      sales_pitch: { shape: bolt(6, 10, 0.2, 0.45, { angles: [-0.32, 0, 0.32] }), share: 0.55, windup: 0.7, recovery: 0.5, to: 9 },
    },
  },
  reflection: {
    radius: 0.34, speed: 3, keep: 3.5, rest: 1.2, scale: 1.1, potionChance: 0.2,
    moves: {
      // The shape is that of the last skill its foe used; this one is until there is any.
      distort: { shape: line(7, 0.9), borrows: true, share: 0.75, windup: 0.8, recovery: 0.6, to: 7 },
      shatter: {
        shape: bolt(7, 7, 0.16, 0.35, { angles: [-0.7, -0.35, 0, 0.35, 0.7] }), windup: 0.75, recovery: 0.7, cooldown: 5, to: 6,
      },
    },
  },
  stilt_walker: {
    radius: 0.42, speed: 1.9, rest: 0.9, scale: 1.25, poise: true, topples: { type: 'blunt', move: 'stomp', seconds: 2 }, potionChance: 0.3,
    moves: {
      // The foot stays down for a moment, and a blunt hit then brings the rest of it down.
      stomp: { shape: circle(4.6, 1.25), share: 0.14, windup: 0.8, recovery: 1.2, to: 4.4 },
      long_reach: { shape: line(8, 0.6), share: 0.14, windup: 0.7, recovery: 0.5, cooldown: 3.5, from: 2.5, to: 7.5 },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  ride_operator: {
    radius: 0.55, speed: 2, rest: 1, boss: true, scale: 1.55, color: 0xffa13a, enrage: 1.2,
    signature: 'faster', opens: 'pull_lever', potionChance: 1,
    moves: {
      arms_inside: {
        shape: ring(2.4, 10), windup: 1.2, recovery: 0.7, cooldown: 6, to: 9,
        effects: [damage('blunt', 0.95, 'brawn'), status('stunned', 0.7)],
      },
      safety_bar: { shape: cone(3.6, 0.8), share: 0.3, windup: 0.9, recovery: 1, to: 3.2 },
      one_more_spin: { shape: sweep(7.5, 0.9, 1.25, 3.6, { angles: [0, Math.PI], reverses: true }), share: 0.36, windup: 1, recovery: 1, cooldown: 9, to: 7 },
      pull_lever: {
        windup: 1.1, recovery: 0.6, cooldown: 22, to: 20, force: 6,
        shape: hazard('orbit', { looks: 'cart', count: 3, orbit: 5, radius: 0.6, speed: 3.6, spin: 1, life: 16 }),
        effects: [damage('blunt', 0.9, 'brawn')],
      },
      faster: {
        name: 'Forward Is Faster', phase: 2, windup: 1.1, recovery: 0.6, cooldown: 22, to: 20, force: 6,
        shape: hazard('orbit', { looks: 'cart', count: 2, orbit: 2.8, radius: 0.6, speed: 3.4, spin: -1, life: 16 }),
        effects: [damage('blunt', 0.9, 'brawn')],
      },
    },
  },
  ringmaster: {
    radius: 0.55, speed: 2.3, keep: 3, rest: 1.7, boss: true, scale: 1.65, color: 0xe0344a, enrage: 1.2,
    signature: 'intermission', opens: 'spotlight', potionChance: 1,
    moves: {
      spotlight: {
        windup: 0.8, recovery: 0.4, cooldown: 13, to: 20, share: 0.2,
        shape: hazard('hunt', { looks: 'spotlight', count: 1, more: 1, radius: 1.15, speed: 2.4, dwell: 0.75, life: 10 }),
      },
      crack_whip: { shape: line(8.5, 0.8), share: 0.23, windup: 0.6, recovery: 0.6, to: 8, then: { move: 'encore', phase: 2 } },
      encore: {
        name: 'Encore', shape: line(9, 0.8, { angles: [-Math.PI / 4, Math.PI / 4], through: true }), share: 0.3, windup: 0.6, recovery: 0.8, to: 0,
        effects: [damage('sharp', 1.1, 'brawn'), status('bleeding', 3)],
      },
      take_a_bow: {
        name: 'Take a Bow', shape: arc(2.8, 1.1), share: 0.25, windup: 0.6, recovery: 0.7, cooldown: 2, to: 2.5, force: 7,
        effects: [damage('blunt', 1, 'brawn')],
      },
      // The second half of the show has guests: the first has only him and whoever stood by him.
      and_now: {
        phase: 2, shape: summon([['carousel_horse'], ['fried_thing', 'fried_thing'], ['stilt_walker']], 3, 2), windup: 1.4, recovery: 0.6, cooldown: 36,
      },
      // Out of the ring is where the audience is throwing.
      center_ring: {
        shape: { ...ring(1.9, 12), range: 20, placed: 3.2 }, share: 0.26, windup: 1.7, recovery: 0.7, cooldown: 11, to: 14,
      },
      // He sits down. Hurt him enough and he falls off the chair.
      intermission: {
        shape: around(1.4), hits: 'self', phase: 2, windup: 5, recovery: 0.6, cooldown: 40, breakable: { share: 0.022, stun: 3 },
        hint: 'Hit him until he falls off the chair',
        effects: [{ kind: 'heal', power: 0.9, stat: 'smarts', seconds: 0 }],
      },
    },
  },
  // The two that a season's goals bring to the fair: see goals.js.
  midway_courier: {
    like: 'intern', name: 'Midway Courier',
    radius: 0.34, speed: 2.5, rest: 1, poise: true, errand: { stops: 3, pause: 2.4 }, potionChance: 0, moves: {},
  },
  grand_prize: {
    like: 'poster', name: 'The Grand Prize, Framed',
    radius: 0.46, speed: 0, rest: 2.8, scale: 1.2, revives: { seconds: 5, share: 0.5 }, potionChance: 0,
    moves: {
      so_close: { name: 'So Close', shape: line(12, 0.9), windup: 0.95, recovery: 0.5, to: 12, effects: [damage('emotional', 1.05, 'smarts')] },
    },
  },
};
