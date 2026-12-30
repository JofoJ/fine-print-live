// Live's half of the floor's monsters: how big each is, how it moves, and its moves as
// attack records. Names, Health, stats, gold, weak and resist are the main game's. A
// move's id is that of the copied skill it comes from, which gives it its effects.
//
// `keep` is how far off a monster likes to stand, and `orbit` how far off it circles
// between attacks. A move is used from `from` to `to` metres off. `rest` is the pause
// after any move, and `cooldown` the wait before the same one again.
//
// This file has the office's; shipMonsters.js, fairMonsters.js and the like have a floor each, and
// monsterTuning.js how much Health and damage each floor's have. What else a kind may have:
//   hush       a hit of this type stops what it is doing and keeps it quiet for so long
//   between    it stands between its foe and one of its own
//   behind     it stands on the far side of one of its own from its foe
//   folds      it lies folded until somebody comes near, hits it or waits long enough
//   feeds      it gets back this much of the damage it deals, as a share
//   chorus     when one uses a move, the others of its kind follow, so many seconds apart
//   shy        its pace while a contestant looks at it, and while none does
//   spills     the puddle it leaves when it dies, and `bursts` the zone of one of its moves
//   rises      it goes down in place of dying, once, and gets up after so long with a share of
//              its Health unless it is hit as it lies there
//   slips      it is `far` off at once when a foe comes `near`, and `again` so many seconds later
//   tolls      each of its hits takes a share of a contestant's gold, until it is beaten
//   topples    a hit of this type, while it recovers from the move, knocks it over
//   ebbs       it is only there at high water, and leaves some of the floor's own behind at low: tide.js
//   grips      it is thrown no further in a light room than in one with its weight: gravity.js
//   floats     it is thrown further still there, and has no guard while its room is light
//   slamStun   how long being thrown into something solid stuns it, where a boss would not be
//   counts     it counts down out loud, and at nothing makes its `light` move or its `heavy` one, as its room is
//   softer     which way up its room is when a blow does it more, 'light' or 'heavy' (gravity.js), if that room has a switch; the bot goes by it
//   softerBy   how many times as much, if not as much as others; slamShare, the Health it loses to a wall, as a share
//   tags       whoever it hits is come for by all in its room, for so many seconds, or until they roll: removers.js
//   carries    it goes off with what its moves that `takes` (a gadget off a belt) or `lifts` (a field off the
//              floor) get it, `keep` metres from its foe, and drops it when it is beaten
//   queues     as many of its kind come forward as there are contestants, and the rest wait, `softer` times as soft
//   bows       it takes `softer` times as much while it recovers from this move
//   turns      it can be turned to fight for the contestants for a while: turnOver in removers.js
//   perExtra   what each contestant after the first adds to its Health, as a share of it, if not what party.js says
//   possesses  it takes the room it is in, a lot at a time, and has each minded: possession.js
//   plant      it is one: a heavy can waters it (`plants` of an `aid`), and it mends in the growth
//   perennial  beaten, it comes up in another bed, as long as one is dark: perennial.js
//   drawn      it goes to whatever is burning, and `pace` is how much faster: larder.js, as are the next four
//   sentOn     beaten by a contestant, it is knocked on among the others and goes off there, for a `share` of its own Health
//   sets       chilled, it is set for so many seconds: what it resists then is what it is weak to
//   deflects   nothing from within `half` radians of its front hurts it while it has somebody to stand before, and it only turns at `turn` radians a second
//   crumbles   `at` each of these shares of its Health a piece comes off it, which it throws by that `move`, and it is so much `quicker`
//   helpings   it comes to pieces, which have to be cleared, and what is left gets up once: helpings.js
//   scuttles   it runs for cover when the Cook is heard, and `boarded` is how long being put back on the board stuns it, boss or not: cook.js
//   holds      whoever it reaches by its move `by` it has in its arms for so many seconds, until they roll or a friend hits it: noStrings.js, as are the next three
//   keepsTime  it counts, `every` so many seconds, and the others of its room only start on its count; beaten, they are out of step
//   wards      it stands before whoever was hit last, if it is `between`
//   louder     each of its moves that `grows` is `wider` and `harder` for each one before that nobody stopped, up to `most`
//   act        it is one of two who have a microphone and one bar of Health between them: doubleAct.js
//   hosts      it has a crowd, a Wheel and the lights: otherHost.js
//   signature  the move a boss makes at half Health, and `opens` its first
//   errand     it fights nobody: it makes so many stops, `pause` seconds at each, and leaves by the way out
//   revives    whoever falls while it stands gets up again after so many seconds, with a `share` of their Health
//   like       the copied monster whose numbers it has, under a `name` of its own
// And a move: `phase` 2 is only for the second half of a boss, `then` follows it at once,
// `leads` aims so many seconds ahead of a runner, `leaves` puts a puddle where it lands,
// `still` keeps the facing of the move before it,
// `borrows` takes the shape of its foe's last skill, `breakable` can be stopped by damage,
// `echo` lands its circles again so many seconds later, `spent` is the last thing it does,
// `cued` is only made when something calls for it, `sentBack` can be knocked back to who threw it before it goes off, for a `share` of its Health, `gives` hands
// an ally a balloon for so many seconds, `mic` is only for whoever has the microphone, or has not, `spins` the Wheel and `darkens` the stage,
// `prop` is the boss it was taken from, and it is only made if that is out (propKit.js), `cues`
// starts the revolve of its room, `dims` puts out a lamp of its room and `digs` goes under the floor to where it lands (gardeners.js), `hint` says in a few words what to do about a boss's move, while
// it winds up, `when` is 'light' or 'heavy' for one that is only made while its room is so, `throws`
// puts the switch of its room to 'light', 'heavy', 'other' or 'start' (with `needs`, it is not made unless
// that would change it), `recoils` is how hard a light room throws it back by it, and `force` is how hard it pushes, or below 0 pulls. One with a `name` has no copied skill.

