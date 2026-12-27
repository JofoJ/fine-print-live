// The skill bar along the bottom of the HUD: the icons, their keys and cooldowns, the
// flash when Hastened takes time off them, and the name of the skill under the mouse. To
// its right, small and under the key that swaps them, are the four of the other bar.

import { canPay, costOf } from '../../game/costs.js';
import { PERKS } from '../../game/content/index.js';
import { countersignFor } from '../../game/countersign.js';
import { shortNameFor } from '../../input/keys.js';
import { soloPace } from '../../game/oddPerks.js';
import { skillById } from '../../game/skills.js';
import { classColor } from '../classColors.js';
import { comfort } from '../comfort.js';
import { drawMark, markOf } from '../contractMarks.js';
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

/** What a perk does to how fast a skill comes back, by which way it goes. */
const PACE_COLORS = Object.freeze({ slower: '#ffb347', faster: '#a6dc7c' });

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

/** What a perk does to how fast a skill comes back: { text, perk, color }, or null if none does anything. */
function paceSign(me, skillId) {
  const pace = me ? soloPace(me, skillId) : 1;
  if (pace === 1) return null;
  const perk = PERKS[me.sheet.subscriberPerks.find((id) => PERKS[id].solo)];
  return {
    text: pace < 1 ? `1/${Math.round(1 / pace)}` : `X${pace}`,
    perk: perk.name.toUpperCase(),
    color: PACE_COLORS[pace < 1 ? 'slower' : 'faster'],
  };
}

/**
 * The skill bar, one entry per slot. `cooldown` is the text on the icon and `cooling`
 * the share of the cooldown left; `dim` marks a skill the contestant cannot pay for.
 * `signs` is the colour it would be Countersigned in if it were pressed now, or null, and `mark`
 * the shape that says by which contract.
 * `flash` is the seconds left of the bar's flash, which the filled slots show. `pace` is what a
 * perk does to how fast it comes back, or null.
 */
function skillEntries(state, flash, me) {
  const entry = localEntry(state);
  if (!entry) return [];
  return entry.loadout.map((id, slot) => {
    const skill = id === null ? null : skillById(id);
    const key = shortNameFor(`skill${slot + 1}`);
    if (!skill) {
      return { slot, id: null, key, name: null, level: null, cooldown: null, cooling: 0, dim: true, signs: null, mark: null, flash: 0, cost: null, pace: null };
    }
    const left = entry.cooldowns[id] ?? 0;
    const signer = me && left <= 0 ? countersignFor(me, skill) : null;
    return {
      slot,
      id,
      key,
      name: skill.name.toUpperCase(),
      level: entry.skillLevels[id],
      cooldown: cooldownText(left),
      cooling: left / skill.cooldown,
      dim: me ? !canPay(skill, me) : false,
      signs: classColor(signer),
      mark: signer ? markOf(me.sheet, signer) : null,
      flash,
      cost: me && skill.cost > 0 ? { pays: skill.pays, text: String(costOf(skill, me.body)) } : null,
      pace: paceSign(me, id),
    };
  });
}

const swapKeyWidth = (scale) => pixelTextWidth(shortNameFor('swap'), scale) + scale * 2;

/**
 * Where `count` square slots sit along the bottom of the screen. `cell` is the size of
 * one icon pixel: as large as the HUD's scale allows, and smaller in a narrow window. There the
 * other bar, if there is one, is made room for as well.
 */
function skillBarSlots(count, { width, height, scale, margin }, { withSpare = false } = {}) {
  const frame = scale;
  const gap = 2 * scale;
  const sizeAt = (cell) => ICON_SIZE * cell + frame * 2;
  const widthAt = (cell) => count * sizeAt(cell) + (count - 1) * gap;
  let cell = scale + 1;
  const besideAt = (cell) => (withSpare ? 3 * scale + swapKeyWidth(scale) + ICON_SIZE * cell + scale * 2 : 0);
  while (cell > 1 && widthAt(cell) + besideAt(cell) > width - margin * 2) cell -= 1;
  const size = sizeAt(cell);
  const left = Math.round(Math.min((width - widthAt(cell)) / 2, width - margin - besideAt(cell) - widthAt(cell)));
  const y = height - margin - size;
  return {
    cell,
    frame,
    slots: Array.from({ length: count }, (_, i) => ({ x: left + i * (size + gap), y, size })),
  };
}

