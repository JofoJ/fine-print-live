// The gravity switches of Low Orbit: one to a room, that anybody may throw with Interact, in a
// fight or out of it. With it down the room is light: a blow throws whoever it hits two and a half
// times as far, on both sides, and whoever a throw carries into something solid is hurt by it. A floor
// has them if its drawing gives `switches`; on any other `game.gravity.switches` is empty and nothing
// here does anything. A room without one, and every hall, has its weight.
//
// Light is no more speed, only less grip: a push is what it always was, and dies away slower. So
// nothing is harder to see coming, and nobody loses hold of their contestant for any longer. The
// 0.26 s of a flinch are the same, and what is left of the throw after it is a drift that they can
// walk against, and that a dodge ends.
//
// All of it is plain data in `game.gravity`:
//   switches   one for each room that has one, in the order of the drawing:
//     id, roomId, x, z   what it is called in a save, and where it stands
//     starts             whether its room is light before anybody has touched it
//     light              whether the room is light now
//     turning            the seconds until it is the other way, or 0
//     lock               the seconds until it can be thrown again, or 0
//     by                 who threw it last, by their id: a contestant, a monster, or null
//   adrift     contestant id -> { vx, vz }, what they still have of a throw, in metres a second
//   slammed    the id of a body -> the seconds until something solid can hurt it again
//
// Nobody leaves their room by it. Whoever is thrown goes in pieces no longer than their own radius,
// each through the same collision as a walk, so there is no speed at which one goes through a wall, a
// door that is shut, or a post. tests/unit/gravity.test.mjs throws everybody at everything.
//
// Whoever throws a switch has it for LOCK_SECONDS. That is the whole of the rule for two who do not
// agree: the last to press decides, and cannot be answered at once. Of two on one step the first of
// `game.contestants` has it.
//
// A room that is as nobody had ever opened it has its switch as it was drawn. What a save has to hold
// is what `record` gives: which way each room was left.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { CARRIED, moverOf } from './shapes.js';

/** How long the room takes to change once the switch is thrown: time to see who did it, and to plant your feet. */
export const CHANGE_SECONDS = 0.5;
/** How long a switch that has been thrown stays so. */
export const LOCK_SECONDS = 4;

/** What a push dies away by in a second, as a rate: with weight, as in combat.js and contestantBody.js, and without. */
export const GRIP = 7;
export const LIGHT_GRIP = 2.8;
/** That of a kind that `floats`. */
export const AFLOAT_GRIP = 1.9;
/**
 * What a contestant keeps of a push as a drift, beside the flinch. A flinch alone covers 0.12 m for
 * each metre a second of a push; with this it comes to 0.30, which is what LIGHT_GRIP does for a monster.
 */
export const DRIFT = 0.5;
/** What a flinch covers by itself, in metres for each metre a second, and how near to whoever pulls a pull may bring them. */
const FLINCH_FAR = 0.13;
const PULL_GAP = 1.05;
/** How much further a dodge goes in a light room, in the same time: a quarter. It is no longer safe for it. */
export const DODGE_FURTHER = 0.25;
/** How much longer what is lobbed or falls stays up in a light room, whoever's it is. */
export const HANG = 1.5;
/** What a blow does to a kind that is `softer` this way up, as a multiple, if it has no `softerBy` of its own. Only where there is a switch to choose with. */
export const SOFTER = 1.4;
/** Below this many metres a second, somebody has come to rest. */
const STILL = 0.02;

/**
 * Being thrown into something solid, in a light room. `speed` is the least that it takes, straight at it, in
 * metres a second; `share` is what it costs, of maximum Health. It never kills a contestant. `again` is
 * how long the same body is let off after one.
 */
export const SLAM = Object.freeze({
  speed: Object.freeze({ monster: 3.2, contestant: 2.4 }),
  share: Object.freeze({ monster: 0.04, boss: 0.01, contestant: 0.05 }),
  stun: 0.8,
  again: 2.5,
});

/** A piece of a throw may be as long as the radius of whoever is thrown, and no longer. */
const EPSILON = 1e-9;

/** The gravity of a floor as it starts. */
export function newGravity(dungeon) {
  return {
    switches: (dungeon?.switches ?? []).map(({ id, roomId, x, z, starts }) => ({
      id, roomId, x, z, starts, light: starts, turning: 0, lock: 0, by: null,
    })),
    adrift: {},
    slammed: {},
  };
}

/** Which way a switch stands: what its room is, or is about to be. */
export const isDown = ({ light, turning }) => (turning > 0 ? !light : light);

