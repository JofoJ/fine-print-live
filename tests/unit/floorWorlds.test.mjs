// The rooms, walls and edges of every place there is, built as the page builds them: a floor that throws here does not open.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSim } from '../../src/game/sim.js';
import { fullLook } from '../../src/game/looks.js';
import { seasonContestant } from '../../src/game/season.js';
import { buildDungeonWorld } from '../../src/render/dungeonRenderer.js';
import { BASIC_DEFINITIONS, MESH_DEFINITIONS } from '../../src/render/materials.js';
import { FLOORS } from '../../src/world/floors/index.js';

/** A canvas that takes whatever is painted on it, for the skies. */
const paint = new Proxy({}, { get: (_, name) => (name in Object.prototype ? undefined : () => ({ addColorStop() {} })), set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => paint }) };

const known = (definitions, Material) => (name) => {
  assert.ok(Object.hasOwn(definitions, name), `no material ${name}`);
  return new Material({ map: new THREE.Texture() });
};
const materials = {
  get: known(MESH_DEFINITIONS, THREE.MeshStandardMaterial), getBasic: known(BASIC_DEFINITIONS, THREE.MeshBasicMaterial), getSprite: () => new THREE.SpriteMaterial(),
};
const isBuilt = ({ floor: { dungeon, layout } }) => assert.ok(buildDungeonWorld({ dungeon, layout, materials }).group.children.length > 0);

for (const { number, name } of Object.values(FLOORS)) {
  test(`Floor ${number}, ${name}, is built`, () => isBuilt(createSim({ seed: 'worlds', floor: number })));
}

test('the room before a run of The Season is built, and the first room of one', () => {
  const contestant = seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls: 'bouncer' });
  for (const backstage of [true, false]) isBuilt(createSim({ seed: 'worlds', map: 'season', backstage, contestant }));
});
