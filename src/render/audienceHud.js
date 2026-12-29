// The audience on the HUD: how many are watching, how many have stayed, what the
// room is holding, and the last few highlights. It reads state and listens to
// events, and never changes either.

import { PLATE, drawOnAirLight, drawPlate } from './hudPlate.js';
import { drawPixelText, pixelTextHeight, pixelTextWidth } from './pixelFont.js';

const HIGHLIGHT_SECONDS = 1.8;
const HIGHLIGHTS_SHOWN = 3;
const TREND_SECONDS = 0.4; // How far apart two looks at the count are.
const TREND_SHARE = 0.01;
/** What each highlight is called. When one blow is several, the last of them here names it. */
const NAMES = Object.freeze({
  kill: 'KILL',
  overkill: 'OVERKILL',
  combo: 'COMBO',
  first: 'FIRST OF ITS KIND',
  closeCall: 'CLOSE CALL',
  death: 'TELEVISED DEATH',
});
const RANK = Object.keys(NAMES);
const COLORS = Object.freeze({ viewers: '#ff8f7a', subscribers: '#e8e2d4', waiting: '#9adf8a', highlight: '#ffd24a' });

export function countText(count) {
  return Math.round(count).toLocaleString('en-US');
}

const audienceOf = (state) => state.contestants.find(({ id }) => id === state.localId)?.audience ?? null;

/** What the results card adds. */
export function audienceResults(state) {
  const audience = audienceOf(state);
  if (!audience) return [];
  return [`SUBSCRIBERS ${countText(audience.subscribers)}`, `MOST WATCHED ${countText(audience.peak)}`];
}

export class AudienceHud {
  constructor({ game }) {
    this.game = game;
    this.listener = (highlight) => this.#onHighlight(highlight);
    game.events?.on('highlight', this.listener);
    this.clear();
  }

  clear() {
    this.highlights = []; // { kind, gained, tick, until }, the newest first
    this.look = null; // { viewers, time }: the count when the arrow was last set
    this.trend = 0;
  }

  dispose() {
    this.game.events?.off('highlight', this.listener);
  }

  #onHighlight({ id, kind, gained }) {
    const { localId, tick, time } = this.game;
    if (id !== localId) return;
    const [last] = this.highlights;
    if (last?.tick === tick) {
      last.gained += gained;
      if (RANK.indexOf(kind) > RANK.indexOf(last.kind)) last.kind = kind;
      return;
    }
    this.highlights = [{ kind, gained, tick, until: time + HIGHLIGHT_SECONDS }, ...this.highlights].slice(0, HIGHLIGHTS_SHOWN);
  }

  #trendOf(viewers) {
    const { time } = this.game;
    if (!this.look || time < this.look.time) this.look = { viewers, time };
    if (time - this.look.time >= TREND_SECONDS) {
      const change = viewers - this.look.viewers;
      this.trend = Math.abs(change) < viewers * TREND_SHARE ? 0 : Math.sign(change);
      this.look = { viewers, time };
    }
    return this.trend;
  }

  /** What is shown, or null where nobody watches: the practice room. */
  readout(state) {
    const audience = audienceOf(state);
    if (!audience || state.rooms.length === 0) return null;
    this.highlights = this.highlights.filter(({ until }) => until > this.game.time);
    const waiting = Math.round(audience.pending);
    return {
      lines: [
        `VIEWERS ${countText(audience.viewers)}`,
        `SUBSCRIBERS ${countText(audience.subscribers)}${waiting > 0 ? ` +${countText(waiting)}` : ''}`,
      ],
      trend: this.#trendOf(audience.viewers),
      // A highlight always gains something, so it never says +0.
      highlights: this.highlights.map(({ kind, gained }) => `${NAMES[kind]} +${countText(Math.max(1, gained))}`),
    };
  }

  /** Draw it with its top right corner at `right`, `top`. Returns the { left, bottom } of its panel, or null if it is not shown. */
  draw(ctx, state, { right, top, scale, lineHeight, pad }) {
    const shown = this.readout(state);
    if (!shown) return null;
    const { lines, trend, highlights } = shown;
    const arrow = 5 * scale;
    const viewersWidth = pixelTextWidth(lines[0], scale) + arrow + 2 * scale;
    const light = 6 * scale; // the red light and the gap after it
    const panelWidth = Math.max(viewersWidth + light, pixelTextWidth(lines[1], scale));
    const panelHeight = lines.length * lineHeight - 2 * scale + pad * 2;
    drawPlate(ctx, right - panelWidth - pad - 2 * scale, top, panelWidth + pad * 2 + 2 * scale, panelHeight, {
      accent: PLATE.accent.live, unit: scale,
    });

    const y = top + pad;
    drawOnAirLight(ctx, right - viewersWidth - light, y + 2 * scale, scale, this.game.time ?? 0);
    drawPixelText(ctx, lines[0], right - arrow - 2 * scale, y, { scale, align: 'right', color: COLORS.viewers });
    this.#drawArrow(ctx, trend, right - arrow, y + 2 * scale, scale);
    const [followed, waiting] = lines[1].split(' +');
    const waitingWidth = waiting ? pixelTextWidth(` +${waiting}`, scale) + scale : 0;
    drawPixelText(ctx, followed, right - waitingWidth, y + lineHeight, { scale, align: 'right', color: COLORS.subscribers });
    if (waiting) drawPixelText(ctx, `+${waiting}`, right, y + lineHeight, { scale, align: 'right', color: COLORS.waiting });

    highlights.forEach((text, i) => {
      const alpha = Math.min(1, (this.highlights[i].until - this.game.time) / 0.4);
      drawPixelText(ctx, text, right, y + lines.length * lineHeight + pad + i * lineHeight, {
        scale, align: 'right', color: COLORS.highlight, alpha,
      });
    });
    return { left: right - panelWidth - pad - 2 * scale, bottom: top + panelHeight };
  }

  /** Five dots wide and three high, pointing the way the count is going; a dash at rest. */
  #drawArrow(ctx, trend, x, y, scale) {
    ctx.fillStyle = trend > 0 ? COLORS.waiting : trend < 0 ? '#c64b2e' : '#8a847c';
    const rows = trend === 0 ? [[1, 1, 3]] : [[2, 0, 1], [1, 1, 3], [0, 2, 5]];
    for (const [left, row, wide] of rows) {
      ctx.fillRect(x + left * scale, y + (trend < 0 ? 2 - row : row) * scale, wide * scale, scale);
    }
  }
}
