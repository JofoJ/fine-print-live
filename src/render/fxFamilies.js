// What a hit, a shot or a patch of floor is made of, by family: fire licks and rises, shock
// cracks, blades cut, force throws up dust, poison bubbles, water splashes, the mind hums
// and what helps glitters. Each family has a few recipes that put sprites in a batch, so a
// skill looks like what it does without anything written for it alone.

import * as THREE from 'three';
import { recordById } from '../game/items.js';
import { moveById } from '../game/content/live/monsters.js';
import { typeColor } from './fieldView.js';
import { SHAPES } from './spriteBatch.js';

const TAU = Math.PI * 2;
const FAMILY_OF_TYPE = Object.freeze({
  blunt: 'force', sharp: 'blade', fire: 'fire', shock: 'shock', toxic: 'toxic', emotional: 'mind',
});
const WATERY = ['lifeguard'];

export const FAMILIES = Object.freeze(['force', 'blade', 'fire', 'shock', 'toxic', 'mind', 'water', 'help']);

export const familyOfType = (type) => FAMILY_OF_TYPE[type] ?? 'force';

const known = new Map();
/** The family of a skill, an item or a monster's move: by what it soaks, then what it deals, then what it leaves on whom. */
export function familyOf(id) {
  if (known.has(id)) return known.get(id);
  const record = recordById(id) ?? moveById(id);
  const effects = [...(record?.effects ?? []), ...(record?.also?.effects ?? [])];
  const statuses = effects.filter(({ kind }) => kind === 'status').map((effect) => effect.id);
  const type = effects.find(({ kind }) => kind === 'damage')?.type;
  let family = 'help';
  if (statuses.includes('soaked') || WATERY.includes(record?.cls)) family = 'water';
  else if (type) family = familyOfType(type);
  else if (statuses.includes('burning')) family = 'fire';
  else if (statuses.includes('poisoned')) family = 'toxic';
  else if (statuses.includes('bleeding')) family = 'blade';
  else if (statuses.includes('demoralized') || statuses.includes('taunted') || statuses.includes('stunned')) family = 'mind';
  known.set(id, family);
  return family;
}

const colors = new Map();
/** A colour as the batch takes it, in linear light. */
export function lit(hex, boost = 1) {
  const key = `${hex} ${boost}`;
  if (!colors.has(key)) {
    const { r, g, b } = new THREE.Color(hex);
    colors.set(key, Object.freeze({ r: r * boost, g: g * boost, b: b * boost }));
  }
  return colors.get(key);
}

const HOT = '#ffd98a';
const EMBER = '#ff7a1e';
const ASH = '#3a322e';
const DUST = '#b3a48c';
const FOAM = '#d8f3ff';

/**
 * The recipes write to two batches: `air`, over everything, and `floor`, under the warnings.
 * `rng` is the drawing's own; nothing here is part of the game.
 */
export class Recipes {
  constructor({ air, floor, rng }) {
    Object.assign(this, { air, floor, rng });
  }

