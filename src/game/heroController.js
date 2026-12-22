import { normalizeMove } from '../core/intent.js';

export const HERO_MOVE = Object.freeze({
  radius: 0.26,
  maxSpeed: 3.8,
  acceleration: 28,
  deceleration: 34,
  turnResponse: 16,
  strideCycle: 1.55,
  minMoveInput: 0.02,
});

export const COMBO_STEPS = Object.freeze([
  {
    name: 'slash',
    damage: 1,
    windup: 0.09,
    active: 0.11,
    recovery: 0.17,
    range: 1.55,
    arcHalf: Math.PI * 0.38,
    knockback: 2.3,
    hitPause: 0.05,
    shake: 0.2,
    lunge: 0.32,
  },
  {
    name: 'backhand',
    damage: 1,
    windup: 0.08,
    active: 0.11,
    recovery: 0.19,
    range: 1.55,
    arcHalf: Math.PI * 0.42,
    knockback: 2.4,
    hitPause: 0.055,
    shake: 0.22,
    lunge: 0.32,
  },
  {
    name: 'finisher',
    damage: 2,
    windup: 0.11,
    active: 0.14,
    recovery: 0.28,
    range: 1.75,
    arcHalf: Math.PI * 0.5,
    knockback: 4.4,
    hitPause: 0.09,
    shake: 0.38,
    lunge: 0.48,
  },
]);

export const DODGE = Object.freeze({
  duration: 0.36,
  speed: 7.6,
  iframeStart: 0.03,
  iframeEnd: 0.27,
  cooldown: 0.55,
  endSpeed: 1.1,
});

export const HURT = Object.freeze({
  invuln: 0.7,
  flinch: 0.26,
  knockback: 2.6,
});

export const POTION = Object.freeze({
  duration: 0.45,
  heal: 2,
  maxPotions: 3,
});

function approachAngle(current, target, response, dt) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + difference * (1 - Math.exp(-response * dt));
}

/**
 * Intent-driven hero body: movement, collision sliding, facing, gait, sword
 * combo, dodge roll with i-frames, hit flinch, knockback, and the shared hit
 * application path. Enemies will reuse the same combat rules via CombatSystem.
 */
export class HeroController {
  constructor({
    rig,
    collision,
    combat = null,
    events = null,
    x = 0,
    z = 0,
    facing = 0.22,
    hp = 4,
    maxHp = 4,
    stats = HERO_MOVE,
  }) {
    this.rig = rig;
    this.collision = collision;
    this.combat = combat;
    this.events = events;
    this.stats = { ...stats };
    this.radius = this.stats.radius;
    this.maxSpeed = this.stats.maxSpeed;

    this.x = x;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.facing = facing;
    this.walkPhase = 0;
    this.footsteps = 0;
    this.lastFootstepAt = 0;
    this.lastSpeed = 0;
    this.action = 'idle';
    this.lastMove = { x: 0, z: 0 };
    this.lastContacts = 0;
    this.lastDt = 0;

    this.hp = hp;
    this.maxHp = maxHp;
    this.dead = false;
    this.attack = null;
    this.dodge = null;
    this.dodgeCooldown = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.hurtInvuln = 0;
    this.flinchTime = 0;
    this.flinchDuration = HURT.flinch;
    this.torchTier = 0;
    this.swordTier = 0;
    this.onTorchSweep = null;
    this.potions = 0;
    this.maxPotions = POTION.maxPotions;
    this.drink = null;

    this.setPosition(x, z, facing);
  }

