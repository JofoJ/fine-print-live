// What a fight throws up: the burst of a blow by what it deals, the end of whoever it
// kills, the flash and the trail of a shot, and what rises off whatever lies burning,
// crackling or bubbling on the floor. It listens and reads, and draws all of it in two
// calls. What each family looks like is fxFamilies.js; how a sprite is drawn, spriteBatch.js.

import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { figureColors } from './monsterFigures.js';
import { Recipes, familyOf, familyOfType, lit } from './fxFamilies.js';
import { shotColor, skillColor, typeColor } from './fieldView.js';
import { SHAPES, SpriteBatch } from './spriteBatch.js';

const SPRITES = 640;
const MARKS = 96;
/** The most bursts drawn in one tick. A skill that hits a whole room at once needs no more to be seen. */
const BURSTS_A_TICK = 8;
/** Square metres of floor for each sprite a second that a zone gives off, and the most of them a second. */
const SIMMER_AREA = 0.32;
const SIMMER_MOST = 34;
const FLIGHT_HEIGHT = 0.9;

/** How hard a blow looks, from 0.3 for a graze to 1.4 for one that would have killed twice. */
export function powerOf({ heavy = false, crit = false, killed = false, overkill = false, combo = null, proc = null }) {
  if (proc) return 0.35;
  return Math.min(1.4, 0.5 + (heavy ? 0.35 : 0) + (crit ? 0.3 : 0) + (killed ? 0.15 : 0) + (overkill ? 0.2 : 0) + (combo ? 0.15 : 0));
}

/** What a shot is made of and its colour. A basic attack's is what the weapon deals. */
export function lookOfShot({ skillId, effects = [] }) {
  const type = effects.find(({ kind }) => kind === 'damage')?.type;
  const family = type && (!skillId || skillId === 'attack') ? familyOfType(type) : familyOf(skillId);
  return { family, color: shotColor({ skillId, effects }) };
}

export class ImpactFx {
  /** `rng` is the drawing's own generator. `fields` may be left out where nothing flies. */
  constructor({ scene, game, events, fields = null, isHidden, rng }) {
    this.game = game;
    this.fields = fields;
    this.rng = rng;
    this.air = new SpriteBatch({ scene, max: SPRITES, order: 9, name: 'ImpactSprites', isHidden });
    // Under the warnings, which are drawn at 5 and 6.
    this.floor = new SpriteBatch({ scene, max: MARKS, order: 3, name: 'FloorMarks', isHidden });
    this.recipes = new Recipes({ air: this.air, floor: this.floor, rng });
    this.shots = new Map(); // projectile id -> how it looks, kept until it bursts
    this.zones = new Map(); // zone id -> { owed, landed }
    this.ticks = 0;
    this.bursts = 0;
    this.recent = 0; // eruptions of late, forgotten at three a second
    if (events) this.#listen(events);
  }

  /** Sparks for whoever else has something to show: `color`, or the gold of a plain one. */
  sparks(x, y, z, { count = 10, dirX = 0, dirZ = 0, heavy = false, color = '#ffc766' } = {}) {
    this.recipes.streaks(x, y, z, color, count, { dirX: dirX * 0.7, dirZ: dirZ * 0.7, speed: heavy ? 5.5 : 4, size: heavy ? 0.065 : 0.05, up: 3, life: 0.32 });
  }

