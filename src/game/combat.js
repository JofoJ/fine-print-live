// Shared combat bookkeeping: training dummies (and later enemy targets), hit
// application, hit-pause, camera shake, knockback integration, and hit flashes.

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

  spawnDummy({ x = 0, z = 0, hp = 60, radius = 0.42 } = {}) {
    const px = Number(x);
    const pz = Number(z);
    const maxHp = Math.max(1, Number(hp) || 60);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('Dummy position must be finite');
    const id = `dummy-${this.nextTargetId}`;
    this.nextTargetId += 1;
    const target = {
      id,
      kind: 'dummy',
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

  /**
   * Apply a melee swing to every living target inside the arc.
   * Returns the list of hits (each includes targetId, damage, killed, ...).
   */
  applySwing({
    x,
    z,
    facing,
    range,
    arcHalf,
    damage,
    knockback,
    hitPause = 0,
    shake = 0,
    comboStep = 0,
    heavy = false,
    source = 'contestant',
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

      let nx = fx;
      let nz = fz;
      if (distance > 1e-6) {
        nx = dx / distance;
        nz = dz / distance;
        const angle = Math.acos(clamp(nx * fx + nz * fz, -1, 1));
        if (angle > arcHalf) continue;
      }

      let appliedDamage = Math.max(0, Number(damage) || 0);
      let blocked = false;
      let guardBroken = false;

      // Targets (e.g. skeletons) may block frontal hits via an incoming-hit hook.
      if (typeof target.onIncomingHit === 'function') {
        const resolution = target.onIncomingHit({
          x, z, facing, damage: appliedDamage, knockback, heavy, comboStep, source, bypassGuard,
        });
        if (resolution) {
          guardBroken = Boolean(resolution.guardBroken);
          if (resolution.blocked) {
            blocked = true;
            appliedDamage = 0;
          } else if (Number.isFinite(resolution.damage)) {
            appliedDamage = Math.max(0, resolution.damage);
          }
        }
      }

      if (blocked) {
        target.hitFlash = Math.max(target.hitFlash, 0.55);
        target.vx += nx * knockback * 0.2;
        target.vz += nz * knockback * 0.2;
        const blockedHit = {
          targetId: target.id,
          kind: target.kind,
          damage: 0,
          blocked: true,
          guardBroken: false,
          x: target.x,
          z: target.z,
          dirX: nx,
          dirZ: nz,
          heavy,
          comboStep,
          killed: false,
          source,
        };
        hits.push(blockedHit);
        this.blockedCount += 1;
        this.lastHit = blockedHit;
        this.events?.emit('blocked', blockedHit);
        continue;
      }

      target.hp = Math.max(0, target.hp - appliedDamage);
      target.hitFlash = 1;
      target.stagger = Math.max(target.stagger, heavy ? 0.5 : 0.24);
      target.lastHitBy = source;
      target.vx += nx * knockback;
      target.vz += nz * knockback;
      const killed = target.hp <= 0;
      if (killed) {
        target.alive = false;
        target.deadTimer = 0;
        this.killCount += 1;
      }

      const hit = {
        targetId: target.id,
        kind: target.kind,
        damage: appliedDamage,
        blocked: false,
        guardBroken,
        x: target.x,
        z: target.z,
        dirX: nx,
        dirZ: nz,
        heavy,
        comboStep,
        killed,
        source,
      };
      hits.push(hit);
      this.hitCount += 1;
      if (Number.isInteger(comboStep) && comboStep >= 0 && comboStep < this.comboCounts.length) {
        this.comboCounts[comboStep] += 1;
      }
      this.lastHit = hit;
      this.events?.emit('hit', hit);
      if (killed) {
        this.events?.emit('kill', {
          targetId: target.id,
          kind: target.kind,
          x: target.x,
          z: target.z,
          by: source,
          comboStep,
          heavy,
        });
      }
    }

    const damagingHits = hits.filter((hit) => !hit.blocked);
    if (damagingHits.length > 0) {
      this.triggerPauseAndShake(hitPause, shake);
      this.events?.emit('swingHit', {
        hits: damagingHits.length, blocked: hits.length - damagingHits.length, x, z, facing, comboStep, heavy,
      });
    } else if (hits.length > 0) {
      this.triggerPauseAndShake(Math.min(hitPause, 0.03), shake * 0.5);
      this.events?.emit('swingHit', {
        hits: 0, blocked: hits.length, x, z, facing, comboStep, heavy,
      });
    } else {
      this.events?.emit('swingMiss', { x, z, facing, comboStep, heavy });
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
