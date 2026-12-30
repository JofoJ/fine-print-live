// The one way anything is hurt, and the bookkeeping around it: dummies and
// monsters as targets, hit-pause, camera shake, knockback and hit flashes.

import { comboFor } from './combos.js';
import { impactOf, lastPush } from './impact.js';
import { houseOf } from './house.js';
import { tickPace } from './pace.js';
import { pullOf, strikeOf } from './perkFactors.js';
import { canReach, moverOf } from './shapes.js';
import { BALLOON } from './content/live/monsterTuning.js';
import {
  DAMAGE_TYPES, KEPT_BY_CLEANSE, applyStatus, clearStatuses, dealtFactor, hasStatus, removeStatus, takenFactor,
  tickStatuses, typeFactor,
} from './statuses.js';

/** A blow this many times the Health a monster had left is an overkill, as in the main game. */
const OVERKILL_FACTOR = 2;
const CONDUCT_RANGE = 3;
const CONDUCT_SHARE = 0.5;
const INFECTED_SECONDS = 9;
// Many small steps do not add up exactly.
const EPSILON = 1e-6;

/** What a target does about a hit on its way in. A decoy takes it, and has done its job. */
function guardOf(target, hit) {
  if (target.kind !== 'decoy') return target.onIncomingHit?.(hit) ?? null;
  target.struck = true;
  return { blocked: true };
}

export class CombatSystem {
  constructor({ events = null, game = null, collision = null } = {}) {
    this.events = events;
    this.game = game;
    this.collision = collision;
    this.gravity = null; // What says how far a push goes, given by the sim: gravity.js.
    this.targets = new Map();
    /**
     * What may keep a contestant up, asked in order when a hit would down one:
     * (contestant, { dot }) => the share of maximum Health to stand at, or 0.
     */
    this.lastStands = [];
    /** Asked of every hit, but not of a status's: (source, target) => what it is worth, 1 for as it is. */
    this.terms = [];
    this.nextTargetId = 1;
    this.time = 0;
    this.lastHit = null;
    this.hitCount = 0;
    this.killCount = 0;
    this.blockedCount = 0;
    this.comboCounts = [0, 0, 0];
    this.rng = null; // the dice of the perks, given by the sim
    this.pulled = {}; // "who pulled target" -> when, for a perk that pays for a pull
    this.openings = {}; // "striker target" -> when it last hit it, for a perk that counts first hits
  }

  spawnDummy({
    x = 0, z = 0, hp = 60, radius = 0.42, weak = [], resist = [], immune = [], name = null,
    side = 'monster', grit = 0, // side 'contestant' stands in for an ally
  } = {}) {
    const px = Number(x);
    const pz = Number(z);
    const maxHp = Math.max(1, Number(hp) || 60);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('Dummy position must be finite');
    const id = `dummy-${this.nextTargetId}`;
    this.nextTargetId += 1;
    const target = {
      id,
      kind: 'dummy',
      name,
      side,
      stats: { grit },
      x: px,
      z: pz,
      radius: Number(radius) || 0.42,
      hp: maxHp,
      maxHp,
      alive: true,
      vx: 0,
      vz: 0,
      hitFlash: 0,
      stagger: 0,
      deadTimer: 0,
      lastHitBy: null,
      statuses: {},
      slowed: 0,
      regen: null,
      weak: [...weak],
      resist: [...resist],
      immune: [...immune],
    };
    this.targets.set(id, target);
    this.events?.emit('dummySpawned', { targetId: id, x: px, z: pz });
    return this.targetInfo(target);
  }

  /** Stand a dead target up at a spot, with full Health and nothing left of what was done to it. */
  respawn(target, { x, z }) {
    this.clearStatuses(target);
    Object.assign(target, {
      x, z, vx: 0, vz: 0, hp: target.maxHp, alive: true, hitFlash: 0, stagger: 0, deadTimer: 0, lastHitBy: null,
    });
  }

  /** Everyone on a side who is down, contestants first. */
  downed(side) {
    const bodies = (this.game?.contestants ?? []).map(({ body }) => body);
    return [...bodies, ...this.targets.values()].filter((target) => target.side === side && !target.alive);
  }

  /** Stand a downed target up where it fell, with a share of its maximum Health and no statuses. */
  revive(target, share) {
    const isContestant = typeof target.standUp === 'function';
    if (target.alive || !(isContestant || this.targets.has(target.id))) return;
    this.clearStatuses(target);
    const hp = Math.max(1, Math.round(share * target.maxHp));
    if (isContestant) target.standUp(hp);
    else Object.assign(target, { hp, alive: true, vx: 0, vz: 0, hitFlash: 0, stagger: 0, deadTimer: 0, lastHitBy: null });
    this.events?.emit('revived', { targetId: target.id, hp });
  }