  #scaleOf(kind) {
    return LIVE_MONSTERS[kind]?.scale ?? 1;
  }

  /** On the side the blow came from, and never so high that a big one is hit over the head. */
  #pointOf({ x, z, dirX = 0, dirZ = 0, kind }) {
    const scale = this.#scaleOf(kind);
    return { x: x - dirX * 0.22 * scale, y: 0.85 * Math.min(1.5, scale), z: z - dirZ * 0.22 * scale };
  }

  #listen(events) {
    events.on('hit', (hit) => {
      const family = familyOfType(hit.type);
      const color = typeColor(hit.type);
      if (hit.dot) {
        this.recipes.simmer(family, { x: hit.x, z: hit.z, radius: 0.3, color });
        return;
      }
      if (this.bursts >= BURSTS_A_TICK) return;
      this.bursts += 1;
      const power = powerOf(hit);
      this.recipes.impact(family, { ...this.#pointOf(hit), dirX: hit.dirX, dirZ: hit.dirZ, power, color });
      if (hit.combo || (hit.heavy && !hit.proc)) this.recipes.ring(hit.x, hit.z, 0.9 + power * 0.6, color, { life: 0.24, opacity: 0.6 });
    });
    events.on('contestantHit', (hit) => {
      if (hit.dot || !(hit.damage > 0)) return;
      this.recipes.impact(familyOfType(hit.type), { ...this.#pointOf(hit), dirX: hit.dirX, dirZ: hit.dirZ, power: 0.45, color: typeColor(hit.type) });
    });
    events.on('blocked', (hit) => {
      const at = this.#pointOf(hit);
      this.recipes.star(at.x, at.y, at.z, '#cfe2ff', 0.4);
      this.recipes.streaks(at.x, at.y, at.z, '#cfe2ff', 6, { dirX: -hit.dirX, dirZ: -hit.dirZ, speed: 5, size: 0.045 });
    });
    events.on('guardBroken', ({ x, z }) => {
      this.recipes.ring(x, z, 1.6, '#cfe2ff');
      this.recipes.streaks(x, 0.9, z, '#cfe2ff', 14, { speed: 6, size: 0.08, up: 3 });
    });
    events.on('kill', (kill) => this.#dies(kill));
    // One that has only gone down, one that is up again, and one that was never where you hit.
    events.on('wentDown', ({ x, z }) => {
      this.recipes.puffs(x, 0.15, z, 7, { size: 0.34, speed: 2.2 });
      this.recipes.ring(x, z, 1.2, '#7affc0', { life: 0.5, opacity: 0.8 });
    });
    events.on('gotUp', ({ x, z }) => {
      this.recipes.ring(x, z, 1.8, '#7affc0', { life: 0.45 });
      this.recipes.motes(x, 0.4, z, 10, { color: '#7affc0', spread: 0.5, rise: 2, life: 0.8, size: 0.09 });
    });
    events.on('slipped', ({ fromX, fromZ, x, z }) => {
      for (const at of [[fromX, fromZ], [x, z]]) {
        this.recipes.puffs(at[0], 0.7, at[1], 8, { size: 0.4, speed: 1.6, color: '#b49aff' });
        this.recipes.ring(at[0], at[1], 1.1, '#c8a0ff', { life: 0.35 });
      }
    });
    events.on('projectileSpawned', ({ id }) => {
      const shot = this.fields?.projectiles.find((entry) => entry.id === id);
      if (!shot) return;
      const look = lookOfShot(shot);
      this.shots.set(id, look);
      if (shot.volley !== id) return; // A fan of them leaves the hand once.
      this.recipes.release(look.family, { x: shot.x, z: shot.z, dirX: shot.dirX, dirZ: shot.dirZ, color: look.color });
    });
    events.on('projectileBurst', ({ id, x, z, radius }) => {
      const { family, color } = this.shots.get(id) ?? { family: 'force', color: '#ffe8bd' };
      this.shots.delete(id);
      if (radius >= 0.8) this.recipes.eruption(family, { x, z, radius, color });
      else {
        this.recipes.star(x, FLIGHT_HEIGHT, z, color, 0.42);
        this.recipes.streaks(x, FLIGHT_HEIGHT, z, color, 6, { speed: 4.5, size: 0.05 });
      }
    });
    events.on('chain', ({ points, skillId }) => this.#line(points, skillId, 0.2));
    events.on('beam', ({ points, skillId }) => this.#line(points, skillId, 0.3));
  }

  #dies({ kind, x, z, overkill, heavy, dirX = 0, dirZ = 0 }) {
    const live = LIVE_MONSTERS[kind];
    const colors = figureColors(kind) ?? [lit('#e8dcc0')];
    const scale = this.#scaleOf(kind);
    const power = overkill ? 1.3 : heavy ? 1 : 0.7;
    this.recipes.death({ x, z, y: 0.8 * Math.min(1.5, scale), colors, scale: Math.min(1.6, scale), power, dirX, dirZ });
    if (!live?.boss) return;
    // The end of a boss goes on: three rings, one after another, and more of it in the air.
    const color = '#ffd68a';
    for (const [i, wide] of [2.4, 3.8, 5.4].entries()) {
      this.floor.add({ x, y: 0.09, z, shape: SHAPES.floorRing, ...lit(color, 1.4), size: wide * 0.25, grow: 4, life: 0.55, age: -0.16 * i, opacity: 0.9, hold: 0.2 });
    }
    this.recipes.streaks(x, 1.1, z, color, 26, { speed: 8, size: 0.11, up: 6, life: 0.6 });
    this.recipes.puffs(x, 0.3, z, 12, { size: 0.55, speed: 3.6, rise: 1.2, life: 0.8 });
    this.recipes.motes(x, 1, z, 16, { color: '#ffe9a8', spread: 1.1, rise: 2.4, life: 1.1, size: 0.1 });
  }

  /** The line of a chain or a beam: jagged if it is shock, and otherwise a bright core in a glow. */
  #line(points, skillId, size) {
    const family = familyOf(skillId);
    const color = skillColor(skillId);
    for (let i = 1; i < points.length; i += 1) {
      const [from, to] = [points[i - 1], points[i]];
      const [ax, az] = [to.x - from.x, to.z - from.z];
      const length = Math.hypot(ax, az) || 1;
      const middle = { x: from.x + ax / 2, y: FLIGHT_HEIGHT, z: from.z + az / 2, ax, az };
      const jagged = family === 'shock';
      this.air.add({ ...middle, shape: jagged ? SHAPES.bolt : SHAPES.beam, ...lit(color, 1.6), size: jagged ? size * 1.6 : size, life: 0.24, hold: 0.45 });
      if (jagged) this.air.add({ ...middle, shape: SHAPES.bolt, ...lit(color, 1.3), size: size * 2.2, life: 0.16, opacity: 0.7 });
      if (i === 1) this.recipes.release(family, { x: from.x, z: from.z, dirX: ax / length, dirZ: az / length, color, power: 0.8 });
      this.recipes.star(to.x, FLIGHT_HEIGHT, to.z, color, 0.42);
      this.recipes.streaks(to.x, FLIGHT_HEIGHT, to.z, color, 5, { speed: 4.5, size: 0.05 });
    }
  }

  #followShots() {
    const { projectiles } = this.fields;
    for (const shot of projectiles) {
      const { family, color } = this.shots.get(shot.id) ?? lookOfShot(shot);
      if (shot.wall > 0) { // As wide as a wall, it sheds along the whole of it.
        for (let i = 0; i < 2; i += 1) {
          const off = this.rng.float(-0.5, 0.5) * shot.wall;
          this.recipes.crest(family, { x: shot.x + shot.dirZ * off, z: shot.z - shot.dirX * off, dirX: shot.dirX, dirZ: shot.dirZ, color });
        }
      } else this.recipes.trail(family, { x: shot.x, z: shot.z, dirX: shot.dirX, dirZ: shot.dirZ, color }, this.ticks);
    }
    if (this.shots.size > projectiles.length) {
      const live = new Set(projectiles.map(({ id }) => id));
      for (const id of this.shots.keys()) if (!live.has(id)) this.shots.delete(id);
    }
  }

  /** What lies on the floor: the moment it lands, and what it gives off for as long as it lasts. */
  #followZones(dt) {
    const { zones } = this.fields;
    for (const zone of zones) {
      let known = this.zones.get(zone.id);
      if (!known) {
        known = { ...lookOfShot(zone), x: zone.x, z: zone.z, radius: zone.radius, harmless: Boolean(zone.harmless), owed: 0, landed: false };
        this.zones.set(zone.id, known);
      }
      Object.assign(known, { x: zone.x, z: zone.z, left: zone.delay - zone.time });
      if (zone.harmless || zone.time < zone.delay) continue;
      if (!known.landed && zone.delay > 0) this.#erupt(known);
      known.landed = true;
      if (!(zone.duration > 0)) continue;
      known.owed += dt * Math.min(SIMMER_MOST, (Math.PI * zone.radius ** 2) / SIMMER_AREA);
      for (; known.owed >= 1; known.owed -= 1) this.recipes.simmer(known.family, known);
    }
    if (this.zones.size === zones.length) return;
    const live = new Set(zones.map(({ id }) => id));
    for (const [id, known] of this.zones) {
      if (live.has(id)) continue;
      // One that does nothing but land is gone in the tick it does. One cleared away with its room had longer to go.
      if (!known.landed && !known.harmless && known.left <= dt * 2) this.#erupt(known);
      this.zones.delete(id);
    }
  }

  /** Those that follow each other closely are each smaller, or a rain of them would hide everyone in it. */
  #erupt(zone) {
    this.recent += 1;
    this.recipes.eruption(zone.family, zone, 1 / Math.min(3, this.recent));
  }

  update(dt) {
    this.ticks += 1;
    this.bursts = 0;
    this.recent = Math.max(0, this.recent - dt * 3);
    if (this.fields) {
      this.#followShots();
      this.#followZones(dt);
    }
    this.air.update(dt);
    this.floor.update(dt);
  }

  resetFloor() {
    this.air.clear();
    this.floor.clear();
    this.shots.clear();
    this.zones.clear();
  }

  getInfo() {
    return { active: this.air.count, capacity: SPRITES, marks: this.floor.count };
  }
}