/** What one tick leaves of a push. */
export const keptOf = (grip, step) => Math.exp(-grip * step);

/** How far a push of this speed carries a monster in all, with this much grip. */
export const thrownBy = (speed, grip) => speed / grip;

/**
 * Move a body that has been thrown, in pieces no longer than its radius. It slides along whatever it
 * meets, and may not end where there is no floor. Returns the velocity that is left of the one it had, and
 * `into`, how fast it met what it met, straight at it.
 */
export function glide(collision, body, { vx, vz }, step, options) {
  const pieces = Math.max(1, Math.ceil((Math.hypot(vx, vz) * step) / body.radius - EPSILON));
  const each = step / pieces;
  const left = { vx, vz };
  let into = 0;
  // A contestant that is wedged in stays where it is, as in its own steps.
  const move = body.side === 'contestant' ? 'stepCircle' : 'moveCircle';
  for (let i = 0; i < pieces; i += 1) {
    const to = { x: body.x + left.vx * each, z: body.z + left.vz * each };
    const { x, z, contacts } = collision[move](body, to, body.radius, { ...options, ...(options.also && { from: { x: body.x, z: body.z } }) });
    if (collision.hasFloor(x, z)) Object.assign(body, { x, z });
    for (const { nx, nz } of contacts) {
      const against = -(left.vx * nx + left.vz * nz);
      if (against <= 0) continue;
      into = Math.max(into, against);
      left.vx += against * nx;
      left.vz += against * nz;
    }
  }
  return { ...left, into };
}

/**
 * One step of the count of a boss that `counts`: `{ from, enraged, light, heavy }`, the seconds it counts from,
 * those once it is enraged, and the move that comes at nothing in a light room and in one with its weight.
 * Returns the id of that move once the count is out and nothing else is being done, or null: so the room is asked
 * as the move begins, and never before. It stands still while that move is promised or made, and begins again after it.
 */
export function stepCount(enemy, counts, light, step) {
  const from = enemy.enraged ? counts.enraged : counts.from;
  const isLaunch = (moveId) => moveId === counts.light || moveId === counts.heavy;
  if (isLaunch(enemy.queued?.move) || (enemy.state !== 'chase' && isLaunch(enemy.move))) return null;
  // Below the number it now counts from, it goes on. Above it, it skips what is between.
  enemy.count = Math.max(0, Math.min(from, enemy.count ?? from) - step);
  if (enemy.count > EPSILON || enemy.state !== 'chase') return null;
  enemy.count = from;
  return light ? counts.light : counts.heavy;
}

export class GravitySystem {
  /** `kinds` is the table that says who `grips`, who `floats`, who is `softer` one way up and who has a `slamStun` of its own. */
  constructor(ctx, { kinds = LIVE_MONSTERS } = {}) {
    this.ctx = ctx;
    this.kinds = kinds;
    this.met = []; // who met something solid in the step of combat.update that is going on: empty between steps
  }

  /** Put the switches of a floor up, as they were drawn. */
  load(dungeon) {
    this.ctx.game.gravity = newGravity(dungeon);
    this.met = [];
  }

  // ---- What others ask --------------------------------------------------------

  /** The switch of a room, or null. */
  switchOf(roomId) {
    return this.ctx.game.gravity.switches.find((each) => each.roomId === roomId) ?? null;
  }

  /** Whether a room is light now. */
  isLightRoom(roomId) {
    return this.switchOf(roomId)?.light ?? false;
  }

  /** Whether whatever is at a point, or is a monster of a room, has no weight. */
  isLight(thing) {
    const { game, rooms } = this.ctx;
    if (game.gravity.switches.length === 0) return false;
    return this.isLightRoom(thing.roomId ?? rooms.roomAt(thing)?.id ?? null);
  }

  /** What a push of a monster dies away by where it is. */
  gripOf(target) {
    const { grips = false, floats = false } = this.kinds[target.kind] ?? {};
    if (grips || !this.isLight(target)) return GRIP;
    return floats ? AFLOAT_GRIP : LIGHT_GRIP;
  }

  /** How many times as far as with its weight a push carries this monster here: a pull is made weaker by it, to end at whoever pulls. */
  furtherBy(target) {
    return GRIP / this.gripOf(target);
  }

  /** What a blow at this target is multiplied by, for combat.terms: more if its room is the way up that it is `softer`. */
  softenedBy(target) {
    const { softer = null, softerBy = SOFTER } = this.kinds[target.kind] ?? {};
    const each = softer && this.switchOf(target.roomId);
    return each && each.light === (softer === 'light') ? softerBy : 1;
  }

