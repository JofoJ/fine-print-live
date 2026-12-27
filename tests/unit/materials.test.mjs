import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  BASIC_DEFINITIONS,
  MESH_DEFINITIONS,
  SPRITE_DEFINITIONS,
  createMaterialLibrary,
} from '../../src/render/materials.js';

function fakeTextureLibrary() {
  const textures = new Proxy(
    {},
    {
      get(_target, key) {
        return { isTexture: true, name: String(key) };
      },
    },
  );
  return { textures };
}

test('material library caches shared matte MeshStandardMaterial instances', () => {
  const library = createMaterialLibrary(fakeTextureLibrary());

  const first = library.get('stoneWall');
  const second = library.get('stoneWall');
  assert.equal(first, second);
  assert.ok(first.isMeshStandardMaterial);
  assert.equal(first.name, 'mesh:stoneWall');
  assert.equal(first.roughness, MESH_DEFINITIONS.stoneWall.roughness);
  assert.equal(first.metalness, 0);
  assert.ok(first.bumpMap);
  assert.ok(first.map);

  const floor = library.get('flagstone');
  assert.notEqual(floor, first);
  assert.ok(floor.isMeshStandardMaterial);

  const puddle = library.get('puddle');
  assert.equal(puddle.transparent, true);
  assert.ok(puddle.roughness < 0.25, 'puddle is the one intentionally reflective surface');

  // Puddle water, the sword blade, and the wet street and polished tower of Floor 7 are the only intentionally reflective surfaces.
  const reflective = new Set(['puddle', 'blade', 'wetStreet', 'towerFloor']);
  for (const [name, definition] of Object.entries(MESH_DEFINITIONS)) {
    if (reflective.has(name)) continue;
    assert.ok(definition.roughness >= 0.4, `${name} stays matte`);
  }

  assert.equal(library.size, 3);
  assert.equal(library.has('stoneWall'), true);
  assert.equal(library.has('not-a-material'), false);
});

test('basic and sprite materials have their own caches and classes', () => {
  const library = createMaterialLibrary(fakeTextureLibrary());

  const rune = library.getBasic('rune');
  assert.equal(rune, library.getBasic('rune'));
  assert.ok(rune.isMeshBasicMaterial);
  assert.equal(rune.toneMapped, BASIC_DEFINITIONS.rune.toneMapped);

  const flame = library.getSprite('flame');
  assert.equal(flame, library.getSprite('flame'));
  assert.ok(flame.isSpriteMaterial);
  assert.equal(flame.blending, SPRITE_DEFINITIONS.flame.blending);

  assert.notEqual(rune, flame);
  assert.equal(library.size, 2);
  assert.throws(() => library.get('missing'), /Unknown mesh material/);
  assert.throws(() => library.getSprite('missing'), /Unknown sprite material/);
});

test('dispose clears and disposes every cached material', () => {
  const library = createMaterialLibrary(fakeTextureLibrary());
  const material = library.get('wood');
  let disposed = false;
  material.addEventListener('dispose', () => {
    disposed = true;
  });

  library.dispose();
  assert.equal(disposed, true);
  assert.equal(library.size, 0);
  assert.equal(library.disposed, true);

  const fresh = library.get('wood');
  assert.notEqual(fresh, material);
});

test('texture keys resolve to maps on the generated materials', () => {
  const library = createMaterialLibrary(fakeTextureLibrary());
  const cloth = library.get('cloth');
  assert.equal(cloth.side, THREE.DoubleSide);
  assert.ok(cloth.map?.isTexture);
  assert.ok(cloth.bumpMap?.isTexture);
  assert.equal(cloth.map.name, 'cloth');
  assert.equal(cloth.bumpMap.name, 'clothBump');
});
