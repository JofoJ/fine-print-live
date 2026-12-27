// The Encore of The Season: what a contestant charges up by being worth watching, and
// spends on one big moment. The audience's highlights fill it, it goes from room to room
// with whoever filled it, and it has a press of its own. What it does is an `encore` on a perk
// record (content/live/addenda.js), which `derive` passes on; without one it is PLAIN_ENCORE.
//
// `contestant.encore` is { charge, act }: a charge of 0 to 1, and null or what is under way,
// { ...encore, time, bound, done }, as plain data. For its first `bound` seconds an act has
// the body, which nothing can hit. The rest of it goes on by itself.

import { houseOf } from './house.js';
import { RNG, deriveSeed } from '../core/rng.js';
import { foesOf } from './attacks.js';
import { cancelCast } from './castState.js';
import { applyEffects } from './effects.js';
import { richesOf } from './perkFactors.js';
import { gritFactor, worthOf } from './power.js';
import { canReach, inCircle, lastFit, pointAhead } from './shapes.js';
import { hasStatus } from './statuses.js';

/** What each highlight puts in it. An ordinary room is worth about a third of one. */
const FILLS = Object.freeze({ kill: 0.09, combo: 0.06, overkill: 0.04, closeCall: 0.25 });
const EPSILON = 1e-6;
/** Nothing can hit whoever has just had one, for as long as it takes to see where they are. */
const SAFE_AFTER = 0.4;

const WAVE = Object.freeze({ at: 0.25, bound: 0.45, radius: 5, push: 8 });
const LIGHTNING = Object.freeze({ at: 0.35, bound: 0.55, jumpAt: 0.6, jumpShare: 0.5 });
const CURTAIN = Object.freeze({ first: 0.3, gap: 0.13, beside: 0.35 });
const WELL = Object.freeze({ ahead: 2.5, opens: 0.3, bound: 0.45, tug: 0.25, closes: 1.8, reach: 2.5, radius: 3 });
const SHELLS = Object.freeze({ count: 12, first: 0.3, gap: 0.12, fall: 0.5, bound: 0.45, radius: 1.6, eachAtMost: 3, astray: [1.5, 4], push: 2.5 });
const VERDICT = Object.freeze({ at: 0.45, bound: 0.65 });
const SPOT_TRIES = 6;

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const INTERRUPT = Object.freeze({ kind: 'interrupt' });

/** Whether a press of it would be answered on this step, for `heldPress.js`: a roll and a leap are let end first. */
export function encoreMayStart({ body, cast, encore }) {
  return encore.charge < 1 || (!encore.act && !body.dodge && !cast?.leap);
}

/** Whether an act has the body, so that nothing else is answered. */
export const encoreHolds = ({ encore }) => encore.act !== null && encore.act.time < encore.act.bound;

/** Whether it is out of sight, between the first blow of an Encore that takes it from one to the next and the last. */
export const isVanished = ({ encore: { act } }) => act?.act === 'curtain' && act.time >= CURTAIN.first / 2;

/** Put so much more in somebody's. While one is under way it takes nothing. */
export function chargeEncore({ events }, { id, encore }, amount) {
  if (encore.act || encore.charge >= 1 || !(amount > 0)) return;
  const charge = encore.charge + amount;
  encore.charge = charge >= 1 - EPSILON ? 1 : charge;
  if (encore.charge === 1) events.emit('encoreReady', { id });
}

