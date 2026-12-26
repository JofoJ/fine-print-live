// What a room of The Season pays, as a picture: on the sign of its door, and over the desk in it.

import * as THREE from 'three';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { drawCrest, drawParcel } from './crests.js';
import { drawItemIcon } from './itemIcons.js';
import { drawSkillIcon } from './skillIcons.js';

const PIXELS = 64;

function spriteOf(paint, size) {
  const canvas = document.createElement('canvas');
  canvas.width = PIXELS;
  canvas.height = PIXELS;
  paint(canvas.getContext('2d'), PIXELS / 16);
  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = THREE.NearestFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, toneMapped: false }));
  sprite.scale.setScalar(size);
  return sprite;
}

/** An arrow up, for an Upgrade. */
function paintUpgrade(ctx, cell) {
  ctx.fillStyle = '#12304e';
  ctx.fillRect(0, 0, 16 * cell, 16 * cell);
  ctx.fillStyle = '#74b6ff';
  for (const top of [2, 8]) for (let i = 0; i < 6; i += 1) ctx.fillRect((7 - i) * cell, (top + i) * cell, (i < 3 ? 2 + 2 * i : 3) * cell, cell);
  for (const top of [2, 8]) for (let i = 3; i < 6; i += 1) ctx.fillRect((6 + i) * cell, (top + i) * cell, 3 * cell, cell);
}

const PAINT = Object.freeze({
  addendum: (ctx, cell, { sponsor }) => drawCrest(ctx, SPONSORS[sponsor], cell),
  gold: (ctx, cell) => drawCrest(ctx, { crest: 'coin', colors: { main: '#ffc23a', trim: '#fff0b8' } }, cell),
  first_aid: (ctx, cell) => drawItemIcon(ctx, 'healing_potion', 0, 0, cell),
  coaching: (ctx, cell, { skillId = 'walk_it_off' }) => drawSkillIcon(ctx, skillId, 0, 0, cell),
  parcel: (ctx, cell) => drawParcel(ctx, 'standard', cell),
  upgrade: paintUpgrade,
});

/** Paints 16 cells each way with what a room pays, where the origin is. False for what has no picture. */
export function drawReward(ctx, reward, cell) {
  PAINT[reward.kind]?.(ctx, cell, reward);
  return Object.hasOwn(PAINT, reward.kind);
}

/** The same, as a flat thing in the world that always faces the camera, `size` metres each way. */
export const rewardSprite = (reward, size) => spriteOf((ctx, cell) => drawReward(ctx, reward, cell), size);
