import { normalizeMove } from '../core/intent.js';
import { aimAgain, aimShot } from './aiming.js';
import { bentFacing, resolveAttack } from './attacks.js';
import { derive } from './derive.js';
import { newSheet } from './sheet.js';
import { CARRIED } from './shapes.js';
import { STAMINA, dodgeCooldown, dodgeCost } from './stats.js';
import { hasStatus } from './statuses.js';
import { houseMult, paceOf, strikePaceOf } from './pace.js';
import { TAP_SECONDS, swingsFor } from './swings.js';

export const CONTESTANT_MOVE = Object.freeze({
  radius: 0.26,
  maxSpeed: 3.8,
  acceleration: 28,
  deceleration: 34,
  turnResponse: 16,
  strideCycle: 1.55,
  minMoveInput: 0.02,
});

export const DODGE = Object.freeze({
  duration: 0.36,
  speed: 7.6,
  iframeStart: 0.03,
  iframeEnd: 0.27,
  endSpeed: 1.1,
});

export const HURT = Object.freeze({
  invuln: 0.7,
  flinch: 0.26,
  knockback: 2.6,
});

const COMBO_KEPT = 0.3; // seconds after a swing in which another goes on with the combo
const DIAGONAL_LET_GO = 0.08; // seconds one key of a diagonal may stay down after the other

const STOOD_UP_SAFE = 1; // seconds nothing hurts one who has just got up

/** Each bar and its maximum. */
const BARS = Object.freeze([['hp', 'maxHp'], ['mp', 'maxMp'], ['stamina', 'maxStamina']]);

function approachAngle(current, target, response, dt) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + difference * (1 - Math.exp(-response * dt));
}

/**
 * Intent-driven contestant body: movement, collision sliding, facing, gait,
 * the basic attack's combo, dodge roll with i-frames, hit flinch and knockback.
 * What a hit does to it is worked out in CombatSystem, as for a monster.
 *
 * The body knows no model. `pose` describes how to draw it, and `poseSeq` counts
 * the poses set: the model is redrawn when it changes. Every step of a living
 * body must set a pose, through `#setPose`; a step of a dead one sets none.
 */
export class ContestantBody {
  constructor({
    id,
    collision,
    ctx = null,
    events = null,
    x = 0,
    z = 0,
    facing = 0.22,
    tuning = CONTESTANT_MOVE,
  }) {
    this.id = id;
    this.collision = collision;
    this.ctx = ctx;
    this.events = events;
    this.side = 'contestant';
    this.tuning = { ...tuning };
    this.radius = this.tuning.radius;
    this.maxSpeed = this.tuning.maxSpeed;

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

    // Nothing in the bars until the sheet below gives them their maximums.
    Object.assign(this, { hp: 0, mp: 0, stamina: 0, maxHp: 0, maxMp: 0, maxStamina: 0 });
    this.owed = { hp: 0, mp: 0, stamina: 0 };
    this.staminaIdle = 0; // seconds since Stamina was last spent
    this.dead = false;
    this.statuses = {};
    this.regen = null;
    this.slowed = 0;
    this.momentum = 0; // a share more damage, until the next fight
    this.stored = 0; // what its Shield has soaked up, for a skill that releases it
    this.grudge = false; // it holds a hit against somebody, for the next skill that strikes to carry
    this.grudgeSkill = null; // the skill that carries one now
    this.charged = null; // the damage type of its next hit, whatever that is made with
    this.waived = false; // the next hit does nothing: Stunt Insurance
    this.surfs = false; // its rolls cost nothing while the house is full
    this.freeRoll = 0; // its next roll costs nothing, and goes this many times as far
    this.cheated = false; // the once-a-fight perk that keeps it up is spent
    this.vow = null; // { share, time }: what someone has promised to stand it up at
    this.rush = 0;
    this.hide = null; // the damage type it resists for the hide it wears
    this.bare = 1; // what it takes of each hit until its first kill of a room
    this.sprout = 0; // the part of a point of Health it has yet to grow back
    this.attack = null; // its `record` is the swing under way, which may no longer be one of `swings`
    this.dodge = null;
    this.turnTo = null; // { facing, asked, time }: the way the move keys last asked for, until it faces that way
    this.dodgeCooldown = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.hurtInvuln = 0;
    this.flinchTime = 0;
    this.flinchDuration = HURT.flinch;
    this.torchTier = 0;
    this.onTorchSweep = null;
    // Set by the casting system: null, 'rooted' or 'free', and how the cast looks.
    this.hold = null;
    this.castPose = null;
    this.pose = null;
    this.poseSeq = 0;

    // As a level 1 sheet with nothing on has it, the three swings too, until the contestant's own is given.
    this.applyDerived(derive(newSheet()), 1, { fill: true });
    this.setPosition(x, z, facing);
  }