  #around(low, high) {
    const turn = this.rng.float(0, TAU);
    const speed = this.rng.float(low, high);
    return [Math.sin(turn) * speed, Math.cos(turn) * speed];
  }

  /** The light of the blow itself, for a blink: what says that it landed, and where. */
  star(x, y, z, color, size, life = 0.11) {
    this.air.add({ x, y, z, shape: SHAPES.star, ...lit(color, 1.5), size, grow: 1.25, life, hold: 0.4, turn: this.rng.float(0, TAU) });
  }

  /** Sparks that fly mostly the way the blow went. */
  streaks(x, y, z, color, count, { dirX = 0, dirZ = 0, speed = 6, size = 0.055, up = 1.6, life = 0.24, spread = 0.75, boost = 1.6 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const pace = speed * this.rng.float(0.55, 1.25);
      const [sx, sz] = this.#around(0, spread);
      const aimed = dirX || dirZ ? 1 : 0;
      this.air.add({
        x, y: y + this.rng.float(-0.12, 0.12), z, shape: SHAPES.streak, ...lit(color, boost), size,
        vx: (dirX * aimed + sx * (aimed ? 1 : 1.4)) * pace, vz: (dirZ * aimed + sz * (aimed ? 1 : 1.4)) * pace, vy: this.rng.float(0.2, 1) * up * (pace / speed),
        gravity: 7, drag: 3.5, stretch: 0.075, life: life * this.rng.float(0.7, 1.3), hold: 0.3,
      });
    }
  }

  flames(x, y, z, count, { spread = 0.3, size = 0.24, rise = 1.4, life = 0.42, color = EMBER, dirX = 0, dirZ = 0 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const [sx, sz] = this.#around(0, spread);
      this.air.add({
        x: x + sx, y: y + this.rng.float(-0.05, 0.25), z: z + sz, shape: SHAPES.flame, ...lit(color, 1.35), opacity: 0.92, glow: 0.75,
        size: size * this.rng.float(0.65, 1.3), grow: 0.75, vx: dirX * this.rng.float(0.4, 2.4) + sx, vz: dirZ * this.rng.float(0.4, 2.4) + sz, vy: rise * this.rng.float(0.6, 1.3),
        drag: 1.4, life: life * this.rng.float(0.65, 1.3), hold: 0.35,
      });
    }
  }

  embers(x, y, z, count, color = '#ffb04a', speed = 2.2) {
    for (let i = 0; i < count; i += 1) {
      const [vx, vz] = this.#around(0.3, speed);
      this.air.add({ x, y, z, shape: SHAPES.dot, ...lit(color, 1.7), size: this.rng.float(0.045, 0.085), grow: 0.4, vx, vz, vy: this.rng.float(1, 3.2), gravity: 2.6, drag: 1.2, life: this.rng.float(0.35, 0.8), hold: 0.4 });
    }
  }

  puffs(x, y, z, count, { color = DUST, size = 0.24, speed = 1.7, rise = 0.5, life = 0.45, opacity = 0.62, dirX = 0, dirZ = 0 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const [vx, vz] = this.#around(speed * 0.4, speed);
      this.air.add({
        x, y: y + this.rng.float(0, 0.1), z, shape: SHAPES.puff, ...lit(color), glow: 0, opacity, size: size * this.rng.float(0.7, 1.25), grow: 1.8,
        vx: vx + dirX * speed, vz: vz + dirZ * speed, vy: rise * this.rng.float(0.4, 1.4), drag: 4, spin: this.rng.float(-1.5, 1.5), turn: this.rng.float(0, TAU),
        life: life * this.rng.float(0.75, 1.3), hold: 0.5,
      });
    }
  }

  bolts(x, y, z, count, { color = '#7cc4ff', reach = 0.75, size = 0.2, life = 0.13 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const [ax, az] = this.#around(reach * 0.6, reach * 1.2);
      const ay = this.rng.float(-0.35, 0.8) * reach;
      this.air.add({ x: x + ax / 2, y: y + ay / 2, z: z + az / 2, ax, ay, az, shape: SHAPES.bolt, ...lit(color, 1.7), size, life: life * this.rng.float(0.7, 1.5), hold: 0.6 });
    }
  }

  bubbles(x, y, z, count, { color = '#9fe04a', spread = 0.3, size = 0.1, rise = 0.9, life = 0.6 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const [sx, sz] = this.#around(0, spread);
      this.air.add({ x: x + sx, y: y + this.rng.float(-0.1, 0.2), z: z + sz, shape: SHAPES.bubble, ...lit(color, 1.1), glow: 0.35, opacity: 0.9, size: size * this.rng.float(0.5, 1.3), grow: 1.3, vx: sx, vz: sz, vy: rise * this.rng.float(0.5, 1.4), drag: 1, life: life * this.rng.float(0.6, 1.3), hold: 0.75 });
    }
  }

  drops(x, y, z, count, { color = '#62bfff', speed = 2.6, up = 3.2, size = 0.07, dirX = 0, dirZ = 0 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const [vx, vz] = this.#around(speed * 0.3, speed);
      this.air.add({ x, y, z, shape: SHAPES.streak, ...lit(color, 1.2), glow: 0.3, size: size * this.rng.float(0.7, 1.3), vx: vx + dirX * speed, vz: vz + dirZ * speed, vy: this.rng.float(0.35, 1) * up, gravity: 11, stretch: 0.05, bounce: true, life: this.rng.float(0.3, 0.55), hold: 0.7 });
    }
  }

  /** Slow lights that climb and turn, for the mind and for what helps. */
  motes(x, y, z, count, { color, spread = 0.45, size = 0.075, rise = 1.5, life = 0.6, inward = 0 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const turn = (i / count) * TAU + this.rng.float(-0.3, 0.3);
      const far = spread * this.rng.float(0.6, 1.15);
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      this.air.add({
        x: x + s * far, y: y + this.rng.float(-0.3, 0.3), z: z + c * far, shape: SHAPES.dot, ...lit(color, 1.6), size: size * this.rng.float(0.7, 1.3), grow: 0.5,
        vx: c * 1.4 - s * inward, vz: -s * 1.4 - c * inward, vy: rise * this.rng.float(0.5, 1.2), drag: 1.6, life: life * this.rng.float(0.7, 1.25), hold: 0.4,
      });
    }
  }

  ring(x, z, radius, color, { life = 0.3, from = 0.3, opacity = 0.9, y = 0.08 } = {}) {
    this.floor.add({ x, y, z, shape: SHAPES.floorRing, ...lit(color, 1.3), glow: 0.9, size: radius * from, grow: 1 / from, life, opacity, hold: 0.2 });
  }

  /** What is left on the floor for a while: a burn, a crack, a stain. */
  mark(x, z, radius, color, { life = 3.5, opacity = 0.5 } = {}) {
    this.floor.add({ x, y: 0.03, z, shape: SHAPES.scorch, ...lit(color), glow: 0, size: radius, life, opacity, hold: 0.5, turn: this.rng.float(0, TAU) });
  }

  pool(x, z, radius, color, { life = 0.35, opacity = 0.7 } = {}) {
    this.floor.add({ x, y: 0.035, z, shape: SHAPES.floorGlow, ...lit(color, 1.1), size: radius, grow: 1.15, life, opacity });
  }

  /**
   * A blow lands on somebody. `power` is how hard, 0.3 for a graze to 1.4 for an overkill;
   * the way it went is `dirX`, `dirZ`. `color` is only for a family that has none of its own.
   */
  impact(family, { x, y = 1, z, dirX = 0, dirZ = 0, power = 0.6, color = null }) {
    const many = (low, high) => Math.round(low + (high - low) * Math.min(1.3, power));
    const push = { dirX, dirZ };
    const size = 0.34 + 0.5 * power;
    switch (family) {
      case 'blade': {
        const long = 0.85 + 0.75 * power;
        // The cut lies across the way it went, and leans.
        const lean = this.rng.float(-0.55, 0.55);
        this.air.add({ x, y, z, ax: dirZ * long * 2, ay: lean * long * 2, az: -dirX * long * 2, shape: SHAPES.cut, ...lit('#fff1d6', 1.7), size: 0.1 + 0.09 * power, life: 0.16, hold: 0.35 });
        this.star(x, y, z, '#ffe8bd', size * 0.6, 0.08);
        this.streaks(x, y, z, '#ffe2ad', many(4, 13), { ...push, speed: 7.5, size: 0.05, up: 2 });
        break;
      }
      case 'fire':
        this.star(x, y, z, HOT, size);
        this.flames(x, y - 0.2, z, many(3, 9), { ...push, spread: 0.22 + 0.2 * power });
        this.embers(x, y, z, many(3, 11));
        break;
      case 'shock':
        this.star(x, y, z, '#cfeaff', size * 0.9);
        this.bolts(x, y, z, many(2, 6), { reach: 0.6 + 0.55 * power });
        this.streaks(x, y, z, '#a8dcff', many(2, 7), { speed: 6, size: 0.04, spread: 1 });
        break;
      case 'toxic':
        this.star(x, y, z, '#c9f56a', size * 0.7, 0.09);
        this.bubbles(x, y, z, many(3, 8));
        this.drops(x, y, z, many(3, 9), { ...push, color: '#a5e03c', speed: 2 });
        break;
      case 'mind':
        this.air.add({ x, y, z, shape: SHAPES.ring, ...lit(color ?? '#ff8ff0', 1.4), size: size * 0.45, grow: 2.6, life: 0.26, hold: 0.2 });
        this.air.add({ x, y, z, shape: SHAPES.ring, ...lit(color ?? '#ff8ff0', 1.2), size: size * 0.3, grow: 2.6, life: 0.3, age: -0.06, hold: 0.2 });
        this.motes(x, y, z, many(4, 9), { color: color ?? '#ffa2f2', spread: 0.3, rise: 1.2 });
        break;
      case 'water':
        this.star(x, y, z, FOAM, size * 0.8, 0.09);
        this.drops(x, y, z, many(6, 15), push);
        this.puffs(x, y - 0.4, z, many(1, 3), { color: FOAM, opacity: 0.45, size: 0.2 });
        break;
      case 'help':
        this.motes(x, y - 0.3, z, many(4, 10), { color: color ?? '#c9ffd8' });
        break;
      default: // force
        this.star(x, y, z, '#fff0cf', size * 1.1);
        this.streaks(x, y, z, '#ffdca0', many(3, 9), { ...push, speed: 6, size: 0.075, up: 2.4, life: 0.26 });
        this.puffs(x, 0.15, z, many(1, 5), { ...push, size: 0.18 + 0.1 * power, speed: 1.4 + power });
    }
  }

  /** What a shot sheds as it flies, once a tick. `n` counts the ticks, so that a trail costs little. */
  trail(family, { x, y = 0.9, z, dirX, dirZ, color }, n) {
    const back = { x: x - dirX * 0.12, y, z: z - dirZ * 0.12 };
    this.air.add({ ...back, shape: SHAPES.dot, ...lit(color, 1.3), size: 0.17, grow: 0.15, life: 0.2, opacity: 0.7 });
    if (n % 2) return;
    if (family === 'fire') this.flames(back.x, y - 0.12, back.z, 1, { spread: 0.08, size: 0.2, rise: 0.7, life: 0.3 });
    else if (family === 'shock') this.bolts(back.x, y, back.z, 1, { reach: 0.4, size: 0.12, life: 0.1, color });
    else if (family === 'toxic') this.bubbles(back.x, y, back.z, 1, { size: 0.08, spread: 0.1, rise: -0.3, life: 0.35 });
    else if (family === 'water') this.drops(back.x, y, back.z, 1, { speed: 0.7, up: 0.8 });
    else if (family === 'mind' || family === 'help') this.motes(back.x, y, back.z, 1, { color, spread: 0.14, rise: 0.3, life: 0.35 });
    else this.streaks(back.x, y, back.z, color, 1, { speed: 1.3, size: 0.04, up: 0.5, life: 0.2 });
  }

  /** One piece of the front of something as wide as a wall: it stands up, and topples the way it goes. */
  crest(family, { x, z, dirX, dirZ, color }) {
    const y = this.rng.float(0.15, 1.35);
    if (family === 'fire') this.flames(x, y - 0.2, z, 1, { spread: 0.05, size: 0.34, rise: 1.6, life: 0.32, dirX, dirZ });
    else if (family === 'shock') this.bolts(x, y, z, 1, { reach: 0.8, size: 0.18, life: 0.1, color });
    else {
      this.air.add({ x, y, z, shape: SHAPES.puff, ...lit(color, 1.1), glow: 0.35, opacity: 0.75, size: this.rng.float(0.2, 0.36), grow: 1.4, vx: dirX * 2.5, vz: dirZ * 2.5, vy: 0.8, gravity: 5, life: 0.3, hold: 0.4, turn: this.rng.float(0, TAU) });
      if (family === 'water') this.drops(x, y, z, 1, { speed: 1.6, up: 2.4, dirX, dirZ });
    }
  }

  /** A shot leaves the hand. */
  release(family, { x, y = 0.95, z, dirX, dirZ, color, power = 0.5 }) {
    const at = { x: x + dirX * 0.55, z: z + dirZ * 0.55 };
    this.star(at.x, y, at.z, color, 0.3 + 0.3 * power, 0.09);
    this.streaks(at.x, y, at.z, color, 4 + Math.round(5 * power), { dirX, dirZ, speed: 6.5, size: 0.05, spread: 0.45, life: 0.17, up: 0.8 });
    if (family === 'fire') this.flames(at.x, y - 0.1, at.z, 2, { dirX, dirZ, spread: 0.1, size: 0.18, life: 0.25 });
  }

  /** What stays on the floor goes on giving off, over a circle. `share` of 1 is a tick's worth for it. */
  simmer(family, { x, z, radius, color }) {
    const turn = this.rng.float(0, TAU);
    const far = radius * Math.sqrt(this.rng.float(0, 0.92));
    const at = [x + Math.sin(turn) * far, z + Math.cos(turn) * far];
    switch (family) {
      case 'fire':
        this.flames(at[0], 0.18, at[1], 1, { spread: 0.05, size: 0.27, rise: 0.75, life: 0.5 });
        if (this.rng.chance(0.25)) this.embers(at[0], 0.3, at[1], 1, '#ffb04a', 0.6);
        break;
      case 'shock': this.bolts(at[0], 0.15, at[1], 1, { reach: 0.55, size: 0.14, color }); break;
      case 'toxic':
        this.bubbles(at[0], 0.12, at[1], 1, { spread: 0.05, size: 0.12, rise: 0.55, life: 0.8 });
        if (this.rng.chance(0.2)) this.puffs(at[0], 0.15, at[1], 1, { color: '#86b83a', opacity: 0.3, size: 0.3, speed: 0.3, life: 0.9 });
        break;
      case 'water': this.drops(at[0], 0.08, at[1], 1, { speed: 0.35, up: 1.9, size: 0.055 }); break;
      case 'blade': this.streaks(at[0], 0.3, at[1], color, 1, { speed: 1.6, up: 2.4, size: 0.045, life: 0.3 }); break;
      case 'force': this.puffs(at[0], 0.06, at[1], 1, { size: 0.15, speed: 0.4, opacity: 0.35 }); break;
      default: this.motes(at[0], 0.35, at[1], 1, { color, spread: 0.05, rise: 1, life: 0.8, size: 0.065 });
    }
  }

  /** Something comes down on a circle, or goes off in it. `share` is less when it is one of many at once. */
  eruption(family, { x, z, radius, color }, share = 1) {
    const wide = Math.min(3.4, radius);
    this.pool(x, z, radius * 1.15, color);
    this.ring(x, z, radius, color);
    this.star(x, 0.5, z, color, 0.35 + 0.18 * wide * share, 0.12);
    const count = Math.round((4 + wide * 3.5) * share);
    for (let i = 0; i < count; i += 1) {
      const turn = (i / count) * TAU + this.rng.float(-0.2, 0.2);
      const far = wide * this.rng.float(0.15, 0.8);
      const at = { x: x + Math.sin(turn) * far, z: z + Math.cos(turn) * far, dirX: Math.sin(turn), dirZ: Math.cos(turn) };
      if (family === 'fire') this.flames(at.x, 0.2, at.z, 1, { spread: 0.1, size: 0.34, rise: 2.2, life: 0.4, dirX: at.dirX, dirZ: at.dirZ });
      else if (family === 'shock') this.bolts(at.x, 0.4, at.z, 1, { reach: 1, size: 0.24, color });
      else if (family === 'toxic') this.bubbles(at.x, 0.2, at.z, 1, { size: 0.17, rise: 1.8 });
      else if (family === 'water') this.drops(at.x, 0.1, at.z, 2, { up: 4.6, speed: 1.4, size: 0.09 });
      else if (family === 'mind' || family === 'help') this.motes(at.x, 0.4, at.z, 1, { color, rise: 2.2, spread: 0.1 });
      else if (family === 'blade') this.streaks(at.x, 0.2, at.z, color, 1, { dirX: at.dirX * 0.3, dirZ: at.dirZ * 0.3, up: 5, speed: 5, size: 0.075, life: 0.4 });
      else this.puffs(at.x, 0.1, at.z, 1, { size: 0.32, speed: 2, dirX: at.dirX, dirZ: at.dirZ });
    }
    // Out of the lights over the room.
    if (family === 'shock' && share > 0.4) this.air.add({ x, y: 2.4, z, ay: 4.8, shape: SHAPES.bolt, ...lit(color, 1.8), size: 0.42, life: 0.2, hold: 0.5 });
    if (family === 'fire') { this.embers(x, 0.4, z, 10); this.mark(x, z, radius * 0.8, ASH); }
    if (family === 'force' || family === 'shock') this.mark(x, z, radius * 0.7, '#1c1a1e', { opacity: 0.4, life: 2.5 });
  }

  /** One that dies goes in a puff, with bits of its own colour. */
  death({ x, z, y = 0.8, colors, scale = 1, power = 1, bits: share = 1, dirX = 0, dirZ = 0 }) {
    this.star(x, y, z, '#fff6e0', 0.6 * scale * (0.7 + 0.5 * power), 0.13);
    this.ring(x, z, 1.1 * scale * (0.7 + 0.5 * power), '#ffe2b0', { life: 0.3 });
    this.puffs(x, 0.2, z, Math.round(3 + 4 * power), { color: '#8d8578', opacity: 0.55, size: 0.22 * scale, speed: 2.2, rise: 0.8, life: 0.5, dirX: dirX * 0.5, dirZ: dirZ * 0.5 });
    this.streaks(x, y, z, '#ffe2b0', Math.round(4 + 5 * power), { dirX: dirX * 0.7, dirZ: dirZ * 0.7, speed: 7, size: 0.06, up: 3, spread: 0.9, life: 0.3 });
    const bits = Math.round((9 + 9 * power) * share);
    for (let i = 0; i < bits; i += 1) {
      const [vx, vz] = this.#around(1, 4.4);
      const { r, g, b } = colors[i % colors.length];
      this.air.add({
        x, y: y + this.rng.float(-0.4, 0.4) * scale, z, shape: SHAPES.chip, r, g, b, glow: 0, size: this.rng.float(0.07, 0.15) * scale,
        vx: vx + dirX * 3, vz: vz + dirZ * 3, vy: this.rng.float(1.8, 5), gravity: 12, bounce: true, spin: this.rng.float(-12, 12), turn: this.rng.float(0, TAU),
        life: this.rng.float(0.6, 1.1), hold: 0.75,
      });
    }
  }
}
