// What an attack leaves in play for longer than one step: zones on the floor and
// projectiles in the air. Each is plain data, and holds what its effects will do
// as worked out when it was made; of its source it keeps the id, the side and a
// copy of the mods.

import { foesOf, targetsFor } from './attacks.js';
import { applyEffects, castLanded, landedOn } from './effects.js';
import { modsOf, settle } from './power.js';
import { canReach, inCircle, travel } from './shapes.js';
import { dealtFactor } from './statuses.js';

// Sixty steps of 1/60 do not add up to exactly 1.
const EPSILON = 1e-6;

/** The record's effects, with the source's power worked into every amount, and its statuses into damage. */
function settledEffects(record, source) {
  return record.effects.map((effect) => {
    if (effect.kind === 'heal') return settle(effect, { source, record });
    if (effect.kind !== 'damage') return effect;
    const settled = settle(effect, { source, record });
    return { ...settled, amount: settled.amount * dealtFactor(source), flat: true };
  });
}

export class FieldSystem {
  constructor({ combat, collision, events = null }) {
    this.combat = combat;
    this.collision = collision;
    this.events = events;
    this.zones = [];
    this.projectiles = [];
    this.nextId = 1;
  }

  /** What a zone and a projectile have in common. A field stands in for its record in `applyEffects`. */
  #fieldOf(kind, { source, record, x, z, castId }) {
    const id = `${kind}-${this.nextId}`;
    this.nextId += 1;
    return {
      id,
      sourceId: source?.id ?? null,
      side: source?.side ?? null,
      mods: structuredClone(modsOf(source)),
      skillId: record.id,
      castId,
      landed: false, // what it does on its caster's account is done
      reported: false, // it has told of its cast
      x,
      z,
      hits: record.hits,
      effects: settledEffects(record, source),
      heavy: record.heavy,
      hitPause: record.hitPause,
      shake: record.shake,
    };
  }

  /**
   * Put a record's circle on the floor. `time` counts up; `applied` is how often
   * it has landed. A lobbed one keeps where it was thrown from, for the picture.
   */
  spawnZone({ source, record, x, z, castId = null }) {
    const { radius, delay = 0, duration = 0, tick = 0.5 } = record.shape;
    const zone = {
      ...this.#fieldOf('zone', { source, record, x, z, castId }), radius, delay, duration, tick, time: 0, applied: 0,
    };
    if (record.shape.lobbed && source) Object.assign(zone, { throwX: source.x, throwZ: source.z });
    this.zones.push(zone);
    this.events?.emit('zoneSpawned', { id: zone.id, x, z, radius, delay, duration, skillId: zone.skillId });
    return zone;
  }

  /** Send a record's projectile off along a unit vector. `left` is how far it may still fly. */
  spawnProjectile({ source, record, x, z, dirX, dirZ, castId = null }) {
    const { speed, range, radius, burst } = record.shape;
    const projectile = {
      ...this.#fieldOf('projectile', { source, record, x, z, castId }), dirX, dirZ, speed, radius, burst, left: range,
    };
    this.projectiles.push(projectile);
    this.events?.emit('projectileSpawned', { id: projectile.id, x, z, skillId: projectile.skillId });
    return projectile;
  }

  /** Run a field's effects on everyone it may hit within `radius` and sight of it, and on `touched`. */
  #apply(ctx, field, radius, touched = null) {
    const from = { x: field.x, z: field.z };
    // Not the caster itself, who may be dead, gone or holding something else by now.
    const source = { id: field.sourceId, side: field.side, mods: field.mods };
    const targets = targetsFor(this.combat, field.hits, source)
      .filter((target) => target === touched
        || (inCircle(from, radius, target) && canReach(this.collision, from, target)));
    const results = targets.map((target) => applyEffects(ctx, { source, target, record: field, from }));
    castLanded(ctx, field, { source, record: field, struck: landedOn(targets, results) });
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

  #updateProjectile(ctx, projectile, dt) {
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
    for (const projectile of [...this.projectiles]) this.#updateProjectile(ctx, projectile, dt);
  }

  /** Drop everything, with no effect and no event: the floor it was on is gone. */
  clear() {
    this.zones.length = 0;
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
