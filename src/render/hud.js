// Native-resolution HUD overlay: pixel-font stats, three bars, statuses, the skill
// bar of icons (which flashes when Hastened), labels over combatants, boss bar,
// toasts, title card, death card, results card, and the corner sound hint. No
// WebGL text is used. Readouts sit on broadcast plates and the cards are paper
// (`hudPlate.js`).

import { skillById } from '../game/skills.js';
import { AudienceHud, audienceResults } from './audienceHud.js';
import { STATUS_COLORS } from './combatView.js';
import { requireIsHidden } from './hidden.js';
import { PAPER_INK, PLATE, drawPaperCard, drawPlate } from './hudPlate.js';
import {
  drawPixelText,
  pixelTextHeight,
  pixelTextWidth,
} from './pixelFont.js';
import { ICON_SIZE, drawSkillIcon } from './skillIcons.js';

export const HUD_CONFIG = Object.freeze({
  titleSeconds: 2,
  toastSeconds: 2.6,
  comboSeconds: 1.2,
  flashSeconds: 0.4, // the skill bar, when Hastened takes time off its cooldowns
  barWidth: 140, // shared by the three bars of the local contestant
});
const DOOR_HINT = 'E  OPEN';

/** The contestant this screen belongs to, or null. */
function localEntry(state) {
  return state.contestants.find(({ id }) => id === state.localId) ?? null;
}

/** The three bars of that contestant, top to bottom. */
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

/** The frame round a skill slot, by what the slot is doing. */
const SLOT_FRAME = Object.freeze({
  ready: '#d6a060',
  cooling: '#8a6a44',
  dim: '#4a4640',
  hovered: '#ffe0a8',
});

/** The seconds left on a cooldown as the icon shows them, or null when there are none. */
function cooldownText(left) {
  if (left <= 0) return null;
  // Rounded up, so that a skill still cooling never reads 0.0. Whole seconds from ten
  // up, so that the number fits on the icon.
  const tenths = Math.ceil(left * 10 - 1e-6);
  return tenths >= 100 ? String(Math.ceil(tenths / 10)) : (tenths / 10).toFixed(1);
}

/**
 * The skill bar, one entry per slot. `cooldown` is the text on the icon and `cooling`
 * the share of the cooldown left; `dim` marks a skill the contestant cannot pay for.
 * `flash` is the seconds left of the bar's flash, which the filled slots show.
 */
function skillEntries(state, flash) {
  const entry = localEntry(state);
  if (!entry) return [];
  return entry.loadout.map((id, slot) => {
    const skill = id === null ? null : skillById(id);
    const key = String(slot + 1);
    if (!skill) {
      return { slot, id: null, key, name: null, level: null, cooldown: null, cooling: 0, dim: true, flash: 0 };
    }
    const left = entry.cooldowns[id] ?? 0;
    return {
      slot,
      id,
      key,
      name: skill.name.toUpperCase(),
      level: entry.skillLevels[id],
      cooldown: cooldownText(left),
      cooling: left / skill.cooldown,
      dim: entry[skill.pays] < skill.cost,
      flash,
    };
  });
}

/**
 * Where `count` square slots sit along the bottom of the screen. `cell` is the size of
 * one icon pixel: as large as the HUD's scale allows, and smaller in a narrow window.
 */
function skillBarSlots(count, { width, height, scale, margin }) {
  const frame = scale;
  const gap = 2 * scale;
  const sizeAt = (cell) => ICON_SIZE * cell + frame * 2;
  const widthAt = (cell) => count * sizeAt(cell) + (count - 1) * gap;
  let cell = scale + 1;
  while (cell > 1 && widthAt(cell) > width - margin * 2) cell -= 1;
  const size = sizeAt(cell);
  const left = Math.round((width - widthAt(cell)) / 2);
  const y = height - margin - size;
  return {
    cell,
    frame,
    slots: Array.from({ length: count }, (_, i) => ({ x: left + i * (size + gap), y, size })),
  };
}

