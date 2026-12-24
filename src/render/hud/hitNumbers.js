// The numbers that jump off whoever is hit. The bigger the blow, the bigger the number, and
// each starts too big and settles, which is most of what makes it land.

import { drawPixelText, pixelTextHeight } from '../pixelFont.js';

const SECONDS = 0.8;
const FADES = 0.25; // of it, at the end
const POP_SECONDS = 0.07;
const RISE = 0.85; // metres
const MOST = 40;
/** Where one number after another goes, so that a flurry can be read. In metres across the screen. */
const SPREAD = [0, 0.34, -0.34, 0.17, -0.17, 0.5, -0.5, 0.26, -0.42, 0.42];

const PLAIN = '#f4eee0';
const BIG = '#ffd9a0';
const CRIT = '#ffd84a';
const TAKEN = '#ff6a5a';
const HEALED = '#8fe07a';
const TICKS = { fire: '#ff9a4a', toxic: '#a4dc5a', shock: '#9fd4ff' };

export class HitNumbers {
  constructor({ game }) {
    this.game = game;
    this.numbers = [];
    this.count = 0;
    const isLocal = (id) => id === game.localId;
    const { events } = game;
    events?.on('hit', ({ damage, type, dot, heavy, crit, overkill, killed, sourceId, x, z }) => {
      const big = heavy || (killed && overkill);
      this.#add({
        text: `${damage}${crit ? '!' : ''}`, x, z, height: 1.5,
        // In steps of the HUD's own text size: 0 is the size of what is written there.
        step: dot ? -1 : crit ? 2 : big ? 1 : 0,
        color: dot ? TICKS[type] ?? '#ff8a7a' : crit ? CRIT : big ? BIG : PLAIN,
        // A partner's numbers are there, behind one's own.
        alpha: isLocal(sourceId) || dot ? 1 : 0.55,
      });
    });
    events?.on('contestantHit', ({ id, damage, dot, x, z }) => {
      if (isLocal(id)) this.#add({ text: `-${damage}`, mine: true, x, z, height: 2.3, step: dot ? -1 : 1, color: TAKEN, alpha: 1 });
    });
    events?.on('heal', ({ targetId, amount }) => {
      if (!isLocal(targetId)) return;
      const { x, z } = game.local().body;
      this.#add({ text: `+${amount}`, mine: true, x, z, height: 2.3, step: 0, color: HEALED, alpha: 1 });
    });
    for (const type of ['runStarted', 'floorChanged', 'contestantsWoke']) events?.on(type, () => { this.numbers = []; });
  }

  /** One of one's own goes straight up, over the numbers of those around. */
  #add(number) {
    const { mine = false } = number;
    this.numbers.push({ ...number, dx: mine ? 0 : SPREAD[this.count % SPREAD.length], born: this.game.time });
    if (!mine) this.count += 1;
    if (this.numbers.length > MOST) this.numbers.shift();
  }

  /** The numbers there are now, each with how far it has risen and how large it is. */
  shown() {
    const now = this.game.time;
    this.numbers = this.numbers.filter(({ born }) => now - born < SECONDS);
    return this.numbers.map((number) => {
      const age = now - number.born;
      const p = age / SECONDS;
      return {
        ...number,
        step: number.step + (age < POP_SECONDS && number.step >= 0 ? 1 : 0),
        y: number.height + RISE * (1 - (1 - p) ** 3),
        alpha: number.alpha * Math.min(1, (SECONDS - age) / FADES),
      };
    });
  }

  /** `place(x, y, z)` gives a point's place in fractions of the screen from its top left corner. */
  draw(ctx, { width, height, scale }, place) {
    for (const { text, x, y, z, dx, step, color, alpha } of this.shown()) {
      const at = place(x, y, z);
      const size = Math.max(1, scale + step);
      const across = (dx * height) / 11.2;
      drawPixelText(ctx, text, Math.round(at.x * width + across), Math.round(at.y * height) - pixelTextHeight(size), {
        scale: size, align: 'center', color, alpha,
      });
    }
  }
}
