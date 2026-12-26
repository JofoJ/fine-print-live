// What an attack leaves in play for longer than one step: zones on the floor, waves
// that spread over it and projectiles in the air. Each is plain data, and holds what
// its effects will do as worked out when it was made; of its source it keeps the id,
// the side and a copy of the mods.

import { foesOf, targetsFor } from './attacks.js';
import { applyEffects, castLanded, landedOn } from './effects.js';
import { hazardIsOver, layOut, stepHazard } from './hazards.js';
import { sweepUp } from './helpings.js';
import { modsOf, settle } from './power.js';
import { canReach, directionTo, inCircle, travel } from './shapes.js';
import { dealtFactor } from './statuses.js';

// Sixty steps of 1/60 do not add up to exactly 1.
const EPSILON = 1e-6;
// A wide thing that goes through people fits through a doorway by its middle.
const WALL_CORE = 0.3;
// How sharply a shot meant for one foe bends toward it, in radians a second: see aiming.js.
const SEEK_TURN = 3.5;

/** The record's effects, with the source's power worked into every amount, and its statuses into damage. */
function settledEffects(record, source) {
  return record.effects.map((effect) => {
    if (effect.kind === 'heal') return settle(effect, { source, record });
    if (effect.kind !== 'damage' || effect.flat) return effect; // Settled already, for a trail.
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
    this.waves = [];
    this.projectiles = [];
    this.hazards = [];
    this.nextId = 1;
  }

  /** What the three have in common. A field stands in for its record in `applyEffects`. */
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
   * it has landed. `wait` is added to the record's delay. A `harmless` one looks the
   * part, and does nothing. The marks of one circle share a `volley`, the first one's
   * id. A lobbed one keeps where it was thrown from, for the picture. `lit` is the time
   * from which it is drawn. One that follows goes where its source goes, and ends when
   * that is dead; `blades` is how many are drawn round it. One that `lulls` stuns whoever stays in it.
   */
  spawnZone({ source, record, x, z, castId = null, volley = null, harmless = false, wait = 0, lit = 0 }) {
    const { radius, delay: warning = 0, duration = 0, tick = 0.5, follow = false, blades = 0, lulls = null } = record.shape;
    const delay = warning * (this.combat.gravity?.hangOf(record.shape, { x, z }) ?? 1) + wait;
    const field = this.#fieldOf('zone', { source, record, x, z, castId });
    const zone = {
      ...field, volley: volley ?? field.id, radius, delay, duration, tick, time: 0, applied: 0, harmless, lit,
      ...(follow && { follow, blades }),
      ...(lulls && { lulls, stayed: {} }),
    };
    if (record.shape.lobbed && source) Object.assign(zone, { throwX: source.x, throwZ: source.z });
    this.zones.push(zone);
    this.events?.emit('zoneSpawned', { id: zone.id, x, z, radius, delay, duration, skillId: zone.skillId });
    return zone;
  }

  /**
   * Start a ring that spreads from a point. `struck` are the ids it has passed. One with a
   * `pause` stands still for so many seconds once it is `at` that radius.
   */
  spawnWave({ source, record, x, z, castId = null }) {
    const { radius, speed, width, pause = null } = record.shape;
    const wave = {
      ...this.#fieldOf('wave', { source, record, x, z, castId }), reach: radius, speed, width, radius: 0, struck: [],
      pauseAt: pause?.at ?? null, hold: pause?.seconds ?? 0,
    };
    this.waves.push(wave);
    this.events?.emit('waveSpawned', { id: wave.id, x, z, skillId: wave.skillId });
    return wave;
  }

  /**
   * Send a record's projectile off along a unit vector. `left` is how far it may still
   * fly, and `turn` how sharply it bends toward the nearest foe, in radians a second. One
   * that `returns` goes through whoever it hits, and comes back to who threw it. One that
   * pierces goes through whoever it meets and hits each once; `wall` is how wide it is
   * drawn. A `trail` is what it leaves on the floor where it bursts. Those that are shot
   * together share a `volley`, the first one's id. One that `seeks` a foe, by its id, bends
   * a little toward it until it is past.
   */
  spawnProjectile({
    source, record, x, z, dirX, dirZ, castId = null, volley = null, seeks = null,
  }) {
    const {
      speed, range, radius, burst, turn = 0, returns = false, pierce = false, wall = 0,
    } = record.shape;
    const field = this.#fieldOf('projectile', { source, record, x, z, castId });
    const projectile = {
      ...field, volley: volley ?? field.id, dirX, dirZ, speed, radius, burst, turn,
      left: range, returns, back: false, struck: [], seeks,
      ...(pierce && { pierce, wall }),
      ...(record.trail && { trail: this.#trailOf(record.trail, source) }),
    };
    this.projectiles.push(projectile);
    this.events?.emit('projectileSpawned', { id: projectile.id, x, z, skillId: projectile.skillId });
    return projectile;
  }

  /** A record for later, its amounts worked out now: its source may be gone by then. */
  #trailOf(trail, source) {
    return { ...trail, effects: settledEffects(trail, source) };
  }

  /** Set a record's hazard moving from a point. */
  spawnHazard({ source, record, x, z, facing, fit = null, count }) {
    const {
      kind, count: usual, more, orbit, ...shape
    } = record.shape;
    const hazard = {
      ...this.#fieldOf('hazard', { source, record, x, z, castId: null }), dwell: 0, ...shape, time: 0, struck: {}, dwelt: {},
      ...layOut(record.shape, { x, z, facing, fit, count }),
    };
    this.hazards.push(hazard);
    this.events?.emit('hazardStarted', { id: hazard.id, x, z, skillId: hazard.skillId });
    return hazard;
  }

  /**
   * Everyone a field may hit that `reaches` says it covers and that it has sight of,
   * and `touched`. Its source needs no sight, as in attacks.js.
   */
  #targetsOf(field, reaches, touched = null) {
    return targetsFor(this.combat, field.hits, { id: field.sourceId, side: field.side })
      .filter((target) => target === touched
        || (reaches(target) && (target.id === field.sourceId || canReach(this.collision, field, target))));
  }

  /** Run a field's effects on these targets, and what is its caster's. */
  #land(ctx, field, targets) {
    const from = { x: field.x, z: field.z };
    // Not the caster itself, who may be dead, gone or holding something else by now.
    const source = { id: field.sourceId, side: field.side, mods: field.mods };
    const results = targets.map((target) => applyEffects(ctx, { source, target, record: field, from }));
    castLanded(ctx, field, { source, record: field, struck: landedOn(targets, results) });
  }

  /** What one of a volley has settled for its cast is settled for the rest. */
  #settle(fields, { volley, landed, reported }) {
    for (const other of fields) if (other.volley === volley) Object.assign(other, { landed, reported });
  }

  /** One that `lulls` stuns whoever has been in it for as many ticks in a row, and begins again with them. */
  #lull(zone) {
    const { lulls: { ticks, seconds }, stayed, sourceId, side, mods } = zone;
    const inside = this.#targetsOf(zone, (target) => inCircle(zone, zone.radius, target));
    for (const id of Object.keys(stayed)) if (!inside.some((target) => target.id === id)) delete stayed[id];
    for (const target of inside) {
      stayed[target.id] = (stayed[target.id] ?? 0) + 1;
      if (stayed[target.id] < ticks) continue;
      stayed[target.id] = 0;
      this.combat.applyStatus(target, 'stunned', seconds, { source: { id: sourceId, side, mods } });
    }
  }

  /** Land a zone once. What that settles for its cast is settled for the rest of its volley. */
  #landZone(ctx, zone) {
    if (zone.harmless) return;
    ctx.growth?.underField(zone);
    this.#land(ctx, zone, this.#targetsOf(zone, (target) => inCircle(zone, zone.radius, target)));
    this.#settle(this.zones, zone);
    if (zone.lulls) this.#lull(zone);
  }

  /** A zone lands when its delay is over, then every tick, up to and including its last moment. */
  #updateZone(ctx, zone, dt) {
    zone.time += dt;
    if (zone.follow) {
      const source = this.combat.byId(zone.sourceId);
      if (!source?.alive || source.ebbed) {
        this.zones.splice(this.zones.indexOf(zone), 1);
        this.events?.emit('zoneEnded', { id: zone.id });
        return;
      }
      Object.assign(zone, { x: source.x, z: source.z });
    }
    const age = zone.time - zone.delay + EPSILON;
    while (zone.applied * zone.tick <= Math.min(age, zone.duration + EPSILON)) {
      zone.applied += 1;
      this.#landZone(ctx, zone);
    }
    if (age < zone.duration) return;
    this.zones.splice(this.zones.indexOf(zone), 1);
    this.events?.emit('zoneEnded', { id: zone.id });
  }

  /**
   * Hit whoever the ring's edge is on and has not passed yet. One who rolls through it
   * is passed. It lands at its first hit, or as it ends.
   */
  #updateWave(ctx, wave, dt) {
    if (wave.pauseAt !== null && wave.radius >= wave.pauseAt && wave.hold > 0) wave.hold -= dt;
    else wave.radius += wave.speed * dt;
    const met = this.#targetsOf(wave, (target) => !wave.struck.includes(target.id)
      && Math.abs(Math.hypot(target.x - wave.x, target.z - wave.z) - wave.radius) <= wave.width / 2 + target.radius);
    wave.struck.push(...met.map(({ id }) => id));
    const over = wave.radius >= wave.reach;
    if (over) this.waves.splice(this.waves.indexOf(wave), 1);
    if (over || met.length > 0) this.#land(ctx, wave, met);
  }

  /** Turn a homing projectile some of the way toward the nearest foe. */
  #steer(projectile, dt) {
    const gap = (foe) => Math.hypot(foe.x - projectile.x, foe.z - projectile.z);
    const foe = foesOf(this.combat, projectile.side)
      .reduce((best, other) => (best && gap(best) <= gap(other) ? best : other), null);
    if (foe) this.#bend(projectile, foe, projectile.turn * dt);
  }

  /** Keep a shot on the foe it is meant for, and let it fly on once that is past or dead. */
  #seek(projectile, dt) {
    const foe = this.combat.byId(projectile.seeks);
    const ahead = foe?.alive
      && (foe.x - projectile.x) * projectile.dirX + (foe.z - projectile.z) * projectile.dirZ > 0;
    if (ahead) this.#bend(projectile, foe, SEEK_TURN * dt);
    else projectile.seeks = null;
  }

  /** Turn a projectile toward a foe, by so many radians at most. */
  #bend(projectile, foe, most) {
    const facing = Math.atan2(projectile.dirX, projectile.dirZ);
    const wish = directionTo(projectile, foe, facing);
    const off = Math.atan2(wish.x, wish.z) - facing;
    const turned = facing + Math.max(-most, Math.min(most, Math.atan2(Math.sin(off), Math.cos(off))));
    projectile.dirX = Math.sin(turned);
    projectile.dirZ = Math.cos(turned);
  }

  /** Take one that returns out and back again. It hits each it meets once each way. */
  #updateReturning(ctx, projectile, dt) {
    const thrower = this.combat.byId(projectile.sourceId);
    const { speed, radius } = projectile;
    if (projectile.back && thrower) {
      const { x, z } = directionTo(projectile, thrower, 0);
      Object.assign(projectile, { dirX: x, dirZ: z });
    }
    const from = { x: projectile.x, z: projectile.z };
    const length = projectile.back ? speed * dt : Math.min(projectile.left, speed * dt);
    const path = travel(from, { x: projectile.dirX, z: projectile.dirZ }, length, { radius: radius / 2, collision: this.collision });
    Object.assign(projectile, { x: path.x, z: path.z });
    projectile.left -= path.distance;
    this.#sweep(ctx, projectile, from, path);
    const met = this.#targetsOf(projectile, (target) => !projectile.struck.includes(target.id) && inCircle(projectile, radius, target));
    projectile.struck.push(...met.map(({ id }) => id));
    if (met.length > 0) this.#land(ctx, projectile, met);
    const caught = projectile.back
      && (!thrower?.alive || path.blocked || inCircle(projectile, radius, thrower));
    if (caught) this.projectiles.splice(this.projectiles.indexOf(projectile), 1);
    else if (!projectile.back && (path.blocked || projectile.left <= EPSILON)) Object.assign(projectile, { back: true, struck: [] });
  }

  #updateHazard(ctx, hazard, dt) {
    for (const { target, body } of stepHazard(hazard, this, dt)) {
      Object.assign(hazard, { x: body.x, z: body.z });
      this.#land(ctx, hazard, [target]);
    }
    if (hazardIsOver(hazard, this.combat)) this.hazards.splice(this.hazards.indexOf(hazard), 1);
  }

  #updateProjectile(ctx, projectile, dt) {
    if (projectile.returns) {
      this.#updateReturning(ctx, projectile, dt);
      return;
    }
    if (projectile.turn > 0) this.#steer(projectile, dt);
    else if (projectile.seeks) this.#seek(projectile, dt);
    const { x, z, dirX, dirZ, speed, radius, burst, left, pierce } = projectile;
    const path = travel({ x, z }, { x: dirX, z: dirZ }, Math.min(left, speed * dt), {
      radius: pierce ? Math.min(radius, WALL_CORE) : radius,
      collision: this.collision,
      touches: pierce ? undefined
        : (point) => foesOf(this.combat, projectile.side).find((foe) => inCircle(point, radius, foe)),
    });
    projectile.x = path.x;
    projectile.z = path.z;
    projectile.left -= path.distance;
    this.#sweep(ctx, projectile, { x, z }, path);
    if (pierce) this.#runThrough(ctx, projectile);
    if (!path.touched && !path.blocked && projectile.left > EPSILON) return;
    this.projectiles.splice(this.projectiles.indexOf(projectile), 1);
    this.events?.emit('projectileBurst', { id: projectile.id, x: path.x, z: path.z, radius: burst });
    if (projectile.trail) {
      const source = { id: projectile.sourceId, side: projectile.side, mods: projectile.mods };
      this.spawnZone({ source, record: projectile.trail, x: path.x, z: path.z });
    }
    if (pierce) return;
    this.#land(ctx, projectile, this.#targetsOf(projectile, (target) => inCircle(projectile, burst, target), path.touched));
    this.#settle(this.projectiles, projectile);
  }

  /** Clear what lies under a projectile as it passes: helpings.js. */
  #sweep(ctx, projectile, from, to) {
    sweepUp(ctx, { source: { id: projectile.sourceId, side: projectile.side }, record: projectile, from, to, reach: projectile.radius });
  }

  /** Hit whoever a piercing projectile is on that it has not hit yet, from behind it, so that it carries them along. */
  #runThrough(ctx, projectile) {
    const met = foesOf(this.combat, projectile.side)
      .filter((foe) => !projectile.struck.includes(foe.id) && inCircle(projectile, projectile.radius, foe)
        && canReach(this.collision, projectile, foe));
    if (met.length === 0) return;
    projectile.struck.push(...met.map(({ id }) => id));
    const at = { x: projectile.x, z: projectile.z };
    Object.assign(projectile, { x: at.x - projectile.dirX * 1.5, z: at.z - projectile.dirZ * 1.5 });
    this.#land(ctx, projectile, met);
    Object.assign(projectile, at);
  }

  update(dt, ctx) {
    for (const zone of [...this.zones]) this.#updateZone(ctx, zone, dt);
    for (const wave of [...this.waves]) this.#updateWave(ctx, wave, dt);
    for (const projectile of [...this.projectiles]) this.#updateProjectile(ctx, projectile, dt);
    for (const hazard of [...this.hazards]) this.#updateHazard(ctx, hazard, dt);
  }

  /** End what goes about with a combatant, and what it draws others to: it has just been put somewhere else. */
  letGo(id) {
    const isGone = ({ sourceId, follow, path }) => sourceId === id && (follow || path === 'well');
    for (const zone of this.zones.filter(isGone)) this.events?.emit('zoneEnded', { id: zone.id });
    for (const list of [this.zones, this.hazards]) list.splice(0, list.length, ...list.filter((field) => !isGone(field)));
  }

  /** Drop everything, with no effect and no event: the floor it was on is gone. */
  clear() {
    this.zones.length = 0;
    this.waves.length = 0;
    this.projectiles.length = 0;
    this.hazards.length = 0;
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
