// The skill bar along the bottom of the HUD: the icons, their keys and cooldowns, the
// flash when Hastened takes time off them, and the name of the skill under the mouse.

import { skillById } from '../../game/skills.js';
import { drawPixelText, pixelTextHeight, pixelTextWidth } from '../pixelFont.js';
import { ICON_SIZE, drawSkillIcon } from '../skillIcons.js';
import { localEntry } from './local.js';

export const FLASH_SECONDS = 0.4; // when Hastened takes time off its cooldowns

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
export function nameplate({ name, level }) {
  return level > 1 ? `${name} \u00b7 ${level}` : name;
}

export class SkillBar {
  /** `pointer()` returns where the mouse is, in pixels from the canvas's top left corner, or null. */
  constructor({ game, pointer }) {
    this.game = game;
    this.pointer = pointer;
    this.flashUntil = 0; // when the bar stops flashing
  }

  clear() {
    this.flashUntil = 0;
  }

  flash() {
    this.flashUntil = this.game.time + FLASH_SECONDS;
  }

  /** Each slot of the skill bar: what is in it, where it is, and whether the mouse is on it. */
  slots(state, layout) {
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
  draw(ctx, state, layout) {
    const { width, height, scale, margin } = layout;
    const { cell, frame, slots } = this.slots(state, layout);
    const textScale = Math.min(scale, cell);
    let top = height - margin;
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
        ctx.fillStyle = `rgba(255,244,214,${(0.75 * flash / FLASH_SECONDS).toFixed(3)})`;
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
      top = named.y - 2 * scale - panelH;
      ctx.fillStyle = 'rgba(8,10,16,0.86)';
      ctx.fillRect(panelX, top, panelW, panelH);
      drawPixelText(ctx, text, panelX + pad, top + pad, { scale, color: '#ffe0a8' });
    }
    return top;
  }
}
