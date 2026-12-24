import test from 'node:test';
import assert from 'node:assert/strict';

import * as THREE from 'three';

import { HOUSE_CONFIG, LightingRig } from '../../src/render/lighting.js';

function createRig() {
  const scene = new THREE.Scene();
  const materials = { getSprite: () => new THREE.SpriteMaterial() };
  const textures = { ember: new THREE.Texture(), glint: new THREE.Texture() };
  const rig = new LightingRig({ isHidden: () => false, scene, materials, textures });
  return { scene, rig };
}

function litPointLights(scene) {
  const lights = [];
  scene.traverseVisible((object) => {
    if (object.isPointLight && object.intensity > 0) lights.push(object.name);
  });
  return lights;
}

/** Run the rig's clock long enough for any fade to finish. */
function settle(rig, seconds = 3) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) rig.update(t, dt);
}

const BRAZIERS = [
  { x: 2, y: 1.05, z: 3, kind: 'brazier', scale: 1 },
  { x: -4, y: 1.05, z: 1, kind: 'brazier', scale: 1 },
];

test('the floor is lit by house lights that cast the only shadows', () => {
  const { scene, rig } = createRig();
  settle(rig);

  assert.ok(rig.keyLight.isDirectionalLight);
  assert.equal(rig.keyLight.castShadow, true);
  assert.equal(rig.keyLight.intensity, HOUSE_CONFIG.intensity);
  assert.deepEqual(litPointLights(scene), [], 'the carried flame lights nothing in a lit room');
  assert.equal(rig.getInfo().shadowCasters, 1);
});

test('braziers burn in a lit room without lighting it', () => {
  const { scene, rig } = createRig();
  rig.addRoom('a', { flameSlots: BRAZIERS });
  rig.setActiveRooms(['a']);
  settle(rig);

  assert.deepEqual(litPointLights(scene), []);
  const info = rig.getInfo();
  assert.equal(info.activeFlames, 2);
  assert.equal(info.activePointLights, 0);
  assert.equal(info.embers > 0, true);
});

test('the shadow area follows the focus in whole shadow texels', () => {
  const { rig } = createRig();
  const light = rig.keyLight;
  const texel = (HOUSE_CONFIG.shadowExtent * 2) / light.shadow.mapSize.x;

  rig.setFocus(30.013, -12.377);
  const first = light.target.position.clone();
  const offset = light.position.clone().sub(first);
  assert.ok(first.distanceTo(new THREE.Vector3(30.013, 0, -12.377)) <= texel * 1.5);

  rig.setFocus(31.2071, -9.4443);
  const second = light.target.position.clone();
  assert.ok(light.position.clone().sub(second).distanceTo(offset) < 1e-9, 'the light keeps its angle');

  // Seen from the light, the area only ever moves by whole texels, so shadow
  // edges do not crawl as the contestant walks.
  const view = new THREE.Matrix4().lookAt(light.position, second, new THREE.Vector3(0, 1, 0)).invert();
  const step = second.clone().sub(first).applyMatrix4(view.setPosition(0, 0, 0));
  for (const axis of [step.x, step.y]) {
    const texels = axis / texel;
    assert.ok(Math.abs(texels - Math.round(texels)) < 1e-6, `moved ${texels} texels`);
  }
});

test('a dark room dims the house lights and hands the light to the lantern', () => {
  const { scene, rig } = createRig();
  const litAmbient = rig.hemi.intensity;

  rig.setDarkness(1);
  settle(rig);
  assert.ok(rig.keyLight.intensity < HOUSE_CONFIG.intensity * 0.25);
  assert.ok(rig.hemi.intensity < litAmbient * 0.5);
  assert.deepEqual(litPointLights(scene), ['HeroLanternLight']);
  assert.equal(rig.lanternLight.castShadow, true);
  assert.equal(rig.getInfo().shadowCasters, 2);

  rig.setDarkness(0);
  settle(rig);
  assert.equal(rig.keyLight.intensity, HOUSE_CONFIG.intensity);
  assert.equal(rig.hemi.intensity, litAmbient);
  assert.deepEqual(litPointLights(scene), []);
});

test('the lowest quality level halves the house shadow map', () => {
  const { rig } = createRig();
  assert.equal(rig.keyLight.shadow.mapSize.x, HOUSE_CONFIG.shadowMapSize);
  rig.setAdaptiveLevel(2);
  assert.equal(rig.keyLight.shadow.mapSize.x, HOUSE_CONFIG.shadowMapSize / 2);
});