/**
 * Where the four of the other bar sit: two by two, as tall as the bar at hand, right of it, with
 * the key that swaps them in a strip of its own before them.
 */
function spareSlots({ cell, slots }, { scale }) {
  const last = slots.at(-1);
  const small = cell / 2;
  const frame = scale / 2;
  const size = ICON_SIZE * small + frame * 2;
  const keyWidth = swapKeyWidth(scale);
  const x = last.x + last.size + 3 * scale;
  const left = x + keyWidth;
  return {
    cell: small,
    frame,
    key: { x, y: last.y, width: keyWidth, height: last.size },
    slots: Array.from({ length: 4 }, (_, i) => ({ x: left + (i % 2) * size, y: last.y + Math.floor(i / 2) * size, size })),
  };
}

/** What a slot is called under the mouse: its skill, and the level from 2 on. */
export function nameplate({ name, level }) {
  return level > 1 ? `${name} \u00b7 ${level}` : name;
}

/** The perk that changes how fast the skill under the mouse comes back, and by how much, or null. */
export function paceLine({ pace }) {
  return pace ? `${pace.perk}: ${pace.text} SPEED` : null;
}

export class SkillBar {
  /** `pointer()` returns where the mouse is, in pixels from the canvas's top left corner, or null. */
  constructor({ game, pointer }) {
    this.game = game;
    this.pointer = pointer;
    this.flashUntil = 0; // when the bar stops flashing
    this.refusal = null; // { slot, text, since }: the last skill that could not be used
  }

  clear() {
    this.flashUntil = 0;
    this.refusal = null;
  }

  /** The other four are at hand now: what was said of the first four is over. */
  swapped() {
    this.refusal = null;
    this.flash();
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
    const entries = skillEntries(state, flash, me);
    const { cell, frame, slots } = skillBarSlots(entries.length, layout, { withSpare: Boolean(localEntry(state)?.spare?.some(Boolean)) });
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

  /** The other bar, or null while there is nothing on it: { cell, frame, key, slots }. */
  spare(state, layout) {
    const entry = localEntry(state);
    if (!entry?.spare?.some(Boolean)) return null;
    const me = this.game.local?.() ?? null;
    const { cell, slots: atHand } = this.slots(state, layout);
    const { slots, ...rest } = spareSlots({ cell, slots: atHand }, layout);
    const entries = skillEntries({ ...state, contestants: [{ ...entry, loadout: entry.spare }], localId: entry.id }, 0, me);
    const at = this.pointer();
    return {
      ...rest,
      slots: entries.map((each, i) => {
        const place = slots[i];
        const hovered = Boolean(at) && each.name !== null && at.x >= place.x && at.x < place.x + place.size
          && at.y >= place.y && at.y < place.y + place.size;
        return { ...each, ...place, hovered };
      }),
    };
  }

  #drawSpare(ctx, state, layout) {
    const spare = this.spare(state, layout);
    if (!spare) return null;
    const { cell, frame, key, slots } = spare;
    const { scale } = layout;
    ctx.fillStyle = 'rgba(8,10,16,0.8)';
    ctx.fillRect(key.x, key.y, key.width, key.height);
    drawPixelText(ctx, shortNameFor('swap'), key.x + scale, Math.round(key.y + (key.height - pixelTextHeight(scale)) / 2), {
      scale, color: '#ffe0a8', shadow: null,
    });
    for (const { x, y, size, id, cooling, dim, hovered, signs, mark } of slots) {
      ctx.fillStyle = signs ?? SLOT_FRAME[hovered ? 'hovered' : dim ? 'dim' : cooling > 0 ? 'cooling' : 'ready'];
      ctx.fillRect(x, y, size, size);
      if (!drawSkillIcon(ctx, id, x + frame, y + frame, cell, { grey: dim, cooling })) {
        ctx.fillStyle = '#0c0e14';
        ctx.fillRect(x + frame, y + frame, size - frame * 2, size - frame * 2);
      }
      if (mark) drawMark(ctx, mark, x + size / 2, y + size / 2, Math.max(1, Math.floor(cell)), signs);
    }
    return slots.find(({ hovered }) => hovered) ?? null;
  }

