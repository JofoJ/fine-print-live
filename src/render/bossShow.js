// The show a boss gets: a beam of light and its name as its room goes live, a change that
// lasts as it passes a phase, and an end worth the fight, with what the crowd throws. It
// listens and draws and nothing waits for it: the boss fights from the first tick, and what
// is on the floor lies under the warnings.

import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { lit } from './fxFamilies.js';
import { GLYPHS } from './glyphs.js';
import { comeApart } from './madeOf.js';
import { figureColors } from './monsterFigures.js';
import { SHAPES } from './spriteBatch.js';

const TAU = Math.PI * 2;
export const ENTRANCE_SECONDS = 1.7;
/** How long a boss takes to fall. monsterView.js lays it down over the same time. */
export const FALL_SECONDS = 1.9;
/** When it goes to pieces, in seconds from the blow that ended it. */
export const BURST_AT = 1.25;
const CHEERS_FOR = 3.2;
const THROWN_A_SECOND = 16;
const CONFETTI = Object.freeze(['#ffd84a', '#59d8ff', '#c98bff', '#8df06a', '#ff8fd8', '#fff6e0']);
/** Nothing here looks like gold: what lies on a floor and shines is there to be picked up. */
const FLOWERS = Object.freeze([['petal', '#ff9bd2'], ['heart', '#ff9bd2'], ['star', '#ffe27a'], ['ticket', '#8fe3d2'], ['ticket', '#ffb9dc']]);
const SPOT = '#ffe9b8';

export class BossShow {
  /**
   * `recipes` are ImpactFx's; `enemies()` gives the floor's monsters by id. `moment(kind, boss)` is
   * told of each 'enters', 'phase' and 'defeated', for whoever has the words and the sounds;
   * `boss` is { id, kind, name, x, z }.
   */
  constructor({ events, recipes, enemies, moment = () => {} }) {
    Object.assign(this, { recipes, enemies, moment, air: recipes.air, floor: recipes.floor, rng: recipes.rng });
    this.entering = null; // { id, left, lights } while the light is on one
    this.cheering = []; // { kind, x, z, left, owed, whole } for each that has fallen
    this.ticks = 0;
    events.on('roomLive', ({ roomId }) => this.#enters(roomId));
    events.on('bossPhase', ({ enemyId, kind, name, x, z }) => this.#phase({ id: enemyId, kind, name, x, z }));
    events.on('kill', ({ targetId }) => this.#defeated(targetId));
    events.on('floorChanged', () => { this.entering = null; this.cheering = []; });
  }

  #bosses() {
    return [...this.enemies().values()].filter(({ boss }) => boss);
  }

  #enters(roomId) {
    const boss = this.#bosses().find((monster) => monster.roomId === roomId && monster.alive);
    if (!boss) return;
    const { id, x, z } = boss;
    const life = ENTRANCE_SECONDS;
    // In the batch of the floor, so that no light is ever over a warning.
    const lights = [
      this.floor.add({ x, y: 3.7, z, ay: 7.4, shape: SHAPES.beam, ...lit(SPOT, 1), glow: 0, size: 2.6, grow: 0.8, life, opacity: 0.2, hold: 0.55, owner: id }),
      this.floor.add({ x, y: 0.04, z, shape: SHAPES.floorGlow, ...lit(SPOT, 1.1), size: 2.4, life, opacity: 0.75, hold: 0.55, owner: id }),
    ];
    this.floor.add({ x, y: 0.09, z, shape: SHAPES.floorRing, ...lit(SPOT, 1.3), size: 0.8, grow: 4.5, life: 0.7, opacity: 0.45, hold: 0.2 });
    this.recipes.puffs(x, 0.15, z, 9, { size: 0.36, speed: 3, life: 0.7 });
    this.entering = { id, left: life, lights };
    this.moment('enters', { id, kind: boss.kind, name: boss.bossName ?? boss.name, x, z });
  }

  /** The terms change: pages fly off it, and it smokes from here to the end. */
  #phase(boss) {
    const { x, z } = boss;
    for (let i = 0; i < 2; i += 1) {
      this.floor.add({ x, y: 0.09, z, shape: SHAPES.floorRing, ...lit(SPOT, 1.4), size: 0.7, grow: 5, life: 0.6, age: -0.14 * i, opacity: 0.5, hold: 0.2 });
    }
    for (let i = 0; i < 12; i += 1) {
      const turn = (i / 12) * TAU;
      this.air.add({
        x, y: 1.7, z, shape: SHAPES.glyph, glyph: GLYPHS.page, ...lit('#f4ead2'), glow: 0, size: 0.24, vx: Math.sin(turn) * 5, vz: Math.cos(turn) * 5,
        vy: this.rng.float(2, 4.5), gravity: 5, drag: 1.8, sway: 0.9, life: this.rng.float(0.9, 1.4), hold: 0.7,
      });
    }
    this.recipes.embers(x, 1.6, z, 16, '#ffb04a', 4);
    this.moment('phase', boss);
  }

