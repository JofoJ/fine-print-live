// How long until the Cook looks in, on a floor that she looks into: a plate at the top of the screen that fills from
// both ends as she comes, and is full as the door opens. Under it, in a word, how whoever is watching stands: under
// something, or in the open. It reads `game.cook` and changes nothing.

import { STEPS, STEPS_FOR, comingIn, isCovered, stepsBy } from '../../game/cook.js';
import { drawPixelText, pixelTextHeight, pixelTextWidth } from '../pixelFont.js';

const CALM = Object.freeze({ plate: '#7a5a34', fill: '#e8b85c', text: '#ffe0a8' });
const LAST = Object.freeze({ plate: '#fff0b8', fill: '#ffd24a', text: '#fff6da' });
const HID = '#8fe8ff';
const OPEN = '#ffb066';
const WIDTH = 116; // dots of the pixel font

/**
 * What she is about to do to whoever is watching, or has just done: { left, step, isLast, isHid, isOpen }, or null. `fightOf(body)`
 * gives the room that somebody is fighting in, if any.
 */
export function cookSight({ cook, gameState }, me, fightOf) {
  if (!cook || !me || me.body.dead || gameState === 'deathCard') return null;
  const roomId = cook.open?.roomId ?? cook.fight?.roomId;
  if (roomId === undefined || (roomId !== null && fightOf(me.body)?.id !== roomId)) return null;
  const { x, z } = me.body;
  if (cook.open) return { left: 0, step: STEPS.length, isLast: true, isHid: isCovered(cook, roomId, x, z), isOpen: true };
  const left = comingIn(cook, roomId);
  return left === null ? null : { left, step: stepsBy(left), isLast: left <= 1, isHid: isCovered(cook, roomId, x, z), isOpen: false };
}

/** The two lines of it. */
export function cookText(sight) {
  if (!sight) return null;
  const { left, isHid, isOpen } = sight;
  if (isOpen) return ['THE COOK LOOKS IN', isHid ? 'NOT SEEN' : 'BACK ON THE BOARD'];
  return [`THE COOK IN ${Math.max(1, Math.ceil(left - 1e-6))}`, isHid ? 'UNDER COVER' : 'IN THE OPEN'];
}

/** Draw it with the middle of its top here. Returns the bottom of it. */
export function drawCookMark(ctx, sight, { x, top, scale, most }) {
  const [says, stands] = cookText(sight);
  const colors = sight.isLast ? LAST : CALM;
  const wide = Math.min(most, Math.max(WIDTH * scale, pixelTextWidth('BACK ON THE BOARD', scale) + 12 * scale));
  const left = Math.round(x - wide / 2);
  const line = pixelTextHeight(scale);
  const bar = 4 * scale;
  const tall = line * 2 + bar + 8 * scale;
  ctx.fillStyle = 'rgba(8,10,16,0.78)';
  ctx.fillRect(left, top, wide, tall);
  ctx.fillStyle = colors.plate;
  const rim = Math.max(1, Math.round(scale / 2)) * (sight.isLast ? 2 : 1);
  ctx.fillRect(left, top, wide, rim);
  ctx.fillRect(left, top + tall - rim, wide, rim);
  drawPixelText(ctx, says, Math.round(x), top + 2 * scale, { scale, align: 'center', color: colors.text });
  const [barLeft, barTop, barWide] = [left + 3 * scale, top + line + 4 * scale, wide - 6 * scale];
  ctx.fillStyle = '#2a2018';
  ctx.fillRect(barLeft, barTop, barWide, bar);
  const full = Math.round((barWide / 2) * (1 - Math.max(0, sight.left) / STEPS_FOR));
  ctx.fillStyle = colors.fill;
  ctx.fillRect(barLeft, barTop, full, bar);
  ctx.fillRect(barLeft + barWide - full, barTop, full, bar);
  drawPixelText(ctx, stands, Math.round(x), barTop + bar + 2 * scale, { scale, align: 'center', color: sight.isHid ? HID : OPEN });
  return top + tall;
}
