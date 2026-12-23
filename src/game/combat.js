// The one way anything is hurt, and the bookkeeping around it: dummies and
// monsters as targets, hit-pause, camera shake, knockback and hit flashes.

import { comboFor } from './combos.js';
import {
  DAMAGE_TYPES, applyStatus, clearStatuses, dealtFactor, hasStatus, removeStatus, tickStatuses, typeFactor,
} from './statuses.js';

const CONDUCT_RANGE = 3;
const CONDUCT_SHARE = 0.5;
const INFECTED_SECONDS = 4;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export class CombatSystem {
  constructor({ events = null, game = null, collision = null } = {}) {
    this.events = events;
    this.game = game;
    this.collision = collision;
    this.targets = new Map();
    this.nextTargetId = 1;
    this.shake = 0;
    this.time = 0;
    this.lastHit = null;
    this.hitCount = 0;
    this.killCount = 0;
    this.blockedCount = 0;
    this.comboCounts = [0, 0, 0];
  }

  triggerPauseAndShake(hitPause, shake) {
    if (this.game && hitPause > 0) this.game.triggerHitPause(hitPause);
    if (shake > 0) this.shake = Math.max(this.shake, shake);
  }

  spawnDummy({
    x = 0, z = 0, hp = 60, radius = 0.42, weak = [], resist = [], name = null,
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
      side: 'monster',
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
      weak: [...weak],
      resist: [...resist],
    };
    this.targets.set(id, target);
    this.events?.emit('dummySpawned', { targetId: id, x: px, z: pz });
    return this.targetInfo(target);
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
    const wasBurning = hasStatus(target, 'burning');
    if (!applyStatus(target, id, seconds, options)) return false;
    this.events?.emit('statusApplied', { targetId: target.id, id, seconds: target.statuses[id].time });
    if (wasBurning && !hasStatus(target, 'burning')) this.#emitEnded(target, 'burning');
    return true;
  }

  removeStatus(target, id) {
    if (!hasStatus(target, id)) return;
    removeStatus(target, id);
    this.#emitEnded(target, id);
  }

  clearStatuses(target) {
    const ids = Object.keys(target.statuses);
    clearStatuses(target);
    for (const id of ids) this.#emitEnded(target, id);
  }

  #emitEnded(target, id) {
    this.events?.emit('statusEnded', { targetId: target.id, id });
  }

  /** Count every status down, and deal the damage that falls due. */
  updateStatuses(dt) {
    for (const target of this.combatants()) {
      const before = Object.keys(target.statuses);
      const due = tickStatuses(target, dt);
      for (const id of before) if (!hasStatus(target, id)) this.#emitEnded(target, id);
      for (const { type, amount, sourceId } of due) {
        this.hurt(target, {
          amount, type, source: this.byId(sourceId), x: target.x, z: target.z, dot: true,
        });
      }
    }
  }

  // ---- Damage --------------------------------------------------------------------

  /**
   * The only way anything loses Health. `source` is the combatant that did it, or
   * null; `x` and `z` are where the hit came from. A `dot` hit is a status tick: it
   * passes i-frames and guards, moves nobody and sets off no combo; `noCombo` asks
   * for the last alone. A `flat` hit skips what the source's statuses do to damage.
   * Returns null if nothing happened.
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
    bypassGuard = false,
    noCombo = false,
    flat = false,
  }) {
    if (!DAMAGE_TYPES.includes(type)) throw new TypeError(`No such damage type: ${type}`);
    if (!target.alive || !(amount > 0)) return null;
    const isContestant = target.side === 'contestant';
    if (isContestant && !dot && target.isInvulnerable()) return null;

    const direction = this.#pushDirection(target, source, x, z);
    const result = {
      targetId: target.id,
      sourceId: source?.id ?? null,
      side: source?.side ?? null,
      type,
      damage: 0,
      absorbed: 0,
      blocked: false,
      guardBroken: false,
      killed: false,
      combo: null,
    };
    const emit = (name) => {
      const payload = {
        ...result, kind: target.kind, x: target.x, z: target.z, ...direction, heavy, comboStep, dot,
      };
      this.lastHit = payload;
      this.events?.emit(name, payload);
    };

    // A monster may block the hit, lose its guard to it, or burst whatever it deals.
    const guard = dot ? null : target.onIncomingHit?.({ x, z, heavy, bypassGuard });
    if (guard?.blocked) {
      result.blocked = true;
      target.hitFlash = Math.max(target.hitFlash, 0.55);
      target.vx += direction.dirX * knockback * 0.2;
      target.vz += direction.dirZ * knockback * 0.2;
      this.blockedCount += 1;
      this.triggerPauseAndShake(Math.min(hitPause, 0.03), shake * 0.5);
      emit('blocked');
      return result;
    }
    result.guardBroken = Boolean(guard?.guardBroken);

    const combo = dot || noCombo ? null : comboFor(type, target);
    if (combo) result.combo = combo.id;
    if (combo?.id === 'steamed') result.noBurning = true;
    const factor = (flat ? 1 : dealtFactor(source)) * typeFactor(target, type) * (combo?.factor ?? 1);
    const dealt = Math.max(1, Math.round(amount * factor));
    result.absorbed = this.#absorb(target, dealt);
    // Only the Health that comes off. A lethal guard takes it all, once anything gets past the shield.
    const past = dealt - result.absorbed;
    result.damage = guard?.lethal && past > 0 ? target.hp : Math.min(past, target.hp);
    if (!dot) this.triggerPauseAndShake(hitPause, shake);

    if (isContestant) {
      target.takeDamage(result.damage, { ...direction, knockback, dot });
      result.killed = !target.alive;
      this.events?.emit('contestantHit', {
        id: target.id, ...result, hp: target.hp, x: target.x, z: target.z, ...direction, dot,
      });
      if (result.killed) {
        this.clearStatuses(target);
        this.events?.emit('contestantDied', { id: target.id, x: target.x, z: target.z });
      }
      if (combo) this.#followCombo(combo, target, result, source);
      return result;
    }

    target.hp = Math.max(0, target.hp - result.damage);
    target.hitFlash = 1;
    target.lastHitBy = result.sourceId;
    if (!dot) {
      target.stagger = Math.max(target.stagger, heavy ? 0.5 : 0.24);
      target.vx += direction.dirX * knockback;
      target.vz += direction.dirZ * knockback;
    }
    result.killed = target.hp <= 0;
    this.hitCount += 1;
    if (comboStep !== null && comboStep < this.comboCounts.length) this.comboCounts[comboStep] += 1;
    if (result.killed) {
      target.alive = false;
      target.deadTimer = 0;
      this.killCount += 1;
      target.onDeath?.();
    }
    emit('hit');
    if (result.killed) {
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
      });
    }
    if (combo) this.#followCombo(combo, target, result, source);
    return result;
  }

  /** The `combo` event, and what a combo does besides its damage factor. */
  #followCombo({ id, name, on }, target, result, source) {
    const { targetId, sourceId, damage } = result;
    const { x, z } = target;
    this.events?.emit('combo', { id, name, targetId, sourceId, x, z });
    if (id === 'steamed' || id === 'flare-up') this.removeStatus(target, on);
    if (id === 'infected') this.applyStatus(target, 'poisoned', INFECTED_SECONDS, { sourceId });
    if (id !== 'conducted') return;
    for (const other of this.combatants()) {
      if (other === target || !hasStatus(other, 'soaked')) continue;
      if (Math.hypot(other.x - x, other.z - z) > CONDUCT_RANGE) continue;
      this.hurt(other, {
        amount: damage * CONDUCT_SHARE, type: 'shock', source, x, z, noCombo: true, flat: true,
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

  /** Take what a shield can hold out of `damage`; returns how much that was. */
  #absorb(target, damage) {
    const shield = target.statuses.shielded;
    if (!shield) return 0;
    const absorbed = Math.min(shield.amount, damage);
    shield.amount -= absorbed;
    if (shield.amount <= 0) this.removeStatus(target, 'shielded');
    return absorbed;
  }

  /**
   * Swing at every living monster and dummy inside the arc. `source` is the
   * combatant swinging, or null for a trap. Returns the result of each hit.
   */
  applySwing({
    x,
    z,
    facing,
    range,
    arcHalf,
    damage,
    type = 'sharp',
    knockback,
    hitPause = 0,
    shake = 0,
    comboStep = 0,
    heavy = false,
    source = null,
    canHit = null,
    bypassGuard = false,
  }) {
    const fx = Math.sin(facing);
    const fz = Math.cos(facing);
    const hits = [];

    for (const target of this.targets.values()) {
      if (!target.alive) continue;
      if (canHit && !canHit(target)) continue;
      const dx = target.x - x;
      const dz = target.z - z;
      const distance = Math.hypot(dx, dz);
      if (distance > range + target.radius) continue;
      if (distance > 1e-6) {
        const angle = Math.acos(clamp((dx * fx + dz * fz) / distance, -1, 1));
        if (angle > arcHalf) continue;
      }
      const hit = this.hurt(target, {
        amount: damage, type, source, x, z, knockback, heavy, comboStep, hitPause, shake, bypassGuard,
      });
      if (hit) hits.push(hit);
    }

    const swing = {
      sourceId: source?.id ?? null, side: source?.side ?? null, x, z, facing, comboStep, heavy,
    };
    if (hits.length > 0) {
      const blocked = hits.filter((hit) => hit.blocked).length;
      this.events?.emit('swingHit', { hits: hits.length - blocked, blocked, ...swing });
    } else {
      this.events?.emit('swingMiss', swing);
    }
    return hits;
  }

  update(dt, time) {
    const step = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
    this.time = time;
    for (const target of this.targets.values()) {
      if (target.vx !== 0 || target.vz !== 0) {
        let nx = target.x + target.vx * step;
        let nz = target.z + target.vz * step;
        if (this.collision) {
          const resolved = this.collision.resolveCircle(nx, nz, target.radius);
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
  }

  /** Presentation-only shake decay, called from the render frame. */
  decayShake(dt) {
    this.shake = Math.max(0, this.shake - Math.max(0, dt) * 2.4);
  }

  getShakeOffset(time) {
    const amount = this.shake * this.shake;
    return {
      x: (Math.sin(time * 73.1) * 0.12 + Math.sin(time * 41.7) * 0.06) * amount,
      y: (Math.cos(time * 67.3) * 0.09 + Math.sin(time * 53.9) * 0.04) * amount,
    };
  }

  targetInfo(target) {
    return {
      id: target.id,
      kind: target.kind,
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
    };
  }

  /**
   * Hits, counts and targets as plain data. The renderer decays `shake`, so it
   * is left out. Monsters are listed by id; EnemySystem's snapshot holds them.
   */
  snapshot() {
    const { events, game, collision, shake, targets, ...state } = this;
    return structuredClone({
      ...state,
      targets: [...targets.values()].map((target) => (target.isEnemy ? target.id : target)),
    });
  }

  getInfo() {
    return {
      targets: [...this.targets.values()].map((target) => this.targetInfo(target)),
      targetCount: this.targets.size,
      aliveTargets: [...this.targets.values()].filter((target) => target.alive).length,
      shake: Number(this.shake.toFixed(4)),
      hitCount: this.hitCount,
      blockedCount: this.blockedCount,
      killCount: this.killCount,
      comboCounts: [...this.comboCounts],
      lastHit: this.lastHit ? { ...this.lastHit } : null,
      hitPause: this.game ? Number(this.game.hitPause.toFixed(4)) : 0,
    };
  }
}
