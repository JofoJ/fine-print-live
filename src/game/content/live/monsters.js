// Live's half of the floor's monsters: how big each is, how it moves, and its moves as
// attack records. Names, Health, stats, gold, weak and resist are the main game's. A
// move's id is that of the copied skill it comes from, which gives it its effects.
//
// `keep` is how far off a monster likes to stand, and `orbit` how far off it circles
// between attacks. A move is used from `from` to `to` metres off. `rest` is the pause
// after any move, and `cooldown` the wait before the same one again.

import { deepFreeze } from '../../../core/freeze.js';
import { convertEffects } from '../convert.js';
import { MONSTERS } from '../copied/monsters.js';
import { SKILLS } from '../copied/skills.js';

/** What the Grit of a starting contestant leaves of a hit: 20 / (20 + 5). Goes when damage reads the target's own. */
const GRIT_FACTOR = 0.8;
/** What Shielded absorbs, as a share of the maximum Health of whoever gave it. */
const SHIELD_SHARE = 0.15;

const line = (length, width, more) => ({ kind: 'line', length, width, ...more });
const arc = (range, arcHalf) => ({ kind: 'arc', range, arcHalf });
const cone = (range, arcHalf) => ({ kind: 'cone', range, arcHalf });
const around = (radius) => ({ kind: 'circle', range: 0, radius });
const circle = (range, radius, more) => ({ kind: 'circle', range, radius, ...more });
const wave = (radius, speed, width) => ({ kind: 'wave', radius, speed, width });
const bolt = (speed, range, radius, burst, more) => ({ kind: 'projectile', speed, range, radius, burst, ...more });
/** Runs at its foe in a straight line. */
const charge = (distance, width, speed, more) => ({ kind: 'charge', distance, width, speed, ...more });
/** Goes to one of its own and does its effects to it. */
const aid = (range, more) => ({ kind: 'aid', range, ...more });

