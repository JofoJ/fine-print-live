// The textures are drawn by the browser, so how they look is not tested here: scripts/compare-textures.mjs
// holds them against another checkout's. This is about when they are drawn, with a canvas that only counts.

import test from 'node:test';
import assert from 'node:assert/strict';
import { BASIC_DEFINITIONS, MESH_DEFINITIONS, SPRITE_DEFINITIONS, createMaterialLibrary } from '../../src/render/materials.js';
import { createTextureLibrary, drawTheRest } from '../../src/render/textures.js';

let made = 0;
const nothing = () => {};
const ctx = new Proxy({}, {
  get: (_, name) => ({
    getImageData: (x, y, width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
    createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
    createLinearGradient: () => ({ addColorStop: nothing }),
    createRadialGradient: () => ({ addColorStop: nothing }),
  }[name] ?? nothing),
  set: () => true,
});
globalThis.document = { createElement: () => { made += 1; return { width: 0, height: 0, getContext: () => ctx }; } };

test('a texture is drawn when it is asked for, and none before', () => {
  const { textures } = createTextureLibrary();
  assert.ok(Object.keys(textures).length > 70);
  assert.equal(made, 0, 'nobody has asked for one');
  assert.equal(textures.carpet, textures.carpet);
  assert.equal(made, 1);
  createMaterialLibrary({ textures }).get('wood');
  assert.equal(made, 3, 'the wood and its bumps');
});

test('a second library shares the drawings of the first, and nothing else', () => {
  const [a, b] = [createTextureLibrary(), createTextureLibrary()];
  const { carpet } = a.textures;
  const before = made;
  assert.notEqual(b.textures.carpet, carpet);
  assert.equal(b.textures.carpet.image, carpet.image);
  assert.equal(made, before, 'drawn once for the page');
  let gone = 0;
  carpet.addEventListener('dispose', () => { gone += 1; });
  b.textures.carpet.addEventListener('dispose', () => { gone += 10; });
  a.dispose();
  assert.equal(gone, 1);
});

test('every texture a material names is there', () => {
  const { textures } = createTextureLibrary();
  for (const [name, definition] of [MESH_DEFINITIONS, BASIC_DEFINITIONS, SPRITE_DEFINITIONS].flatMap(Object.entries)) {
    for (const [key, value] of Object.entries(definition)) {
      if (key.toLowerCase().endsWith('mapkey')) assert.ok(value in textures, `${name} asks for ${value}`);
    }
  }
});

test('the rest are drawn one at a time, and then no more', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const before = made;
  drawTheRest();
  assert.ok(made - before <= 2, 'one, and what it is made from');
  for (let i = 0; i < 200; i += 1) t.mock.timers.tick(100);
  const { textures } = createTextureLibrary();
  const all = made;
  assert.ok(all - before > 50);
  for (const name of Object.keys(textures)) assert.ok(textures[name]);
  assert.equal(made, all, 'every one was there');
});