  /** What the delay of a shape is multiplied by where it comes down. */
  hangOf({ lobbed = false, falls = false }, point) {
    return (lobbed || falls) && this.isLight(point) ? HANG : 1;
  }

  /** Whether a move that is only for a light room, or only for one with its weight, may be made here. */
  allows({ when = null }, roomId) {
    return when === null || (when === 'light') === this.isLightRoom(roomId);
  }

  // ---- The switch -------------------------------------------------------------

  /** A contestant presses Interact at a switch. Returns whether it went over. */
  press(contestantId, switchId) {
    const each = this.ctx.game.gravity.switches.find(({ id }) => id === switchId);
    if (!each) return false;
    if (each.lock > 0) {
      this.#emit('switchHeld', each, { id: contestantId, seconds: each.lock });
      return false;
    }
    this.#throw(each, contestantId);
    return true;
  }

  /** Whether a monster that throws a switch `to` 'light', 'heavy', 'other' or 'start', how it was drawn, would change anything now. */
  mayCue(roomId, to) {
    const each = this.switchOf(roomId);
    return each !== null && each.lock <= 0 && this.#wants(each, to) !== isDown(each);
  }

  /** Throw a room's switch for one of its monsters. It has to wait for the lock as anybody does. */
  cue(roomId, to, by = null) {
    if (this.mayCue(roomId, to)) this.#throw(this.switchOf(roomId), by);
  }

