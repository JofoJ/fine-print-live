// The small renderer that draws a contestant for the screens has textures of its own. It draws only
// those a contestant is made of, and tests/e2e/portrait.spec.js holds them against the floor's.

import test from 'node:test';
import assert from 'node:assert/strict';

import { CLASSES, GEAR } from '../../src/game/content/index.js';
import { RACE_IDS } from '../../src/game/races.js';
import { ContestantRig } from '../../src/render/contestantRig.js';
import { createMaterialLibrary } from '../../src/render/materials.js';
import { createKitTextures } from '../../src/render/textures.js';

let drawn = 0;
const nothing = () => {};
const gradient = () => ({ addColorStop: nothing });
/** A canvas that draws nothing. */
const ctx = new Proxy({}, {
  get: (_, name) => ({
    getImageData: (x, y, width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
    createLinearGradient: gradient,
    createRadialGradient: gradient,
  }[name] ?? nothing),
  set: () => true,
});
globalThis.document = { createElement: () => { drawn += 1; return { width: 0, height: 0, getContext: () => ctx }; } };

test('no race, class or weapon asks for a texture the small renderer does not have', () => {
  const { textures } = createKitTextures();
  assert.equal(drawn, 4, 'and no more than those are drawn');
  const asked = new Set();
  const noting = new Proxy(textures, { get: (own, name) => { asked.add(name); return own[name]; } });
  const materials = createMaterialLibrary({ textures: noting });
  const weapons = Object.keys(GEAR).filter((id) => GEAR[id].attack);
  assert.ok(weapons.length > 20);
  for (const race of [null, ...RACE_IDS]) {
    const rig = new ContestantRig(materials, { look: {}, race });
    const wear = (cls, weapon) => rig.wear({ sheet: { cls }, derived: { attack: { ...GEAR[weapon].attack, weapon } } });
    for (const cls of Object.keys(CLASSES)) wear(cls, weapons[0]);
    for (const weapon of weapons) wear(null, weapon);
    rig.dispose();
  }
  assert.deepEqual([...asked].sort(), Object.keys(textures).sort());
});