import { deepFreeze } from '../../../core/freeze.js';
import { convertEffects } from '../convert.js';
import { MONSTERS as copiedMonsters } from '../copied/monsters.js';
import { SKILLS } from '../copied/skills.js';
import { ARCHIVE_KINDS, ARCHIVE_RECORDS } from './archiveMonsters.js';
import { BACKSTAGE_KINDS, BACKSTAGE_RECORDS } from './backstageMonsters.js';
import { BLOCKS_KINDS, BLOCKS_RECORDS } from './blocksMonsters.js';
import { BOOKED_KINDS, BOOKED_RECORDS } from './bookedMonsters.js';
import { DEPARTURES_KINDS, DEPARTURES_RECORDS } from './departuresMonsters.js';
import { ESTATE_KINDS, ESTATE_RECORDS } from './estateMonsters.js';
import { EVICTION_KINDS, EVICTION_RECORDS } from './evictionMonsters.js';
import { FAIR_KINDS } from './fairMonsters.js';
import { GLASSHOUSE_KINDS, GLASSHOUSE_RECORDS } from './glasshouseMonsters.js';
import { HOLDING_KINDS, HOLDING_RECORDS } from './holdingMonsters.js';
import { KITCHEN_KINDS, KITCHEN_RECORDS } from './kitchenMonsters.js';
import { tuningOf } from './monsterTuning.js';
import { aid, arc, around, bolt, charge, circle, cone, line, wave } from './moveShapes.js';
import { ORBIT_KINDS, ORBIT_RECORDS } from './orbitMonsters.js';
import { SHIP_KINDS } from './shipMonsters.js';
import { UNDERTOW_KINDS, UNDERTOW_RECORDS } from './undertowMonsters.js';

/** The monsters that are in no copied table: their names, Health and the rest are Live's own. */
export const LIVE_RECORDS = Object.freeze({ ...ARCHIVE_RECORDS, ...DEPARTURES_RECORDS, ...ESTATE_RECORDS, ...BLOCKS_RECORDS, ...BACKSTAGE_RECORDS, ...EVICTION_RECORDS, ...UNDERTOW_RECORDS, ...ORBIT_RECORDS, ...HOLDING_RECORDS, ...GLASSHOUSE_RECORDS, ...KITCHEN_RECORDS, ...BOOKED_RECORDS });
const MONSTERS = { ...copiedMonsters, ...LIVE_RECORDS };