  removeTarget(id) {
    return this.targets.delete(id);
  }

  clearDummies() {
    for (const [id, target] of this.targets) {
      if (target.kind === 'dummy') this.targets.delete(id);
    }
  }

  /** Every living combatant: contestants in list order, then monsters and dummies. */
  combatants() {
    const bodies = (this.game?.contestants ?? []).map(({ body }) => body);
    return [...bodies, ...this.targets.values()].filter(({ alive }) => alive);
  }

  /** The combatant with this id, alive or dead, or null. */
  byId(id) {
    const contestant = this.game?.contestants?.find((entry) => entry.id === id);
    return contestant?.body ?? this.targets.get(id) ?? null;
  }

  // ---- Statuses, with their events ---------------------------------------------

  applyStatus(target, id, seconds, options) {
    if (target.held) return false;
    const longer = id !== 'stunned' && options?.source && options.source.side !== target.side
      ? options.source.mods?.statusSeconds ?? 0 : 0;
    const wasBurning = hasStatus(target, 'burning');
    if (!applyStatus(target, id, seconds + longer, options)) return false;
    this.events?.emit('statusApplied', { targetId: target.id, id, seconds: target.statuses[id].time });
    if (wasBurning && !hasStatus(target, 'burning')) this.#emitEnded(target, 'burning');
    return true;
  }

  removeStatus(target, id) {
    if (!hasStatus(target, id)) return;
    removeStatus(target, id);
    this.#emitEnded(target, id);
  }

  /** End every status that a cleanse does not leave. */
  cleanse(target) {
    for (const id of Object.keys(target.statuses)) {
      if (!KEPT_BY_CLEANSE.includes(id)) this.removeStatus(target, id);
    }
  }

  /** End the statuses that help their holder in a fight. */
  strip(target) {
    this.removeStatus(target, 'shielded');
    this.removeStatus(target, 'hyped');
  }

  /** End every status, and a timed heal and a Slow with them. */
  clearStatuses(target) {
    const ids = Object.keys(target.statuses);
    target.regen = null;
    target.slowed = 0;
    if (target.rush) target.rush = 0;
    clearStatuses(target);
    for (const id of ids) this.#emitEnded(target, id);
  }

