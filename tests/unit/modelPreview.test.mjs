// The model and the faces wait for their shaders, and the page does not. The graphics card here is made
// up, with the real renderer of three.js over it. tests/e2e/faces.spec.js has it on the screens.

import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { CLASSES, GEAR } from '../../src/game/content/index.js';
import { LOOK_PARTS } from '../../src/game/looks.js';
import { RACE_IDS } from '../../src/game/races.js';
import { NOT_YET } from '../../src/shell/faces.js';
import { createModelPreview } from '../../src/shell/modelPreview.js';

const nothing = () => {};
/** What there is of it, and for the rest a function that does nothing, or a number for a name in capitals. */
const madeUp = (own) => new Proxy(own, { get: (has, name) => (name in has ? has[name] : /^[A-Z]/.test(name) ? name : nothing) });

const picture2d = new Proxy({}, {
  get: (_, name) => ({
    getImageData: (x, y, width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
    createLinearGradient: () => ({ addColorStop: nothing }),
    createRadialGradient: () => ({ addColorStop: nothing }),
  }[name] ?? nothing),
  set: () => true,
});

/** `card.built` is whether the driver has built what it was asked for. */
let card;
function graphics(canvas) {
  const make = () => ({});
  return madeUp({
    canvas,
    isContextLost: () => card.lost,
    getContextAttributes: () => ({ alpha: true, antialias: true }),
    getExtension: (name) => (name === 'KHR_parallel_shader_compile' && !card.canTell ? null : madeUp({ loseContext: () => { card.lost = true; } })),
    getSupportedExtensions: () => [],
    getParameter: (name) => ({ VERSION: 'WebGL 2.0', SCISSOR_BOX: [0, 0, 1, 1], VIEWPORT: [0, 0, 1, 1] }[name] ?? 16),
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    createProgram: make, createShader: make, createTexture: make, createBuffer: make, createVertexArray: make, createFramebuffer: make,
    linkProgram() {
      if (card.fails) throw new Error('no shader today');
      card.linked += 1;
    },
    getProgramParameter: (_, name) => {
      if (name === 0x91B1) return card.built;
      return name === 'LINK_STATUS' ? true : 0; // and it takes nothing
    },
    getProgramInfoLog: () => '',
    getShaderInfoLog: () => '',
    drawElements() { card.draws += 1; },
    drawArrays() { card.draws += 1; },
  });
}

let frames = [];
let now = 0;
performance.now = () => now;
globalThis.requestAnimationFrame = (then) => frames.push(then);
globalThis.cancelAnimationFrame = () => { frames = []; };
globalThis.window = { devicePixelRatio: 1, matchMedia: () => ({ matches: false }) };
globalThis.document = {
  createElement() {
    const canvas = {
      dataset: {}, style: {}, isConnected: true, append: nothing, setAttribute: nothing, addEventListener: nothing, removeEventListener: nothing,
      getContext: (kind) => (kind === '2d' ? picture2d : (canvas.gl ??= graphics(canvas))),
      toDataURL: () => 'data:a picture',
    };
    return canvas;
  },
};
document.createElementNS = (_, name) => document.createElement(name);

function frame() {
  now += 16;
  const due = frames;
  frames = [];
  for (const then of due) then(now);
}

const who = { look: {}, race: 'human' };
beforeEach(() => { card = { canTell: true, built: false, lost: false, fails: false, linked: 0, draws: 0 }; frames = []; });

test('its shaders are asked for as it is made, and nobody is drawn before they are built', () => {
  const preview = createModelPreview();
  assert.equal(card.linked, 2);
  preview.show(who);
  for (let i = 0; i < 20; i += 1) {
    frame();
    assert.equal(preview.face(who), NOT_YET);
  }
  assert.equal(card.draws, 0);
  card.built = true;
  frame();
  assert.ok(card.draws > 0, 'the model');
  assert.equal(preview.face(who), 'data:a picture');
  assert.equal(card.linked, 2);
});

test('whatever a contestant is and wears, it takes no other shader', () => {
  const preview = createModelPreview();
  card.built = true;
  const weapons = Object.keys(GEAR).filter((id) => GEAR[id].attack);
  const dressed = (cls, weapon, second = null) => ({ sheet: { cls, second }, derived: { attack: { ...GEAR[weapon].attack, weapon } } });
  for (const race of [null, ...RACE_IDS]) preview.face({ look: {}, race });
  for (const { key, names } of LOOK_PARTS) names.forEach((_, choice) => preview.face({ look: { [key]: choice }, race: 'human' }));
  for (const cls of [null, ...Object.keys(CLASSES)]) preview.face({ ...who, wearing: dressed(cls, weapons[0]) });
  for (const second of Object.keys(CLASSES)) preview.face({ ...who, wearing: dressed(Object.keys(CLASSES)[0], weapons[0], second) });
  for (const weapon of weapons) preview.face({ ...who, wearing: dressed(null, weapon) });
  assert.equal(card.linked, 2);
});

test('a portrait that cannot wait is taken at once', () => {
  assert.equal(createModelPreview().portrait(who), 'data:a picture');
});

test('where the browser cannot say when a shader is ready, nothing is asked for ahead and nobody waits', () => {
  card.canTell = false;
  const preview = createModelPreview();
  assert.equal(card.linked, 0);
  preview.show(who);
  frame();
  assert.ok(card.draws > 0);
  assert.equal(preview.face(who), 'data:a picture');
});

test('a driver that never says is waited for five seconds', () => {
  const preview = createModelPreview();
  preview.show(who);
  now += 4900;
  frame();
  assert.equal(card.draws, 0);
  now += 100;
  frame();
  assert.ok(card.draws > 0);
  assert.equal(preview.face(who), 'data:a picture');
});

test('shaders that cannot be asked for ahead are asked for as they are drawn', (t) => {
  const warned = t.mock.method(console, 'warn', nothing);
  card.fails = true;
  const preview = createModelPreview();
  assert.equal(warned.mock.callCount(), 1);
  card.fails = false;
  assert.equal(preview.face(who), 'data:a picture');
});

test('nobody waits for a graphics card that is lost, or for a preview that is gone', () => {
  const preview = createModelPreview();
  card.lost = true;
  assert.equal(preview.face(who), '');
  card.lost = false;
  const other = createModelPreview();
  other.show(who);
  other.dispose();
  assert.equal(other.face(who), '');
  assert.equal(frames.length, 0);
});

test('a screen left while the shaders are built has no more frames, and the next one goes on', () => {
  const preview = createModelPreview();
  preview.show(who);
  frame();
  preview.canvas.isConnected = false;
  frame();
  assert.equal(frames.length, 0);
  preview.canvas.isConnected = true;
  preview.show(who);
  card.built = true;
  frame();
  assert.ok(card.draws > 0);
});