const OFFICE_KINDS = {
  intern: {
    radius: 0.34, speed: 2.9, orbit: 2.5, rest: 2.1, potionChance: 0.16,
    moves: {
      paper_cut: { shape: charge(2.6, 0.7, 9), share: 0.7, windup: 0.5, recovery: 0.5, to: 2.7 },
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
      notify: { shape: around(1.5), share: 1.6, windup: 0.5, recovery: 0.35, to: 1.6 },
      per_my_last: { shape: bolt(4.4, 10, 0.18, 0.5, { turn: 1.5 }), share: 1.5, windup: 0.6, recovery: 0.5, cooldown: 5, from: 2.4, to: 8 },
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
      hold_please: { shape: arc(1.6, 0.6), share: 0.85, windup: 0.5, recovery: 0.6, cooldown: 6, to: 1.5 },
      schedule_conflict: {
        shape: line(9, 0.8, { angles: [-Math.PI / 4, Math.PI / 4], through: true }),
        share: 0.8, windup: 0.9, recovery: 0.5, cooldown: 4, from: 2, to: 8,
      },
    },
  },
  performance_review: {
    radius: 0.75, speed: 1.6, rest: 1.5, boss: true, scale: 1.7, color: 0xff5a4a, potionChance: 1,
    moves: {
      needs_improvement: { shape: cone(4.4, 0.6), share: 0.56, windup: 0.9, recovery: 0.8, to: 3.8 },
      paper_trail: {
        shape: line(9, 1.3), share: 0.54, windup: 0.85, recovery: 0.7, to: 8, trail: { radius: 0.65, duration: 3, tick: 1, share: 0.4 },
      },
      action_items: {
        shape: circle(9, 1.4, { delay: 0.7, marks: 3, spread: 2.4 }), share: 0.55, windup: 0.5, recovery: 0.8, to: 9,
        // In the main game it only shields itself.
        effects: [{ kind: 'damage', type: 'emotional', power: 1.1, stat: 'smarts' }],
      },
    },
  },
  regional_manager: {
    radius: 0.7, speed: 2, rest: 1.8, boss: true, scale: 1.7, color: 0xd8a23c, enrage: 1.25, potionChance: 1,
    moves: {
      circle_back: { shape: charge(8, 1.4, 10, { returns: true }), share: 0.32, windup: 0.8, recovery: 0.8, cooldown: 4, to: 7 },
      restructure: { shape: wave(9, 6, 0.8), share: 0.36, windup: 0.8, recovery: 0.8, cooldown: 5, to: 6 },
      quarterly_targets: {
        shape: circle(9, 1.3, { delay: 0.6, marks: 4, spread: 2.2, gap: 0.3 }), share: 0.27, windup: 0.5, recovery: 1, cooldown: 5, to: 9,
      },
      delegate: {
        shape: aid(12, { only: 'executive_assistant', sendsIn: { kind: 'intern', count: 2, times: 2 } }),
        windup: 1.1, recovery: 0.6, cooldown: 12,
      },
    },
  },
  suggestion_box: {
    // The charge is the hard one, and this can be anybody's second room: it is never the first thing seen.
    radius: 0.6, speed: 1.7, rest: 1.3, poise: true, scale: 1.3, opens: 'noted', potionChance: 1,
    moves: {
      noted: { shape: cone(4.2, 0.8), share: 0.38, windup: 0.9, recovery: 0.7, to: 3.6 },
      mind_the_slot: { shape: charge(4.2, 1.2, 10), share: 0.45, windup: 1, recovery: 0.9, cooldown: 4, from: 1.2, to: 4.4 },
    },
  },
  fun_coordinator: {
    radius: 0.42, speed: 2.6, rest: 1.2, poise: true, scale: 1.15, potionChance: 1,
    moves: {
      team_spirit: { shape: wave(7, 5, 0.7), windup: 0.75, recovery: 0.7, cooldown: 4, to: 4.5 },
      trust_fall: { shape: circle(8, 1.7), leaps: true, share: 0.6, windup: 1.1, recovery: 1, cooldown: 3.5, to: 8 },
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
      findings: { shape: line(13, 1.6), share: 0.45, windup: 1.2, recovery: 0.9, cooldown: 6, to: 11 },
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
  // The two that a season's goals bring: see goals.js.
  courier: {
    like: 'intern', name: 'Interoffice Courier',
    radius: 0.34, speed: 2.3, rest: 1, poise: true, errand: { stops: 3, pause: 2.4 }, potionChance: 0, moves: {},
  },
  perseverance: {
    like: 'poster', name: 'Perseverance, Framed',
    radius: 0.46, speed: 0, rest: 2.8, scale: 1.2, revives: { seconds: 5, share: 0.5 }, potionChance: 0,
    moves: {
      synergy: { shape: line(12, 0.9), share: 0.8, windup: 0.95, recovery: 0.5, to: 12 },
    },
  },
};

/** A move's effects with `share` of their damage. Power is worked out as for a contestant's skill, in power.js. */
function shared(effects, share = 1) {
  return effects.map((effect) => (effect.kind === 'damage' ? { ...effect, power: effect.power * share } : effect));
}

/** What a move does. One that hits its own side does it to everyone it reaches, whoever the copied skill is for. */
function moveEffects(id, { hits, shape, effects = convertEffects(SKILLS[id]?.effects ?? []) }) {
  if (shape.kind === 'summon') return [];
  return HELPING.includes(hits) ? effects.map((effect) => ({ ...effect, to: 'target' })) : effects;
}

/** Whom a move may be for that is not for foes. */
export const HELPING = Object.freeze(['allies', 'others', 'self']);

/** A wet patch: it Slows whoever stands in it, on either side, and unless it is ink it soaks them. */
function puddle({ radius, duration, ink = false }, delay = 0) {
  return {
    ...(ink ? { id: 'spilled_ink', name: 'Spilled Ink' } : { id: 'wet_floor', name: 'Wet Floor' }), hits: 'all', heavy: false, hitPause: 0, shake: 0,
    shape: { kind: 'circle', range: 0, radius, duration, delay, tick: 0.5 },
    effects: [...(ink ? [] : [{ kind: 'status', id: 'soaked', seconds: 3 }]), { kind: 'slow', seconds: 0.6 }],
  };
}

function joinMove(id, { share, trail = null, leaves = null, force = null, name = SKILLS[id]?.name, ...move }, tuning) {
  const effects = moveEffects(id, move);
  const record = {
    id,
    name,
    from: 0,
    to: Infinity,
    cooldown: 0,
    hits: 'foes',
    heavy: false,
    hitPause: 0.05,
    shake: 0.2,
    ...move,
    effects: shared(effects, (share ?? 1) * tuning.damage)
      .map((effect) => (effect.kind === 'heal' ? { ...effect, power: effect.power * (move.hits === 'self' ? tuning.health : tuning.helps) } : effect)),
  };
  if (record.effects.some(({ kind }) => kind === 'damage')) {
    record.effects.push({ kind: 'knockback', force: force ?? (['charge', 'wave', 'loop', 'whirl'].includes(move.shape.kind) ? 5 : 3) });
  }
  if (trail) {
    const { share: trailShare, ...shape } = trail;
    record.trail = { ...record, shape: { kind: 'circle', range: 0, ...shape }, effects: shared(effects, trailShare * tuning.damage) };
  }
  if (leaves) record.leaves = puddle(leaves, move.shape.delay);
  return record;
}

/** What a kind that bursts leaves where it dies: one of its own moves, on the spot. */
function burstOf({ bursts, spills }, moves) {
  if (spills) return puddle(spills);
  if (!bursts) return null;
  const { move, ...shape } = bursts;
  const record = moves.find(({ id }) => id === move);
  return { ...record, shape: { ...record.shape, range: 0, lobbed: false, ...shape } };
}

const joinKind = (floor) => ([kind, { moves, spills = null, bursts = null, like = kind, ...body }]) => {
  const { name, level, hp, stats, xp, gold, weak, resist } = MONSTERS[like];
  const tuning = tuningOf(kind, floor, Boolean(body.boss));
  const joined = Object.entries(moves).map(([id, move]) => joinMove(id, move, tuning));
  return [kind, {
    id: kind, floor, name, level, hp: Math.round(hp * tuning.health), stats, xp, gold, weak, resist,
    keep: 0, orbit: null, splits: false, armoured: false, poise: false, boss: false, scale: 1, enrage: null,
    detectionRadius: 14, like, errand: null, revives: null,
    ...body,
    moves: joined,
    leftBehind: burstOf({ bursts, spills }, joined),
  }];
};

export const LIVE_MONSTERS = deepFreeze(structuredClone(Object.fromEntries(
  [OFFICE_KINDS, SHIP_KINDS, FAIR_KINDS, ARCHIVE_KINDS, DEPARTURES_KINDS, ESTATE_KINDS, BLOCKS_KINDS, BACKSTAGE_KINDS, EVICTION_KINDS, UNDERTOW_KINDS, ORBIT_KINDS, HOLDING_KINDS, GLASSHOUSE_KINDS, KITCHEN_KINDS, BOOKED_KINDS].flatMap((kinds, i) => Object.entries(kinds).map(joinKind(i + 1))),
)));

export function moveOf(kind, moveId) {
  return LIVE_MONSTERS[kind]?.moves.find(({ id }) => id === moveId) ?? null;
}

/** The kinds of one floor. */
export function monstersOfFloor(floor) {
  return Object.values(LIVE_MONSTERS).filter((live) => live.floor === floor);
}

const MOVES = new Map([
  ...[false, true].map((ink) => puddle({ radius: 1, duration: 1, ink })).map((patch) => [patch.id, deepFreeze(patch)]),
  ...Object.values(LIVE_MONSTERS).flatMap(({ moves }) => moves.map((move) => [move.id, move])),
]);

/** A move by its id alone, whichever monster it is of. */
export function moveById(moveId) {
  return MOVES.get(moveId) ?? null;
}