  #defeated(id) {
    const boss = this.enemies().get(id);
    if (!boss?.boss || LIVE_MONSTERS[boss.kind]?.act?.second) return; // One of a pair has the end for both.
    const { x, z, kind } = boss;
    if (this.entering?.id === id) this.entering = null;
    // Three pops as it gives way, each from another side of it.
    for (const [i, at] of [0.2, 0.55, 0.9].entries()) {
      const turn = i * 2.1;
      const place = { x: x + Math.sin(turn) * 0.5, y: 1 + 0.45 * i, z: z + Math.cos(turn) * 0.5, age: -at };
      this.air.add({ ...place, shape: SHAPES.star, ...lit('#ffe2a0', 1.4), size: 0.42, grow: 1.3, life: 0.16 });
      for (let n = 0; n < 6; n += 1) {
        this.air.add({ ...place, shape: SHAPES.streak, ...lit('#ffd68a', 1.6), size: 0.07, vx: this.rng.float(-4, 4), vz: this.rng.float(-4, 4), vy: this.rng.float(2, 5), gravity: 9, stretch: 0.08, life: 0.45, hold: 0.4 });
      }
    }
    this.#burst(x, z);
    this.cheering.push({ kind, x, z, left: CHEERS_FOR + BURST_AT, owed: 0, whole: !LIVE_MONSTERS[kind]?.hosts }); // He is seen off, and in one piece.
    this.moment('defeated', { id, kind, name: boss.bossName ?? boss.name, x, z });
  }

  /** The end of it: rings over the floor, tickets and paper up in the air. */
  #burst(x, z) {
    const age = -BURST_AT;
    for (const [i, wide] of [2.6, 4.2, 6].entries()) {
      this.floor.add({ x, y: 0.09, z, shape: SHAPES.floorRing, ...lit('#ffd68a', 1.4), size: wide * 0.25, grow: 4, life: 0.6, age: age - 0.13 * i, opacity: 0.6, hold: 0.2 });
    }
    this.floor.add({ x, y: 0.04, z, shape: SHAPES.floorGlow, ...lit(SPOT, 1.2), size: 3.4, life: 0.9, age, opacity: 0.8, hold: 0.2 });
    this.air.add({ x, y: 1.2, z, shape: SHAPES.star, ...lit('#fff3cf', 1.4), size: 1.1, grow: 1.3, life: 0.18, age });
    for (let i = 0; i < 14; i += 1) this.#fly(x, z, age, { shape: SHAPES.glyph, glyph: GLYPHS.ticket, ...lit(i % 2 ? '#8fe3d2' : '#ffb9dc'), size: 0.22, gravity: 4, drag: 1.4, sway: 1, life: 1.9 });
    for (let i = 0; i < 44; i += 1) {
      this.#fly(x, z, age - this.rng.float(0, 0.08), {
        shape: SHAPES.chip, ...lit(CONFETTI[i % CONFETTI.length], 1.1), size: this.rng.float(0.07, 0.12), gravity: 3.4, drag: 1.7, sway: 1, spin: 6, life: this.rng.float(1.6, 2.6),
      });
    }
  }

  #fly(x, z, age, look) {
    const turn = this.rng.float(0, TAU);
    const pace = this.rng.float(1, 4.6);
    this.air.add({ x, y: 1.2, z, age, glow: 0, hold: 0.8, vx: Math.sin(turn) * pace, vz: Math.cos(turn) * pace, vy: this.rng.float(5, 9), ...look });
  }

  /** From the stands, which are over the light of the lamps: flowers, hearts and tickets. */
  #throw({ x, z }) {
    const [glyph, color] = this.rng.pick(FLOWERS);
    const turn = this.rng.float(0, TAU);
    const far = this.rng.float(0.8, 4.2);
    this.air.add({
      x: x + Math.sin(turn) * far, y: 5.5, z: z + Math.cos(turn) * far, shape: SHAPES.glyph, glyph: GLYPHS[glyph], ...lit(color, 1.1), glow: 0, size: 0.2,
      vy: -2.5, gravity: 5, bounce: true, sway: 1.1, life: 1.7, hold: 0.8,
    });
  }

  update(dt) {
    this.ticks += 1;
    if (this.entering) {
      this.entering.left -= dt;
      const boss = this.enemies().get(this.entering.id);
      if (!boss?.alive || this.entering.left <= 0) this.entering = null;
      // The light stays on it. A sprite that has gone back to the batch may be another's by now.
      else for (const light of this.entering.lights.filter(({ owner }) => owner === boss.id)) {
        Object.assign(light, { x: boss.x, z: boss.z });
      }
    }
    for (const crowd of this.cheering) {
      crowd.left -= dt;
      if (crowd.left > CHEERS_FOR) continue; // not until it is down
      if (crowd.whole) {
        crowd.whole = false;
        comeApart(this.recipes, crowd.kind, { x: crowd.x, y: 1, z: crowd.z, size: 1.35, power: 1.6, colors: figureColors(crowd.kind) ?? [lit('#e8dcc0')] });
      }
      for (crowd.owed += dt * THROWN_A_SECOND; crowd.owed >= 1; crowd.owed -= 1) this.#throw(crowd);
    }
    this.cheering = this.cheering.filter(({ left }) => left > 0);
    if (this.ticks % 5 !== 0) return;
    for (const { x, z, alive, enraged } of this.#bosses()) {
      if (!alive || !enraged) continue;
      this.recipes.puffs(x, 2, z, 1, { color: '#4b4148', opacity: 0.4, size: 0.3, speed: 0.5, rise: 1.8, life: 0.8 });
      this.recipes.embers(x, 1.4, z, 1, '#ffb04a', 1.2);
    }
  }
}
