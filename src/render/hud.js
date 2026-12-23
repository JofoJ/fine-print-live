// Native-resolution HUD overlay: pixel-font stats, hearts, boss bar, toasts,
// title card, death card, results card, and the corner sound hint. No WebGL text is used.

import {
  drawPixelText,
  pixelTextHeight,
  pixelTextWidth,
} from './pixelFont.js';

export const HUD_CONFIG = Object.freeze({
  titleSeconds: 2,
  toastSeconds: 2.6,
  heartsMax: 10,
});

const HEART_ROWS = Object.freeze([
  '0110110',
  '1111111',
  '1111111',
  '0111110',
  '0011100',
  '0001000',
]);

function drawHeart(ctx, x, y, scale, filled) {
  ctx.fillStyle = filled ? '#d94b3a' : '#3a2328';
  for (let row = 0; row < HEART_ROWS.length; row += 1) {
    const bits = HEART_ROWS[row];
    for (let col = 0; col < bits.length; col += 1) {
      if (bits[col] !== '1') continue;
      ctx.fillRect(x + col * scale, y + row * scale, scale, scale);
    }
  }
  if (filled) {
    ctx.fillStyle = '#ff8a6a';
    ctx.fillRect(x + scale, y + scale, scale, scale);
  } else {
    ctx.fillStyle = '#1c1216';
    ctx.fillRect(x + scale, y + scale, scale, scale);
  }
}

/** Health of the contestant this screen belongs to. */
function localHealth(state) {
  return state.contestants.find(({ id }) => id === state.localId) ?? { hp: 0, maxHp: 0 };
}

/** What the results card says, top to bottom. */
function resultsLines(state) {
  return [
    'FLOOR CLEARED',
    `GOLD ${state.gold}`,
    `SLAIN ${state.slain}`,
    'FLOOR 2 IS UNDER CONSTRUCTION.',
    'PRESS E TO RUN IT AGAIN',
  ];
}

export class Hud {
  constructor({ canvas, game } = {}) {
    if (!canvas) throw new Error('Hud requires a canvas');
    if (!game) throw new Error('Hud requires a game');
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.toast = null;
    this.toastQueue = [];
    this.bossVisual = null;
    this.lastBossTime = 0;
    this.soundHint = typeof document !== 'undefined'
      ? document.getElementById('sound-hint')
      : null;
    this.listeners = [];
    this.lastLayout = { width: 0, height: 0, scale: 2, titleScale: 4 };
    this.#subscribe();
  }

