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

function approachAngle(current, target, response, dt) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + difference * (1 - Math.exp(-response * dt));
}

/**
 * Intent-driven kinematic hero body on the XZ plane. Handles acceleration,
 * collision sliding, facing, gait phase, footstep events, and drives the hero
 * rig's walk/idle animation. Combat actions will layer on top of this in T17.
 */
export class HeroController {
  constructor({
    rig,
    collision,
    events = null,
    x = 0,
    z = 0,
    facing = 0.22,
    stats = HERO_MOVE,
  }) {
    this.rig = rig;
    this.collision = collision;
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
    this.action = 'idle';
    this.rig.group.position.set(this.x, 0, this.z);
    this.rig.update(0, 0, { speed: 0, action: 'idle', facing: this.facing });
    return this.getInfo();
  }

  update(dt, time, intent = {}) {
    const step = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
    this.lastDt = step;
    if (step <= 0) return this.getInfo();

    const move = normalizeMove(intent?.moveX ?? 0, intent?.moveZ ?? 0);
    const moving = Math.hypot(move.x, move.z) > this.stats.minMoveInput;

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

    // Remove velocity going into a wall/prop so the remaining component slides.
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
    };
  }
}
