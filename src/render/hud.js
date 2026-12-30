// Native-resolution HUD overlay: pixel-font stats, three bars, the tide, statuses, the skill
// bar of icons (which flashes when Hastened), labels over combatants, boss bar,
// toasts, title card, death card, results card, and the corner sound hint. No
// WebGL text is used.

import { isBillFull } from '../game/billing.js';
import { shortNameFor } from '../input/keys.js';
import { comfort } from './comfort.js';
import { AudienceHud } from './audienceHud.js';
import { drawReward } from './rewardPictures.js';
import { STATUS_COLORS } from './combatView.js';
import { requireIsHidden } from './hidden.js';
import { PLATE, drawPlate } from './hudPlate.js';
import {
  drawPixelText,
  pixelTextHeight,
  pixelTextWidth,
} from './pixelFont.js';
import { deathLines, drawDeathCard, resultsLines } from './hud/cards.js';
import { drawApplause } from './hud/applauseMark.js';
import { CombatNumbers } from './hud/combatNumbers.js';
import { localEntry } from './hud/local.js';
import { SkillBar, nameplate, paceLine } from './hud/skillBar.js';
import { TextRoom } from './hud/textRoom.js';
import { drawTideDial, tideText } from './hud/tideDial.js';
import { cookSight, cookText, drawCookMark } from './hud/cookMark.js';

export const HUD_CONFIG = Object.freeze({
  titleSeconds: 2,
  toastSeconds: 2.6,
  comboSeconds: 1.2,
  barWidth: 140, // shared by the three bars of the local contestant
});

/** How many lines up a label may move to be clear of another. */
const LABEL_MOVES = 4;

/** The three bars of that contestant, top to bottom. */
/** The purse, what the bank holds if it holds anything, and the count of the fallen. */
function purseLines(state, contestant) {
  const banked = contestant?.sheet.banked ?? 0;
  return [`GOLD ${state.gold}`, ...(banked > 0 ? [`BANKED ${banked}`] : []), `SLAIN ${state.slain}`];
}

function localBars(state) {
  const entry = localEntry(state);
  if (!entry) return [];
  const { hp, maxHp, stamina, maxStamina, mp, maxMp } = entry;
  return [
    { label: 'HP', value: hp, max: maxHp, color: '#b83a2c' },
    { label: 'ST', value: stamina, max: maxStamina, color: '#5c8a3a' },
    { label: 'MP', value: mp, max: maxMp, color: '#3a66b8' },
  ].map((bar) => ({ ...bar, text: `${bar.label} ${Math.floor(bar.value)}/${Math.floor(bar.max)}` }));
}

/** One line per status on a combatant, with the whole seconds left. */
function statusLines(body) {
  return Object.entries(body?.statuses ?? {}).map(([id, { time }]) => ({
    text: `${id.toUpperCase()} ${Math.ceil(time - 1e-6)}`, color: STATUS_COLORS[id],
  }));
}

function isLowHealth(state) {
  const entry = localEntry(state);
  return Boolean(entry) && state.gameState === 'playing' && entry.hp > 0 && entry.hp <= entry.maxHp * 0.25;
}

export class Hud {
  /**
   * `labels()` returns the text over combatants: { x, y, lines }, in fractions of the
   * screen. `pointer()` returns where the mouse is, { x, y } in pixels from the top left
   * corner of the canvas, or null. `doorHint()` returns what a press does to
   * the thing at hand and where to say so, { text, x, y } in fractions of the screen, or null.
   * `nameOf(id)` names a combatant, or gives null. `isHidden` tells whether a point { x, z } is in a
   * room nobody has seen. `project(x, y, z)` puts a point of the floor on the screen,
   * in fractions from its bottom left; without it no hit throws up a number. `fightOf(body)` gives the
   * room that a body is fighting in, or null.
   */
  constructor({
    canvas, game, labels = () => [], pointer = () => null, doorHint = () => null, isHidden, project = null, nameOf = () => null, fightOf = () => null,
  } = {}) {
    if (!canvas) throw new Error('Hud requires a canvas');
    if (!game) throw new Error('Hud requires a game');
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.labels = labels;
    this.doorHint = doorHint;
    this.nameOf = nameOf;
    this.fightOf = fightOf;
    this.downedBy = null; // the name of whoever last downed the local contestant
    this.isHidden = requireIsHidden(isHidden, 'Hud');
    this.dialBottom = 0; // how far down the tide's dial comes, in pixels, or 0 without one: what is drawn below it asks
    this.lift = 0; // how high what stands over the skill bar in HTML is, in pixels: the toasts go over it
    this.toast = null;
    this.toastQueue = [];
    this.combo = null; // { text, until }: beside the toasts, so it never waits for one
    this.skillBar = new SkillBar({ game, pointer });
    this.audience = new AudienceHud({ game });
    this.numbers = project ? new CombatNumbers({ game, project, isHidden }) : null;
    this.bossVisual = null;
    this.lastBossTime = 0;
    this.soundHint = typeof document !== 'undefined'
      ? document.getElementById('sound-hint')
      : null;
    this.listeners = [];
    this.lastLayout = { width: 0, height: 0, scale: 2, titleScale: 4 };
    this.#subscribe();
  }

