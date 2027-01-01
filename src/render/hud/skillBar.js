// The skill bar along the bottom of the HUD: the icons, a key cap under each, cooldowns, the
// flash when Hastened takes time off them, and the name of the skill under the mouse.

import { canPay, costOf } from '../../game/costs.js';
import { skillById } from '../../game/skills.js';
import { drawPixelText, pixelTextHeight, pixelTextWidth } from '../pixelFont.js';
import { ICON_SIZE, drawSkillIcon } from '../skillIcons.js';
import { localEntry } from './local.js';

export const FLASH_SECONDS = 0.4; // when Hastened takes time off its cooldowns
const REFUSAL_SECONDS = 0.7;
const SHAKE_SECONDS = 0.28;
/** What a slot says when its skill cannot be used. Busy hands say nothing: the next press will do. */
const REFUSALS = Object.freeze({
  empty: 'EMPTY', cooldown: 'NOT YET', not_live: 'NOT LIVE', nobody: 'NO TARGET', cost: 'NO',
});
const BARS = Object.freeze({ mp: 'MANA', stamina: 'STAMINA' });
const COST_COLORS = Object.freeze({ mp: '#8fb4ff', stamina: '#a6dc7c', hp: '#ff8a72', gold: '#f2cf7a' });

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
function skillEntries(state, flash, me, keys) {
  const entry = localEntry(state);
  if (!entry) return [];
  return entry.loadout.map((id, slot) => {
    const skill = id === null ? null : skillById(id);
    const key = keys[slot];
    if (!skill) {
      return { slot, id: null, key, name: null, level: null, cooldown: null, cooling: 0, dim: true, flash: 0, cost: null };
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
      dim: me ? !canPay(skill, me) : false,
      flash,
      cost: me && skill.cost > 0 ? { pays: skill.pays, text: String(costOf(skill, me.body)) } : null,
    };
  });
}

const capHeight = (textScale) => pixelTextHeight(textScale) + textScale * 4;

/**
 * Where `count` square slots sit along the bottom of the screen. `cell` is the size of
 * one icon pixel: as large as the HUD's scale allows, and smaller in a narrow window.
 */
function skillBarSlots(count, { width, height, scale, margin }) {
  const frame = scale;
  const foot = 5 * scale; // from the bottom of the screen to the key caps
  const gap = 2 * scale;
  const sizeAt = (cell) => ICON_SIZE * cell + frame * 2;
  const widthAt = (cell) => count * sizeAt(cell) + (count - 1) * gap;
  let cell = scale + 1;
  while (cell > 1 && widthAt(cell) > width - margin * 2) cell -= 1;
  const size = sizeAt(cell);
  const left = Math.round((width - widthAt(cell)) / 2);
  const cap = capHeight(Math.min(scale, cell));
  const y = height - foot - Math.ceil(cap / 2) - size; // a key cap sits half on its slot
  return {
    cell,
    frame,
    slots: Array.from({ length: count }, (_, i) => ({ x: left + i * (size + gap), y, size })),
  };
}

/** The key of a slot as a cap with its top lit, its middle at `middle` and its top at `top`. */
function drawKeyCap(ctx, key, middle, top, { scale, dim }) {
  const textW = pixelTextWidth(key, scale);
  const width = Math.max(textW + scale * 6, 11 * scale);
  const height = capHeight(scale);
  const left = Math.round(middle - width / 2);
  for (const [color, by, h] of [['#0a090d', 0, height], [dim ? '#4a4640' : '#d6a060', scale, height - scale * 2], ['#2a2119', scale, height - scale * 3]]) {
    ctx.fillStyle = color;
    ctx.fillRect(left + by, top + by, width - by * 2, h);
  }
  drawPixelText(ctx, key, Math.round(middle - textW / 2), top + scale + Math.floor(scale / 2), {
    scale, color: dim ? '#8a847c' : '#ffe0a8', shadow: null,
  });
}

/** What a slot is called under the mouse: its skill, and the level from 2 on. */
export function nameplate({ name, level }) {
  return level > 1 ? `${name} \u00b7 ${level}` : name;
}

export class SkillBar {
  /** `pointer()` returns where the mouse is, in pixels from the canvas's top left corner, or null. `keys()` names the keys of the four slots. */
  constructor({ game, pointer, keys = () => ['1', '2', '3', '4'] }) {
    this.keys = keys;
    this.game = game;
    this.pointer = pointer;
    this.flashUntil = 0; // when the bar stops flashing
    this.refusal = null; // { slot, text, since }: the last skill that could not be used
  }

  clear() {
    this.flashUntil = 0;
    this.refusal = null;
  }

  /** A skill was asked for and could not be used: its slot shakes and says why. */
  refuse({ slot, reason, skillId }) {
    const word = REFUSALS[reason];
    if (!word || !Number.isInteger(slot)) return;
    const bar = reason === 'cost' ? BARS[skillById(skillId)?.pays] : null;
    if (reason === 'cost' && !bar) return;
    this.refusal = { slot, text: bar ? `${word} ${bar}` : word, since: this.game.time };
  }