const KINDS = {
  intern: {
    radius: 0.34, speed: 2.9, orbit: 2.5, rest: 1.5, potionChance: 0.16,
    moves: {
      paper_cut: { shape: charge(2.6, 0.7, 9), windup: 0.5, recovery: 0.5, to: 2.7 },
      fetch_coffee: { shape: aid(1.5), windup: 1.1, recovery: 0.4, cooldown: 9 },
    },
  },
  poster: {
    radius: 0.42, speed: 0, rest: 2.4, potionChance: 0.2,
    moves: {
      synergy: { shape: line(12, 0.9), windup: 0.85, recovery: 0.5, to: 12 },
      hang_in_there: { shape: around(4), hits: 'allies', windup: 0.7, recovery: 0.4, cooldown: 9 },
    },
  },
  reply_all: {
    radius: 0.32, speed: 3.1, orbit: 3, rest: 1.6, splits: true, potionChance: 0.12,
    moves: {
      notify: { shape: around(1.5), windup: 0.5, recovery: 0.35, to: 1.6 },
      per_my_last: { shape: bolt(4.4, 10, 0.18, 0.5, { turn: 1.5 }), windup: 0.6, recovery: 0.5, cooldown: 5, from: 2.4, to: 8 },
    },
  },
  shredder: {
    radius: 0.46, speed: 1.9, rest: 1.4, armoured: true, potionChance: 0.3,
    moves: {
      shred: { shape: cone(2.6, 0.55), windup: 0.65, recovery: 0.7, to: 2.4 },
      confetti: { shape: around(2.6), windup: 0.8, recovery: 0.7, cooldown: 6, to: 2.6 },
    },
  },
  chair: {
    radius: 0.42, speed: 2.5, keep: 4, rest: 1.8, potionChance: 0.3,
    moves: {
      ram: { shape: charge(8, 1, 11, { wallStun: 1.5 }), windup: 0.9, recovery: 0.7, to: 7 },
    },
  },
  toner_wraith: {
    radius: 0.42, speed: 1.8, keep: 5, rest: 1.6, potionChance: 0.4,
    moves: {
      toner_cloud: {
        shape: circle(7, 1.9, { duration: 5, tick: 1 }), share: 0.5, windup: 0.8, recovery: 0.6, cooldown: 7, to: 7,
      },
      low_ink: { shape: bolt(7.5, 10, 0.2, 0.5), windup: 0.6, recovery: 0.4, to: 9 },
    },
  },
  executive_assistant: {
    radius: 0.36, speed: 3.2, rest: 1.4, potionChance: 0.3,
    moves: {
      hold_please: { shape: arc(1.6, 0.6), windup: 0.5, recovery: 0.6, cooldown: 3, to: 1.5 },
      schedule_conflict: {
        shape: line(9, 0.8, { angles: [-Math.PI / 4, Math.PI / 4], through: true }),
        windup: 0.9, recovery: 0.5, cooldown: 4, from: 2, to: 8,
      },
    },
  },
  performance_review: {
    radius: 0.75, speed: 1.6, rest: 1.1, boss: true, scale: 1.7, color: 0xff5a4a, potionChance: 1,
    moves: {
      needs_improvement: { shape: cone(4.4, 0.6), windup: 0.9, recovery: 0.8, to: 3.8 },
      paper_trail: {
        shape: line(9, 1.3), windup: 0.85, recovery: 0.7, to: 8, trail: { radius: 0.65, duration: 3, tick: 1, share: 0.4 },
      },
      action_items: {
        shape: circle(9, 1.4, { delay: 0.7, marks: 3, spread: 2.4 }), windup: 0.5, recovery: 0.8, to: 9,
        // In the main game it only shields itself.
        effects: [{ kind: 'damage', type: 'emotional', power: 1.1, stat: 'smarts' }],
      },
    },
  },
  regional_manager: {
    radius: 0.7, speed: 2, rest: 1.1, boss: true, scale: 1.7, color: 0xd8a23c, enrage: 1.25, potionChance: 1,
    moves: {
      circle_back: { shape: charge(8, 1.4, 10, { returns: true }), windup: 0.8, recovery: 0.8, cooldown: 4, to: 7 },
      restructure: { shape: wave(9, 6, 0.8), windup: 0.8, recovery: 0.8, cooldown: 5, to: 6 },
      quarterly_targets: {
        shape: circle(9, 1.3, { delay: 0.6, marks: 4, spread: 2.2, gap: 0.3 }), windup: 0.5, recovery: 1, cooldown: 5, to: 9,
      },
      delegate: {
        shape: aid(12, { only: 'executive_assistant', sendsIn: { kind: 'intern', count: 2, times: 2 } }),
        windup: 1.1, recovery: 0.6, cooldown: 12,
      },
    },
  },
  suggestion_box: {
    radius: 0.6, speed: 1.7, rest: 1, poise: true, scale: 1.3, potionChance: 1,
    moves: {
      noted: { shape: cone(4.2, 0.8), windup: 0.9, recovery: 0.7, to: 3.6 },
      mind_the_slot: { shape: charge(4.2, 1.2, 10), windup: 0.8, recovery: 0.9, cooldown: 4, from: 1.2, to: 4.4 },
    },
  },
  fun_coordinator: {
    radius: 0.42, speed: 2.6, rest: 1.2, poise: true, scale: 1.15, potionChance: 1,
    moves: {
      team_spirit: { shape: wave(7, 5, 0.7), windup: 0.75, recovery: 0.7, cooldown: 4, to: 4.5 },
      trust_fall: { shape: circle(8, 1.7), leaps: true, windup: 1.1, recovery: 1, cooldown: 3.5, to: 8 },
    },
  },
  icebreaker: {
    radius: 0.36, speed: 2.7, keep: 4, rest: 2.2, potionChance: 0.25,
    moves: {
      two_truths: { shape: circle(8, 1.1, { delay: 0.8, marks: 3, spread: 2.1 }), lies: true, windup: 0.45, recovery: 0.6, to: 7 },
    },
  },
  auditor: {
    radius: 0.5, speed: 1.9, keep: 4.5, rest: 1, poise: true, scale: 1.35, potionChance: 1,
    moves: {
      itemized_deductions: { shape: line(9, 0.7, { angles: [-0.5, 0, 0.5] }), windup: 0.75, recovery: 0.6, to: 8 },
      findings: { shape: line(13, 1.6), windup: 1.2, recovery: 0.9, cooldown: 6, to: 11 },
      red_flag: { shape: circle(10, 1.3, { delay: 0.6 }), windup: 0.45, recovery: 0.4, cooldown: 7, to: 10 },
      reconcile: { shape: aid(10, { only: 'discrepancy' }), windup: 1.2, recovery: 0.6, cooldown: 9 },
    },
  },
  discrepancy: {
    radius: 0.38, speed: 2, keep: 5, rest: 2, potionChance: 0.3,
    moves: {
      rounding_error: { shape: bolt(3.4, 11, 0.4, 0.9), windup: 0.7, recovery: 0.5, to: 9 },
    },
  },
};