  #wants(each, to) {
    return { light: true, heavy: false, start: each.starts, other: !isDown(each) }[to];
  }

  #throw(each, by) {
    Object.assign(each, { turning: CHANGE_SECONDS, lock: LOCK_SECONDS, by });
    this.#emit('switchThrown', each, { light: isDown(each), seconds: CHANGE_SECONDS });
  }

  #emit(name, { id, roomId, x, z, by }, more = {}) {
    this.ctx.events?.emit(name, { switchId: id, roomId, x, z, by, ...more });
  }

  // ---- Whoever is thrown ------------------------------------------------------

  /**
   * One step of a monster's push, for combat.update. False if it has its weight: then it is done there, as on
   * any floor. Who has met something hard enough is seen to in `settle`, once all have moved.
   */
  carryThrown(target, step) {
    const grip = this.gripOf(target);
    if (grip === GRIP) return false;
    const { vx, vz, into } = glide(this.ctx.collision, target, target, step, { as: moverOf(target) });
    const kept = keptOf(grip, step);
    Object.assign(target, { vx: vx * kept, vz: vz * kept });
    if (Math.hypot(target.vx, target.vz) < STILL) Object.assign(target, { vx: 0, vz: 0 });
    if (into >= SLAM.speed.monster) this.met.push({ target, into });
    return true;
  }

  /** Hurt everybody who has met something solid in this step. After the loop of combat.update, as it may be the end of them. */
  settle() {
    for (const { target, into } of this.met.splice(0)) this.#slam(target, into);
  }

  /**
   * What a blow from a point leaves a contestant adrift with, beside the flinch. A steady one is not moved, and nor is a
   * dead one. One that pulls, whose push is below 0, brings nobody further than to whoever pulls.
   */
  throwOff(body, { dirX, dirZ }, knockback, from = null) {
    const { adrift, switches } = this.ctx.game.gravity;
    if (switches.length === 0) return;
    delete adrift[body.id];
    if (!body.alive || body.steady || knockback === 0 || !this.isLight(body)) return;
    let speed = knockback * DRIFT;
    if (knockback < 0 && from) {
      const left = Math.max(0, Math.hypot(body.x - from.x, body.z - from.z) - PULL_GAP + knockback * FLINCH_FAR);
      speed = -Math.min(-speed, left * LIGHT_GRIP);
    }
    if (speed !== 0) adrift[body.id] = { vx: dirX * speed, vz: dirZ * speed };
  }

  /** A monster is thrown back by its own move. With its weight it stands. */
  recoil(enemy, force) {
    if (this.gripOf(enemy) === GRIP) return;
    enemy.vx -= Math.sin(enemy.facing) * force;
    enemy.vz -= Math.cos(enemy.facing) * force;
  }

  #slam(target, into) {
    const { game, combat, events } = this.ctx;
    const { slammed } = game.gravity;
    if (!target.alive || target.held || slammed[target.id] > 0) return;
    slammed[target.id] = SLAM.again;
    const { id, x, z } = target;
    const isContestant = target.side === 'contestant';
    const share = this.kinds[target.kind]?.slamShare ?? SLAM.share[isContestant ? 'contestant' : target.boss ? 'boss' : 'monster'];
    // The last point of a contestant is not the wall's to take.
    const amount = isContestant ? Math.min(target.hp - 1, Math.round(target.maxHp * share)) : target.maxHp * share;
    events?.emit('slammed', { targetId: id, kind: target.kind ?? null, x, z, into, contestant: isContestant });
    const blow = { amount, type: 'blunt', x, z, bypassGuard: true };
    // It comes straight after the blow that threw them, whose moment of safety it is not to be lost in, and it is no second flinch.
    if (isContestant) combat.hurt(target, { ...blow, dot: true });
    // To the credit of whoever hit it last. It sets nothing off, neither a combo nor a piece of gear.
    else combat.hurt(target, { ...blow, source: combat.byId(target.lastHitBy), spread: true, proc: true, soft: true });
    const stun = this.kinds[target.kind]?.slamStun ?? (target.boss || isContestant ? 0 : SLAM.stun);
    if (target.alive && stun > 0) combat.applyStatus(target, 'stunned', stun);
  }

  /** Nobody is adrift any more: after a death, when they stand up somewhere else. */
  still() {
    Object.assign(this.ctx.game.gravity, { adrift: {}, slammed: {} });
  }

  // ---- A step -----------------------------------------------------------------

  /** After the bodies have moved, and before the monsters do. */
  update(dt) {
    const { game } = this.ctx;
    const { switches, slammed } = game.gravity;
    if (switches.length === 0) return;
    for (const each of switches) this.#turn(each, dt);
    for (const id of Object.keys(slammed)) {
      slammed[id] -= dt;
      if (slammed[id] <= EPSILON) delete slammed[id];
    }
    for (const contestant of game.contestants) this.#carry(contestant, dt);
    for (const id of Object.keys(game.gravity.adrift)) if (!game.contestants.some((each) => each.id === id)) delete game.gravity.adrift[id];
  }

  /** A switch on its way over, and its lock. In a room that is as nobody had ever opened it, it is as it was drawn. */
  #turn(each, dt) {
    const state = this.ctx.rooms.byId(each.roomId)?.state; // The practice room has none.
    if (state === 'unseen' || state === 'hold') {
      Object.assign(each, { light: each.starts, turning: 0, lock: 0, by: null });
      return;
    }
    each.lock = each.lock - dt > EPSILON ? each.lock - dt : 0;
    if (each.turning <= 0) return;
    each.turning -= dt;
    if (each.turning > EPSILON) return;
    Object.assign(each, { light: !each.light, turning: 0 });
    this.#emit('gravitySet', each, { light: each.light });
  }

  /** What a light room does to one contestant besides their own step: a dodge goes on further, and a throw goes on after the flinch. */
  #carry({ id, body }, dt) {
    const { collision, game: { gravity: { adrift } } } = this.ctx;
    const light = !body.dead && this.isLight(body);
    if (body.dead || body.dodge) delete adrift[id]; // A dodge is how to stop.
    if (light && body.dodge) glide(collision, body, { vx: body.vx * DODGE_FURTHER, vz: body.vz * DODGE_FURTHER }, dt, { as: 'contestant' });
    const drift = adrift[id];
    if (!drift) return;
    // As for a flinch, a push takes nobody into a Curtain.
    const { vx, vz, into } = glide(collision, body, drift, dt, { as: 'contestant', also: CARRIED });
    const kept = keptOf(light ? LIGHT_GRIP : GRIP, dt);
    if (Math.hypot(vx, vz) * kept < STILL) delete adrift[id];
    else Object.assign(drift, { vx: vx * kept, vz: vz * kept });
    if (light && into >= SLAM.speed.contestant) this.#slam(body, into);
  }

  // ---- The save ---------------------------------------------------------------

  /** What a save holds of the gravity of this floor: which way each switch stands. Nobody is saved in the air. */
  record() {
    return this.ctx.game.gravity.switches.map((each) => ({ id: each.id, light: isDown(each) }));
  }

  /**
   * Put them back as `record` gave them, with no event: after the floor's rooms are back, as one in a room nobody has
   * cleared goes back to how it was drawn. One that this floor does not have is passed over, and so is what is no answer.
   */
  restore(records) {
    for (const { id, light } of records) {
      const each = this.ctx.game.gravity.switches.find((other) => other.id === id);
      if (each && typeof light === 'boolean') Object.assign(each, { light, turning: 0, lock: 0, by: null });
    }
  }
}
