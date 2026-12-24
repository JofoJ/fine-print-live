// What an attack leaves in play for longer than one step: zones on the floor, waves
// that spread over it and projectiles in the air. Each is plain data, and holds what its effects will do
// as worked out when it was made; it knows its source by id only.

import { applyEffects, damageOf, foesOf, mayHit } from './attacks.js';
import { canReach, directionTo, inCircle, travel } from './shapes.js';
import { dealtFactor } from './statuses.js';

// Sixty steps of 1/60 do not add up to exactly 1.
const EPSILON = 1e-6;

/** The effects with the source's stats and statuses worked into every damage amount. */
function settledEffects(effects, source) {
  return effects.map((effect) => {
    if (effect.kind !== 'damage') return effect;
    const { stat, scale, ...rest } = effect;
    return { ...rest, base: damageOf(effect, source) * dealtFactor(source), flat: true };
  });
}

export class FieldSystem {
  constructor({ combat, collision, events = null }) {
    this.combat = combat;
    this.collision = collision;
    this.events = events;
    this.zones = [];
    this.waves = [];
    this.projectiles = [];
    this.nextId = 1;
  }

  /** What a zone and a projectile have in common. A field stands in for its record in `applyEffects`. */
  #fieldOf(kind, { source, record, x, z }) {
    const id = `${kind}-${this.nextId}`;
    this.nextId += 1;
    return {
      id,
      sourceId: source?.id ?? null,
      side: source?.side ?? null,
      skillId: record.id,
      x,
      z,
      hits: record.hits,
      effects: settledEffects(record.effects, source),
      heavy: record.heavy,
      hitPause: record.hitPause,
      shake: record.shake,
    };
  }

  /**
   * Put a record's circle on the floor. `time` counts up; `applied` is how often it has
   * landed. A `harmless` one looks the part, and does nothing.
   * `wait` is added to the record's delay.
   */
  spawnZone({ source, record, x, z, harmless = false, wait = 0 }) {
    const { radius, delay: warning = 0, duration = 0, tick = 0.5 } = record.shape;
    const delay = warning + wait;
    const zone = {
      ...this.#fieldOf('zone', { source, record, x, z }), radius, delay, duration, tick, time: 0, applied: 0, harmless,
    };
    if (harmless) zone.effects = [];
    this.zones.push(zone);
    this.events?.emit('zoneSpawned', { id: zone.id, x, z, radius, delay, duration, skillId: zone.skillId });
    return zone;
  }

  /** Start a ring that spreads from a point. `struck` are the ids it has passed. */
  spawnWave({ source, record, x, z }) {
    const { radius, speed, width } = record.shape;
    const wave = {
      ...this.#fieldOf('wave', { source, record, x, z }), reach: radius, speed, width, radius: 0, struck: [],
    };
    this.waves.push(wave);
    this.events?.emit('waveSpawned', { id: wave.id, x, z, skillId: wave.skillId });
    return wave;
  }

  /**
   * Send a record's projectile off along a unit vector. `left` is how far it may still
   * fly, and `turn` how sharply it bends toward the nearest foe, in radians a second.
   */
  spawnProjectile({ source, record, x, z, dirX, dirZ }) {
    const { speed, range, radius, burst, turn = 0 } = record.shape;
    const projectile = {
      ...this.#fieldOf('projectile', { source, record, x, z }), dirX, dirZ, speed, radius, burst, turn, left: range,
    };
    this.projectiles.push(projectile);
    this.events?.emit('projectileSpawned', { id: projectile.id, x, z, skillId: projectile.skillId });
    return projectile;
  }

  /** Run a field's effects on everyone it may hit within `radius` and sight of it, and on `touched`. */
  #apply(ctx, field, radius, touched = null) {
    const source = this.combat.byId(field.sourceId);
    const from = { x: field.x, z: field.z };
    const owner = { id: field.sourceId, side: field.side };
    // Its source needs no sight of it, as in `resolveAttack`.
    const targets = this.combat.combatants()
      .filter((target) => mayHit(field.hits, owner, target) && (target === touched
        || (inCircle(from, radius, target) && (target === source || canReach(this.collision, from, target)))));
    for (const target of targets) applyEffects(ctx, { source, target, record: field, from });
  }

  /** A zone lands when its delay is over, then every tick, up to and including its last moment. */
  #updateZone(ctx, zone, dt) {
    zone.time += dt;
    const age = zone.time - zone.delay + EPSILON;
    while (zone.applied * zone.tick <= Math.min(age, zone.duration + EPSILON)) {
      zone.applied += 1;
      this.#apply(ctx, zone, zone.radius);
    }
    if (age < zone.duration) return;
    this.zones.splice(this.zones.indexOf(zone), 1);
    this.events?.emit('zoneEnded', { id: zone.id });
  }

  /** Hit whoever the ring's edge is on and has not passed yet. One who rolls through it is passed. */
  #updateWave(ctx, wave, dt) {
    wave.radius += wave.speed * dt;
    const source = this.combat.byId(wave.sourceId);
    const from = { x: wave.x, z: wave.z };
    const owner = { id: wave.sourceId, side: wave.side };
    for (const target of this.combat.combatants()) {
      if (wave.struck.includes(target.id) || !mayHit(wave.hits, owner, target)) continue;
      const gap = Math.hypot(target.x - wave.x, target.z - wave.z) - wave.radius;
      if (Math.abs(gap) > wave.width / 2 + target.radius || !canReach(this.collision, from, target)) continue;
      wave.struck.push(target.id);
      applyEffects(ctx, { source, target, record: wave, from });
    }
    if (wave.radius < wave.reach) return;
    this.waves.splice(this.waves.indexOf(wave), 1);
  }

  /** Turn a homing projectile some of the way toward the nearest foe. */
  #steer(projectile, dt) {
    const gap = (foe) => Math.hypot(foe.x - projectile.x, foe.z - projectile.z);
    const foe = foesOf(this.combat, projectile.side)
      .reduce((best, other) => (best && gap(best) <= gap(other) ? best : other), null);
    if (!foe) return;
    const facing = Math.atan2(projectile.dirX, projectile.dirZ);
    const wish = directionTo(projectile, foe, facing);
    const off = Math.atan2(wish.x, wish.z) - facing;
    const most = projectile.turn * dt;
    const turned = facing + Math.max(-most, Math.min(most, Math.atan2(Math.sin(off), Math.cos(off))));
    projectile.dirX = Math.sin(turned);
    projectile.dirZ = Math.cos(turned);
  }

  #updateProjectile(ctx, projectile, dt) {
    if (projectile.turn > 0) this.#steer(projectile, dt);
    const { x, z, dirX, dirZ, speed, radius, burst, left } = projectile;
    const path = travel({ x, z }, { x: dirX, z: dirZ }, Math.min(left, speed * dt), {
      radius,
      collision: this.collision,
      touches: (point) => foesOf(this.combat, projectile.side).find((foe) => inCircle(point, radius, foe)),
    });
    projectile.x = path.x;
    projectile.z = path.z;
    projectile.left -= path.distance;
    if (!path.touched && !path.blocked && projectile.left > EPSILON) return;
    this.projectiles.splice(this.projectiles.indexOf(projectile), 1);
    this.events?.emit('projectileBurst', { id: projectile.id, x: path.x, z: path.z, radius: burst });
    this.#apply(ctx, projectile, burst, path.touched);
  }

  update(dt, ctx) {
    for (const zone of [...this.zones]) this.#updateZone(ctx, zone, dt);
    for (const wave of [...this.waves]) this.#updateWave(ctx, wave, dt);
    for (const projectile of [...this.projectiles]) this.#updateProjectile(ctx, projectile, dt);
  }

  /** Drop everything, with no effect and no event: the floor it was on is gone. */
  clear() {
    this.zones.length = 0;
    this.waves.length = 0;
    this.projectiles.length = 0;
  }

  snapshot() {
    const { combat, collision, events, ...state } = this;
    return structuredClone(state);
  }

  getInfo() {
    return {
      zones: this.zones.map(({ id, skillId, x, z, radius, delay, duration, time }) => ({
        id, skillId, x, z, radius, delay, duration, time: Number(time.toFixed(4)),
      })),
      projectiles: this.projectiles.map(({ id, skillId, x, z, radius }) => ({ id, skillId, x, z, radius })),
    };
  }
}