  #emitEnded(target, id) {
    this.events?.emit('statusEnded', { targetId: target.id, id });
  }

  // ---- Healing -------------------------------------------------------------------

  /**
   * Give Health back, less for one whom healing does less for: at once, or evenly over `seconds`. The amount is rounded, as
   * Health is always whole. Timed heals do not stack: the one with more left to give
   * stays. The `heal` event comes once, with the Health gained at once or the whole
   * amount a timed heal is going to offer.
   */
  heal(target, amount, seconds = 0) {
    const whole = Math.round(amount * (target.mods?.healTaken ?? 1));
    if (!target.alive || !(whole > 0) || !houseOf(this.game).healing) return;
    if (seconds > 0) {
      const { regen } = target;
      if (regen && regen.perSecond * regen.time >= whole) return;
      target.regen = { perSecond: whole / seconds, time: seconds, owed: regen?.owed ?? 0 };
      this.events?.emit('heal', { targetId: target.id, amount: whole });
      return;
    }
    const gained = Math.min(target.maxHp - target.hp, whole);
    if (whole > gained) this.events?.emit('healedOver', { targetId: target.id, amount: whole - gained });
    if (!(gained > 0)) return;
    target.hp += gained;
    this.events?.emit('heal', { targetId: target.id, amount: gained });
  }

  /** Pay out a timed heal in whole points. `owed` is the fraction of one it has yet to give. */
  #updateRegen(target, dt) {
    const { regen } = target;
    if (!regen) return;
    const over = regen.time - dt <= EPSILON;
    regen.owed += regen.perSecond * (over ? regen.time : dt);
    const points = Math.floor(regen.owed + EPSILON);
    regen.owed = Math.max(0, regen.owed - points);
    regen.time -= dt;
    if (houseOf(this.game).healing) target.hp = Math.min(target.maxHp, target.hp + points);
    if (target.hp >= target.maxHp) regen.owed = 0;
    if (over) target.regen = null;
  }

  /** Count every status, Slow and timed heal down, and deal the damage that falls due. */
  updateStatuses(dt) {
    for (const target of this.combatants()) {
      const before = Object.keys(target.statuses);
      const due = tickStatuses(target, dt);
      tickPace(target, dt);
      for (const id of before) if (!hasStatus(target, id)) this.#emitEnded(target, id);
      for (const { type, amount, sourceId } of due) {
        this.hurt(target, {
          amount, type, source: this.byId(sourceId), x: target.x, z: target.z, dot: true,
        });
      }
      this.#updateRegen(target, dt); // Gone if the damage killed it.
    }
  }

  // ---- Damage --------------------------------------------------------------------

  /**
   * The only way anything loses Health. `source` is the combatant that did it, or
   * null; `x` and `z` are where the hit came from. A `dot` hit is a status tick: it
   * passes i-frames and guards, moves nobody and sets off no combo, and only weakness
   * and resistance change its amount; `bypassGuard` passes guards alone. A `flat` hit
   * skips what the source's statuses do to damage. A `spread` hit is Conducted's: its
   * amount is only rounded, and it sets off no combo. A `soft` hit makes no monster flinch. A `proc` is a piece of gear's, and says so. Nothing hurts a monster that is
   * `held`. Returns null if nothing happened.
   */
  hurt(target, {
    amount,
    type,
    source = null,
    x,
    z,
    knockback = 0,
    heavy = false,
    comboStep = null,
    hitPause = 0,
    shake = 0,
    dot = false,
    soft = false,
    bypassGuard = false,
    flat = false,
    spread = false,
    crit = false,
    proc = false,
  }) {
    if (!DAMAGE_TYPES.includes(type)) throw new TypeError(`No such damage type: ${type}`);
    if (!target.alive || target.held || !(amount > 0)) return null;
    // A contestant's body, not a target of the contestants' side such as a stand-in ally.
    const isContestant = typeof target.takeDamage === 'function';
    if (isContestant && !dot && target.isInvulnerable()) {
      if (target.evade?.()) this.events?.emit('evaded', { id: target.id, sourceId: source?.id ?? null, x: target.x, z: target.z });
      return null;
    }

    // The first hit of a fight, for somebody insured against it.
    if (isContestant && !dot && target.waived) {
      target.waive();
      this.events?.emit('hitWaived', { id: target.id, x: target.x, z: target.z });
      return null;
    }

    knockback *= source?.mods?.pushMult ?? 1; // Whoever it is, and wherever: a push goes as far as it is fast.
    // A charge goes into the first hit of its holder's own.
    if (source?.charged && !dot && !proc && !spread) {
      type = source.charged;
      source.charged = null;
    }
    if (target.balloon > 0) knockback *= BALLOON.thrown;
    const direction = this.#pushDirection(target, source, x, z);
    const result = {
      targetId: target.id,
      sourceId: source?.id ?? null,
      side: source?.side ?? null,
      type,
      damage: 0,
      blocked: false,
      guardBroken: false,
      killed: false,
      combo: null,
      crit: false,
    };
    let felt = { hitPause, shake: dot ? 0 : shake };
    const emit = (name, more) => {
      const payload = {
        ...result, kind: target.kind, x: target.x, z: target.z, ...direction, heavy, comboStep, dot, shake: felt.shake, ...(proc && { proc }), ...more,
      };
      this.lastHit = payload;
      this.events?.emit(name, payload);
    };

    // A monster may block the hit, lose its guard to it, or burst whatever it deals.
    const guard = dot ? null : guardOf(target, { x, z, heavy, bypassGuard });
    if (guard?.blocked) {
      result.blocked = true;
      target.hitFlash = Math.max(target.hitFlash, 0.55);
      target.vx += direction.dirX * knockback * 0.2;
      target.vz += direction.dirZ * knockback * 0.2;
      this.blockedCount += 1;
      this.game?.triggerHitPause(Math.min(hitPause, 0.03));
      emit('blocked');
      return result;
    }
    result.guardBroken = Boolean(guard?.guardBroken);

    const combo = dot || spread ? null : comboFor(type, target);
    if (combo) result.combo = combo.id;
    if (combo?.id === 'steamed') result.noBurning = true;
    let scaled = amount;
    if (proc && spread) scaled *= pullOf(this, source, target);
    if (!spread) scaled *= typeFactor(target, type) * houseOf(this.game).dealt * (source?.might ?? 1); // What spreads has had them all.
    if (!spread && !dot) {
      scaled *= (flat ? 1 : dealtFactor(source)) * takenFactor(target);
      if (combo) scaled *= ((combo.id === 'steamed' && source?.mods?.steam) || combo.factor) * (source?.mods?.comboMult ?? 1);
      const strike = strikeOf(this, source, target, { crit, swung: comboStep !== null });
      scaled *= strike.factor;
      for (const term of this.terms) scaled *= term(source, target);
      result.crit = strike.crit;
    }
    const worth = Math.max(1, Math.round(scaled + EPSILON));
    // A hit that leaves so little may take the rest too, but for a boss's.
    const forecloses = !dot && !isContestant && !target.boss && target.hp - worth < target.maxHp * (source?.mods?.foreclose ?? 0);
    // Only the Health that comes off. A lethal guard takes it all.
    // One that lies where it fell has no defence left, whatever it had got back.
    result.damage = guard?.lethal || forecloses || target.downFor > 0 ? target.hp : Math.min(worth, target.hp);
    if (isContestant) {
      if (!dot) this.game?.triggerHitPause(hitPause);
      const standAt = result.damage >= target.hp ? this.#lastStand(target, { dot }) : 0;
      target.takeDamage(result.damage, { ...direction, knockback, dot, standAt });
      if (!dot) this.gravity?.throwOff(target, direction, knockback, { x, z });
      result.killed = !target.alive;
      this.events?.emit('contestantHit', {
        id: target.id, ...result, hp: target.hp, x: target.x, z: target.z, ...direction, dot, shake: felt.shake,
      });
      if (standAt > 0) this.events?.emit('stoodUp', { id: target.id, hp: target.hp, x: target.x, z: target.z });
      if (result.killed) {
        this.clearStatuses(target);
        this.events?.emit('contestantDied', { id: target.id, x: target.x, z: target.z });
      }
      if (combo) this.#followCombo(combo, target, result, source);
      return result;
    }

    // A monster may go down in place of dying: it is left with nothing but its last point.
    if (result.damage >= target.hp && target.onLethal?.()) result.damage = target.hp - 1;
    const overkill = !dot && result.damage >= target.hp && worth >= target.hp * OVERKILL_FACTOR;
    target.hp = Math.max(0, target.hp - result.damage);
    result.killed = target.hp <= 0;
    target.hitFlash = 1;
    target.lastHitBy = result.sourceId;
    if (!dot) {
      if (!soft) target.stagger = Math.max(target.stagger, heavy ? 0.5 : 0.24);
      const { killed } = result;
      const boss = Boolean(target.boss);
      const push = killed ? lastPush({ knockback, overkill, boss }) : knockback;
      target.vx += direction.dirX * push;
      target.vz += direction.dirZ * push;
      // What a contestant does is felt for what it did; a trap's blow, and the ticks of
      // what stands on the floor, for what they ask.
      if (source?.side === 'contestant' && !soft) {
        felt = impactOf({ ...felt, share: result.damage / target.maxHp, crit: result.crit, killed, overkill, boss });
      }
      if (!soft) this.game?.triggerHitPause(felt.hitPause);
    }
    this.hitCount += 1;
    if (comboStep !== null && comboStep < this.comboCounts.length) this.comboCounts[comboStep] += 1;
    if (result.killed) {
      target.alive = false;
      target.deadTimer = 0;
      this.killCount += 1;
      target.onDeath?.();
    }
    emit('hit', { overkill });
    if (result.killed) {
      const { statuses } = target;
      this.clearStatuses(target);
      this.events?.emit('kill', {
        targetId: target.id,
        kind: target.kind,
        x: target.x,
        z: target.z,
        by: result.sourceId,
        sourceId: result.sourceId,
        side: result.side,
        comboStep,
        heavy,
        unpaid: Boolean(target.unpaid),
        overkill,
        statuses, // as it had them
      });
    }
    const { critLeaves = null } = source?.mods ?? {};
    if (critLeaves && result.crit && !result.killed) this.applyStatus(target, critLeaves.id, critLeaves.seconds, { source });
    if (combo) this.#followCombo(combo, target, result, source);
    return result;
  }

  /** The share of its Health a contestant about to go down stands up at, or 0. The first to give one is the only one used. */
  #lastStand(body, blow) {
    const contestant = this.game?.contestants?.find((entry) => entry.body === body);
    if (!contestant) return 0;
    for (const stand of this.lastStands) {
      const share = stand(contestant, blow);
      if (share > 0) return share;
    }
    return 0;
  }

  /** The `combo` event, and what a combo does besides its damage factor. */
  #followCombo({ id, name, on }, target, result, source) {
    const { targetId, sourceId, damage } = result;
    const { x, z } = target;
    this.events?.emit('combo', { id, name, targetId, sourceId, x, z });
    if (id === 'steamed' || id === 'flare_up') this.removeStatus(target, on);
    if (id === 'infected') this.applyStatus(target, 'poisoned', INFECTED_SECONDS, { source });
    if (id !== 'conducted') return;
    const spread = source?.mods?.spreadMult ?? 1;
    for (const other of this.combatants()) {
      if (other === target || other.side === source?.side || !hasStatus(other, 'soaked')) continue;
      if (Math.hypot(other.x - x, other.z - z) > CONDUCT_RANGE) continue;
      if (!canReach(this.collision, { x, z }, other)) continue;
      this.hurt(other, {
        amount: damage * CONDUCT_SHARE * spread, type: 'shock', source, x, z, bypassGuard: true, spread: true,
      });
    }
  }

  /** Unit vector from the hit to its target; on the same spot, the way the source faces, or backwards. */
  #pushDirection(target, source, x, z) {
    const dx = target.x - x;
    const dz = target.z - z;
    const distance = Math.hypot(dx, dz);
    if (distance > 1e-6) return { dirX: dx / distance, dirZ: dz / distance };
    const attacker = source === target ? null : source;
    const facing = attacker?.facing ?? (target.facing ?? 0) + Math.PI;
    return { dirX: Math.sin(facing), dirZ: Math.cos(facing) };
  }

  update(dt, time) {
    const step = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
    this.time = time;
    for (const target of this.targets.values()) {
      if ((target.vx !== 0 || target.vz !== 0) && !this.gravity?.carryThrown(target, step)) {
        let nx = target.x + target.vx * step;
        let nz = target.z + target.vz * step;
        if (this.collision) {
          const resolved = this.collision.moveCircle(target, { x: nx, z: nz }, target.radius, { as: moverOf(target) });
          nx = resolved.x;
          nz = resolved.z;
          for (const contact of resolved.contacts) {
            const into = target.vx * contact.nx + target.vz * contact.nz;
            if (into < 0) {
              target.vx -= into * contact.nx;
              target.vz -= into * contact.nz;
            }
          }
        }
        target.x = nx;
        target.z = nz;
        const damp = Math.exp(-7 * step);
        target.vx *= damp;
        target.vz *= damp;
        if (Math.hypot(target.vx, target.vz) < 0.02) {
          target.vx = 0;
          target.vz = 0;
        }
      }
      target.hitFlash = Math.max(0, target.hitFlash - step * 7);
      target.stagger = Math.max(0, target.stagger - step);
      if (!target.alive) target.deadTimer += step;
    }
    this.gravity?.settle();
  }

  targetInfo(target) {
    return {
      id: target.id,
      kind: target.kind,
      name: target.name ?? null,
      x: target.x,
      z: target.z,
      radius: target.radius,
      hp: target.hp,
      maxHp: target.maxHp,
      alive: target.alive,
      hitFlash: Number(target.hitFlash.toFixed(3)),
      stagger: Number(target.stagger.toFixed(3)),
      vx: Number(target.vx.toFixed(3)),
      vz: Number(target.vz.toFixed(3)),
      deadTimer: Number(target.deadTimer.toFixed(3)),
      statuses: Object.keys(target.statuses),
    };
  }

  /**
   * Hits, counts and targets as plain data. Monsters are listed by id; EnemySystem's
   * snapshot holds them.
   */
  snapshot() {
    const { events, game, collision, gravity, targets, lastStands, terms, rng, ...state } = this;
    return structuredClone({
      ...state,
      rng: rng?.snapshot() ?? null,
      targets: [...targets.values()].map((target) => (target.isEnemy ? target.id : target)),
    });
  }

  getInfo() {
    return {
      targets: [...this.targets.values()].map((target) => this.targetInfo(target)),
      targetCount: this.targets.size,
      aliveTargets: [...this.targets.values()].filter((target) => target.alive).length,
      hitCount: this.hitCount,
      blockedCount: this.blockedCount,
      killCount: this.killCount,
      comboCounts: [...this.comboCounts],
      lastHit: this.lastHit ? { ...this.lastHit } : null,
      hitPause: this.game ? Number(this.game.hitPause.toFixed(4)) : 0,
    };
  }
}