  /** Both bars, and the name of the skill under the mouse; returns their top edge. */
  draw(ctx, state, layout) {
    const { width, height, scale, margin } = layout;
    const { cell, frame, slots } = this.slots(state, layout);
    const textScale = Math.min(scale, cell);
    const pointedAt = this.#drawSpare(ctx, state, layout);
    let top = height - margin;
    for (const { x: restX, y, size, id, key, cooldown, cooling, dim, hovered, signs, mark, flash, cost, pace, refusal } of slots) {
      top = Math.min(top, y);
      const shaking = refusal && refusal.age < SHAKE_SECONDS;
      const x = restX + (shaking ? Math.round(Math.sin(refusal.age * 70) * 3 * scale * (1 - refusal.age / SHAKE_SECONDS)) : 0);
      if (signs) { // A second frame round the first, so that it is seen without looking.
        ctx.fillStyle = signs;
        ctx.fillRect(x - scale, y - scale, size + scale * 2, size + scale * 2);
      }
      ctx.fillStyle = refusal ? '#ff6a52' : signs ?? SLOT_FRAME[hovered ? 'hovered' : dim ? 'dim' : cooling > 0 ? 'cooling' : 'ready'];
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
      // In the corner: what it costs, or while it is cooling what a perk does to its pace.
      const corner = cooldown ? pace : cost && { text: cost.text, color: dim ? '#ff8a72' : COST_COLORS[cost.pays] ?? '#ffe0a8' };
      if (corner) {
        const cornerW = pixelTextWidth(corner.text, textScale) + textScale * 2;
        const cornerH = pixelTextHeight(textScale) + textScale * 2;
        ctx.fillStyle = 'rgba(8,10,16,0.8)';
        ctx.fillRect(x + size - frame - cornerW, y + size - frame - cornerH, cornerW, cornerH);
        drawPixelText(ctx, corner.text, x + size - frame - textScale, y + size - frame - cornerH + textScale, {
          scale: textScale, align: 'right', color: corner.color, shadow: null,
        });
      }
      // Over the icon and under the seconds left, which still have to be read.
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,244,214,${(0.75 * comfort.flash * flash / FLASH_SECONDS).toFixed(3)})`;
        ctx.fillRect(x, y, size, size);
      }
      if (mark) drawMark(ctx, mark, x + size / 2, y + scale, scale, signs);
      if (cooldown) {
        drawPixelText(ctx, cooldown, x + size / 2, y + (size - pixelTextHeight(textScale)) / 2, {
          scale: textScale, align: 'center', color: '#fff4d6', shadow: 'rgba(0,0,0,0.9)',
        });
      }
    }
    // Why a skill did not go off matters more than what one is called.
    const named = slots.find(({ refusal }) => refusal) ?? slots.find(({ hovered }) => hovered) ?? pointedAt;
    if (named) {
      const pad = 3 * scale;
      const lines = named.refusal
        ? [{ text: named.refusal.text, color: '#ff9a7a' }]
        : [{ text: nameplate(named), color: '#ffe0a8' }, ...(named.pace ? [{ text: paceLine(named), color: named.pace.color }] : [])];
      const lineH = pixelTextHeight(scale) + pad;
      const panelW = Math.max(...lines.map(({ text }) => pixelTextWidth(text, scale))) + pad * 2;
      const panelH = lines.length * lineH + pad;
      // Over its slot, and never off the side of the screen.
      const panelX = Math.max(margin, Math.min(width - margin - panelW, Math.round(named.x + named.size / 2 - panelW / 2)));
      top = named.y - 2 * scale - panelH;
      ctx.fillStyle = 'rgba(8,10,16,0.86)';
      ctx.fillRect(panelX, top, panelW, panelH);
      lines.forEach(({ text, color }, i) => drawPixelText(ctx, text, panelX + pad, top + pad + i * lineH, { scale, color }));
    }
    return top;
  }
}
