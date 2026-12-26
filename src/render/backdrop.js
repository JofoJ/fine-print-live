// What is behind the end of the ground: mist, a few lines of hills, and on the furthest the keep,
// dark until the floor that lights it. A picture on the whole screen, behind everything, that
// slides a little as the camera moves, so that it is seen to be a long way off.

import * as THREE from 'three';
import { RNG } from '../core/rng.js';

const [WIDE, TALL] = [1024, 576];

/**
 * The hour it is, by a world's `mood`: the sky from the top down, how much of the stars shows, the
 * moon or the sun and the light round it, the hills from the furthest to the nearest, and the mist
 * the land ends in. `strung` is whether there are lights on wires, which the association does not allow.
 */
export const SKIES = Object.freeze({
  midnight: Object.freeze({
    sky: ['#0a1024', '#1d2a55', '#3b3f6e'], stars: 1, light: '#e9ecff', halo: '210, 222, 255', size: 21, up: 0.13,
    hills: [['#28315c', '#2b3562'], ['#18203f', '#26305a'], ['#1a2446', '#141d38']], mist: 0x141d38, fade: '20, 29, 56', keep: ['#0b0f20', '#1d2646'], strung: true,
  }),
  /** The same golden evening for a year. It was voted on. */
  evening: Object.freeze({
    sky: ['#4a3f7a', '#c46a6a', '#ffc47a'], stars: 0.12, light: '#fff0c4', halo: '255, 214, 150', size: 30, up: 0.24,
    hills: [['#a8627a', '#b06a78'], ['#6a4470', '#8a5474'], ['#4e3a62', '#3a2f54']], mist: 0x3a2f54, fade: '58, 47, 84', keep: ['#3a2548', '#5a3a5c'], strung: false,
  }),
  /** The grey before it is light, when the vans come. There is a morning behind the hills, and nobody has asked for it. */
  morning: Object.freeze({
    sky: ['#4a5a6a', '#8496a0', '#d2cdbf'], stars: 0.1, light: '#fdf6e4', halo: '226, 226, 214', size: 24, up: 0.06,
    hills: [['#7f929c', '#879aa2'], ['#5c707a', '#71858d'], ['#475a62', '#34444c']], mist: 0x34444c, fade: '52, 68, 76', keep: ['#2c3a44', '#4c5e68'], strung: false,
  }),
  /** Late in the summer and late in the day, and it goes on being so for as long as nobody has done anything about it. `later` is what it turns into. */
  afternoon: Object.freeze({
    sky: ['#4f86b4', '#a4c4c4', '#f6e0a6'], stars: 0, light: '#fffbe6', halo: '255, 240, 190', size: 27, up: 0.19,
    hills: [['#8ea894', '#a4b492'], ['#5f8468', '#7c9870'], ['#4a6a50', '#3c5442']], mist: 0x3c5442, fade: '60, 84, 66', keep: ['#4c5a5c', '#6c7a74'], strung: false, later: 'dusk',
  }),
  /** The end of it, when the lamps are worth having. */
  dusk: Object.freeze({
    sky: ['#2a2c5e', '#8c4a78', '#f8a25c'], stars: 0.45, light: '#ffe0a0', halo: '255, 170, 100', size: 30, up: 0.19,
    hills: [['#8a5074', '#945a74'], ['#4a3a66', '#6a4870'], ['#33305a', '#2a2a48']], mist: 0x2a2a48, fade: '42, 42, 72', keep: ['#2a2044', '#4a3458'], strung: false,
  }),
  /** Night again, and not a dark one: what has landed lights the mist from under, pink on the one hand and turquoise on the other. */
  landed: Object.freeze({
    sky: ['#141234', '#3a2a66', '#8a4a86'], stars: 0.8, light: '#fff0f4', halo: '255, 190, 224', size: 19, up: 0.12,
    hills: [['#4a3474', '#5a4082'], ['#24244e', '#3a3468'], ['#1c2a4a', '#182440']], mist: 0x1c2848, fade: '28, 40, 72', keep: ['#120f28', '#3a2c4e'], strung: true,
  }),
});

function hills(ctx, rng, { y, rise, color, foot }) {
  const waves = Array.from({ length: 4 }, (_, i) => ({ long: rng.float(120, 420) / (i + 1), high: rise / (i + 1.4), from: rng.float(0, 7) }));
  const top = (x) => y - waves.reduce((sum, { long, high, from }) => sum + Math.sin(x / long + from) * high, 0);
  const fill = ctx.createLinearGradient(0, y - rise, 0, TALL);
  fill.addColorStop(0, color);
  fill.addColorStop(1, foot);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, TALL);
  for (let x = 0; x <= WIDE; x += 4) ctx.lineTo(x, top(x));
  ctx.lineTo(WIDE, TALL);
  ctx.fill();
  return top;
}