/** What a slot is called under the mouse: its skill, and the level from 2 on. */
function nameplate({ name, level }) {
  return level > 1 ? `${name} \u00b7 ${level}` : name;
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

/** What the results card says, top to bottom. */
function resultsLines(state) {
  return [
    'FLOOR CLEARED',
    `GOLD ${state.gold}`,
    `SLAIN ${state.slain}`,
    ...audienceResults(state),
    'FLOOR 2 IS UNDER CONSTRUCTION.',
    'PRESS E TO RUN IT AGAIN',
  ];
}

export class Hud {
  /**
   * `labels()` returns the text over combatants: { x, y, lines }, in fractions of the
   * screen. `pointer()` returns where the mouse is, { x, y } in pixels from the top left
   * corner of the canvas, or null. `doorHint()` returns where to say that a press opens
   * the door at hand, { x, y } in fractions of the screen, or null. `isHidden` tells whether a point { x, z } is in a
   * room nobody has seen.
   */
  constructor({
    canvas, game, labels = () => [], pointer = () => null, doorHint = () => null, isHidden,
  } = {}) {
    if (!canvas) throw new Error('Hud requires a canvas');
    if (!game) throw new Error('Hud requires a game');
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.labels = labels;
    this.pointer = pointer;
    this.doorHint = doorHint;
    this.isHidden = requireIsHidden(isHidden, 'Hud');
    this.toast = null;
    this.toastQueue = [];
    this.combo = null; // { text, until }: beside the toasts, so it never waits for one
    this.flashUntil = 0; // when the skill bar stops flashing
    this.audience = new AudienceHud({ game });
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
    this.#on('doorLocked', () => this.pushToast('LOCKED. SOMEONE HERE HAS THE KEY.'));
    this.#on('doorBarred', () => this.pushToast('BARRED UNTIL THIS ROOM IS CLEAR.'));
    this.#on('chestSealed', () => this.pushToast('SEALED UNTIL THIS ROOM IS CLEAR.'));
    this.#on('combo', ({ name }) => {
      this.combo = { text: name.toUpperCase(), until: this.game.time + HUD_CONFIG.comboSeconds };
    });
    this.#on('hastened', ({ id }) => {
      if (id === this.game.localId) this.flashUntil = this.game.time + HUD_CONFIG.flashSeconds;
    });
    this.#on('runStarted', () => {
      this.audience.clear();
      this.combo = null;
      this.flashUntil = 0;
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
    const scale = width >= 1600 ? 3 : 2;
    const titleScale = Math.max(3, Math.min(6, Math.floor(width / 280)));
    const deathScale = Math.max(3, Math.min(5, Math.floor(width / 320)));
    const lineHeight = pixelTextHeight(scale) + 2 * scale;
    const margin = 16;
    return {
      width,
      height,
      scale,
      // In a narrow window a full-size audience would reach the bars and statuses on the left.
      audienceScale: width < 480 ? 1 : scale,
      titleScale,
      deathScale,
      lineHeight,
      margin,
      barWidth: Math.max(140, Math.min(420, width - 260)),
      barHeight: 12,
    };
  }

  /** Dim the screen and draw a card's panel in the middle; returns its top edge. */
  #drawCardPanel(width, height, panelW, panelH, alpha = 1) {
    const { ctx } = this;
    const panelX = Math.round((width - panelW) / 2);
    const panelY = Math.round((height - panelH) / 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(4,5,9,0.72)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    drawPaperCard(ctx, panelX, panelY, panelW, panelH, { unit: this.lastLayout.scale, alpha });
    return panelY;
  }

  /** The names and statuses over combatants. Each label's lines run from the bottom up. */
  #drawLabels({ width, height, scale, lineHeight }) {
    for (const { x, y, lines } of this.labels()) {
      lines.forEach(({ text, color }, i) => {
        drawPixelText(this.ctx, text, Math.round(x * width), y * height - pixelTextHeight(scale) - i * lineHeight, {
          scale, align: 'center', color,
        });
      });
    }
  }

  /** Which key opens the door at hand, in a panel that ends just above it. */
  #drawDoorHint({ width, height, scale }) {
    const at = this.doorHint();
    if (!at) return;
    const { ctx } = this;
    const pad = 3 * scale;
    const x = Math.round(at.x * width);
    const y = Math.round(at.y * height) - pad - pixelTextHeight(scale);
    const panelW = pixelTextWidth(DOOR_HINT, scale) + pad * 2;
    drawPlate(ctx, Math.round(x - panelW / 2), y - pad, panelW, pixelTextHeight(scale) + pad * 2, {
      accent: PLATE.accent.gold, unit: scale,
    });
    drawPixelText(ctx, DOOR_HINT, x, y, { scale, align: 'center', color: '#ffe0a8' });
  }

  /** Each slot of the skill bar: what is in it, where it is, and whether the mouse is on it. */
  #skillBar(state, layout) {
    // Rounded, so that the last step of a flash is not left a hair above nothing.
    const flash = Number(Math.max(0, this.flashUntil - this.game.time).toFixed(3));
    const entries = skillEntries(state, flash);
    const { cell, frame, slots } = skillBarSlots(entries.length, layout);
    const at = this.pointer();
    const under = at
      ? slots.findIndex(({ x, y, size }) => at.x >= x && at.x < x + size && at.y >= y && at.y < y + size)
      : -1;
    return {
      cell,
      frame,
      slots: entries.map((entry, i) => ({ ...entry, ...slots[i], hovered: i === under && entry.name !== null })),
    };
  }

  /** The skill bar, and the name of the skill under the mouse; returns its top edge. */
  #drawSkillBar(state, layout) {
    const { ctx } = this;
    const { width, height, scale, margin } = layout;
    const { cell, frame, slots } = this.#skillBar(state, layout);
    const textScale = Math.min(scale, cell);
    let top = height - margin;
    // The tray the slots sit in, edged in brass.
    if (slots.length > 0) {
      const trayPad = 3 * scale;
      const first = slots[0];
      const last = slots[slots.length - 1];
      drawPlate(ctx, first.x - trayPad - 2 * scale, first.y - trayPad, last.x + last.size - first.x + trayPad * 2 + 2 * scale,
        first.size + trayPad * 2, { accent: PLATE.accent.gold, unit: scale });
    }
    for (const { x, y, size, id, key, cooldown, cooling, dim, hovered, flash } of slots) {
      top = Math.min(top, y);
      ctx.fillStyle = SLOT_FRAME[hovered ? 'hovered' : dim ? 'dim' : cooling > 0 ? 'cooling' : 'ready'];
      ctx.fillRect(x, y, size, size);
      // An empty slot, or a skill nobody has drawn yet, is a dark square.
      if (!drawSkillIcon(ctx, id, x + frame, y + frame, cell, { grey: dim, cooling })) {
        ctx.fillStyle = '#0c0e14';
        ctx.fillRect(x + frame, y + frame, size - frame * 2, size - frame * 2);
      }
      ctx.fillStyle = 'rgba(8,10,16,0.8)';
      ctx.fillRect(
        x + frame,
        y + frame,
        pixelTextWidth(key, textScale) + textScale * 2,
        pixelTextHeight(textScale) + textScale * 2,
      );
      drawPixelText(ctx, key, x + frame + textScale, y + frame + textScale, {
        scale: textScale, color: dim ? '#8a847c' : '#ffe0a8', shadow: null,
      });
      // Over the icon and under the seconds left, which still have to be read.
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,244,214,${(0.75 * flash / HUD_CONFIG.flashSeconds).toFixed(3)})`;
        ctx.fillRect(x, y, size, size);
      }
      if (cooldown) {
        drawPixelText(ctx, cooldown, x + size / 2, y + (size - pixelTextHeight(textScale)) / 2, {
          scale: textScale, align: 'center', color: '#fff4d6', shadow: 'rgba(0,0,0,0.9)',
        });
      }
    }
    const named = slots.find(({ hovered }) => hovered);
    if (named) {
      const pad = 3 * scale;
      const text = nameplate(named);
      const panelW = pixelTextWidth(text, scale) + pad * 2;
      const panelH = pixelTextHeight(scale) + pad * 2;
      // Over its slot, and never off the side of the screen.
      const panelX = Math.max(margin, Math.min(width - margin - panelW, Math.round(named.x + named.size / 2 - panelW / 2)));
      top = named.y - 5 * scale - panelH;
      drawPlate(ctx, panelX, top, panelW, panelH, { accent: PLATE.accent.gold, unit: scale });
      drawPixelText(ctx, text, panelX + pad, top + pad, { scale, color: '#ffe0a8' });
    }
    return top;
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
      const pulse = 0.55 + 0.3 * Math.sin(this.game.time * 6.4);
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

    this.#drawLabels(layout);
    this.#drawDoorHint(layout);
    const skillBarTop = this.#drawSkillBar(state, layout);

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
        { accent: PLATE.accent.live, unit: scale },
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
        ctx.fillRect(layout.margin + Math.round(barWidth * quarter / 4), y + barHeight - scale * 2, Math.max(1, scale / 2), scale * 2);
      }
      drawPixelText(ctx, text, layout.margin + textInset, y + Math.floor((barHeight - pixelTextHeight(scale)) / 2), {
        scale, color: '#f4eee0',
      });
    });

    // ---- Statuses on the local contestant (under the bars) -----------------
    const statusTop = layout.margin + bars.length * barStep + panelPad + 2 * scale;
    statusLines(this.game.local()?.body).forEach(({ text, color }, i) => {
      drawPixelText(ctx, text, layout.margin, statusTop + i * layout.lineHeight, { scale, color });
    });

    // ---- Gold / slain (top-right) ------------------------------------------
    const stats = [
      `GOLD ${state.gold}`,
      `SLAIN ${state.slain}`,
    ];
    const statsWidth = Math.max(...stats.map((line) => pixelTextWidth(line, scale)));
    const statsX = width - layout.margin;
    const statsHeight = stats.length * layout.lineHeight - 2 * scale;
    drawPlate(
      ctx,
      statsX - statsWidth - panelPad - 2 * scale,
      layout.margin - panelPad,
      statsWidth + panelPad * 2 + 2 * scale,
      statsHeight + panelPad * 2,
      { accent: PLATE.accent.gold, unit: scale },
    );
    for (let i = 0; i < stats.length; i += 1) {
      drawPixelText(ctx, stats[i], statsX, layout.margin + i * layout.lineHeight, {
        scale,
        align: 'right',
        color: i === 0 ? '#f2cf7a' : '#e8e2d4',
      });
    }

    const { audienceScale } = layout;
    const audiencePanel = this.audience.draw(ctx, state, {
      right: statsX,
      top: layout.margin + statsHeight + panelPad + 2 * scale,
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
        };
      } else {
        this.bossVisual.hp = liveBoss.hp;
        this.bossVisual.maxHp = liveBoss.maxHp;
        this.bossVisual.enraged = Boolean(liveBoss.enraged);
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
      const barW = layout.barWidth;
      const barH = layout.barHeight;
      const barX = Math.round((width - barW) / 2);
      const barY = layout.margin + pixelTextHeight(scale) + 8;
      const fraction = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
      // The plate first, then the name and the bar on it.
      drawPlate(ctx, barX - 4 - 2 * scale, layout.margin - 6, barW + 8 + 2 * scale, barY - layout.margin + barH + 10, {
        accent: PLATE.accent.live, unit: scale,
      });
      drawPixelText(ctx, name, Math.round(width / 2), layout.margin, {
        scale,
        align: 'center',
        color: boss.enraged ? '#ff9a5a' : '#f0d8b8',
      });
      ctx.fillStyle = '#2a1a1c';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = boss.enraged ? '#ff7a2a' : '#c64b2e';
      ctx.fillRect(barX, barY, Math.round(barW * fraction), barH);
      ctx.fillStyle = 'rgba(255,230,190,0.35)';
      ctx.fillRect(barX, barY, Math.round(barW * fraction), Math.max(1, Math.floor(barH / 3)));
      ctx.restore();
    }

    // ---- Toast and combo (above the skill bar) -----------------------------
    const toastTop = skillBarTop - pixelTextHeight(Math.max(2, scale)) - 20;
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
        Math.round(width / 2 - textW / 2 - padX - scale),
        toastY - padY,
        textW + padX * 2 + 2 * scale,
        pixelTextHeight(toastScale) + padY * 2,
        { accent: PLATE.accent.gold, unit: scale, alpha },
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

    // ---- Death card --------------------------------------------------------
    if (state.gameState === 'deathCard' && state.deathCard) {
      const card = state.deathCard;
      const elapsed = Math.max(0, (card.total ?? 4) - (card.timeLeft ?? 0));
      const cardAlpha = Math.max(0, Math.min(1, elapsed / 0.16, (card.timeLeft ?? 0) / 0.35));
      const panelY = this.#drawCardPanel(width, height, Math.min(460, width - 48), 210, cardAlpha);
      const dScale = layout.deathScale;
      drawPixelText(ctx, 'YOU DIED', Math.round(width / 2), panelY + 40, {
        scale: dScale,
        align: 'center',
        color: PAPER_INK.title,
        shadow: null,
        alpha: cardAlpha,
      });
      drawPixelText(ctx, `SLAIN ${card.slain}`, Math.round(width / 2), panelY + 128, {
        scale,
        align: 'center',
        color: PAPER_INK.text,
        shadow: null,
        alpha: cardAlpha,
      });
    }

    // ---- Results card ------------------------------------------------------
    if (state.gameState === 'results') {
      const [title, ...lines] = resultsLines(state);
      const dScale = layout.deathScale;
      const widest = Math.max(pixelTextWidth(title, dScale), ...lines.map((line) => pixelTextWidth(line, scale)));
      const lineStep = pixelTextHeight(scale) + 14;
      const linesTop = 40 + pixelTextHeight(dScale) + 28;
      const panelW = Math.min(Math.max(460, widest + 72), width - 48);
      const panelY = this.#drawCardPanel(width, height, panelW, linesTop + lines.length * lineStep + 26);
      const centerX = Math.round(width / 2);
      drawPixelText(ctx, title, centerX, panelY + 40, { scale: dScale, align: 'center', color: PAPER_INK.title, shadow: null });
      lines.forEach((line, i) => {
        // The last line is what to press: it reads in the stamp's red.
        const color = i === lines.length - 1 ? PAPER_INK.title : PAPER_INK.text;
        drawPixelText(ctx, line, centerX, panelY + linesTop + i * lineStep, { scale, align: 'center', color, shadow: null });
      });
    }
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
    const stats = [
      `GOLD ${state.gold}`,
      `SLAIN ${state.slain}`,
    ];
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
    const skills = this.#skillBar(state, layout).slots;
    const statuses = statusLines(this.game.local()?.body).map(({ text }) => text);
    const hintAt = this.doorHint();
    const doorHint = hintAt ? { text: DOOR_HINT, x: hintAt.x, y: hintAt.y } : null;
    const soundHintVisible = Boolean(this.soundHint) && !this.game.audioEnabled;
    const audience = this.audience.readout(state);
    const visibleText = [];
    if (titleVisible) visibleText.push('FINE PRINT: LIVE');
    visibleText.push(...bars.map(({ text }) => text), ...statuses, ...stats, ...(audience ? [...audience.lines, ...audience.highlights] : []));
    // A slot says its key, the seconds left when it is cooling, and its name under the mouse.
    for (const { key, cooldown, name, level, hovered } of skills) {
      visibleText.push(key, ...(cooldown ? [cooldown] : []), ...(hovered ? [nameplate({ name, level })] : []));
    }
    if (boss) visibleText.push(String(boss.name).toUpperCase());
    if (this.combo) visibleText.push(this.combo.text);
    if (toast) visibleText.push(toast.text);
    if (doorHint) visibleText.push(doorHint.text);
    if (deathCard) visibleText.push('YOU DIED', `SLAIN ${deathCard.slain}`);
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
      skills: skills.map(({ slot, id, key, name, level, cooldown, dim, hovered, flash }) => ({
        slot, id, key, name, level, cooldown, dim, hovered, flash,
      })),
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
  }
}
