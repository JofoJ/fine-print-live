// What is behind the end of the ground: mist, a few lines of hills, and on the furthest the keep,
// dark until the floor that lights it. A picture on the whole screen, behind everything, that
// slides a little as the camera moves, so that it is seen to be a long way off.

import * as THREE from 'three';
import { RNG } from '../core/rng.js';

const [WIDE, TALL] = [1024, 576];
export const MIST = 0x141d38;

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
function drawKeep(ctx, x, y, isLit) {
  ctx.fillStyle = '#0b0f20';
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
  ctx.fillStyle = isLit ? '#ffb85a' : '#1d2646';
  for (const [at, up] of [[-46, 48], [-22, 78], [-12, 78], [14, 112], [14, 94], [44, 54], [-30, 20], [0, 20], [26, 20]]) ctx.fillRect(x + at - 2, y - up, 4, 8);
}

function paintSky(world) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDE, TALL];
  const ctx = canvas.getContext('2d');
  const rng = new RNG('far-hills');
  const sky = ctx.createLinearGradient(0, 0, 0, TALL * 0.5);
  sky.addColorStop(0, '#0a1024');
  sky.addColorStop(0.6, '#1d2a55');
  sky.addColorStop(1, '#3b3f6e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDE, TALL);
  for (let i = 0; i < 260; i += 1) {
    ctx.fillStyle = `rgba(214, 226, 255, ${rng.float(0.25, 0.95).toFixed(2)})`;
    const size = rng.chance(0.12) ? 3 : 2;
    ctx.fillRect(Math.round(rng.float(0, WIDE)), Math.round(rng.float(0, TALL * 0.34)), size, size);
  }
  const [moonX, moonY] = [WIDE * 0.325, TALL * 0.13];
  const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 120);
  halo.addColorStop(0, 'rgba(210, 222, 255, 0.5)');
  halo.addColorStop(1, 'rgba(210, 222, 255, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 120, moonY - 120, 240, 240);
  ctx.fillStyle = '#e9ecff';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 21, 0, Math.PI * 2);
  ctx.fill();
  hills(ctx, rng, { y: TALL * 0.29, rise: 16, color: '#28315c', foot: '#2b3562' });
  const top = hills(ctx, rng, { y: TALL * 0.345, rise: 14, color: '#18203f', foot: '#26305a' });
  const keep = world.landmarks.find(({ id }) => id === 'keep');
  const at = WIDE * 0.15;
  if (keep) {
    ctx.save();
    ctx.translate(at, top(at) - 4);
    ctx.scale(0.78, 0.78);
    drawKeep(ctx, 0, 0, keep.state === 'lit');
    ctx.restore();
  }
  hills(ctx, rng, { y: TALL * 0.5, rise: 16, color: '#1a2446', foot: '#141d38' });
  const mist = ctx.createLinearGradient(0, TALL * 0.45, 0, TALL * 0.72);
  mist.addColorStop(0, 'rgba(20, 29, 56, 0)');
  mist.addColorStop(1, 'rgba(20, 29, 56, 1)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, WIDE, TALL);
  return canvas;
}

export function buildBackdrop(world) {
  const texture = new THREE.CanvasTexture(paintSky(world));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  const slide = { value: new THREE.Vector2() };
  const material = new THREE.ShaderMaterial({
    name: 'Backdrop',
    glslVersion: THREE.GLSL3,
    vertexShader: 'out vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `precision highp float; uniform sampler2D uSky; uniform vec2 uSlide; in vec2 vAt; out vec4 color;
      void main() { color = vec4(texture(uSky, vAt * 0.9 + 0.05 + uSlide).rgb, 1.0); }`,
    uniforms: { uSky: { value: texture }, uSlide: slide },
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
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