  /** The boss the bar is for, or null. */
  #shownBoss({ boss, gameState }) {
    return boss && gameState === 'playing' && !this.isHidden(boss) ? boss : null;
  }

  #on(type, handler) {
    this.game.events?.on(type, handler);
    this.listeners.push([type, handler]);
  }

  #subscribe() {
    this.#on('keyCollected', () => this.pushToast('KEY FOUND'));
    this.#on('doorUnlocked', () => this.pushToast('DOOR UNLOCKED'));
    this.#on('doorLocked', () => this.pushToast(!isBillFull(this.game.billing) ? 'NOT YET. FIVE PLACES FIRST.' : this.game.turf ? 'SEALED. HOLD FOUR BLOCKS AT ONCE.' : 'LOCKED. SOMEONE HERE HAS THE KEY.'));
    this.#on('doorBarred', () => this.pushToast('BARRED UNTIL THIS ROOM IS CLEAR.'));
    this.#on('chestSealed', () => this.pushToast('SEALED UNTIL THIS ROOM IS CLEAR.'));
    this.#on('coachRefused', ({ id }) => {
      if (id === this.game.localId) this.pushToast('NO COACH WHILE THE TROLL HAS THE BRIDGE.');
    });
    this.#on('craneRefused', ({ id }) => {
      if (id === this.game.localId) this.pushToast('THE CRANE GOES BETWEEN TOWNS THAT ARE HELD.');
    });
    this.#on('refreshed', ({ id }) => {
      if (id === this.game.localId) this.pushToast('REFRESHED. IT LASTS UNTIL YOUR NEXT FIGHT.');
    });
    this.#on('combo', ({ name, sourceId }) => {
      if (sourceId !== this.game.localId && this.game.contestants.some(({ id }) => id === sourceId)) return; // a partner's
      this.combo = { text: name.toUpperCase(), until: this.game.time + HUD_CONFIG.comboSeconds };
    });
    this.#on('hastened', ({ id }) => {
      if (id === this.game.localId) this.skillBar.flash();
    });
    this.#on('repossessed', ({ id, enemyId, amount }) => {
      if (id === this.game.localId) this.pushToast(`${this.nameOf(enemyId).toUpperCase()} TOOK ${amount} GOLD. BEAT IT TO GET IT BACK.`);
    });
    let told = false;
    this.#on('wentDown', () => {
      // Said once. After that they know.
      if (!told) this.pushToast('NOT FINISHED. HIT IT WHILE IT IS DOWN.');
      told = true;
    });
    this.#on('hideWorn', ({ id, type }) => {
      if (id === this.game.localId) this.pushToast(`WEARING ITS HIDE. ${type.toUpperCase()} HURTS LESS.`);
    });
    this.#on('barSwapped', ({ id }) => {
      if (id === this.game.localId) this.skillBar.swapped();
    });
    this.#on('skillFailed', (event) => {
      if (event.id === this.game.localId) this.skillBar.refuse(event);
    });
    this.#on('skillCancelled', (event) => {
      if (event.id === this.game.localId && event.phase === 'windup') this.skillBar.breakOff(event);
    });
    this.#on('contestantHit', ({ id, killed, sourceId }) => {
      if (killed && id === this.game.localId) this.downedBy = sourceId === null ? null : this.nameOf(sourceId);
    });
    for (const type of ['floorChanged', 'chamberChanged']) this.#on(type, () => this.numbers?.clear());
    this.#on('runStarted', () => {
      this.numbers?.clear();
      this.audience.clear();
      this.combo = null;
      this.skillBar.clear();
      this.toast = null;
      this.toastQueue = [];
      this.game.lastToast = null;
    });
  }

  #showToast(text) {
    const now = this.game.time;
    this.toast = {
      text,
      started: now,
      until: now + HUD_CONFIG.toastSeconds,
    };
    this.game.lastToast = text;
  }

  pushToast(text) {
    if (!text) return this.getInfo().toast;
    const clean = String(text);
    if (this.toast?.text === clean) return this.getInfo().toast;
    if (this.toastQueue.includes(clean)) return this.getInfo().toast;
    if (!this.toast) {
      this.#showToast(clean);
    } else {
      this.toastQueue.push(clean);
      if (this.toastQueue.length > 4) this.toastQueue.shift();
    }
    return this.getInfo().toast;
  }

  #sync() {
    if (this.combo && this.game.time >= this.combo.until) this.combo = null;
    if (this.toast && this.game.time >= this.toast.until) {
      if (this.toastQueue.length > 0) {
        this.#showToast(this.toastQueue.shift());
      } else {
        this.toast = null;
        this.game.lastToast = null;
      }
    }
    if (this.soundHint) {
      const hidden = Boolean(this.game.audioEnabled);
      if (this.soundHint.hidden !== hidden) this.soundHint.hidden = hidden;
    }
  }

  #layout(width, height) {
    const scale = (width >= 1600 ? 3 : 2) + Number(comfort.large);
    const titleScale = Math.max(3, Math.min(6, Math.floor(width / 280)));
    const deathScale = Math.max(3, Math.min(5, Math.floor(width / 320)));
    const lineHeight = pixelTextHeight(scale) + 2 * scale;
    const margin = 16;
    return {
      width,
      height,
      scale,
      // In a narrow window a full-size audience would reach the bars and statuses on the left.
      audienceScale: width < (comfort.large ? 630 : 480) ? 1 : scale,
      dialScale: width < 480 ? 2 : scale, // The tide's dial, which has the same neighbour.
      titleScale,
      deathScale,
      lineHeight,
      margin,
      barWidth: Math.max(140, Math.min(420, width - 260)),
      barHeight: 12,
    };
  }

  /**
   * The names and statuses over combatants. Each label's lines run from the bottom up. The contestants'
   * come first and keep their place; in a crowd one that would end up far from its monster is left out.
   * One with something to pay is a sign, and the rest keep clear of those.
   */
  #drawLabels({ width, height, scale, lineHeight }, room) {
    const labels = this.labels();
    for (const { x, y, lines, pays } of labels.filter((label) => label.pays)) {
      this.#drawSign({ x: x * width, y: y * height, lines, pays }, { width, scale, lineHeight }, room);
    }
    for (const { x, y, lines } of labels.filter((label) => !label.pays)) {
      const tall = lines.length * lineHeight;
      const wide = Math.max(...lines.map(({ text }) => pixelTextWidth(text, scale)));
      const top = room.place({ x: x * width, top: y * height - tall, width: wide, height: tall, most: LABEL_MOVES * lineHeight });
      if (top === null) continue;
      lines.forEach(({ text, color }, i) => {
        drawPixelText(this.ctx, text, Math.round(x * width), top + tall - pixelTextHeight(scale) - i * lineHeight, {
          scale, align: 'center', color,
        });
      });
    }
  }

  /** A sign: what is behind a door or on a desk as a picture, with its words beside it on a dark ground. */
  #drawSign({ x, y, lines, pays }, { width, scale, lineHeight }, room) {
    const { ctx } = this;
    const pad = 3 * scale;
    const picture = 16 * scale;
    const words = Math.max(...lines.map(({ text }) => pixelTextWidth(text, scale)));
    const tall = Math.max(picture, lines.length * lineHeight) + pad * 2;
    const wide = picture + words + pad * 3;
    const left = Math.round(Math.min(width - wide - pad, Math.max(pad, x - wide / 2)));
    const top = Math.round(y - tall);
    room.reserve({ left, top, width: wide, height: tall });
    ctx.fillStyle = 'rgba(8,10,16,0.86)';
    ctx.fillRect(left, top, wide, tall);
    ctx.fillStyle = lines.at(-1).color;
    ctx.fillRect(left, top, wide, scale);
    ctx.save();
    ctx.translate(left + pad, top + pad);
    drawReward(ctx, pays, scale);
    ctx.restore();
    const first = top + Math.round((tall - lines.length * lineHeight) / 2) + Math.round((lineHeight - pixelTextHeight(scale)) / 2);
    [...lines].reverse().forEach(({ text, color }, i) => drawPixelText(ctx, text, left + picture + pad * 2, first + i * lineHeight, { scale, color }));
  }

  /** What E does to the thing at hand, in a panel that ends just above it. */
  #drawDoorHint({ width, height, scale }) {
    const at = this.doorHint();
    if (!at) return;
    const { ctx } = this;
    const pad = 3 * scale;
    const x = Math.round(at.x * width);
    const y = Math.round(at.y * height) - pad - pixelTextHeight(scale);
    const panelW = pixelTextWidth(at.text, scale) + pad * 2;
    drawPlate(ctx, Math.round(x - panelW / 2), y - pad, panelW, pixelTextHeight(scale) + pad * 2, { accent: null, unit: scale });
    drawPixelText(ctx, at.text, x, y, { scale, align: 'center', color: '#ffe0a8' });
  }

  render() {
    this.#sync();
    const ctx = this.ctx;
    if (!ctx) return;
    const width = Math.max(1, this.canvas.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1));
    const height = Math.max(1, this.canvas.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 1));
    const layout = this.#layout(width, height);
    this.lastLayout = layout;
    const state = this.game.state();
    const scale = layout.scale;
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;

    // ---- Low-health pulse (soft red edge vignette) -------------------------
    if (isLowHealth(state)) {
      const pulse = 0.55 + 0.3 * comfort.flash * Math.sin(this.game.time * 6.4);
      const gradient = ctx.createRadialGradient(
        width / 2, height / 2, Math.min(width, height) * 0.32,
        width / 2, height / 2, Math.max(width, height) * 0.72,
      );
      gradient.addColorStop(0, 'rgba(180,24,20,0)');
      gradient.addColorStop(0.55, 'rgba(180,24,20,0)');
      gradient.addColorStop(1, `rgba(196,28,22,${(0.42 * pulse).toFixed(3)})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }

    const room = new TextRoom();
    this.#drawLabels(layout, room);
    this.numbers?.draw(ctx, layout, room);
    this.#drawDoorHint(layout);
    const skillBarTop = this.skillBar.draw(ctx, state, layout);
    // For what stands over and beside it in HTML.
    const slots = this.skillBar.slots(state, layout).slots;
    this.skillBarTop = slots[0]?.y ?? height;
    const last = this.skillBar.spare(state, layout)?.slots.at(-1) ?? slots.at(-1);
    this.skillBarSides = slots.length > 0 ? [slots[0].x, last.x + last.size] : [width / 2, width / 2];

    // ---- Health, Stamina and MP (top-left) ---------------------------------
    const panelPad = 8;
    const bars = localBars(state);
    const barStep = layout.lineHeight + 2 * scale;
    const textInset = 2 * scale;
    const barWidth = Math.max(HUD_CONFIG.barWidth, ...bars.map(({ text }) => pixelTextWidth(text, scale) + textInset * 2));
    const barHeight = pixelTextHeight(scale) + textInset * 2 - scale;
    if (bars.length > 0) {
      drawPlate(
        ctx,
        layout.margin - panelPad,
        layout.margin - panelPad,
        barWidth + panelPad * 2,
        (bars.length - 1) * barStep + barHeight + panelPad * 2,
        { accent: PLATE.accent.live, unit: Math.min(scale, panelPad / 3) },
      );
    }
    bars.forEach(({ value, max, color, text }, i) => {
      const y = layout.margin + i * barStep;
      const fraction = Math.max(0, Math.min(1, value / Math.max(1, max)));
      const filled = Math.round(barWidth * fraction);
      ctx.fillStyle = '#16141b';
      ctx.fillRect(layout.margin, y, barWidth, barHeight);
      ctx.fillStyle = color;
      ctx.fillRect(layout.margin, y, filled, barHeight);
      // A lit top edge on what is left, and a notch at each quarter.
      ctx.fillStyle = 'rgba(255,240,215,0.22)';
      ctx.fillRect(layout.margin, y, filled, Math.max(1, Math.floor(barHeight / 4)));
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let quarter = 1; quarter < 4; quarter += 1) {
        ctx.fillRect(layout.margin + Math.round((barWidth * quarter) / 4), y + barHeight - scale * 2, Math.max(1, scale / 2), scale * 2);
      }
      drawPixelText(ctx, text, layout.margin + textInset, y + Math.floor((barHeight - pixelTextHeight(scale)) / 2), {
        scale, color: '#f4eee0',
      });
    });

    // ---- The tide (under the bars, on a floor that has one) ----------------
    const { tide } = this.game;
    this.dialBottom = tide && bars.length > 0 ? drawTideDial(ctx, tide, {
      left: layout.margin - panelPad, top: layout.margin + bars.length * barStep + panelPad + scale, width, scale: layout.dialScale, pad: panelPad, time: this.game.time,
    }) : 0;

    // ---- Statuses on the local contestant (under those) --------------------
    const statusTop = Math.max(layout.margin + bars.length * barStep + panelPad, this.dialBottom) + 2 * scale;
    statusLines(this.game.local()?.body).forEach(({ text, color }, i) => {
      drawPixelText(ctx, text, layout.margin, statusTop + i * layout.lineHeight, { scale, color });
    });

    // ---- Gold / slain (top-right) ------------------------------------------
    const stats = purseLines(state, this.game.local());
    const statsWidth = Math.max(...stats.map((line) => pixelTextWidth(line, scale)));
    const statsX = width - layout.margin;
    const statsHeight = stats.length * layout.lineHeight - 2 * scale;
    drawPlate(
      ctx,
      statsX - statsWidth - panelPad,
      layout.margin - panelPad,
      statsWidth + panelPad * 2,
      statsHeight + panelPad * 2,
      { accent: PLATE.accent.gold, unit: Math.min(scale, panelPad / 3) },
    );
    for (let i = 0; i < stats.length; i += 1) {
      drawPixelText(ctx, stats[i], statsX, layout.margin + i * layout.lineHeight, {
        scale,
        align: 'right',
        color: i === 0 ? '#f2cf7a' : stats[i].startsWith('BANKED') ? '#7fd4ff' : '#e8e2d4',
      });
    }

    const { audienceScale } = layout;
    const audiencePanel = this.audience.draw(ctx, state, {
      right: statsX,
      top: layout.margin + statsHeight + panelPad + 2 * scale,
      lowest: height / 2, // Under that is what is said in the middle of a small window.
      scale: audienceScale,
      lineHeight: pixelTextHeight(audienceScale) + 2 * audienceScale,
      pad: panelPad,
    });

    // ---- Boss bar (top-center, animated entrance/exit) --------------------
    const nowSeconds = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    const frameDt = Math.min(0.1, Math.max(0, nowSeconds - (this.lastBossTime || nowSeconds)));
    this.lastBossTime = nowSeconds;
    const liveBoss = this.#shownBoss(state);
    if (liveBoss) {
      if (!this.bossVisual || this.bossVisual.name !== liveBoss.name) {
        this.bossVisual = {
          name: liveBoss.name,
          hp: liveBoss.hp,
          maxHp: liveBoss.maxHp,
          enraged: Boolean(liveBoss.enraged),
          alpha: 0,
          applause: liveBoss.applause,
        };
      } else {
        this.bossVisual.hp = liveBoss.hp;
        this.bossVisual.maxHp = liveBoss.maxHp;
        this.bossVisual.enraged = Boolean(liveBoss.enraged);
        this.bossVisual.applause = liveBoss.applause;
      }
      this.bossVisual.alpha += (1 - this.bossVisual.alpha) * (1 - Math.exp(-11 * frameDt));
    } else if (this.bossVisual) {
      this.bossVisual.alpha += (0 - this.bossVisual.alpha) * (1 - Math.exp(-13 * frameDt));
      if (this.bossVisual.alpha < 0.03) this.bossVisual = null;
    }
    if (this.bossVisual) {
      const boss = this.bossVisual;
      const bossAlpha = Math.max(0, Math.min(1, boss.alpha));
      ctx.save();
      ctx.globalAlpha = bossAlpha;
      const name = String(boss.name ?? 'BOSS').toUpperCase();
      drawPixelText(ctx, name, Math.round(width / 2), layout.margin, {
        scale,
        align: 'center',
        color: boss.enraged ? '#ff9a5a' : '#f0d8b8',
      });
      const barW = layout.barWidth;
      const barH = layout.barHeight;
      const barX = Math.round((width - barW) / 2);
      const barY = layout.margin + pixelTextHeight(scale) + 8;
      const fraction = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
      drawPlate(ctx, barX - 2, barY - 2, barW + 4, barH + 4, { accent: null, unit: scale });
      ctx.fillStyle = '#2a1a1c';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = boss.enraged ? '#ff7a2a' : '#c64b2e';
      ctx.fillRect(barX, barY, Math.round(barW * fraction), barH);
      ctx.fillStyle = 'rgba(255,230,190,0.35)';
      ctx.fillRect(barX, barY, Math.round(barW * fraction), Math.max(1, Math.floor(barH / 3)));
      if (boss.applause !== undefined) drawApplause(ctx, boss.applause, { x: Math.round(width / 2), y: barY + barH + 6, scale });
      ctx.restore();
    }

    // ---- The Cook (top-center, under a boss's bar, on a floor that she looks into) ----
    const sight = cookSight(this.game, this.game.local(), this.fightOf);
    if (sight) {
      drawCookMark(ctx, sight, {
        x: width / 2, top: this.bossVisual ? layout.margin + pixelTextHeight(scale) + layout.barHeight + 16 : layout.margin - panelPad, scale, most: width - 260,
      });
    }

    // ---- Toast and combo (above the skill bar) -----------------------------
    const toastTop = skillBarTop - pixelTextHeight(Math.max(2, scale)) - 20 - this.lift;
    if (this.combo) {
      const comboScale = scale + 2;
      drawPixelText(ctx, this.combo.text, Math.round(width / 2), toastTop - pixelTextHeight(comboScale) - 20, {
        scale: comboScale,
        align: 'center',
        color: '#ffd24a',
        alpha: Math.min(1, (this.combo.until - this.game.time) / 0.3),
      });
    }
    if (this.toast) {
      const remaining = Math.max(0, this.toast.until - this.game.time);
      const elapsed = Math.max(0, this.game.time - this.toast.started);
      const alpha = Math.min(1, remaining / 0.35, elapsed / 0.12 + 0.2);
      const toastScale = Math.max(2, scale);
      const textW = pixelTextWidth(this.toast.text, toastScale);
      const toastY = toastTop;
      const padX = 12;
      const padY = 8;
      drawPlate(
        ctx,
        Math.round(width / 2 - textW / 2 - padX),
        toastY - padY,
        textW + padX * 2,
        pixelTextHeight(toastScale) + padY * 2,
        { accent: PLATE.accent.gold, unit: Math.min(scale, padX / 4), alpha },
      );
      drawPixelText(ctx, this.toast.text, Math.round(width / 2), toastY, {
        scale: toastScale,
        align: 'center',
        color: '#ffe0a8',
        alpha,
      });
    }

    // ---- Title (first two seconds) ----------------------------------------
    const titleRemaining = HUD_CONFIG.titleSeconds - this.game.time;
    const titleVisible = titleRemaining > 0 && state.gameState !== 'deathCard';
    if (titleVisible) {
      const titleElapsed = Math.max(0, this.game.time - (HUD_CONFIG.titleSeconds - titleRemaining));
      const alpha = Math.min(1, titleRemaining / 0.4, titleElapsed / 0.22 + 0.25);
      const titleRight = (width + pixelTextWidth('FINE PRINT: LIVE', layout.titleScale)) / 2;
      // In a small window the title goes below the audience, which it would run into.
      const clearOf = audiencePanel && audiencePanel.left <= titleRight + layout.titleScale ? audiencePanel.bottom + 2 * scale : 0;
      const titleY = Math.max(44, Math.round(height * 0.22), clearOf);
      drawPixelText(ctx, 'FINE PRINT: LIVE', Math.round(width / 2), titleY, {
        scale: layout.titleScale,
        align: 'center',
        color: '#ffd9a0',
        shadow: 'rgba(4,5,9,0.9)',
        alpha,
      });
    }

    drawDeathCard(ctx, state, layout, this.downedBy);
  }

  getInfo() {
    this.#sync();
    const state = this.game.state();
    const bars = localBars(state);
    const width = Math.max(1, this.canvas.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1));
    const height = Math.max(1, this.canvas.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 1));
    const layout = this.#layout(width, height);
    const titleRemaining = HUD_CONFIG.titleSeconds - this.game.time;
    const titleVisible = titleRemaining > 0 && state.gameState !== 'deathCard';
    const stats = purseLines(state, this.game.local());
    const toast = this.toast
      ? {
        text: this.toast.text,
        timeLeft: Number(Math.max(0, this.toast.until - this.game.time).toFixed(3)),
      }
      : null;
    const deathCard = state.gameState === 'deathCard' && state.deathCard
      ? {
        slain: state.deathCard.slain,
        timeLeft: Number(state.deathCard.timeLeft.toFixed(3)),
      }
      : null;
    const shownBoss = this.#shownBoss(state);
    const boss = shownBoss
      ? {
        name: shownBoss.name,
        hp: shownBoss.hp,
        maxHp: shownBoss.maxHp,
        enraged: Boolean(shownBoss.enraged),
        phase: shownBoss.phase,
      }
      : null;
    const skills = this.skillBar.slots(state, layout).slots;
    const spare = this.skillBar.spare(state, layout);
    const statuses = statusLines(this.game.local()?.body).map(({ text }) => text);
    const tide = bars.length > 0 ? tideText(this.game.tide, width, layout.dialScale) : null;
    const cook = cookText(cookSight(this.game, this.game.local(), this.fightOf));
    const doorHint = this.doorHint();
    const soundHintVisible = Boolean(this.soundHint) && !this.game.audioEnabled;
    const audience = this.audience.readout(state);
    const visibleText = [];
    if (titleVisible) visibleText.push('FINE PRINT: LIVE');
    visibleText.push(...bars.map(({ text }) => text), ...(tide ? [tide] : []), ...(cook ?? []), ...statuses, ...stats, ...(audience ? [...audience.lines, ...(audience.crowd ? [audience.crowd.text ?? 'HELP TROUBLE'] : []), ...audience.dare.map(({ text }) => text), ...audience.highlights] : []));
    // A slot says its key, the seconds left when it is cooling, and its name under the mouse. While it cools, also what a perk does to its pace.
    const underMouse = (skill) => [nameplate(skill), ...(skill.pace ? [paceLine(skill)] : [])];
    for (const skill of skills) {
      const { key, cooldown, pace, hovered, refusal } = skill;
      if (refusal) visibleText.push(refusal.text);
      visibleText.push(key, ...(cooldown ? [cooldown, ...(pace ? [pace.text] : [])] : []), ...(hovered ? underMouse(skill) : []));
    }
    if (spare) visibleText.push(shortNameFor('swap'), ...spare.slots.filter(({ hovered }) => hovered).flatMap(underMouse));
    if (boss) visibleText.push(String(boss.name).toUpperCase());
    if (this.combo) visibleText.push(this.combo.text);
    if (toast) visibleText.push(toast.text);
    if (doorHint) visibleText.push(doorHint.text);
    if (deathCard) visibleText.push(...deathLines(state, this.downedBy));
    if (state.gameState === 'results') visibleText.push(...resultsLines(state));
    if (soundHintVisible) visibleText.push('click for sound');
    return {
      font: 'pixel-5x7',
      layout: {
        width,
        height,
        scale: layout.scale,
        titleScale: layout.titleScale,
        integerScale: Number.isInteger(layout.scale) && Number.isInteger(layout.titleScale),
      },
      bars: bars.map(({ label, value, max, text }) => ({ label, value, max, text })),
      statuses,
      tide,
      cook,
      skills: skills.map(({ slot, id, key, name, level, cooldown, pace, dim, hovered, flash, refusal }) => ({
        slot, id, key, name, level, cooldown, pace: cooldown && pace ? pace.text : null, dim, hovered, flash, refused: refusal?.text ?? null,
      })),
      spareSkills: spare?.slots.map(({ slot, id, cooling, dim }) => ({ slot, id, cooling, dim })) ?? [],
      numbers: this.numbers?.readout() ?? [],
      skillSlots: skills.map(({ x, y, size }) => ({ x, y, size })),
      labels: this.labels().map(({ lines }) => lines.map(({ text }) => text)),
      stats,
      audience,
      gold: state.gold,
      slain: state.slain,
      titleVisible,
      titleTimeLeft: Number(Math.max(0, titleRemaining).toFixed(3)),
      boss,
      toast,
      toastQueue: [...this.toastQueue],
      combo: this.combo?.text ?? null,
      doorHint,
      lowHealth: isLowHealth(state),
      deathCard,
      soundHintVisible,
      visibleText,
      allowedTextOnly: true,
    };
  }

  dispose() {
    for (const [type, handler] of this.listeners) this.game.events?.off(type, handler);
    this.listeners = [];
    this.audience.dispose();
    this.numbers?.dispose();
  }
}
