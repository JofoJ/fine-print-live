// What each class signs its skills with, over what the skill is made of (fxFamilies.js): a
// gavel comes down, a seal is stamped, a rocket goes up. A class has a picture or two, a
// color, and a motion for when it casts, for whoever its skills hit, and for the floor
// they land on. A class with no line here has the plain effects and nothing more.

import { recordById } from '../game/items.js';
import { lit } from './fxFamilies.js';
import { GLYPHS } from './glyphs.js';
import { classColor } from './classColors.js';
import { SHAPES } from './spriteBatch.js';

const TAU = Math.PI * 2;
/** The most blows signed in one tick, and how long one monster is let be after it was. */
const SIGNS_A_TICK = 4;
const SIGN_AGAIN = 0.3;
/** A blow is taken for a skill's for this long after a cast: what a skill leaves behind goes on hitting. */
const CAST_LASTS = 6;
const FALL = 0.13; // seconds a thing takes to come down
const PAPER = '#f4ead2';
const POINTS_DOWN = -Math.PI * 0.75; // a dagger is drawn from the lower left to the upper right
const FACES_CAMERA = -Math.PI / 4;
const ROCKETS = Object.freeze(['#ffb52e', '#59d8ff', '#c98bff', '#8df06a', '#ff8fd8']);

/**
 * By class: `glyphs`, its pictures, the first of them the one it is known by; `casts` and
 * `strikes`, a motion of Signatures each; `lands`, the picture left on the floor under what
 * its skills put there; `word`, what is stamped over whoever is hit; `second`, another color.
 */
export const CLASS_FX = Object.freeze({
  bouncer: { glyphs: ['hand', 'brick'], casts: 'wall', strikes: 'pop', lands: 'brick' },
  crossing_guard: { glyphs: ['hexagon'], casts: 'shield', strikes: 'pop', lands: 'hexagon' },
  forklift_operator: { glyphs: ['gear', 'hazard'], casts: 'turn', strikes: 'press', lands: 'gear' },
  courier: { glyphs: ['arrow'], casts: 'rush', strikes: 'pass', lands: 'arrow' },
  repo_agent: { glyphs: ['hand', 'lock'], casts: 'grab', strikes: 'grab', lands: 'hand', second: '#d5dbe4' },
  line_cook: { glyphs: ['dagger'], casts: 'fan', strikes: 'chop', lands: 'dagger', second: '#ffb340' },
  barber: { glyphs: ['petal'], casts: 'swirl', strikes: 'cuts', lands: 'petal' },
  electrician: { glyphs: ['bolt'], casts: 'arcs', strikes: 'strike' },
  exterminator: { glyphs: ['skull', 'bone'], casts: 'rise', strikes: 'rise', lands: 'skull' },
  pyrotechnician: { glyphs: ['star'], casts: 'rocket', strikes: 'crackle' },
  notary: { glyphs: ['stamp', 'seal', 'page'], casts: 'papers', strikes: 'slam', lands: 'seal', word: 'VOID' },
  auditor: { glyphs: ['eye'], casts: 'watch', strikes: 'watch', lands: 'eye' },
  day_trader: { glyphs: ['chart', 'spade', 'diamond'], casts: 'fountain', strikes: 'toss', lands: 'chart' },
  process_server: { glyphs: ['dagger'], casts: 'implode', strikes: 'plunge', lands: 'spiral' },
  temp: { glyphs: ['memo'], casts: 'flutter', strikes: 'stick', lands: 'memo', second: '#fff08a' },
  paramedic: { glyphs: ['cross'], casts: 'halo', strikes: 'pop', lands: 'cross' },
  lifeguard: { glyphs: ['buoy'], casts: 'splash', strikes: 'splash', lands: 'buoy' },
  pharmacist: { glyphs: ['pill', 'flask'], casts: 'pour', strikes: 'scatter', lands: 'flask', second: '#fff7ea' },
  grief_counselor: { glyphs: ['spiral'], casts: 'ripple', strikes: 'dizzy', lands: 'spiral' },
  roadie: { glyphs: ['note'], casts: 'play', strikes: 'play', lands: 'note' },
  influencer: { glyphs: ['heart', 'camera'], casts: 'pose', strikes: 'likes', lands: 'heart', second: '#ff9be0' },
  auctioneer: { glyphs: ['gavel', 'paddle'], casts: 'bids', strikes: 'slam', lands: 'gavel', word: 'SOLD' },
  stunt_double: { glyphs: ['star', 'spring'], casts: 'tumble', strikes: 'daze', lands: 'star' },
  rodeo_clown: { glyphs: ['blackCard', 'redCard'], casts: 'deal', strikes: 'deal', lands: 'spade', second: '#fff4ff' },
});

