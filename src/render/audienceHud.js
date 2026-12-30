// The audience on the HUD: how many are watching, how many have stayed, what the
// room is holding, and the last few highlights. For somebody with a perk that asks for a
// Full House it is how near that is, too. In a season it is how they are voting
// as well, what they sent in, and what a sponsor dares. It reads state and listens to
// events, and never changes either.

import { CROWD_ACTS } from '../game/content/live/crowdActs.js';
import { DARES } from '../game/content/live/dares.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { dareGold } from '../game/dares.js';
import { PLATE, drawPlate } from './hudPlate.js';
import { drawPixelText, pixelTextWidth } from './pixelFont.js';

const HIGHLIGHT_SECONDS = 1.8;
const HIGHLIGHTS_SHOWN = 3;
const DARED_SECONDS = 3; // How long the end of a dare is up.
const BAR = 36; // The dots the vote's bar is wide.
const HOUSE = 'FULL HOUSE';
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
const DARE_ENDS = Object.freeze(['dareMet', 'dareLost']);
const RANK = Object.keys(NAMES);
const COLORS = Object.freeze({ viewers: '#ff8f7a', subscribers: '#e8e2d4', waiting: '#9adf8a', highlight: '#ffd24a', help: '#9adf8a', trouble: '#ff8f7a', missed: '#8a847c' });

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

/** What the crowd of a season is up to: { lean } while it votes, { text, side } for what it chose, or null. */
export function crowdLine(season) {
  const { vote, verdict, act } = season ?? {};
  if (vote) return { lean: vote.lean };
  const { name, side } = CROWD_ACTS[verdict ?? act?.id] ?? {};
  if (verdict) return { side, text: `NEXT FIGHT: ${name.toUpperCase()}` };
  if (!act || (act.landed && act.left === 0)) return null;
  const seconds = Math.ceil(act.landed ? act.left : act.wait);
  const when = act.landed ? `: ${seconds}` : seconds > 0 ? ` IN ${seconds}` : ' IS WAITING';
  return { side, text: `${name.toUpperCase()}${when}` };
}

/** What a dare pays, in a few words. */
export function darePay({ kind, amount }, season) {
  return { encore: `+${Math.round(amount * 100)}% ENCORE`, first_aid: `+${Math.round(amount * 100)}% HEALTH`, gold: `+${dareGold(season)} GOLD`, favor: 'NEXT ADDENDA RARER' }[kind];
}

/** The lines of the dare there is, each { text, color }. */
function dareLines(season) {
  const { dare } = season ?? {};
  if (!dare?.id) return [];
  const { sponsor, text, kind, need, pays } = DARES[dare.id];
  const pay = darePay(pays, { stop: season.stop - 1 }); // A state counts its stops from 1.
  if (dare.state === 'met') return [{ text: 'DARE MET', color: COLORS.help }, { text: pay, color: COLORS.help }];
  if (dare.state === 'lost') return [{ text: 'DARE MISSED', color: COLORS.missed }];
  const done = kind === 'last' ? Math.floor(dare.time) : dare.count;
  return [
    { text: `${SPONSORS[sponsor].short} dares you`.toUpperCase(), color: COLORS.highlight },
    { text: `${text.toUpperCase()}${need > 1 ? ` ${done}/${need}` : ''}`, color: COLORS.subscribers },
    { text: pay, color: COLORS.help },
  ];
}

export class AudienceHud {
  constructor({ game }) {
    this.game = game;
    this.listener = (highlight) => this.#onHighlight(highlight);
    game.events?.on('highlight', this.listener);
    this.onDareEnd = () => { this.daredUntil = game.time + DARED_SECONDS; };
    for (const type of DARE_ENDS) game.events?.on(type, this.onDareEnd);
    this.clear();
  }

  clear() {
    this.highlights = []; // { kind, gained, tick, until }, the newest first
    this.look = null; // { viewers, time }: the count when the arrow was last set
    this.trend = 0;
    this.daredUntil = 0; // when the end of the last dare goes
  }

  dispose() {
    this.game.events?.off('highlight', this.listener);
    for (const type of DARE_ENDS) this.game.events?.off(type, this.onDareEnd);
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
    const { season } = state;
    const crowd = crowdLine(season);
    const dare = season?.dare?.state === 'open' || this.game.time < this.daredUntil ? dareLines(season) : [];
    return {
      lines: [
        `VIEWERS ${countText(audience.viewers)}`,
        `SUBSCRIBERS ${countText(audience.subscribers)}${waiting > 0 ? ` +${countText(waiting)}` : ''}`,
      ],
      trend: this.#trendOf(audience.viewers),
      house: audience.perks ? { full: audience.full, fill: audience.fill } : null,
      crowd,
      dare,
      // A highlight always gains something, so it never says +0.
      highlights: this.highlights.map(({ kind, gained }) => `${NAMES[kind]} +${countText(Math.max(1, gained))}`),
    };
  }