/** The copied effects as this monster has them, with its stats and level worked into the amounts. */
function settle(converted, { stats, level, hp }, share = 1) {
  const amount = ({ power, stat }) => power * (6 + 2 * stats[stat] + level);
  return converted.map((effect) => {
    if (effect.kind === 'damage') {
      return { kind: 'damage', type: effect.type, base: amount(effect) * GRIT_FACTOR * share };
    }
    if (effect.kind === 'heal') return { kind: 'heal', amount: amount(effect), seconds: 0 };
    if (effect.kind === 'status') {
      const shield = effect.id === 'shielded' ? { amount: Math.round(hp * SHIELD_SHARE) } : {};
      return { kind: 'status', id: effect.id, seconds: effect.seconds, ...shield };
    }
    return effect;
  });
}

function joinMove(monster, id, { effects = convertEffects(SKILLS[id].effects), share, trail = null, ...move }) {
  const record = {
    id,
    name: SKILLS[id].name,
    from: 0,
    to: Infinity,
    cooldown: 0,
    hits: 'foes',
    heavy: false,
    hitPause: 0.05,
    shake: 0.2,
    ...move,
    effects: settle(effects, monster, share),
  };
  if (record.effects.some(({ kind }) => kind === 'damage')) {
    record.effects.push({ kind: 'knockback', force: ['charge', 'wave'].includes(move.shape.kind) ? 5 : 3 });
  }
  if (trail) {
    const { share: trailShare, ...shape } = trail;
    record.trail = { ...record, shape: { kind: 'circle', range: 0, ...shape }, effects: settle(effects, monster, trailShare) };
  }
  return record;
}

export const LIVE_MONSTERS = deepFreeze(structuredClone(Object.fromEntries(
  Object.entries(KINDS).map(([kind, { moves, ...body }]) => {
    const { name, level, hp, stats, xp, gold, weak, resist } = MONSTERS[kind];
    return [kind, {
      id: kind, name, level, hp, stats, xp, gold, weak, resist,
      keep: 0, orbit: null, splits: false, armoured: false, poise: false, boss: false, scale: 1, enrage: null,
      detectionRadius: 14,
      ...body,
      moves: Object.entries(moves).map(([id, move]) => joinMove(MONSTERS[kind], id, move)),
    }];
  }),
)));

export function moveOf(kind, moveId) {
  return LIVE_MONSTERS[kind]?.moves.find(({ id }) => id === moveId) ?? null;
}

const MOVES = new Map(Object.values(LIVE_MONSTERS).flatMap(({ moves }) => moves.map((move) => [move.id, move])));

/** A move by its id alone, whichever monster it is of. */
export function moveById(moveId) {
  return MOVES.get(moveId) ?? null;
}