  /** A hit stopped a skill before it went off. */
  breakOff({ skillId }) {
    const slot = this.game.local().sheet.loadout.indexOf(skillId);
    if (slot >= 0) this.refusal = { slot, text: 'BROKEN OFF', since: this.game.time };
  }

  #refusalFor(slot) {
    if (!this.refusal || this.refusal.slot !== slot) return null;
    const age = this.game.time - this.refusal.since;
    if (age < 0 || age >= REFUSAL_SECONDS) return null;
    return { text: this.refusal.text, age };
  }

  flash() {
    this.flashUntil = this.game.time + FLASH_SECONDS;
  }

  /** Each slot of the skill bar: what is in it, where it is, and whether the mouse is on it. */
  slots(state, layout) {
    // Rounded, so that the last step of a flash is not left a hair above nothing.
    const flash = Number(Math.max(0, this.flashUntil - this.game.time).toFixed(3));
    const me = this.game.local?.() ?? null;
    const entries = skillEntries(state, flash, me, this.keys());
    const { cell, frame, slots } = skillBarSlots(entries.length, layout);
    const at = this.pointer();
    const under = at
      ? slots.findIndex(({ x, y, size }) => at.x >= x && at.x < x + size && at.y >= y && at.y < y + size)
      : -1;
    return {
      cell,
      frame,
      slots: entries.map((entry, i) => ({ ...entry, ...slots[i], hovered: i === under && entry.name !== null, refusal: this.#refusalFor(i) })),
    };
  }

  /** The skill bar, and the name of the skill under the mouse; returns its top edge. */
  draw(ctx, state, layout) {
    const { width, height, scale, margin } = layout;
    const { cell, frame, slots } = this.slots(state, layout);
    const textScale = Math.min(scale, cell);
    const ink = Math.max(1, scale - 1);
    let top = height - margin;
    for (const { x: restX, y, size, id, key, cooldown, cooling, dim, hovered, flash, cost, refusal } of slots) {
      top = Math.min(top, y);
      const shaking = refusal && refusal.age < SHAKE_SECONDS;
      const x = restX + (shaking ? Math.round(Math.sin(refusal.age * 70) * 3 * scale * (1 - refusal.age / SHAKE_SECONDS)) : 0);
      ctx.fillStyle = refusal ? '#ff6a52' : SLOT_FRAME[hovered ? 'hovered' : dim ? 'dim' : cooling > 0 ? 'cooling' : 'ready'];
      // An ink line round the frame, so that it stands off any floor.
      const frameColor = ctx.fillStyle;
      ctx.fillStyle = '#0a090d';
      ctx.fillRect(x - ink, y - ink, size + ink * 2, size + ink * 2);
      ctx.fillStyle = frameColor;
      ctx.fillRect(x, y, size, size);
      // An empty slot, or a skill nobody has drawn yet, is a dark square.
      if (!drawSkillIcon(ctx, id, x + frame, y + frame, cell, { grey: dim, cooling })) {
        ctx.fillStyle = '#0c0e14';
        ctx.fillRect(x + frame, y + frame, size - frame * 2, size - frame * 2);
      }
      if (cost && !cooldown) {
        const costW = pixelTextWidth(cost.text, textScale) + textScale * 2;
        const costH = pixelTextHeight(textScale) + textScale * 2;
        ctx.fillStyle = 'rgba(8,10,16,0.8)';
        ctx.fillRect(x + size - frame - costW, y + frame, costW, costH);
        drawPixelText(ctx, cost.text, x + size - frame - textScale, y + frame + textScale, {
          scale: textScale, align: 'right', color: dim ? '#ff8a72' : COST_COLORS[cost.pays] ?? '#ffe0a8', shadow: null,
        });
      }
      // Over the icon and under the seconds left, which still have to be read.
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,244,214,${(0.75 * flash / FLASH_SECONDS).toFixed(3)})`;
        ctx.fillRect(x, y, size, size);
      }
      if (cooldown) {
        drawPixelText(ctx, cooldown, x + size / 2, y + (size - pixelTextHeight(textScale)) / 2, {
          scale: textScale, align: 'center', color: '#fff4d6', shadow: 'rgba(0,0,0,0.9)',
        });
      }
      drawKeyCap(ctx, key, x + size / 2, y + size - Math.floor(capHeight(textScale) / 2), { scale: textScale, dim });
    }
    // Why a skill did not go off matters more than what one is called.
    const named = slots.find(({ refusal }) => refusal) ?? slots.find(({ hovered }) => hovered);
    if (named) {
      const pad = 3 * scale;
      const text = named.refusal?.text ?? nameplate(named);
      const panelW = pixelTextWidth(text, scale) + pad * 2;
      const panelH = pixelTextHeight(scale) + pad * 2;
      // Over its slot, and never off the side of the screen.
      const panelX = Math.max(margin, Math.min(width - margin - panelW, Math.round(named.x + named.size / 2 - panelW / 2)));
      top = named.y - 2 * scale - panelH;
      ctx.fillStyle = 'rgba(8,10,16,0.86)';
      ctx.fillRect(panelX, top, panelW, panelH);
      drawPixelText(ctx, text, panelX + pad, top + pad, { scale, color: named.refusal ? '#ff9a7a' : '#ffe0a8' });
    }
    return top;
  }
}