/** The keep on its rock, `x` across and with its foot at `y`. */
function drawKeep(ctx, x, y, isLit, [stone, dark]) {
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.moveTo(x - 150, y + 60);
  ctx.quadraticCurveTo(x - 70, y - 20, x - 50, y);
  ctx.lineTo(x + 56, y);
  ctx.quadraticCurveTo(x + 80, y - 6, x + 170, y + 70);
  ctx.fill();
  const tower = (at, wide, high, roof) => {
    ctx.fillRect(x + at - wide / 2, y - high, wide, high + 8);
    for (let i = 0; i < 4 && !roof; i += 1) ctx.fillRect(x + at - wide / 2 - 2 + (i * (wide + 4)) / 3.5, y - high - 6, (wide + 4) / 7, 7);
    if (!roof) return;
    ctx.beginPath();
    ctx.moveTo(x + at - wide / 2 - 4, y - high);
    ctx.lineTo(x + at, y - high - roof);
    ctx.lineTo(x + at + wide / 2 + 4, y - high);
    ctx.fill();
  };
  ctx.fillRect(x - 48, y - 34, 100, 40);
  tower(-46, 18, 62, 30);
  tower(-16, 26, 96, 0);
  tower(14, 16, 128, 44);
  tower(44, 20, 70, 26);
  ctx.fillStyle = isLit ? '#ffb85a' : dark;
  for (const [at, up] of [[-46, 48], [-22, 78], [-12, 78], [14, 112], [14, 94], [44, 54], [-30, 20], [0, 20], [26, 20]]) ctx.fillRect(x + at - 2, y - up, 4, 8);
}

function paintSky(world, mood) {
  const hour = SKIES[mood];
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDE, TALL];
  const ctx = canvas.getContext('2d');
  const rng = new RNG('far-hills');
  const sky = ctx.createLinearGradient(0, 0, 0, TALL * 0.5);
  [0, 0.6, 1].forEach((stop, i) => sky.addColorStop(stop, hour.sky[i]));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDE, TALL);
  for (let i = 0; i < 260; i += 1) {
    ctx.fillStyle = `rgba(214, 226, 255, ${(rng.float(0.25, 0.95) * hour.stars).toFixed(2)})`;
    const size = rng.chance(0.12) ? 3 : 2;
    ctx.fillRect(Math.round(rng.float(0, WIDE)), Math.round(rng.float(0, TALL * 0.34)), size, size);
  }
  const [moonX, moonY] = [WIDE * 0.325, TALL * hour.up];
  const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 120);
  halo.addColorStop(0, `rgba(${hour.halo}, 0.5)`);
  halo.addColorStop(1, `rgba(${hour.halo}, 0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 120, moonY - 120, 240, 240);
  ctx.fillStyle = hour.light;
  ctx.beginPath();
  ctx.arc(moonX, moonY, hour.size, 0, Math.PI * 2);
  ctx.fill();
  hills(ctx, rng, { y: TALL * 0.29, rise: 16, color: hour.hills[0][0], foot: hour.hills[0][1] });
  const top = hills(ctx, rng, { y: TALL * 0.345, rise: 14, color: hour.hills[1][0], foot: hour.hills[1][1] });
  const keep = world.landmarks.find(({ id }) => id === 'keep');
  const at = WIDE * 0.15;
  if (keep) {
    ctx.save();
    ctx.translate(at, top(at) - 4);
    ctx.scale(0.78, 0.78);
    drawKeep(ctx, 0, 0, keep.state === 'lit', hour.keep);
    ctx.restore();
  }
  hills(ctx, rng, { y: TALL * 0.5, rise: 16, color: hour.hills[2][0], foot: hour.hills[2][1] });
  const mist = ctx.createLinearGradient(0, TALL * 0.45, 0, TALL * 0.72);
  mist.addColorStop(0, `rgba(${hour.fade}, 0)`);
  mist.addColorStop(1, `rgba(${hour.fade}, 1)`);
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, WIDE, TALL);
  return canvas;
}

export function buildBackdrop(world) {
  const { later = world.mood } = SKIES[world.mood];
  const textures = [...new Set([world.mood, later])].map((mood) => {
    const texture = new THREE.CanvasTexture(paintSky(world, mood));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    return texture;
  });
  const turned = { value: 0 };
  const slide = { value: new THREE.Vector2() };
  const material = new THREE.ShaderMaterial({
    name: 'Backdrop',
    glslVersion: THREE.GLSL3,
    vertexShader: 'out vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `precision highp float; uniform sampler2D uSky; uniform sampler2D uLater; uniform float uTurned; uniform vec2 uSlide; in vec2 vAt; out vec4 color;
      void main() {
        vec2 at = vAt * 0.9 + 0.05 + uSlide;
        vec3 sky = texture(uSky, at).rgb;
        if (uTurned > 0.0) sky = mix(sky, texture(uLater, at).rgb, uTurned);
        color = vec4(sky, 1.0);
      }`,
    uniforms: { uSky: { value: textures[0] }, uLater: { value: textures.at(-1) }, uTurned: turned, uSlide: slide },
    depthWrite: false,
    depthTest: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.name = 'Backdrop';
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  return {
    mesh,
    /** Where the camera is, as shares of the way across the land and down it. */
    look(across, down) { slide.value.set((across - 0.5) * 0.09, (0.5 - down) * 0.09); },
    /** How far the sky has turned into the one that is `later`, from 0 to 1. */
    turn(share) { turned.value = share; },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      for (const texture of textures) texture.dispose();
    },
  };
}