/**
 * The motions. Each is given where it happens, as { x, y, z }; the way it goes, `dirX` and
 * `dirZ`, 0 and 0 for none; and the class's look: its glyphs, `color`, `second` and `word`.
 */
export class Signatures {
  constructor({ recipes }) {
    this.recipes = recipes;
    this.air = recipes.air;
    this.floor = recipes.floor;
    this.rng = recipes.rng;
  }

  /** `size` is how wide and how high it stands, in metres. */
  #glyph(name, color, { size = 0.62, ...at }) {
    return this.air.add({ shape: SHAPES.glyph, glyph: GLYPHS[name], ...lit(color, 1.15), glow: 0, life: 0.5, hold: 0.7, ...at, size: size / 2 });
  }

  /** `count` of them round a circle, each as `each(sine, cosine, i)` says. */
  #round(count, each) {
    const from = this.rng.float(0, TAU);
    for (let i = 0; i < count; i += 1) {
      const turn = from + (i / count) * TAU;
      each(Math.sin(turn), Math.cos(turn), i);
    }
  }

  /** The class's picture on the floor, under the warnings, for as long as what it stands for. */
  imprint({ x, z }, { color }, name, { size = 1.2, life = 0.9, opacity = 0.75, age = 0 } = {}) {
    return this.floor.add({ x, y: 0.05, z, shape: SHAPES.floorGlyph, glyph: GLYPHS[name], ...lit(color), glow: 0, size: size / 2, turn: FACES_CAMERA, life, opacity, hold: 0.7, age });
  }

  // ---- Standing up for a moment ----------------------------------------------------

  pop({ x, y, z }, { glyphs, color }) {
    this.#glyph(glyphs[0], color, { x, y: y + 0.45, z, size: 0.5, grow: 1.7, life: 0.36, hold: 0.45 });
  }

  /** Bricks come up out of the floor in front. */
  wall({ x, z, dirX, dirZ }, { color }) {
    for (const [row, many] of [3, 2].entries()) {
      for (let i = 0; i < many; i += 1) {
        const off = (i - (many - 1) / 2) * 0.62;
        this.#glyph('brick', color, { x: x + dirX * 0.95 + dirZ * off, y: -0.1 + row * 0.5, z: z + dirZ * 0.95 - dirX * off, size: 0.6, vy: 3.4, drag: 7, life: 0.55, age: -0.05 * row });
      }
    }
    this.recipes.puffs(x + dirX * 0.9, 0.1, z + dirZ * 0.9, 4, { size: 0.2 });
  }

  shield({ x, z }, { color }) {
    this.#round(6, (s, c, i) => this.#glyph('hexagon', color, { x: x + s * 0.95, y: 0.35 + (i % 2) * 0.6, z: z + c * 0.95, size: 0.52, life: 0.6, hold: 0.5, age: -0.035 * i }));
  }

  halo({ x, z }, { color }) {
    this.air.add({ x, y: 1.95, z, shape: SHAPES.ring, ...lit(color, 1.3), size: 0.3, grow: 1.5, life: 0.6, hold: 0.5 });
    this.#round(5, (s, c, i) => this.#glyph('cross', color, { x: x + s * 0.6, y: 0.3, z: z + c * 0.6, size: 0.3, vy: 2, drag: 0.8, life: 0.7, age: -0.06 * i }));
  }

  watch({ x, y, z }, { color }) {
    this.#glyph('eye', color, { x, y: y + 1.75, z, size: 0.95, grow: 1.15, life: 0.6 });
    this.#round(5, (s, c) => this.air.add({ x: x + s * 0.3, y: y + 1.75, z: z + c * 0.3, shape: SHAPES.streak, ...lit(color, 1.3), size: 0.045, vx: s * 3, vz: c * 3, stretch: 0.09, life: 0.25 }));
  }

  // ---- Coming down -------------------------------------------------------------------

  /** Down it comes on them, and its word goes up. */
  slam({ x, y, z }, { glyphs, color, word }) {
    // It swings as it falls, and is upright as it lands.
    this.#glyph(glyphs[0], color, { x, y: y + 2.1, z, size: 1, turn: -1.1, spin: 1.1 / FALL, vy: -12, life: FALL, hold: 1 });
    this.#glyph(glyphs[0], color, { x, y: y + 0.55, z, size: 1, life: 0.24, age: -FALL, hold: 0.8 });
    this.#glyph(word, PAPER, { x, y: y + 0.95, z, size: 1.3, grow: 1.1, vy: 1.1, drag: 2, life: 0.6, age: -FALL - 0.05, hold: 0.75 });
    this.floor.add({ x, y: 0.08, z, shape: SHAPES.floorRing, ...lit(color, 1.3), size: 0.3, grow: 3.2, life: 0.28, age: -FALL });
  }

  /** The weight of a great machine: arrows down, and the floor gives. */
  press({ x, y, z }, { color }) {
    for (let i = 0; i < 2; i += 1) {
      this.#glyph('arrow', color, { x, y: y + 1.9 - i * 0.1, z, turn: -Math.PI / 2, size: 0.55, vy: -5, drag: 3, life: 0.32, age: -0.09 * i });
    }
    this.imprint({ x, z }, { color }, 'gear', { size: 1.6, life: 0.6, age: -0.12 });
  }

  chop({ x, y, z }, { color, second }) {
    this.#glyph('dagger', color, { x: x - 0.25, y: y + 1.1, z: z - 0.25, turn: 0.9, spin: -13, size: 0.7, vy: -5, life: 0.2, hold: 0.9 });
    this.recipes.flames(x, y - 0.1, z, 2, { color: second, spread: 0.2, size: 0.2 });
  }

  plunge({ x, y, z }, { color }) {
    this.#glyph('dagger', color, { x, y: y + 2, z, turn: POINTS_DOWN, size: 0.8, vy: -11, life: FALL, hold: 1 });
    this.#glyph('dagger', color, { x, y: y + 0.5, z, turn: POINTS_DOWN, size: 0.8, life: 0.25, age: -FALL });
    this.recipes.puffs(x, y - 0.2, z, 3, { color: '#2a1745', size: 0.3, opacity: 0.7 });
  }

  strike({ x, y, z }, { color }) {
    this.air.add({ x, y: y + 1.3, z, ay: 2.6, ax: 0.3, shape: SHAPES.bolt, ...lit(color, 1.8), size: 0.4, life: 0.18, hold: 0.5 });
    this.recipes.bolts(x, 0.1, z, 3, { color, reach: 0.7 });
  }

  // ---- Going up ------------------------------------------------------------------------

  rise({ x, y, z }, { glyphs, color }) {
    this.#glyph(glyphs[0], color, { x, y: y + 0.3, z, size: 0.62, grow: 1.25, vy: 1.3, life: 0.7, hold: 0.5, sway: 0.5 });
    this.recipes.bubbles(x, y - 0.3, z, 4, { color });
  }

  fountain({ x, z }, { glyphs, color }) {
    this.#round(9, (s, c, i) => this.#glyph(i % 4 === 3 ? glyphs[1 + (i % 2)] : glyphs[0], color, {
      x, y: 1, z, size: 0.42, vx: s * 1.9, vz: c * 1.9, vy: this.rng.float(3.6, 5.4), gravity: 9, sway: 0.6, life: 0.95, hold: 0.8,
    }));
  }

  toss({ x, y, z }, { glyphs, color }) {
    this.#round(3, (s, c) => this.#glyph(glyphs[0], color, { x, y, z, size: 0.5, vx: s * 1.5, vz: c * 1.5, vy: 3.6, gravity: 7, life: 0.75 }));
  }

  /** A rocket goes up out of the hand and bursts over the room, a ball of colored stars. */
  rocket({ x, z }) {
    const up = 0.24;
    this.air.add({ x, y: 1, z, shape: SHAPES.streak, ...lit('#fff0c4', 1.8), size: 0.09, vy: 9, stretch: 0.09, life: up, hold: 1 });
    this.#burstAt({ x, y: 3, z }, { count: 30, speed: 6.4, age: -up, size: 0.07 });
  }

  /** The stars of one firework: each color flies as one shell, and all of them hang and fall. */
  #burstAt({ x, y, z }, { count, speed, age = 0, size }) {
    const first = this.rng.int(0, ROCKETS.length - 1);
    this.air.add({ x, y, z, shape: SHAPES.star, ...lit('#fff3cf', 1.4), size: size * 6, life: 0.1, age });
    for (let i = 0; i < count; i += 1) {
      // Even all over a ball, whatever the count.
      const high = 1 - (2 * (i + 0.5)) / count;
      const wide = Math.sqrt(1 - high * high);
      const turn = i * 2.39996;
      const pace = i % 2 ? speed : speed * 0.6;
      this.air.add({
        x, y, z, shape: SHAPES.streak, ...lit(ROCKETS[(first + (i % 2)) % ROCKETS.length], 1.7), size, stretch: 0.15, age,
        vx: Math.sin(turn) * wide * pace, vz: Math.cos(turn) * wide * pace, vy: high * pace, gravity: 4.5, drag: 3.4, life: 0.62 + 0.2 * (i % 3), hold: 0.55,
      });
    }
  }

  crackle({ x, y, z }) {
    this.#burstAt({ x, y: y + 0.4, z }, { count: 16, speed: 5, size: 0.06 });
  }

  // ---- Flying about ----------------------------------------------------------------------

  turn({ x, z, dirX, dirZ }, { color }) {
    for (const side of [-1, 1]) {
      this.#glyph('gear', color, { x: x + dirZ * 0.75 * side, y: 0.95, z: z - dirX * 0.75 * side, size: 0.62, spin: 7 * side, life: 0.6 });
    }
    this.#glyph('hazard', color, { x, y: 2.95, z, size: 0.5, turn: -Math.PI / 4, life: 0.5 });
  }

  rush({ x, z, dirX, dirZ }, { color }) {
    for (let i = 0; i < 4; i += 1) {
      const off = (i - 1.5) * 0.32;
      this.air.add({ x: x + dirZ * off, y: 0.5 + 0.3 * (i % 3), z: z - dirX * off, shape: SHAPES.streak, ...lit(color, 1.4), size: 0.07, vx: dirX * 13, vz: dirZ * 13, drag: 4, stretch: 0.13, life: 0.3, age: -0.03 * i });
    }
    this.#along('arrow', color, { x, y: 0.95, z }, { dirX, dirZ }, { size: 0.55, speed: 10, life: 0.32 });
  }

  /** A picture that flies the way it points, as it is seen on the screen. */
  #along(name, color, at, { dirX, dirZ }, { size, speed, life, age = 0 }) {
    // The camera looks from the corner: right on the screen is +x and -z, and down it +x and +z.
    const turn = Math.atan2(-(dirX + dirZ) * 0.5, dirX - dirZ);
    this.#glyph(name, color, { ...at, turn, size, vx: dirX * speed, vz: dirZ * speed, drag: 3, life, age });
  }

  pass({ x, y, z, dirX, dirZ }, { color }) {
    for (let i = 0; i < 2; i += 1) {
      this.#along('arrow', color, { x: x - dirX * (0.9 + 0.3 * i), y: y + 0.1 + 0.35 * i, z: z - dirZ * (0.9 + 0.3 * i) }, { dirX, dirZ }, { size: 0.45, speed: 11, life: 0.24, age: -0.05 * i });
    }
  }

  /** A hand goes out, shuts on it, and comes back with something. */
  grab({ x, y, z, dirX, dirZ }, { glyphs, color, second }) {
    this.#glyph('hand', color, { x: x + dirX * 0.5, y: y + 0.2, z: z + dirZ * 0.5, size: 0.75, grow: 0.8, vx: -dirX * 3.4, vz: -dirZ * 3.4, drag: 2, life: 0.42, hold: 0.6 });
    this.#glyph(glyphs[1], second, { x: x + dirX * 0.4, y: y + 0.5, z: z + dirZ * 0.4, size: 0.46, vx: -dirX * 3, vz: -dirZ * 3, vy: 2.4, gravity: 7, life: 0.5 });
  }

  fan({ x, z, dirX, dirZ }, { color, second }) {
    const ahead = Math.atan2(dirX, dirZ);
    for (let i = 0; i < 5; i += 1) {
      const turn = ahead + (i - 2) * 0.42;
      const way = { dirX: Math.sin(turn), dirZ: Math.cos(turn) };
      this.#glyph('dagger', color, { x: x + way.dirX * 0.7, y: 1, z: z + way.dirZ * 0.7, size: 0.5, spin: 12, turn: i, vx: way.dirX * 2.2, vz: way.dirZ * 2.2, drag: 3, life: 0.4, age: -0.025 * i });
    }
    this.recipes.flames(x + dirX * 0.6, 0.6, z + dirZ * 0.6, 3, { color: second, size: 0.2 });
  }

  swirl({ x, z }, { color }) {
    this.#round(8, (s, c, i) => this.#glyph('petal', color, {
      x: x + s * 0.7, y: 0.5 + (i % 3) * 0.4, z: z + c * 0.7, size: 0.42, vx: c * 3.2 - s * 0.8, vz: -s * 3.2 - c * 0.8, vy: 0.9, drag: 2.4, spin: 7, life: 0.7,
    }));
  }

  /** Two cuts across each other, and petals off them. */
  cuts({ x, y, z }, { color }) {
    for (const lean of [-1, 1]) {
      this.air.add({ x, y: y + 0.1, z, ax: 1.1, ay: 1.3 * lean, az: -1.1, shape: SHAPES.cut, ...lit('#fff2f5', 1.6), size: 0.13, life: 0.2, age: lean > 0 ? -0.06 : 0, hold: 0.4 });
    }
    this.#round(4, (s, c) => this.#glyph('petal', color, { x, y: y + 0.2, z, size: 0.46, vx: s * 1.7, vz: c * 1.7, vy: 1.6, gravity: 3, drag: 1.5, spin: 6, life: 0.75, sway: 0.6 }));
  }

  /** It crackles from hand to hand round the caster. */
  arcs({ x, z }, { color }) {
    const [far, points] = [0.75, []];
    this.#round(6, (s, c) => points.push([x + s * far, z + c * far]));
    points.forEach(([px, pz], i) => {
      const [nx, nz] = points[(i + 1) % points.length];
      this.air.add({ x: (px + nx) / 2, y: 0.9, z: (pz + nz) / 2, ax: nx - px, az: nz - pz, shape: SHAPES.bolt, ...lit(color, 1.7), size: 0.2, life: 0.16, age: -0.03 * i, hold: 0.6 });
    });
    this.air.add({ x, y: 2, z, ay: 2, shape: SHAPES.bolt, ...lit(color, 1.7), size: 0.26, life: 0.2, age: -0.18, hold: 0.5 });
  }

  /** Sheets of paper off the desk, and the stamp comes down among them. */
  papers({ x, z }, { color }) {
    this.#round(4, (s, c, i) => this.#glyph('page', PAPER, { x: x + s * 0.4, y: 1.3, z: z + c * 0.4, size: 0.46, vx: s * 1.5, vz: c * 1.5, vy: 1.7, gravity: 3.4, drag: 1.2, sway: 1, life: 0.9, age: -0.03 * i }));
    this.imprint({ x, z }, { color }, 'seal', { size: 2, life: 0.8 });
  }

  flutter({ x, z }, { color, second }) {
    this.#round(4, (s, c, i) => this.#glyph('memo', i % 2 ? color : second, { x: x + s * 0.4, y: 1.2, z: z + c * 0.4, size: 0.32, vx: s * 1.3, vz: c * 1.3, vy: 1.8, gravity: 3, drag: 1.2, sway: 1.2, life: 0.9 }));
  }

  /** A note stuck on them, that hangs a while and drops off. */
  stick({ x, y, z }, { second }) {
    this.#glyph('memo', second, { x: x + 0.12, y: y + 0.45, z: z + 0.12, size: 0.42, vy: -0.25, life: 0.7, hold: 0.8, turn: this.rng.float(-0.3, 0.3) });
  }

  /** The dark is drawn in to the caster, and a knife stands in it. */
  implode({ x, z }, { color }) {
    this.#round(9, (s, c) => this.air.add({ x: x + s * 1.5, y: 0.9, z: z + c * 1.5, shape: SHAPES.puff, ...lit('#2a1745'), glow: 0, opacity: 0.75, size: 0.3, grow: 0.3, vx: -s * 5, vz: -c * 5, drag: 0.6, life: 0.3, hold: 0.7 }));
    this.#glyph('dagger', color, { x, y: 0.9, z, turn: POINTS_DOWN, size: 0.6, life: 0.4, age: -0.16 });
  }

  splash({ x, z }, { color }) {
    this.recipes.drops(x, 0.4, z, 12, { color, up: 4.6, speed: 2.2, size: 0.09 });
    this.imprint({ x, z }, { color }, 'buoy', { size: 1.7, life: 0.55, opacity: 0.85 });
  }

  pour({ x, z, dirX, dirZ }, { color, second }) {
    this.#glyph('flask', color, { x: x + dirX * 0.4, y: 1.4, z: z + dirZ * 0.4, size: 0.55, vx: dirX * 1.2, vz: dirZ * 1.2, vy: 3, gravity: 9, spin: 5, life: 0.6 });
    this.#pills({ x, y: 1.2, z }, { color, second }, 5);
  }

  scatter({ x, y, z }, look) {
    this.#pills({ x, y: y + 0.2, z }, look, 6);
  }

  #pills({ x, y, z }, { color, second }, count) {
    this.#round(count, (s, c, i) => this.#glyph('pill', i % 2 ? color : second, { x, y, z, size: 0.46, vx: s * 2, vz: c * 2, vy: this.rng.float(2, 4), gravity: 10, bounce: true, spin: 9, life: 0.8, hold: 0.8 }));
  }

  ripple({ x, z }, { color }) {
    for (let i = 0; i < 3; i += 1) this.air.add({ x, y: 1.5, z, shape: SHAPES.ring, ...lit(color, 1.3), size: 0.25, grow: 3.6, life: 0.45, age: -0.1 * i });
    this.#glyph('spiral', color, { x, y: 2.95, z, size: 0.7, spin: -8, life: 0.6 });
  }

  dizzy({ x, y, z }, { color }) {
    this.#glyph('spiral', color, { x, y: y + 0.85, z, size: 0.6, spin: -11, grow: 1.35, life: 0.65 });
  }

  play({ x, y, z }, { color }) {
    this.#round(4, (s, c, i) => this.#glyph('note', color, { x: x + s * 0.3, y: y + 0.2, z: z + c * 0.3, size: 0.46, vx: s * 1.7, vz: c * 1.7, vy: 1.9, drag: 1.4, sway: 0.9, life: 0.75, age: -0.05 * i }));
    this.air.add({ x, y: y + 0.1, z, shape: SHAPES.ring, ...lit(color, 1.2), size: 0.25, grow: 4, life: 0.35 });
  }

  /** Smile: the click of a camera, and hearts. */
  pose({ x, z }, { color, second }) {
    this.#glyph('camera', color, { x, y: 2.95, z, size: 0.55, life: 0.5 });
    this.recipes.star(x, 2.95, z, '#f2fdff', 0.5, 0.14);
    this.#round(4, (s, c, i) => this.#glyph('heart', second, { x: x + s * 0.45, y: 1, z: z + c * 0.45, size: 0.4, vy: 1.9, drag: 0.6, sway: 0.8, life: 0.75, age: -0.07 * i }));
  }

  likes({ x, y, z }, { color, second }) {
    for (let i = 0; i < 3; i += 1) this.#glyph('heart', i % 2 ? color : second, { x, y: y + 0.4, z, size: 0.42 + 0.08 * i, vy: 2.1, drag: 0.7, sway: 1.1, life: 0.7, age: -0.08 * i });
  }

  /** The room bids: paddles go up all round. */
  bids({ x, z }, { color }) {
    this.#round(5, (s, c, i) => this.#glyph('paddle', i % 2 ? PAPER : color, { x: x + s * 0.95, y: 0.4, z: z + c * 0.95, size: 0.5, vy: 6, drag: 6, life: 0.55, age: -0.05 * i }));
  }

  /** Over they go, in a cloud of dust and sparks, and springs come out of something. */
  tumble({ x, z, dirX, dirZ }, { color }) {
    this.recipes.puffs(x - dirX * 0.4, 0.12, z - dirZ * 0.4, 8, { size: 0.34, speed: 2.6, dirX: -dirX, dirZ: -dirZ, life: 0.6 });
    this.recipes.streaks(x, 0.2, z, color, 14, { dirX: -dirX, dirZ: -dirZ, speed: 7, up: 3.4, size: 0.06, spread: 0.6, life: 0.4 });
    this.#glyph('spring', '#d5dbe4', { x, y: 0.9, z, size: 0.46, vx: dirZ * 1.8, vz: -dirX * 1.8, vy: 4.4, gravity: 11, bounce: true, spin: 10, life: 0.8 });
  }

  /** Stars go round and round their head. */
  daze({ x, y, z }, { color }) {
    this.#round(4, (s, c) => this.#glyph('star', color, { x: x + s * 0.42, y: y + 0.85, z: z + c * 0.42, size: 0.46, vx: c * 2.4, vz: -s * 2.4, drag: 2.6, spin: 5, life: 0.65 }));
    this.recipes.puffs(x, 0.15, z, 4, { size: 0.28, speed: 2 });
    this.recipes.streaks(x, y, z, color, 6, { speed: 5, size: 0.05, up: 3 });
  }

  /** A hand of cards, dealt spinning. */
  deal({ x, y, z }, { glyphs, color, second }) {
    this.#round(5, (s, c, i) => this.#glyph(glyphs[i % glyphs.length], i % 2 ? color : second, { x, y: y + 0.2, z, size: 0.46, vx: s * 3.4, vz: c * 3.4, vy: 1.6, gravity: 3, drag: 2.6, spin: 9, life: 0.6 }));
  }
}