  #on(type, handler) {
    this.game.events?.on(type, handler);
    this.listeners.push([type, handler]);
  }

  #subscribe() {
    this.#on('keyCollected', () => this.pushToast('KEY FOUND'));
    this.#on('doorUnlocked', () => this.pushToast('DOOR UNLOCKED'));
    this.#on('runStarted', () => {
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
      titleScale,
      deathScale,
      lineHeight,
      margin,
      heartScale: scale,
      heartGap: scale + 1,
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
    ctx.fillStyle = 'rgba(15,13,18,0.92)';
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = 'rgba(214,160,96,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(panelX + 1, panelY + 1, panelW - 2, panelH - 2);
    ctx.restore();
    return panelY;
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
    const { hp, maxHp } = localHealth(state);
    const scale = layout.scale;
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;

    // ---- Low-health pulse (soft red edge vignette) -------------------------
    const lowHealthActive = state.gameState === 'playing'
      && hp > 0
      && hp <= Math.max(1, maxHp * 0.25);
    if (lowHealthActive) {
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

    // ---- Hearts (top-left) -------------------------------------------------
    const hearts = Math.min(HUD_CONFIG.heartsMax, Math.max(0, maxHp));
    const heartW = 7 * layout.heartScale;
    const heartH = 6 * layout.heartScale;
    const heartPad = 8;
    const heartsWidth = hearts > 0
      ? hearts * heartW + Math.max(0, hearts - 1) * layout.heartGap
      : 0;
    ctx.fillStyle = 'rgba(8,10,16,0.52)';
    ctx.fillRect(layout.margin - heartPad, layout.margin - heartPad, heartsWidth + heartPad * 2, heartH + heartPad * 2);
    for (let i = 0; i < hearts; i += 1) {
      drawHeart(
        ctx,
        layout.margin + i * (heartW + layout.heartGap),
        layout.margin,
        layout.heartScale,
        i < hp,
      );
    }

    // ---- Gold / slain (top-right) ------------------------------------------
    const stats = [
      `GOLD ${state.gold}`,
      `SLAIN ${state.slain}`,
    ];
    const statsWidth = Math.max(...stats.map((line) => pixelTextWidth(line, scale)));
    const statsX = width - layout.margin;
    const statsHeight = stats.length * layout.lineHeight - 2 * scale;
    ctx.fillStyle = 'rgba(8,10,16,0.52)';
    ctx.fillRect(
      statsX - statsWidth - heartPad,
      layout.margin - heartPad,
      statsWidth + heartPad * 2,
      statsHeight + heartPad * 2,
    );
    for (let i = 0; i < stats.length; i += 1) {
      drawPixelText(ctx, stats[i], statsX, layout.margin + i * layout.lineHeight, {
        scale,
        align: 'right',
        color: i === 0 ? '#f2cf7a' : '#e8e2d4',
      });
    }

    // ---- Boss bar (top-center, animated entrance/exit) --------------------
    const nowSeconds = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    const frameDt = Math.min(0.1, Math.max(0, nowSeconds - (this.lastBossTime || nowSeconds)));
    this.lastBossTime = nowSeconds;
    const liveBoss = state.boss && state.gameState === 'playing' ? state.boss : null;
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
      ctx.fillStyle = 'rgba(8,10,16,0.72)';
      ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
      ctx.fillStyle = '#2a1a1c';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = boss.enraged ? '#ff7a2a' : '#c64b2e';
      ctx.fillRect(barX, barY, Math.round(barW * fraction), barH);
      ctx.fillStyle = 'rgba(255,230,190,0.35)';
      ctx.fillRect(barX, barY, Math.round(barW * fraction), Math.max(1, Math.floor(barH / 3)));
      ctx.restore();
    }

    // ---- Toast (bottom-center) --------------------------------------------
    if (this.toast) {
      const remaining = Math.max(0, this.toast.until - this.game.time);
      const elapsed = Math.max(0, this.game.time - this.toast.started);
      const alpha = Math.min(1, remaining / 0.35, elapsed / 0.12 + 0.2);
      const toastScale = Math.max(2, scale);
      const textW = pixelTextWidth(this.toast.text, toastScale);
      const toastY = height - layout.margin - pixelTextHeight(toastScale) - 26;
      const padX = 12;
      const padY = 8;
      ctx.save();
      ctx.globalAlpha = 0.7 * alpha;
      ctx.fillStyle = '#080a10';
      ctx.fillRect(
        Math.round(width / 2 - textW / 2 - padX),
        toastY - padY,
        textW + padX * 2,
        pixelTextHeight(toastScale) + padY * 2,
      );
      ctx.restore();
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
      const titleY = Math.max(44, Math.round(height * 0.22));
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
      drawPixelText(ctx, 'YOU DIED', Math.round(width / 2), panelY + 28, {
        scale: dScale,
        align: 'center',
        color: '#f0d6b4',
        alpha: cardAlpha,
      });
      drawPixelText(ctx, `SLAIN ${card.slain}`, Math.round(width / 2), panelY + 122, {
        scale,
        align: 'center',
        color: '#e8e2d4',
        alpha: cardAlpha,
      });
    }

    // ---- Results card ------------------------------------------------------
    if (state.gameState === 'results') {
      const [title, ...lines] = resultsLines(state);
      const dScale = layout.deathScale;
      const widest = Math.max(pixelTextWidth(title, dScale), ...lines.map((line) => pixelTextWidth(line, scale)));
      const lineStep = pixelTextHeight(scale) + 14;
      const linesTop = 28 + pixelTextHeight(dScale) + 28;
      const panelW = Math.min(Math.max(460, widest + 56), width - 48);
      const panelY = this.#drawCardPanel(width, height, panelW, linesTop + lines.length * lineStep + 14);
      const centerX = Math.round(width / 2);
      drawPixelText(ctx, title, centerX, panelY + 28, { scale: dScale, align: 'center', color: '#f0d6b4' });
      lines.forEach((line, i) => {
        drawPixelText(ctx, line, centerX, panelY + linesTop + i * lineStep, { scale, align: 'center', color: '#e8e2d4' });
      });
    }
  }

  getInfo() {
    this.#sync();
    const state = this.game.state();
    const { hp, maxHp } = localHealth(state);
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
    const lowHealthActive = state.gameState === 'playing'
      && hp > 0
      && hp <= Math.max(1, maxHp * 0.25);
    const deathCard = state.gameState === 'deathCard' && state.deathCard
      ? {
        slain: state.deathCard.slain,
        timeLeft: Number(state.deathCard.timeLeft.toFixed(3)),
      }
      : null;
    const boss = state.boss && state.gameState === 'playing'
      ? {
        name: state.boss.name,
        hp: state.boss.hp,
        maxHp: state.boss.maxHp,
        enraged: Boolean(state.boss.enraged),
        phase: state.boss.phase,
      }
      : null;
    const soundHintVisible = Boolean(this.soundHint) && !this.game.audioEnabled;
    const visibleText = [];
    if (titleVisible) visibleText.push('FINE PRINT: LIVE');
    visibleText.push(...stats);
    if (boss) visibleText.push(String(boss.name).toUpperCase());
    if (toast) visibleText.push(toast.text);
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
      hearts: {
        hp,
        maxHp,
        shown: Math.min(HUD_CONFIG.heartsMax, Math.max(0, maxHp)),
      },
      stats,
      gold: state.gold,
      slain: state.slain,
      titleVisible,
      titleTimeLeft: Number(Math.max(0, titleRemaining).toFixed(3)),
      boss,
      toast,
      toastQueue: [...this.toastQueue],
      lowHealth: {
        active: lowHealthActive,
        hp,
        maxHp,
      },
      deathCard,
      soundHintVisible,
      visibleText,
      allowedTextOnly: true,
    };
  }

  dispose() {
    for (const [type, handler] of this.listeners) this.game.events?.off(type, handler);
    this.listeners = [];
  }
}