  /** Draw it with its top right corner at `right`, `top`, and no highlight that would reach below `lowest`. Returns the { left, bottom } of its panel, or null if it is not shown. */
  draw(ctx, state, { right, top, lowest = Infinity, scale, lineHeight, pad }) {
    const shown = this.readout(state);
    if (!shown) return null;
    const { lines, trend, highlights, house, crowd, dare } = shown;
    const arrow = 5 * scale;
    const viewersWidth = pixelTextWidth(lines[0], scale) + arrow + 2 * scale;
    const crowdWidth = !crowd ? 0 : crowd.text ? pixelTextWidth(crowd.text, scale) : pixelTextWidth('HELP', scale) + pixelTextWidth('TROUBLE', scale) + (BAR + 6) * scale;
    const panelWidth = Math.max(viewersWidth, pixelTextWidth(lines[1], scale), crowdWidth, house ? pixelTextWidth(HOUSE, scale) + (BAR + 3) * scale : 0, ...dare.map(({ text }) => pixelTextWidth(text, scale)));
    const rows = lines.length + (house ? 1 : 0) + (crowd ? 1 : 0) + dare.length;
    const panelHeight = rows * lineHeight - 2 * scale + pad * 2;
    // On air: the strip down its side is the studio's red light, lit for half of each 1.6 s.
    const lit = Math.floor((this.game.time ?? 0) / 0.8) % 2 === 0;
    drawPlate(ctx, right - panelWidth - pad, top, panelWidth + pad * 2, panelHeight, {
      accent: lit ? PLATE.accent.live : 'rgba(224,65,47,0.35)', unit: Math.min(scale, pad / 3),
    });

    const y = top + pad;
    drawPixelText(ctx, lines[0], right - arrow - 2 * scale, y, { scale, align: 'right', color: COLORS.viewers });
    this.#drawArrow(ctx, trend, right - arrow, y + 2 * scale, scale);
    const [followed, waiting] = lines[1].split(' +');
    const waitingWidth = waiting ? pixelTextWidth(` +${waiting}`, scale) + scale : 0;
    drawPixelText(ctx, followed, right - waitingWidth, y + lineHeight, { scale, align: 'right', color: COLORS.subscribers });
    if (waiting) drawPixelText(ctx, `+${waiting}`, right, y + lineHeight, { scale, align: 'right', color: COLORS.waiting });

    let below = y + lines.length * lineHeight;
    if (house) {
      this.#drawHouse(ctx, house, right, below, scale);
      below += lineHeight;
    }
    if (crowd) {
      if (crowd.text) drawPixelText(ctx, crowd.text, right, below, { scale, align: 'right', color: COLORS[crowd.side] });
      else this.#drawVote(ctx, crowd.lean, right - crowdWidth, below, scale);
      below += lineHeight;
    }
    for (const { text, color } of dare) {
      drawPixelText(ctx, text, right, below, { scale, align: 'right', color });
      below += lineHeight;
    }

    highlights.forEach((text, i) => {
      const at = below + pad + i * lineHeight;
      if (at + lineHeight > lowest) return;
      const alpha = Math.min(1, (this.highlights[i].until - this.game.time) / 0.4);
      drawPixelText(ctx, text, right, at, {
        scale, align: 'right', color: COLORS.highlight, alpha,
      });
    });
    return { left: right - panelWidth - pad, bottom: top + panelHeight };
  }

  /** FULL HOUSE and a bar that fills towards one: all of it lit while there is one. */
  #drawHouse(ctx, { full, fill }, right, y, scale) {
    const color = full ? COLORS.highlight : COLORS.missed;
    const x = right - BAR * scale;
    drawPixelText(ctx, HOUSE, x - 3 * scale, y, { scale, align: 'right', color });
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, y + 2 * scale, BAR * scale, 3 * scale);
    const reach = Math.round(fill * BAR) * scale;
    ctx.fillStyle = full ? COLORS.highlight : COLORS.viewers;
    if (reach > 0) ctx.fillRect(x, y + 2 * scale, reach, 3 * scale);
  }

  /** HELP and TROUBLE with a bar between them, filled from its middle towards whichever is ahead. */
  #drawVote(ctx, lean, x, y, scale) {
    const help = pixelTextWidth('HELP', scale) + 3 * scale;
    drawPixelText(ctx, 'HELP', x, y, { scale, color: lean >= 0 ? COLORS.help : COLORS.missed });
    drawPixelText(ctx, 'TROUBLE', x + help + (BAR + 3) * scale, y, { scale, color: lean < 0 ? COLORS.trouble : COLORS.missed });
    const middle = x + help + (BAR / 2) * scale;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + help, y + 2 * scale, BAR * scale, 3 * scale);
    const reach = Math.round(Math.abs(lean) * (BAR / 2)) * scale;
    ctx.fillStyle = lean < 0 ? COLORS.trouble : COLORS.help;
    if (reach > 0) ctx.fillRect(lean < 0 ? middle : middle - reach, y + 2 * scale, reach, 3 * scale);
    ctx.fillStyle = COLORS.subscribers;
    ctx.fillRect(middle, y + scale, scale, 5 * scale);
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