export class EncoreSystem {
  constructor(ctx) {
    this.ctx = ctx;
    const { events } = ctx;
    events.on('highlight', ({ id, kind }) => this.#fill(id, FILLS[kind] ?? 0));
    events.on('contestantDied', ({ id }) => this.#end(ctx.game.contestants.find((each) => each.id === id)));
    events.on('chamberChanged', () => { for (const contestant of ctx.game.contestants) this.#end(contestant); });
    events.on('runStarted', () => {
      for (const contestant of ctx.game.contestants) {
        this.#end(contestant);
        contestant.encore.charge = contestant.derived.startEncore;
      }
    });
  }

  /** What one does fills nothing: each would pay for the next. */
  #fill(id, amount) {
    const { game } = this.ctx;
    const contestant = game.contestants.find((each) => each.id === id);
    if (game.season && contestant) chargeEncore(this.ctx, contestant, amount * houseOf(game).watched * contestant.derived.encoreRate);
  }

  /** Everyone awake that a contestant fights, the nearest first. */
  #foes({ body }) {
    return foesOf(this.ctx.combat, body.side).filter(({ held }) => !held)
      .sort((a, b) => gapBetween(a, body) - gapBetween(b, body));
  }

  /** One blow of an act, and the status it `leaves`. */
  #strike(contestant, foe, { power, type, leaves = null }, { from = contestant.body, push = 0, crit = false, share = 1 } = {}) {
    if (!foe.alive) return;
    this.ctx.combat.hurt(foe, {
      amount: worthOf(contestant, { power, type }) * share * gritFactor(foe),
      type, crit, source: contestant.body, x: from.x, z: from.z, knockback: push, heavy: true, bypassGuard: true, shake: 0.25,
    });
    const { burstLeaves } = contestant.derived;
    for (const status of [leaves, burstLeaves]) if (status && foe.alive) this.ctx.combat.applyStatus(foe, status.id, status.seconds, { source: contestant.body });
  }

  #interrupt({ body }, foe) {
    if (foe.alive) applyEffects(this.ctx, { source: body, target: foe, record: { id: 'encore', effects: [INTERRUPT] }, from: body });
  }