const lookOf = (cls) => {
  const color = classColor(cls);
  return { ...CLASS_FX[cls], color, second: CLASS_FX[cls].second ?? color };
};

export class ClassFx {
  /** `recipes` are ImpactFx's, whose batches these are drawn in. */
  constructor({ game, events, fields, recipes }) {
    this.game = game;
    this.fields = fields;
    this.signatures = new Signatures({ recipes });
    this.looks = new Map(Object.keys(CLASS_FX).map((cls) => [cls, lookOf(cls)]));
    this.casts = new Map(); // contestant id -> { until, look }: how long its blows are still taken for a skill's, and of which class
    this.signed = new Map(); // monster id -> until when it is let be
    this.lying = new Map(); // zone id -> its picture on the floor
    this.time = 0;
    this.left = SIGNS_A_TICK;
    this.count = 0;
    events?.on('skillCast', (cast) => this.#onCast(cast));
    events?.on('hit', (hit) => this.#onHit(hit));
    events?.on('zoneSpawned', (zone) => this.#onZone(zone));
    events?.on('countersigned', (sign) => this.#onCountersigned(sign));
    events?.on('chain', ({ skillId, points }) => { for (const at of points.slice(1)) this.#strike(this.#lookOf(skillId), { ...at, y: 1 }, null); });
  }

  #lookOf(skillId) {
    return this.looks.get(recordById(skillId)?.cls) ?? null;
  }

  #bodyOf(id) {
    return this.game.contestants.find((entry) => entry.id === id)?.body ?? null;
  }

  #onCast({ id, skillId, x, z }) {
    const look = this.#lookOf(skillId);
    if (!look) return;
    const facing = this.#bodyOf(id)?.facing ?? 0;
    this.casts.set(id, { until: this.time + CAST_LASTS, look });
    this.count += 1;
    this.signatures[look.casts]({ x, y: 1, z, dirX: Math.sin(facing), dirZ: Math.cos(facing) }, look);
  }

  #strike(look, at, targetId) {
    if (!look || this.left <= 0) return;
    if (targetId !== null) {
      if (this.signed.get(targetId) > this.time) return;
      this.signed.set(targetId, this.time + SIGN_AGAIN);
    }
    this.left -= 1;
    this.count += 1;
    this.signatures[look.strikes]({ dirX: 0, dirZ: 0, ...at }, look);
  }

  /** Only what a skill did: a basic attack has its step in the combo, and what gear adds says that it did. */
  #onHit({ sourceId, targetId, comboStep, dot, proc, x, z, dirX, dirZ }) {
    if (dot || proc || Number.isInteger(comboStep) || !(this.casts.get(sourceId)?.until > this.time)) return;
    this.#strike(this.casts.get(sourceId).look, { x, y: 1, z, dirX, dirZ }, targetId);
  }

  /** The other contract's own picture, on whoever it lands on and whatever else was signed there just now. */
  #onCountersigned({ cls, x, z, fromX, fromZ, onFoe }) {
    const look = this.looks.get(cls);
    const [dx, dz] = [x - fromX, z - fromZ];
    const far = Math.hypot(dx, dz) || 1;
    this.count += 1;
    this.signatures[onFoe ? look.strikes : look.casts]({ x, y: 1, z, dirX: dx / far, dirZ: dz / far }, look);
  }

  /** What a skill puts on the floor carries its class's picture for as long as it lies there. */
  #onZone({ id, skillId, x, z, radius, delay, duration }) {
    const look = this.#lookOf(skillId);
    if (!look?.lands) return;
    const life = delay + Math.max(0.5, Math.min(duration, 12));
    const picture = this.signatures.imprint({ x, z }, look, look.lands, { size: Math.min(4.5, radius * 1.2), life, opacity: 0.4 });
    picture.owner = id;
    this.lying.set(id, picture);
  }

  update(dt) {
    this.time += dt;
    this.left = SIGNS_A_TICK;
    for (const [id, picture] of this.lying) {
      if (this.fields?.zones.some((zone) => zone.id === id)) continue;
      // Gone early, with its room or its caster: the picture goes too, unless the batch has already used it for another.
      if (picture.owner === id) picture.life = Math.min(picture.life, picture.age + 0.25);
      this.lying.delete(id);
    }
    if (this.signed.size > 64) for (const [id, until] of this.signed) if (until <= this.time) this.signed.delete(id);
  }

  resetFloor() {
    this.signed.clear();
    this.casts.clear();
    this.lying.clear();
  }
}
