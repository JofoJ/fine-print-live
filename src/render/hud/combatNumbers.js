// The numbers that come off whoever is hit: small for a tick, plain for a blow, and large
// for a critical or a combo. It listens to events and draws; it never changes state.

import { drawPixelText, pixelTextHeight } from '../pixelFont.js';

const MOST = 48;
const LIFE = Object.freeze({ small: 0.6, plain: 0.8, large: 1.25 });
const TYPE_COLORS = Object.freeze({
  fire: '#ff9a4a', shock: '#8accff', toxic: '#9fe05a', emotional: '#f08ae6', sharp: '#ffe8bd', blunt: '#f0e2c4',
});
const COLORS = Object.freeze({ mine: '#ff6a52', heal: '#8fe06a', crit: '#ffd24a', word: '#c9c2b4' });
/** Where the numbers of a quick run on one spot step aside to, so that they can be told apart. */
const ASIDE = Object.freeze([0, 2, -2, 1, -1, 3, -3]);
const RUN_SECONDS = 0.45;
const SAME_SPOT = 0.7; // metres

export class CombatNumbers {
  /** `project(x, y, z)` gives a place on the floor as { x, y } in fractions of the screen, from its bottom left. */
  constructor({ game, project, isHidden = () => false }) {
    this.game = game;
    this.project = project;
    this.isHidden = isHidden;
    this.shown = []; // { text, size, color, x, z, y, aside, since }
    this.listeners = [];
    this.#on('hit', (hit) => this.#onHit(hit));
    this.#on('contestantHit', (hit) => this.#onContestantHit(hit));
    this.#on('heal', ({ targetId, amount }) => this.#onHeal(targetId, amount));
    this.#on('blocked', (hit) => this.#add(hit, { text: 'BLOCKED', color: COLORS.word }));
    this.#on('evaded', (at) => this.#add(at, { text: 'DODGED', color: COLORS.word }));
  }

  #on(type, handler) {
    this.game.events?.on(type, handler);
    this.listeners.push([type, handler]);
  }

  #add({ x, z }, { text, color, size = 'plain', y = 2 }) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || this.isHidden({ x, z })) return;
    const since = this.game.time;
    const run = this.shown.filter((other) => since - other.since < RUN_SECONDS && Math.hypot(other.x - x, other.z - z) < SAME_SPOT).length;
    this.shown.push({ text, size, color, x, z, y, aside: ASIDE[run % ASIDE.length], since });
    if (this.shown.length > MOST) this.shown.shift();
  }

  #onHit({ x, z, damage, dot, crit, combo, type }) {
    if (damage < 1) return;
    const large = crit || combo;
    this.#add({ x, z }, {
      text: `${Math.round(damage)}${crit ? '!' : ''}`,
      color: crit ? COLORS.crit : TYPE_COLORS[type] ?? TYPE_COLORS.blunt,
      size: large ? 'large' : dot ? 'small' : 'plain',
    });
  }

  #onContestantHit({ id, x, z, damage, dot }) {
    if (damage < 1) return;
    this.#add({ x, z }, {
      text: `-${Math.round(damage)}`, color: COLORS.mine, size: dot || id !== this.game.localId ? 'small' : 'plain', y: 2.1,
    });
  }

  #onHeal(targetId, amount) {
    const body = this.game.contestants.find(({ body: { id } }) => id === targetId)?.body;
    if (body && amount >= 1) this.#add(body, { text: `+${Math.round(amount)}`, color: COLORS.heal, size: 'small', y: 2.1 });
  }

  clear() {
    this.shown = [];
  }

  /** What is on the screen now, for a test. */
  readout() {
    this.#sweep();
    return this.shown.map(({ text, size }) => ({ text, size }));
  }

  #sweep() {
    const { time } = this.game;
    this.shown = this.shown.filter(({ since, size }) => time >= since && time - since < LIFE[size]);
  }

  draw(ctx, { width, height, scale }) {
    this.#sweep();
    for (const { text, size, color, x, y, z, aside, since } of this.shown) {
      const age = (this.game.time - since) / LIFE[size];
      const at = this.project(x, y, z);
      // A large one lands a size over its own and settles in a tenth of a second.
      const large = size === 'large';
      const dots = size === 'small' ? Math.max(2, scale - 1) : large ? scale + (age < 0.09 ? 5 : 3) : scale + 1;
      const rise = (1 - (1 - age) ** 2) * 30 * scale;
      drawPixelText(ctx, text, Math.round(at.x * width + aside * 9 * scale), Math.round((1 - at.y) * height - rise - pixelTextHeight(dots)), {
        scale: dots, align: 'center', color, shadow: 'rgba(0,0,0,0.9)', alpha: Math.min(1, (1 - age) / 0.35),
      });
    }
  }

  dispose() {
    for (const [type, handler] of this.listeners) this.game.events?.off(type, handler);
    this.listeners = [];
  }
}