  #tell({ id }, { act, type }, more) {
    this.ctx.events.emit('encoreLanded', { id, act, type, ...more });
  }

  #start(contestant) {
    const { game, rooms, combat, events } = this.ctx;
    const { id, body, encore, derived } = contestant;
    const why = encore.charge < 1 ? 'not_ready' : rooms.countsAsLive(body) ? null : 'not_live';
    if (why) {
      events.emit('encoreRefused', { id, reason: why });
      return;
    }
    cancelCast(contestant);
    combat.removeStatus(body, 'stunned');
    Object.assign(body, { attack: null, flinchTime: 0, vx: 0, vz: 0 });
    encore.charge = 0;
    encore.act = { ...derived.encore, type: derived.burstType ?? derived.encore.type, time: 0, done: 0, ...this.#plan(contestant, derived.encore) };
    if (encore.act.heal) combat.heal(body, encore.act.heal * body.maxHp);
    body.hold = 'rooted';
    body.castPose = { castKind: 'spell', castProgress: 0 };
    body.slipAway(encore.act.bound + SAFE_AFTER);
    const { act, type, bound, x = body.x, z = body.z } = encore.act;
    events.emit('encoreBegan', { id, act, type, x, z, seconds: bound, tick: game.tick });
  }

  /** What an act has to remember from its first step. */
  #plan({ id, body, derived }, { act, count = SHELLS.count }) {
    const { collision, game } = this.ctx;
    if (act === 'wave') return { bound: WAVE.bound };
    if (act === 'verdict') return { bound: VERDICT.bound };
    if (act === 'lightning') return { bound: LIGHTNING.bound, soaked: [] };
    // It is gone until it has been to everyone: `#curtain` says when.
    if (act === 'curtain') return { bound: CURTAIN.first + EPSILON, visited: [] };
    if (act === 'well') {
      const { x, z } = lastFit(collision, body, pointAhead(body, body.facing, WELL.ahead), body.radius);
      return { bound: WELL.bound, x, z };
    }
    // More of them come faster, and each foe is let off after its share of them.
    if (act === 'shells') return { bound: SHELLS.bound, count: count * derived.shellMult, falling: [], aimed: {}, seed: deriveSeed(game.runSeed, 'encore', id, game.tick) };
    throw new TypeError(`No such Encore: ${act}`);
  }

  #end({ body, cast, encore }) {
    if (!encore.act) return;
    encore.act = null;
    if (!cast) Object.assign(body, { hold: null, castPose: null });
  }

  /** Everyone near is hurt, pushed off and stopped. Each of these gives true once it is over. */
  #wave(contestant, act) {
    if (act.done || act.time < WAVE.at) return act.time >= act.bound;
    act.done = 1;
    const { body } = contestant;
    const near = this.#foes(contestant).filter((foe) => inCircle(body, WAVE.radius, foe) && canReach(this.ctx.collision, body, foe));
    this.#tell(contestant, act, { x: body.x, z: body.z, radius: WAVE.radius, points: null });
    for (const foe of near) {
      this.#interrupt(contestant, foe);
      this.#strike(contestant, foe, act, { push: WAVE.push });
    }
    return false;
  }

  /** Everyone awake at once: the harder the less Health each has with `missing`, or the more gold is on whoever calls it with `rich`. */
  #verdict(contestant, act) {
    if (act.done || act.time < VERDICT.at) return act.time >= act.bound;
    act.done = 1;
    const { body } = contestant;
    const { missing = 0, rich = 0 } = act;
    const foes = this.#foes(contestant);
    this.#tell(contestant, act, { x: body.x, z: body.z, radius: 0, points: foes.map(({ x, z }) => ({ x, z })) });
    for (const foe of foes) this.#strike(contestant, foe, act, { share: (1 + missing * (1 - foe.hp / foe.maxHp)) * (1 + rich * richesOf(contestant)) });
    return false;
  }

  /** From above, so nothing is in the way of it. Then one more from each Soaked foe to the next. */
  #lightning(contestant, act) {
    const { body } = contestant;
    if (act.done === 0 && act.time >= LIGHTNING.at) {
      act.done = 1;
      const foes = this.#foes(contestant);
      act.soaked = foes.filter((foe) => hasStatus(foe, 'soaked')).map(({ id }) => id);
      this.#tell(contestant, act, { x: body.x, z: body.z, radius: 0, points: foes.map(({ x, z }) => ({ x, z })) });
      for (const foe of foes) this.#strike(contestant, foe, act);
    }
    if (act.done === 1 && act.time >= LIGHTNING.jumpAt) {
      act.done = 2;
      const wet = this.#foes(contestant).filter(({ id }) => act.soaked.includes(id));
      for (const from of wet) {
        const to = wet.filter((foe) => foe !== from && foe.alive).sort((a, b) => gapBetween(a, from) - gapBetween(b, from))[0];
        if (!to) continue;
        this.ctx.events.emit('encoreJump', { id: contestant.id, type: act.type, fromX: from.x, fromZ: from.z, x: to.x, z: to.z });
        this.#strike(contestant, to, act, { from: { x: from.x, z: from.z }, share: LIGHTNING.jumpShare });
      }
    }
    return act.done === 2 && act.time >= act.bound;
  }

  /** Behind the nearest it has not been to, once each, and it comes back behind the last. */
  #curtain(contestant, act) {
    const { body } = contestant;
    if (act.time < CURTAIN.first + act.done * CURTAIN.gap - EPSILON) return false;
    const last = act.done ? act : body;
    const foe = this.#foes(contestant).filter(({ id }) => !act.visited.includes(id))
      .sort((a, b) => gapBetween(a, last) - gapBetween(b, last))[0];
    if (!foe) {
      if (act.done) {
        body.moveTo(act.x, act.z);
        body.facing = act.facing;
      }
      return true;
    }
    const facing = Number.isFinite(foe.facing) ? foe.facing : 0;
    const spot = lastFit(this.ctx.collision, foe, pointAhead(foe, facing + Math.PI, foe.radius + body.radius + CURTAIN.beside), body.radius);
    const fits = spot.x !== foe.x || spot.z !== foe.z;
    Object.assign(act, fits ? { x: spot.x, z: spot.z, facing } : { x: body.x, z: body.z, facing: body.facing });
    act.visited.push(foe.id);
    act.done += 1;
    act.bound = act.time + CURTAIN.gap * 2;
    body.slipAway(act.bound - act.time + SAFE_AFTER);
    this.#tell(contestant, act, { x: foe.x, z: foe.z, radius: 0, points: null });
    this.#strike(contestant, foe, act, { from: pointAhead(foe, facing + Math.PI, 1), crit: true });
    return false;
  }

  /** It drags in everyone awake, wherever they stand, and shuts on them. */
  #well(contestant, act) {
    const middle = { x: act.x, z: act.z };
    if (act.time >= WELL.closes) {
      this.#tell(contestant, act, { ...middle, radius: WELL.radius, points: null });
      for (const foe of this.#foes(contestant)) if (inCircle(middle, WELL.radius, foe)) this.#strike(contestant, foe, act, { from: middle });
      return true;
    }
    if (act.time < WELL.opens + act.done * WELL.tug - EPSILON) return false;
    act.done += 1;
    const record = { id: 'encore', effects: [INTERRUPT, { kind: 'pull', reach: WELL.reach, gap: 0.6 }] };
    for (const foe of this.#foes(contestant)) applyEffects(this.ctx, { source: contestant.body, target: foe, record, from: middle });
    return false;
  }

  /** Where the next shell goes: at whoever has had the fewest, and wide of somebody once all have had their share. */
  #aimShell(contestant, act) {
    const foes = this.#foes(contestant);
    if (foes.length === 0) return null;
    const had = ({ id }) => act.aimed[id] ?? 0;
    const foe = foes.reduce((least, each) => (had(each) < had(least) ? each : least));
    if (had(foe) < (SHELLS.eachAtMost * act.count) / SHELLS.count) {
      act.aimed[foe.id] = had(foe) + 1;
      return { x: foe.x, z: foe.z };
    }
    const { rooms, collision } = this.ctx;
    const room = rooms.roomAt(foe)?.id;
    const rng = new RNG(deriveSeed(act.seed, act.done));
    const [near, far] = SHELLS.astray;
    for (let i = 0; i < SPOT_TRIES; i += 1) {
      const spot = pointAhead(foe, rng.next() * Math.PI * 2, near + rng.next() * (far - near));
      // Past a wall the floor is free too, but it is not in the show.
      if (rooms.roomAt(spot)?.id === room && collision.isFree(spot.x, spot.z, 0.3)) return { x: spot.x, z: spot.z };
    }
    return { x: foe.x, z: foe.z };
  }

  #shells(contestant, act, dt) {
    const gap = (SHELLS.gap * SHELLS.count) / act.count;
    if (act.done < act.count && act.time >= SHELLS.first + act.done * gap - EPSILON) {
      const spot = this.#aimShell(contestant, act);
      act.done += 1;
      if (spot) {
        act.falling.push({ ...spot, time: SHELLS.fall });
        this.ctx.events.emit('encoreShell', { id: contestant.id, ...spot, radius: SHELLS.radius, seconds: SHELLS.fall });
      }
    }
    for (const shell of act.falling) shell.time -= dt;
    const landing = act.falling.filter(({ time }) => time <= EPSILON);
    act.falling = act.falling.filter(({ time }) => time > EPSILON);
    for (const { x, z } of landing) {
      this.#tell(contestant, act, { x, z, radius: SHELLS.radius, points: null });
      for (const foe of this.#foes(contestant)) {
        if (inCircle({ x, z }, SHELLS.radius, foe)) this.#strike(contestant, foe, act, { from: { x, z }, push: SHELLS.push });
      }
    }
    return act.done >= act.count && act.falling.length === 0;
  }

  #advance(contestant, dt) {
    const { id, body, encore, cast } = contestant;
    const { act } = encore;
    act.time += dt;
    const over = act.act === 'wave' ? this.#wave(contestant, act)
      : act.act === 'verdict' ? this.#verdict(contestant, act)
        : act.act === 'lightning' ? this.#lightning(contestant, act)
          : act.act === 'curtain' ? this.#curtain(contestant, act)
            : act.act === 'well' ? this.#well(contestant, act)
              : this.#shells(contestant, act, dt);
    if (over) {
      this.#end(contestant);
      this.ctx.events.emit('encoreEnded', { id, act: act.act, x: body.x, z: body.z });
    } else if (encoreHolds(contestant)) {
      body.hold = 'rooted';
      body.castPose = { castKind: 'spell', castProgress: Math.min(1, act.time / act.bound) };
    } else if (!cast && body.hold) {
      Object.assign(body, { hold: null, castPose: null });
    }
  }

  /** One step, before any skill is read: an act that has the body leaves none to be cast. */
  update(dt) {
    for (const contestant of this.ctx.game.contestants) {
      const { intent, body, encore } = contestant;
      if (intent.encorePressed && body.alive && !encore.act) this.#start(contestant);
      else if (encore.act) this.#advance(contestant, dt);
    }
  }
}