  setPosition(x, z, facing = this.facing) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new TypeError('Hero position must be finite');
    const resolved = this.collision.resolveCircle(x, z, this.radius);
    this.x = resolved.x;
    this.z = resolved.z;
    this.vx = 0;
    this.vz = 0;
    this.facing = facing;
    this.lastSpeed = 0;
    this.attack = null;
    this.dodge = null;
    this.drink = null;
    this.flinchTime = 0;
    this.hurtInvuln = 0;
    this.dodgeCooldown = 0;
    this.comboResetTimer = 0;
    this.action = this.dead ? 'dead' : 'idle';
    this.rig.group.position.set(this.x, 0, this.z);
    this.rig.update(0, 0, { speed: 0, action: 'idle', facing: this.facing });
    return this.getInfo();
  }

  isInvulnerable() {
    if (this.dead) return false;
    if (this.hurtInvuln > 0) return true;
    if (this.dodge) {
      return this.dodge.time >= DODGE.iframeStart && this.dodge.time <= DODGE.iframeEnd;
    }
    return false;
  }

  /**
   * Damage the hero from a world position. Respects dodge i-frames and the
   * post-hit invulnerability window; returns true when damage was applied.
   */
  takeDamage(amount, sourceX = this.x, sourceZ = this.z - 1, {
    knockback = HURT.knockback,
    hitPause = 0.06,
    shake = 0.24,
  } = {}) {
    const damage = Math.max(0, Number(amount) || 0);
    if (this.dead || damage <= 0 || this.isInvulnerable()) return false;

    this.hp = Math.max(0, this.hp - damage);
    this.hurtInvuln = HURT.invuln;
    this.flinchTime = HURT.flinch;
    this.flinchDuration = HURT.flinch;
    this.attack = null;
    this.dodge = null;
    this.drink = null;
    this.comboResetTimer = 0;

    let dx = this.x - sourceX;
    let dz = this.z - sourceZ;
    const length = Math.hypot(dx, dz);
    if (length < 1e-6) {
      dx = Math.sin(this.facing + Math.PI);
      dz = Math.cos(this.facing + Math.PI);
    } else {
      dx /= length;
      dz /= length;
    }
    this.vx = dx * knockback;
    this.vz = dz * knockback;
    this.lastSpeed = 0;
    this.combat?.triggerPauseAndShake(hitPause, shake);
    this.events?.emit('heroHit', {
      damage,
      hp: this.hp,
      x: this.x,
      z: this.z,
      dirX: dx,
      dirZ: dz,
    });

    if (this.hp <= 0) {
      this.dead = true;
      this.action = 'dead';
      this.vx = 0;
      this.vz = 0;
      this.events?.emit('heroDied', { x: this.x, z: this.z });
    } else {
      this.action = 'flinch';
    }
    return true;
  }

  setSwordTier(tier) {
    this.swordTier = Math.max(0, Math.floor(Number(tier) || 0));
    if (this.rig) this.rig.swordTier = this.swordTier;
    return this.swordTier;
  }

  getComboDamage(stepIndex) {
    const base = COMBO_STEPS[stepIndex].damage;
    const multiplier = stepIndex === 2 ? 1.5 : 1;
    return base + Math.floor(this.swordTier * multiplier);
  }

  getComboDamages() {
    return COMBO_STEPS.map((_, index) => this.getComboDamage(index));
  }

  getTorchRecoilRadius() {
    return 1.55 + this.torchTier * 0.35;
  }

  setTorchTier(tier) {
    this.torchTier = Math.max(0, Math.floor(Number(tier) || 0));
    return this.getTorchRecoilRadius();
  }

  #triggerTorchSweep(source, step) {
    const radius = this.getTorchRecoilRadius() * (source === 'dodge' ? 0.92 : 1);
    const fx = Math.sin(this.facing);
    const fz = Math.cos(this.facing);
    const payload = {
      x: this.x + fx * 0.12,
      z: this.z + fz * 0.12,
      facing: this.facing,
      radius,
      force: source === 'dodge' ? 5.8 : 6.6,
      source,
      step,
    };
    this.onTorchSweep?.(payload);
    this.events?.emit('torchSweep', payload);
    return payload;
  }

  #startDrink(time) {
    this.potions = Math.max(0, this.potions - 1);
    this.drink = { time: 0, duration: POTION.duration };
    this.attack = null;
    this.dodge = null;
    this.comboResetTimer = 0;
    this.vx = 0;
    this.vz = 0;
    this.lastSpeed = 0;
    this.action = 'drink';
    this.events?.emit('potionDrunk', { hp: this.hp, potions: this.potions, x: this.x, z: this.z });
    this.rig.group.position.set(this.x, 0, this.z);
    this.rig.update(0, time, { speed: 0, action: 'idle', facing: this.facing });
  }

  #updateDrink(step, time) {
    this.drink.time += step;
    this.vx = 0;
    this.vz = 0;
    this.lastSpeed = 0;
    this.action = 'drink';
    this.rig.group.position.set(this.x, 0, this.z);
    this.rig.update(step, time, { speed: 0, action: 'idle', facing: this.facing });
    if (this.drink.time >= this.drink.duration) {
      this.hp = Math.min(this.maxHp, this.hp + POTION.heal);
      this.drink = null;
      this.action = 'idle';
      this.events?.emit('potionHealed', { hp: this.hp, x: this.x, z: this.z });
    }
  }

  #startAttack(stepIndex, time) {
    const definition = COMBO_STEPS[stepIndex];
    this.attack = {
      step: stepIndex,
      time: 0,
      hitDone: false,
      queued: false,
      facing: this.facing,
      lungeRemaining: definition.lunge,
    };
    this.comboStep = stepIndex;
    this.comboResetTimer = 0;
    this.dodge = null;
    this.vx = 0;
    this.vz = 0;
    this.lastSpeed = 0;
    this.action = 'attack';
    this.rig.group.position.set(this.x, 0, this.z);
    this.rig.update(0, time, {
      speed: 0,
      action: 'attack',
      attackIndex: stepIndex,
      attackProgress: 0,
      facing: this.facing,
    });
  }

  #updateAttack(step, time, intent) {
    const attack = this.attack;
    const definition = COMBO_STEPS[attack.step];
    const activeStart = definition.windup;
    const activeEnd = definition.windup + definition.active;
    const total = activeEnd + definition.recovery;

    attack.time += step;
    if (intent?.attackPressed) attack.queued = true;

    // A dodge may cancel attack recovery, never the active swing.
    if (intent?.dodgePressed && this.dodgeCooldown <= 0 && attack.time >= activeEnd) {
      const move = normalizeMove(intent?.moveX ?? 0, intent?.moveZ ?? 0);
      const moving = Math.hypot(move.x, move.z) > this.stats.minMoveInput;
      this.attack = null;
      this.#startDodge(move, moving, time);
      return;
    }

    // Small forward step during wind-up and active frames.
    if (attack.time <= activeEnd + 1e-9 && attack.lungeRemaining > 0) {
      const lungeSpeed = definition.lunge / (definition.windup + definition.active);
      const distance = Math.min(attack.lungeRemaining, lungeSpeed * step);
      const fx = Math.sin(attack.facing);
      const fz = Math.cos(attack.facing);
      const resolved = this.collision.resolveCircle(
        this.x + fx * distance,
        this.z + fz * distance,
        this.radius,
      );
      this.x = resolved.x;
      this.z = resolved.z;
      this.lastContacts = resolved.contacts.length;
      attack.lungeRemaining = Math.max(0, attack.lungeRemaining - distance);
    }

    if (!attack.hitDone && attack.time >= activeStart) {
      attack.hitDone = true;
      this.combat?.applySwing({
        x: this.x,
        z: this.z,
        facing: attack.facing,
        range: definition.range,
        arcHalf: definition.arcHalf,
        damage: this.getComboDamage(attack.step),
        knockback: definition.knockback,
        hitPause: definition.hitPause,
        shake: definition.shake,
        comboStep: attack.step,
        heavy: attack.step === 2,
        source: 'hero',
      });
      // The torch sweeps with every sword swing, repelling rats and slimes.
      this.#triggerTorchSweep('sword', attack.step);
    }

    this.facing = attack.facing;
    this.vx = 0;
    this.vz = 0;
    this.lastSpeed = 0;
    this.action = 'attack';
    this.rig.group.position.set(this.x, 0, this.z);
    this.rig.update(step, time, {
      speed: 0,
      action: 'attack',
      attackIndex: attack.step,
      attackProgress: Math.min(1, attack.time / total),
      facing: this.facing,
    });

    if (attack.time >= total) {
      if (attack.queued) {
        const nextStep = (attack.step + 1) % COMBO_STEPS.length;
        this.attack = null;
        this.#startAttack(nextStep, time);
      } else {
        this.attack = null;
        this.comboResetTimer = 0.3;
        this.action = 'idle';
        this.rig.update(0, time, { speed: 0, action: 'idle', facing: this.facing });
      }
    }
  }

  #startDodge(move, moving, time) {
    let dx;
    let dz;
    if (moving) {
      dx = move.x;
      dz = move.z;
    } else {
      dx = Math.sin(this.facing);
      dz = Math.cos(this.facing);
    }
    const length = Math.hypot(dx, dz) || 1;
    dx /= length;
    dz /= length;
    this.facing = Math.atan2(dx, dz);
    this.dodge = { time: 0, duration: DODGE.duration, dirX: dx, dirZ: dz };
    this.dodgeCooldown = DODGE.cooldown;
    this.attack = null;
    this.comboResetTimer = 0;
    this.action = 'dodge';
    this.events?.emit('dodge', { x: this.x, z: this.z, dirX: dx, dirZ: dz });
    this.#triggerTorchSweep('dodge', 0);
    this.lastSpeed = 0;
    this.rig.group.position.set(this.x, 0, this.z);
    this.rig.update(0, time, {
      speed: 0,
      action: 'roll',
      actionTime: 0,
      rollDuration: DODGE.duration,
      facing: this.facing,
    });
  }

  #updateDodge(step, time) {
    const dodge = this.dodge;
    dodge.time += step;
    const progress = Math.min(1, dodge.time / dodge.duration);
    const speed = DODGE.speed * (1 - 0.35 * progress);
    this.vx = dodge.dirX * speed;
    this.vz = dodge.dirZ * speed;

    const resolved = this.collision.resolveCircle(
      this.x + this.vx * step,
      this.z + this.vz * step,
      this.radius,
    );
    this.x = resolved.x;
    this.z = resolved.z;
    this.lastContacts = resolved.contacts.length;
    for (const contact of resolved.contacts) {
      const into = this.vx * contact.nx + this.vz * contact.nz;
      if (into < 0) {
        this.vx -= into * contact.nx;
        this.vz -= into * contact.nz;
      }
    }

    this.lastSpeed = Math.hypot(this.vx, this.vz);
    this.facing = Math.atan2(dodge.dirX, dodge.dirZ);
    this.action = 'dodge';
    this.rig.group.position.set(this.x, 0, this.z);
    this.rig.update(step, time, {
      speed: 0,
      action: 'roll',
      actionTime: Math.min(dodge.time, dodge.duration),
      rollDuration: dodge.duration,
      facing: this.facing,
    });

    if (dodge.time >= dodge.duration) {
      this.dodge = null;
      this.vx = dodge.dirX * DODGE.endSpeed;
      this.vz = dodge.dirZ * DODGE.endSpeed;
      this.action = 'idle';
    }
  }

  #updateFlinch(step, time) {
    this.flinchTime = Math.max(0, this.flinchTime - step);
    const resolved = this.collision.resolveCircle(
      this.x + this.vx * step,
      this.z + this.vz * step,
      this.radius,
    );
    this.x = resolved.x;
    this.z = resolved.z;
    this.lastContacts = resolved.contacts.length;
    for (const contact of resolved.contacts) {
      const into = this.vx * contact.nx + this.vz * contact.nz;
      if (into < 0) {
        this.vx -= into * contact.nx;
        this.vz -= into * contact.nz;
      }
    }
    const damp = Math.exp(-7 * step);
    this.vx *= damp;
    this.vz *= damp;
    this.lastSpeed = Math.hypot(this.vx, this.vz);
    this.action = 'flinch';
    this.rig.group.position.set(this.x, 0, this.z);
    this.rig.update(step, time, {
      speed: 0,
      action: 'flinch',
      actionTime: this.flinchDuration - this.flinchTime,
      flinchDuration: this.flinchDuration,
      facing: this.facing,
    });
  }

  update(dt, time, intent = {}) {
    const step = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
    this.lastDt = step;
    if (step <= 0) return this.getInfo();

    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - step);
    this.hurtInvuln = Math.max(0, this.hurtInvuln - step);
    if (!this.attack && this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - step);
    }

    if (this.dead) {
      this.vx = 0;
      this.vz = 0;
      this.lastSpeed = 0;
      this.action = 'dead';
      return this.getInfo();
    }

    if (this.drink) {
      this.#updateDrink(step, time);
      return this.getInfo();
    }

    if (this.flinchTime > 0) {
      this.#updateFlinch(step, time);
      return this.getInfo();
    }

    if (this.dodge) {
      this.#updateDodge(step, time);
      return this.getInfo();
    }

    if (this.attack) {
      this.#updateAttack(step, time, intent);
      return this.getInfo();
    }

    const move = normalizeMove(intent?.moveX ?? 0, intent?.moveZ ?? 0);
    const moving = Math.hypot(move.x, move.z) > this.stats.minMoveInput;

    // Combat actions take priority over movement.
    if (intent?.potionPressed && this.potions > 0 && this.hp < this.maxHp) {
      this.#startDrink(time);
      return this.getInfo();
    }
    if (intent?.dodgePressed && this.dodgeCooldown <= 0) {
      this.#startDodge(move, moving, time);
      return this.getInfo();
    }
    if (intent?.attackPressed) {
      if (moving) this.facing = Math.atan2(move.x, move.z);
      const stepIndex = this.comboResetTimer > 0
        ? (this.comboStep + 1) % COMBO_STEPS.length
        : 0;
      this.#startAttack(stepIndex, time);
      return this.getInfo();
    }

    // Accelerate toward the desired velocity, or brake to a stop.
    const targetVx = move.x * this.maxSpeed;
    const targetVz = move.z * this.maxSpeed;
    const deltaVx = targetVx - this.vx;
    const deltaVz = targetVz - this.vz;
    const deltaSpeed = Math.hypot(deltaVx, deltaVz);
    const rate = moving ? this.stats.acceleration : this.stats.deceleration;
    if (deltaSpeed > 1e-9) {
      const blend = Math.min(1, (rate * step) / deltaSpeed);
      this.vx += deltaVx * blend;
      this.vz += deltaVz * blend;
    }
    if (!moving && Math.hypot(this.vx, this.vz) < 0.02) {
      this.vx = 0;
      this.vz = 0;
    }

    const previousX = this.x;
    const previousZ = this.z;

    const resolved = this.collision.resolveCircle(
      this.x + this.vx * step,
      this.z + this.vz * step,
      this.radius,
    );
    this.x = resolved.x;
    this.z = resolved.z;
    this.lastContacts = resolved.contacts.length;

    for (const contact of resolved.contacts) {
      const into = this.vx * contact.nx + this.vz * contact.nz;
      if (into < 0) {
        this.vx -= into * contact.nx;
        this.vz -= into * contact.nz;
      }
    }

    const distance = Math.hypot(this.x - previousX, this.z - previousZ);
    const speed = Math.hypot(this.vx, this.vz);
    this.lastSpeed = speed;

    if (moving || speed > 0.2) {
      const faceTarget = speed > 0.25
        ? Math.atan2(this.vx, this.vz)
        : Math.atan2(move.x, move.z);
      this.facing = approachAngle(this.facing, faceTarget, this.stats.turnResponse, step);
      this.facing = Math.atan2(Math.sin(this.facing), Math.cos(this.facing));
    }

    if (distance > 1e-5) {
      const previousStep = Math.floor(this.walkPhase / Math.PI);
      this.walkPhase += distance * ((Math.PI * 2) / this.stats.strideCycle);
      const nextStep = Math.floor(this.walkPhase / Math.PI);
      if (nextStep > previousStep) {
        this.footsteps += nextStep - previousStep;
        this.lastFootstepAt = time;
        this.events?.emit('footstep', {
          x: this.x,
          z: this.z,
          speed,
          speedFraction: Math.min(1, speed / this.maxSpeed),
        });
      }
    }

    const speedFraction = Math.min(1, speed / this.maxSpeed);
    this.action = speedFraction > 0.04 ? 'walk' : 'idle';
    this.lastMove.x = move.x;
    this.lastMove.z = move.z;

    this.rig.group.position.set(this.x, 0, this.z);
    this.rig.update(step, time, {
      speed: speedFraction,
      action: this.action,
      facing: this.facing,
      walkPhase: this.walkPhase,
    });

    return this.getInfo();
  }

  getInfo() {
    const attackDefinition = this.attack ? COMBO_STEPS[this.attack.step] : null;
    const attackTotal = attackDefinition
      ? attackDefinition.windup + attackDefinition.active + attackDefinition.recovery
      : 0;
    return {
      x: this.x,
      z: this.z,
      vx: this.vx,
      vz: this.vz,
      speed: this.lastSpeed,
      speedFraction: Math.min(1, this.lastSpeed / this.maxSpeed),
      maxSpeed: this.maxSpeed,
      radius: this.radius,
      facing: this.facing,
      action: this.action,
      walkPhase: this.walkPhase,
      footsteps: this.footsteps,
      lastFootstepAt: this.lastFootstepAt,
      contacts: this.lastContacts,
      move: { ...this.lastMove },
      bounds: this.collision.bounds ? { ...this.collision.bounds } : null,
      hp: this.hp,
      maxHp: this.maxHp,
      dead: this.dead,
      invulnerable: this.isInvulnerable(),
      dodgeCooldown: Number(this.dodgeCooldown.toFixed(4)),
      comboStep: this.comboStep,
      comboResetTimer: Number(this.comboResetTimer.toFixed(4)),
      hurtInvuln: Number(this.hurtInvuln.toFixed(4)),
      flinchTime: Number(this.flinchTime.toFixed(4)),
      attack: this.attack ? {
        step: this.attack.step,
        name: attackDefinition.name,
        time: Number(this.attack.time.toFixed(4)),
        progress: Number(Math.min(1, this.attack.time / attackTotal).toFixed(4)),
        phase: this.attack.time < attackDefinition.windup
          ? 'windup'
          : this.attack.time < attackDefinition.windup + attackDefinition.active
            ? 'active'
            : 'recovery',
        hitDone: this.attack.hitDone,
        queued: this.attack.queued,
      } : null,
      torchTier: this.torchTier,
      torchRecoilRadius: Number(this.getTorchRecoilRadius().toFixed(4)),
      swordTier: this.swordTier,
      comboDamage: this.getComboDamages(),
      potions: this.potions,
      maxPotions: this.maxPotions,
      drinking: Boolean(this.drink),
      drinkProgress: this.drink ? Number(Math.min(1, this.drink.time / this.drink.duration).toFixed(4)) : 0,
      dodge: this.dodge ? {
        time: Number(this.dodge.time.toFixed(4)),
        duration: this.dodge.duration,
        progress: Number(Math.min(1, this.dodge.time / this.dodge.duration).toFixed(4)),
      } : null,
    };
  }
}
