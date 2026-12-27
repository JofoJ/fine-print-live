// Floor 2, the Lido Deck: its monsters as monsters.js describes them. The floor is wet, so
// much of this soaks, and what is electric is worse for whoever stands in it.

import {
  aid, around, arc, bolt, charge, circle, cone, hazard, lattice, line, summon, sweep, wave,
} from './moveShapes.js';

const damage = (type, power, stat) => ({ kind: 'damage', type, power, stat });
const status = (id, seconds) => ({ kind: 'status', id, seconds });
const slow = (seconds) => ({ kind: 'slow', seconds });

export const SHIP_KINDS = {
  sample_pusher: {
    radius: 0.36, speed: 2.8, orbit: 3, rest: 1.3, potionChance: 0.15,
    moves: {
      toothpick: { shape: charge(3, 0.7, 9.5), windup: 0.5, recovery: 0.6, to: 3 },
      // Thrown at where you will be, so walking on is no answer.
      try_this: {
        shape: circle(8, 0.95, { delay: 0.75, lobbed: true }), leads: 1.1, windup: 0.4, recovery: 0.4, cooldown: 3.5, from: 2.2, to: 8,
      },
    },
  },
  slush: {
    radius: 0.46, speed: 1.6, keep: 5, rest: 1.6, scale: 1.1, potionChance: 0.2, spills: { radius: 1.8, duration: 8 },
    moves: {
      splash: {
        shape: circle(8, 1.25, { delay: 0.8, lobbed: true }), share: 0.85, windup: 0.5, recovery: 0.5, to: 8, leaves: { radius: 1.6, duration: 9 },
      },
      ice_chunk: { shape: bolt(8.5, 10, 0.26, 0.6), share: 0.55, windup: 0.95, recovery: 0.6, cooldown: 5, to: 9, force: 7 },
    },
  },
  hawker: {
    radius: 0.4, speed: 3.2, between: true, rest: 1.2, potionChance: 0.25,
    moves: {
      hard_sell: { shape: cone(2.5, 0.75), share: 0.7, windup: 0.6, recovery: 0.7, cooldown: 2, to: 2.2, force: 10 },
      limited_offer: {
        shape: line(7.5, 0.9), windup: 0.7, recovery: 0.6, cooldown: 5, from: 2.4, to: 7, force: -10,
        effects: [damage('emotional', 0.45, 'smarts')],
      },
      screen_protector: { shape: aid(5, { unless: 'shielded' }), windup: 0.7, recovery: 0.4, cooldown: 7 },
    },
  },
  neon_sign: {
    radius: 0.44, speed: 1.3, keep: 5.5, rest: 1.2, hush: { type: 'blunt', seconds: 3 }, potionChance: 0.3,
    moves: {
      zap: { shape: line(11, 0.7), share: 0.8, windup: 0.7, recovery: 0.4, to: 10 },
      buzz: { shape: wave(8, 4.5, 0.6), windup: 0.8, recovery: 0.6, cooldown: 6, to: 6 },
    },
  },
  pretzel: {
    radius: 0.6, speed: 2.2, rest: 1.3, scale: 1.3, poise: true, folds: { near: 3.4, seconds: 9, opens: 'turndown_service' }, potionChance: 0.35,
    moves: {
      bear_hug: {
        shape: arc(2.4, 0.95), share: 0.32, windup: 0.8, recovery: 1, to: 2.1,
        effects: [damage('blunt', 3, 'brawn'), status('stunned', 0.8)],
      },
      salt: {
        shape: line(6, 0.6, { angles: [-0.42, 0, 0.42] }), share: 0.6, windup: 0.85, recovery: 0.6, cooldown: 4.5, from: 1.8, to: 6,
      },
      turndown_service: {
        name: 'Turndown Service', shape: circle(6, 1.8), leaps: true, windup: 0.85, recovery: 0.9, cooldown: 9, from: 2.5, to: 6,
        effects: [damage('blunt', 1.1, 'brawn')],
      },
    },
  },
  fryer_sludge: {
    radius: 0.7, speed: 1.25, rest: 1.4, scale: 1.35, poise: true, feeds: 0.6, potionChance: 0.4,
    moves: {
      grease_splash: {
        shape: circle(8, 1.5, { delay: 0.85, duration: 4, tick: 1, lobbed: true }), share: 0.35, windup: 0.7, recovery: 0.6, cooldown: 6, from: 2, to: 8,
      },
      second_helping: {
        name: 'Second Helping', shape: cone(6, 0.45), windup: 0.9, recovery: 0.2, cooldown: 7, from: 2.2, to: 5.6, force: -14,
        effects: [damage('toxic', 0.25, 'brawn')], then: { move: 'engulf' },
      },
      engulf: { shape: around(2.5), share: 0.33, windup: 1.05, recovery: 1.1, cooldown: 2, to: 2.2 },
    },
  },
  side_order: {
    radius: 0.35, speed: 3, orbit: 2.8, rest: 1.7, chorus: 0.5, potionChance: 0.12,
    moves: {
      fry_jab: { shape: charge(3, 0.7, 9.5), share: 0.42, windup: 0.55, recovery: 0.55, to: 3 },
      ketchup: {
        shape: circle(6, 0.9, { delay: 0.7, lobbed: true }), share: 0.6, windup: 0.4, recovery: 0.4, cooldown: 7, from: 2.2, to: 6,
        leaves: { radius: 1.1, duration: 5 },
      },
    },
  },

  // ---- Bosses ---------------------------------------------------------------
  mall_cop: {
    radius: 0.55, speed: 2.5, rest: 0.9, boss: true, scale: 1.55, color: 0xff5a3c, enrage: 1.2,
    signature: 'radio_backup', potionChance: 1,
    moves: {
      // Out and back: it shoves you off, then brings you in.
      baton: {
        shape: bolt(9, 8, 0.45, 0.45, { returns: true }), share: 0.38, windup: 0.7, recovery: 1.1, cooldown: 3, from: 2, to: 8, force: 8,
      },
      rescue_sweep: {
        name: 'Out of the Pool', shape: arc(3.1, 1.3), share: 0.62, windup: 0.7, recovery: 0.8, to: 2.8, force: 7,
        effects: [damage('blunt', 1.15, 'brawn')],
      },
      // The ring runs out, stops, and only then runs on: whoever rolls at the whistle is caught by the rest of it.
      detain: {
        shape: wave(9.5, 6.5, 0.7, { pause: { at: 2.6, seconds: 0.7 } }), share: 0.8, windup: 0.8, recovery: 1.1, cooldown: 7, to: 6,
        effects: [damage('emotional', 0.8, 'smarts'), status('stunned', 0.7)],
      },
      cannonball: {
        name: 'Cannonball', shape: circle(9, 2), leaps: true, windup: 1.15, recovery: 1.1, cooldown: 6, from: 2.5, to: 9,
        effects: [damage('blunt', 1.3, 'brawn'), status('soaked', 5)], leaves: { radius: 2.4, duration: 9 },
      },
      radio_backup: {
        shape: around(8), phase: 2, windup: 1.2, recovery: 0.2, cooldown: 13, to: 7.5, force: -16,
        effects: [damage('emotional', 0.25, 'smarts')], then: { move: 'rescue_sweep' },
      },
    },
  },
  combo_meal: {
    radius: 0.6, speed: 2.1, keep: 3, rest: 1.3, boss: true, scale: 1.7, color: 0xffc23a, enrage: 1.2,
    signature: 'conga_line', potionChance: 1,
    moves: {
      free_refill: {
        shape: circle(10, 1.2, { delay: 0.8, marks: 5, spread: 2.8, gap: 0.18, lobbed: true }), share: 0.65, windup: 0.6, recovery: 0.7, cooldown: 9, to: 11,
        effects: [damage('blunt', 0.5, 'brawn'), status('soaked', 6)], leaves: { radius: 1.5, duration: 11 },
      },
      // The dance floor: stand on the dark tile, then step to the one that has just been lit.
      bug_zapper: {
        shape: lattice(7, 2.1, 1.05, { delay: 0.85, gap: 0.8, beats: 4 }), share: 0.32, windup: 0.9, recovery: 2.4, cooldown: 12, to: 14,
      },
      heat_lamp: { shape: sweep(11, 1.2, 0.95, 2.6), share: 0.37, windup: 1, recovery: 0.9, cooldown: 8, to: 10 },
      photo_opportunity: {
        name: 'Photo Opportunity', shape: cone(3.6, 0.7), share: 0.48, windup: 0.75, recovery: 0.8, cooldown: 1.5, to: 3,
        effects: [damage('emotional', 1.05, 'smarts'), slow(2)],
      },
      supersize: { shape: around(6), hits: 'allies', windup: 1, recovery: 0.5, cooldown: 18 },
      mandatory_fun: {
        name: 'Mandatory Fun', shape: summon([['side_order', 'side_order']], 2, 2), windup: 1.2, recovery: 0.6, cooldown: 24,
      },
      conga_line: {
        name: 'Conga Line', phase: 2, share: 0.5, windup: 1.2, recovery: 0.8, cooldown: 20, to: 14,
        shape: hazard('train', { looks: 'dancer', count: 7, spacing: 0.95, radius: 0.42, speed: 3.3, turn: 1.5, life: 9 }),
        effects: [damage('blunt', 1, 'brawn')], force: 6,
      },
    },
  },
  // The two that a season's goals bring aboard: see goals.js.
  cabin_courier: {
    like: 'intern', name: 'Cabin Courier',
    radius: 0.34, speed: 2.4, rest: 1, poise: true, errand: { stops: 3, pause: 2.4 }, potionChance: 0, moves: {},
  },
  captains_portrait: {
    like: 'poster', name: 'The Captain, Framed',
    radius: 0.46, speed: 0, rest: 2.8, scale: 1.2, revives: { seconds: 5, share: 0.5 }, potionChance: 0,
    moves: {
      follows_you: { name: 'Follows You Round', shape: line(12, 0.9), windup: 0.95, recovery: 0.5, to: 12, effects: [damage('emotional', 1.05, 'smarts')] },
    },
  },
};