  #setPose(pose) {
    this.pose = pose;
    this.poseSeq += 1;
  }

  setPosition(x, z, facing = this.facing) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new TypeError('Contestant position must be finite');
    const resolved = this.collision.resolveCircle(x, z, this.radius, { as: 'contestant' });
    this.x = resolved.x;
    this.z = resolved.z;
    this.vx = 0;
    this.vz = 0;
    this.facing = facing;
    this.lastSpeed = 0;
    this.turnTo = null;
    this.attack = null;
    this.dodge = null;
    this.flinchTime = 0;
    this.hurtInvuln = 0;
    this.dodgeCooldown = 0;
    this.comboResetTimer = 0;
    this.action = this.dead ? 'dead' : 'idle';
    this.#setPose({ speed: 0, action: 'idle', facing: this.facing });
    return this.getInfo();
  }

  /** Get up where it lies, with this much Health, and safe for a moment. */
  standUp(hp) {
    this.dead = false;
    this.hp = hp;
    this.setPosition(this.x, this.z);
    this.hurtInvuln = STOOD_UP_SAFE;
  }

  /** Put the body on a free spot, whatever it is doing; it goes on doing it. */
  moveTo(x, z) {
    this.x = x;
    this.z = z;
  }

  /** Nothing can hit it for this long: it has just been somewhere else. */
  slipAway(seconds) {
    this.hurtInvuln = Math.max(this.hurtInvuln, seconds);
  }

  get alive() {
    return !this.dead;
  }

  /** Whether a swing has the body and has not landed. */
  get swinging() {
    return this.attack !== null && this.attack.time < this.attack.record.windup + this.attack.record.active;
  }

  /** Whether something has the body that no cast can break off: a swing that has landed gives way. */
  get taken() {
    return this.dead || this.swinging || Boolean(this.dodge)
      || this.flinchTime > 0 || hasStatus(this, 'stunned');
  }

  /** Break off a swing that has landed, for a cast. The combo goes on after it. */
  endSwing() {
    if (!this.attack) return;
    this.attack = null;
    this.comboResetTimer = COMBO_KEPT;
  }

  /** Whether something else has the body, so that no cast can go on. */
  get busy() {
    return this.dead || Boolean(this.attack || this.dodge)
      || this.flinchTime > 0 || hasStatus(this, 'stunned');
  }

  /**
   * Move a maximum, and its bar as far. A living body's Health stops at 1 and any
   * other bar at 0; what that cuts off is `owed`, and comes out of the bar's next
   * rise. It is owed however full the bar has got since; only a fill clears it.
   */
  #moveMaximum(bar, max, next) {
    const change = next - this[max];
    if (change === 0) return;
    const paid = Math.max(0, Math.min(this.owed[bar], change));
    const value = this[bar] + change - paid;
    const floor = bar === 'hp' ? 1 : 0;
    this.owed[bar] += Math.max(0, floor - value) - paid;
    this[bar] = Math.max(floor, value);
    this[max] = next;
  }

  /**
   * What the contestant's sheet gives the body, and the only way these change.
   * The bars move with their maximums; `fill` fills all three. A swing under way
   * keeps its own record.
   */
  applyDerived(derived, level, { fill = false } = {}) {
    for (const [bar, max] of BARS) this.#moveMaximum(bar, max, derived[max]);
    this.refreshBars({ fill });
    // A change of maximum does not raise the dead, and leaves them owing nothing.
    if (this.dead) {
      this.hp = 0;
      this.owed = { hp: 0, mp: 0, stamina: 0 };
    }

    this.level = level;
    this.stats = { ...derived.stats };
    this.weak = [...derived.weak];
    this.resist = [...derived.resist];
    this.immune = [...derived.immune];
    this.dodgeDiscount = derived.dodgeDiscount;
    this.steady = derived.steady;
    this.rollMult = derived.rollMult;
    this.staminaMult = derived.staminaMult;
    this.haunts = derived.dodgeHaunt > 0;
    this.mods = structuredClone(derived.mods);
    this.swings = swingsFor(derived.attack);
  }

  /** Fill the three bars, and owe nothing on them, or only hold them to their maximums. */
  refreshBars({ fill = false } = {}) {
    if (fill) this.owed = { hp: 0, mp: 0, stamina: 0 };
    this.hp = fill ? this.maxHp : Math.min(this.hp, this.maxHp);
    this.mp = fill ? this.maxMp : Math.min(this.mp, this.maxMp);
    this.stamina = fill ? this.maxStamina : Math.min(this.stamina, this.maxStamina);
  }

  /** Pay `cost` out of a bar, 'stamina' or 'mp'. False, and nothing paid, when it is short. */
  spend(bar, cost) {
    if (bar !== 'stamina' && bar !== 'mp') throw new TypeError(`No such bar to spend: ${bar}`);
    if (this[bar] < cost) return false;
    this[bar] -= cost;
    if (bar === 'stamina') this.staminaIdle = 0;
    return true;
  }

  /** Pay in Health. It never takes the last point, and is no hit. */
  bleed(cost) {
    this.hp = Math.max(1, this.hp - cost);
  }

  /** The Stamina there will be after `step` more seconds of not spending any, and how long that makes it. */
  #refilledStamina(step) {
    const staminaIdle = Math.min(STAMINA.regenDelay, this.staminaIdle + step);
    if (staminaIdle < STAMINA.regenDelay) return { staminaIdle, stamina: this.stamina };
    return { staminaIdle, stamina: Math.min(this.maxStamina, this.stamina + STAMINA.regenPerSecond * this.staminaMult * step) };
  }

  /** The Stamina a roll takes. */
  dodgePrice() {
    if (this.freeRoll > 0 || this.surfs) return 0;
    return dodgeCost(this.stats, this.dodgeDiscount) * houseMult(this, 'dodgeCost');
  }

  /** Whether the cooldown and the Stamina allow a roll in the coming `update(dt)`, which counts both on first. */
  canRollWithin(dt) {
    return this.dodgeCooldown - dt <= 0 && this.#refilledStamina(dt).stamina >= this.dodgePrice();
  }

  isInvulnerable() {
    if (this.dead) return false;
    return this.hurtInvuln > 0 || this.#inDodgeWindow();
  }

  /** Whether the roll itself is what nothing can hit right now. */
  #inDodgeWindow() {
    return Boolean(this.dodge) && this.dodge.time >= DODGE.iframeStart && this.dodge.time <= DODGE.iframeEnd;
  }

  /** Let a hit go by that was paid for, and what comes with it. */
  waive() {
    this.waived = false;
    this.hurtInvuln = HURT.invuln;
  }

  /** Count a hit that this roll, and nothing else, has just avoided. True the first time in a roll. */
  evade() {
    if (this.dead || this.hurtInvuln > 0 || !this.#inDodgeWindow() || this.dodge.evaded) return false;
    this.dodge.evaded = true;
    return true;
  }

  /**
   * The body's half of `CombatSystem.hurt`, the only caller: lose the Health and
   * react to it. A `dot` hit is a status tick, which interrupts nothing. `standAt` is
   * the share of its Health it stands up at if this would down it. A steady body is
   * neither pushed nor stopped, and is safe for as long after a hit as any other.
   */
  takeDamage(damage, { dirX, dirZ, knockback, dot, standAt = 0 }) {
    this.hp = Math.max(0, this.hp - damage);
    if (this.hp <= 0 && standAt > 0) this.hp = Math.max(1, Math.round(standAt * this.maxHp));
    this.dead = this.hp <= 0;
    if (!this.dead && dot) return;
    if (!this.dead && this.steady) {
      this.drink = null;
      this.hurtInvuln = HURT.invuln;
      return;
    }

    this.attack = null;
    this.dodge = null;
    this.comboResetTimer = 0;
    this.lastSpeed = 0;
    if (this.dead) {
      this.owed = { hp: 0, mp: 0, stamina: 0 };
      this.action = 'dead';
      this.vx = 0;
      this.vz = 0;
      return;
    }
    this.turnTo = null;
    this.action = 'flinch';
    this.hurtInvuln = HURT.invuln;
    this.flinchTime = HURT.flinch;
    this.flinchDuration = HURT.flinch;
    this.vx = dirX * knockback;
    this.vz = dirZ * knockback;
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
      id: this.id,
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

  /** Turn to the held move direction: a swing or a cast goes the way the contestant faces. */
  faceMove(intent) {
    this.facing = this.moveFacing(intent);
    this.turnTo = null;
  }

  /**
   * Turn as `faceMove` does, and then, for a shot, to the foe it is meant for: see aiming.js.
   * Returns that foe's id, or null.
   */
  faceShot(intent, record) {
    this.faceMove(intent);
    if (!this.ctx) return null;
    const { facing, targetId } = aimShot(this.ctx, {
      source: this, record, facing: this.facing, free: !this.asksWay(intent),
    });
    // A dash or a line in a season is bent a little: nobody aims by hand there.
    this.facing = targetId === null ? bentFacing(this.ctx, { source: this, record, origin: this, facing }) : facing;
    return targetId;
  }

  /** Whether the keys ask for a way to go. */
  asksWay(intent) {
    const move = normalizeMove(intent?.moveX ?? 0, intent?.moveZ ?? 0);
    return Math.hypot(move.x, move.z) > this.tuning.minMoveInput;
  }

  /** The way `faceMove` would turn the body. */
  moveFacing(intent) {
    const move = normalizeMove(intent?.moveX ?? 0, intent?.moveZ ?? 0);
    if (Math.hypot(move.x, move.z) > this.tuning.minMoveInput) return Math.atan2(move.x, move.z);
    return this.turnTo ? this.turnTo.facing : this.facing;
  }

  /**
   * Keep the way the move keys ask for, so that a tap turns the body all the way round and what
   * follows it goes that way. The two keys of a diagonal are never let go at once: what is left
   * of one for a moment is not a new way to face.
   */
  #askTurn(move, step) {
    const asked = Math.atan2(move.x, move.z);
    const apart = (from) => Math.abs(Math.atan2(Math.sin(asked - from), Math.cos(asked - from)));
    const { turnTo } = this;
    const time = turnTo && apart(turnTo.asked) < 0.01 ? turnTo.time + step : step;
    const settles = !turnTo || time >= DIAGONAL_LET_GO || apart(turnTo.facing) > Math.PI / 3;
    this.turnTo = { facing: settles ? asked : turnTo.facing, asked, time };
  }

  #startAttack(stepIndex, intent) {
    const record = this.swings[stepIndex];
    const targetId = this.faceShot(intent, record);
    this.attack = {
      record,
      step: stepIndex,
      time: 0,
      hitDone: false,
      landed: 0, // times it has struck, for a swing that lands twice
      queued: false,
      facing: this.facing,
      targetId, // the foe a shot is meant for
      lungeRemaining: record.lunge,
    };
    this.comboStep = stepIndex;
    this.comboResetTimer = 0;
    this.dodge = null;
    this.vx = 0;
    this.vz = 0;
    this.lastSpeed = 0;
    this.action = 'attack';
    this.#setPose({
      speed: 0,
      action: 'attack',
      attackIndex: stepIndex,
      attackProgress: 0,
      facing: this.facing,
    });
  }

  #updateAttack(dt, intent) {
    const step = dt * strikePaceOf(this);
    const attack = this.attack;
    const definition = attack.record;
    const activeStart = definition.windup;
    const activeEnd = definition.windup + definition.active;
    const total = activeEnd + definition.recovery;

    attack.time += step;
    if (intent?.attackPressed) attack.queued = true;

    // A dodge may cancel attack recovery, never the active swing.
    if (intent?.dodgePressed && attack.time >= activeEnd && this.#payForDodge()) {
      const move = normalizeMove(intent?.moveX ?? 0, intent?.moveZ ?? 0);
      const moving = Math.hypot(move.x, move.z) > this.tuning.minMoveInput;
      this.attack = null;
      this.#startDodge(move, moving);
      return;
    }

    // Small forward step during wind-up and active frames.
    if (attack.time <= activeEnd + 1e-9 && attack.lungeRemaining > 0) {
      const lungeSpeed = definition.lunge / activeEnd;
      const distance = Math.min(attack.lungeRemaining, lungeSpeed * step);
      const fx = Math.sin(attack.facing);
      const fz = Math.cos(attack.facing);
      const resolved = this.collision.stepCircle(
        this,
        { x: this.x + fx * distance, z: this.z + fz * distance },
        this.radius,
        { as: 'contestant' },
      );
      this.x = resolved.x;
      this.z = resolved.z;
      this.lastContacts = resolved.contacts.length;
      attack.lungeRemaining = Math.max(0, attack.lungeRemaining - distance);
    }

    if (attack.landed < definition.taps && attack.time >= activeStart + attack.landed * (definition.tapGap ?? TAP_SECONDS)) {
      attack.hitDone = true;
      attack.landed += 1;
      if (this.ctx) {
        attack.facing = aimAgain(this.ctx, { source: this, ...attack });
        resolveAttack(this.ctx, {
          source: this,
          record: definition,
          origin: { x: this.x, z: this.z },
          facing: attack.facing,
          comboStep: attack.step,
          targetId: attack.targetId,
        });
      }
      // The torch sweeps with every swing, repelling rats and slimes.
      if (attack.landed === 1) this.#triggerTorchSweep('sword', attack.step);
    }

    this.facing = attack.facing;
    this.vx = 0;
    this.vz = 0;
    this.lastSpeed = 0;
    this.action = 'attack';
    this.#setPose({
      speed: 0,
      action: 'attack',
      attackIndex: attack.step,
      attackProgress: Math.min(1, attack.time / total),
      facing: this.facing,
    });

    if (attack.time >= total) {
      if (attack.queued) {
        const nextStep = (attack.step + 1) % this.swings.length;
        this.attack = null;
        this.#startAttack(nextStep, intent);
      } else {
        this.attack = null;
        this.comboResetTimer = COMBO_KEPT;
        this.action = 'idle';
        this.#setPose({ speed: 0, action: 'idle', facing: this.facing });
      }
    }
  }

  /** Whether a dodge can start now; if so, its Stamina is spent. */
  #payForDodge() {
    return this.dodgeCooldown <= 0 && this.spend('stamina', this.dodgePrice());
  }

  #startDodge(move, moving) {
    let dx;
    let dz;
    if (moving) {
      dx = move.x;
      dz = move.z;
    } else {
      const ahead = this.moveFacing(null);
      dx = Math.sin(ahead);
      dz = Math.cos(ahead);
    }
    this.turnTo = null;
    const length = Math.hypot(dx, dz) || 1;
    dx /= length;
    dz /= length;
    this.facing = Math.atan2(dx, dz);
    this.dodge = { time: 0, duration: DODGE.duration, dirX: dx, dirZ: dz, passed: [], far: this.freeRoll || 1 };
    this.freeRoll = 0;
    this.dodgeCooldown = dodgeCooldown(this.stats);
    this.attack = null;
    this.comboResetTimer = 0;
    this.action = 'dodge';
    this.events?.emit('dodge', { id: this.id, x: this.x, z: this.z, dirX: dx, dirZ: dz });
    this.#triggerTorchSweep('dodge', 0);
    this.lastSpeed = 0;
    this.#setPose({
      speed: 0,
      action: 'roll',
      actionTime: 0,
      rollDuration: DODGE.duration,
      facing: this.facing,
    });
  }

  #updateDodge(step) {
    const dodge = this.dodge;
    dodge.time += step;
    const progress = Math.min(1, dodge.time / dodge.duration);
    const speed = DODGE.speed * this.rollMult * dodge.far * (1 - 0.35 * progress);
    this.vx = dodge.dirX * speed;
    this.vz = dodge.dirZ * speed;

    const resolved = this.collision.stepCircle(
      this,
      { x: this.x + this.vx * step, z: this.z + this.vz * step },
      this.radius,
      { as: 'contestant' },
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
    this.#setPose({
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

  #updateFlinch(step) {
    this.flinchTime = Math.max(0, this.flinchTime - step);
    // It moves by the push alone, which takes nobody into a Curtain: that stops what a skill or a hit carries.
    const resolved = this.collision.stepCircle(
      this,
      { x: this.x + this.vx * step, z: this.z + this.vz * step },
      this.radius,
      { as: 'contestant', also: CARRIED, from: this },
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
    this.#setPose({
      speed: 0,
      action: 'flinch',
      actionTime: this.flinchDuration - this.flinchTime,
      flinchDuration: this.flinchDuration,
      facing: this.facing,
    });
  }

  #setCastPose() {
    this.action = 'cast';
    this.#setPose({ action: 'cast', ...this.castPose, facing: this.facing });
  }

  /** Stand still through a rooted wind-up or a dash, whatever the Intent says. */
  #updateRooted() {
    this.vx = 0;
    this.vz = 0;
    this.lastSpeed = 0;
    this.#setCastPose();
  }

  /** Drop whatever was under way and stand still, but for being knocked back. */
  #updateStunned(step) {
    this.attack = null;
    this.dodge = null;
    this.comboResetTimer = 0;
    if (this.flinchTime > 0) {
      this.#updateFlinch(step);
      return;
    }
    this.vx = 0;
    this.vz = 0;
    this.lastSpeed = 0;
    this.action = 'stunned';
    this.#setPose({ speed: 0, action: 'idle', facing: this.facing });
  }

  update(dt, time, intent = {}) {
    const step = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
    this.lastDt = step;
    if (step <= 0) return;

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
      return;
    }
    Object.assign(this, this.#refilledStamina(step));

    if (hasStatus(this, 'stunned')) {
      this.#updateStunned(step);
      return;
    }

    if (this.flinchTime > 0) {
      this.#updateFlinch(step);
      return;
    }

    if (this.dodge) {
      this.#updateDodge(step);
      return;
    }

    if (this.attack) {
      this.#updateAttack(step, intent);
      return;
    }

    if (this.hold === 'rooted') {
      this.#updateRooted();
      return;
    }

    const move = normalizeMove(intent?.moveX ?? 0, intent?.moveZ ?? 0);
    const moving = Math.hypot(move.x, move.z) > this.tuning.minMoveInput;
    const casting = this.hold !== null;

    // Combat actions take priority over movement. A cast leaves only the roll.
    if (intent?.dodgePressed && this.#payForDodge()) {
      this.#startDodge(move, moving);
      return;
    }
    if (!casting && intent?.attackPressed) {
      const stepIndex = this.comboResetTimer > 0
        ? (this.comboStep + 1) % this.swings.length
        : 0;
      this.#startAttack(stepIndex, intent);
      return;
    }

    // Accelerate toward the desired velocity, or brake to a stop.
    const topSpeed = this.maxSpeed * paceOf(this, this.ctx?.growth?.paceAt(this));
    const targetVx = move.x * topSpeed;
    const targetVz = move.z * topSpeed;
    const deltaVx = targetVx - this.vx;
    const deltaVz = targetVz - this.vz;
    const deltaSpeed = Math.hypot(deltaVx, deltaVz);
    const rate = moving ? this.tuning.acceleration : this.tuning.deceleration;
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

    const resolved = this.collision.stepCircle(
      this,
      { x: this.x + this.vx * step, z: this.z + this.vz * step },
      this.radius,
      { as: 'contestant' },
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

    // A cast keeps the facing it began with, whichever way the body walks.
    if (!casting && (moving || speed > 0.2)) {
      const faceTarget = speed > 0.25
        ? Math.atan2(this.vx, this.vz)
        : Math.atan2(move.x, move.z);
      this.facing = approachAngle(this.facing, faceTarget, this.tuning.turnResponse, step);
      this.facing = Math.atan2(Math.sin(this.facing), Math.cos(this.facing));
    }
    if (moving && !casting) {
      this.#askTurn(move, step);
    } else if (this.turnTo && !casting) {
      const { facing } = this.turnTo;
      this.facing = approachAngle(this.facing, facing, this.tuning.turnResponse, step);
      if (Math.abs(Math.atan2(Math.sin(facing - this.facing), Math.cos(facing - this.facing))) < 0.01) this.turnTo = null;
    }

    if (distance > 1e-5) {
      const previousStep = Math.floor(this.walkPhase / Math.PI);
      this.walkPhase += distance * ((Math.PI * 2) / this.tuning.strideCycle);
      const nextStep = Math.floor(this.walkPhase / Math.PI);
      if (nextStep > previousStep) {
        this.footsteps += nextStep - previousStep;
        this.lastFootstepAt = time;
        this.events?.emit('footstep', {
          id: this.id,
          x: this.x,
          z: this.z,
          speed,
          speedFraction: Math.min(1, speed / this.maxSpeed),
        });
      }
    }

    const speedFraction = Math.min(1, speed / this.maxSpeed);
    this.lastMove.x = move.x;
    this.lastMove.z = move.z;
    if (casting) {
      this.#setCastPose();
      return;
    }
    this.action = speedFraction > 0.04 ? 'walk' : 'idle';

    this.#setPose({
      speed: speedFraction,
      action: this.action,
      facing: this.facing,
      walkPhase: this.walkPhase,
    });
  }

  /** The body as plain data. The pose and its count only say how to draw it. */
  snapshot() {
    const { collision, ctx, events, onTorchSweep, pose, poseSeq, ...state } = this;
    return structuredClone(state);
  }

  getInfo() {
    const attackDefinition = this.attack?.record ?? null;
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
      mp: this.mp,
      maxMp: this.maxMp,
      stamina: this.stamina,
      maxStamina: this.maxStamina,
      level: this.level,
      stats: { ...this.stats },
      dead: this.dead,
      invulnerable: this.isInvulnerable(),
      dodgeCooldown: Number(this.dodgeCooldown.toFixed(4)),
      comboStep: this.comboStep,
      comboResetTimer: Number(this.comboResetTimer.toFixed(4)),
      hurtInvuln: Number(this.hurtInvuln.toFixed(4)),
      flinchTime: Number(this.flinchTime.toFixed(4)),
      attack: this.attack ? {
        step: this.attack.step,
        name: attackDefinition.id,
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
      dodge: this.dodge ? {
        time: Number(this.dodge.time.toFixed(4)),
        duration: this.dodge.duration,
        progress: Number(Math.min(1, this.dodge.time / this.dodge.duration).toFixed(4)),
      } : null,
    };
  }
}
