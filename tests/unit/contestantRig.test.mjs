import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { LOOK_PARTS, fullLook } from '../../src/game/looks.js';
import { RACES } from '../../src/game/races.js';
import { ContestantRig } from '../../src/render/contestantRig.js';
import { createMaterialLibrary } from '../../src/render/materials.js';

const PLAIN = { body: 0, color: 0 };
const OTHER_RACES = ['mallrat', 'gargoyle', 'mothfolk', 'bog_goblin'];
const HATS = [1, 2, 3, 4, 5, 6, 7];
const COVERING_HATS = [1, 2, 3, 4, 6, 7];
const CAPE = 3;
const LONG = 2;
const BIG = 5;
const HEADBAND = 5;
const CROWN = 6;

function materialLibrary() {
  const textures = new Proxy({}, { get: (_target, key) => ({ isTexture: true, name: String(key) }) });
  return createMaterialLibrary({ textures });
}

/** A contestant facing straight ahead, so that boxes line up with its sides. */
function rigFor(look = {}, race = null, materials = materialLibrary()) {
  const rig = new ContestantRig(materials, { look: fullLook({ ...PLAIN, ...look }), race });
  rig.update(0, 0, { action: 'idle', facing: 0 });
  rig.group.updateWorldMatrix(true, true);
  return rig;
}

function meshesIn(group) {
  const meshes = [];
  group.traverse((node) => { if (node.isMesh) meshes.push(node); });
  return meshes;
}

const colorsIn = (group) => meshesIn(group).map(({ material }) => material.color.getHexString());

/** What each mesh is, where it stands and how big it is in the world, and its color. */
function describe(group) {
  group.updateWorldMatrix(true, true);
  const rounded = (vector) => vector.toArray().map((value) => Number(value.toFixed(3)) + 0);
  return meshesIn(group).map((mesh) => [
    mesh.geometry.type,
    rounded(mesh.getWorldPosition(new THREE.Vector3())),
    rounded(mesh.getWorldScale(new THREE.Vector3())),
    mesh.material.color.getHexString(),
  ]);
}

const box = (object) => new THREE.Box3().setFromObject(object);

/** Counts how often each geometry and material under the group is disposed. */
function watchDisposal(group) {
  const watched = new Map();
  for (const { geometry, material } of meshesIn(group)) {
    for (const resource of [geometry, material]) {
      if (watched.has(resource)) continue;
      watched.set(resource, 0);
      resource.addEventListener('dispose', () => watched.set(resource, watched.get(resource) + 1));
    }
  }
  return watched;
}

test('every choice of every part changes the model', () => {
  // A color shows only on something that wears it.
  const wearing = { hairColor: { hair: 1 }, accent: { hat: 1 } };
  for (const { key, names } of LOOK_PARTS) {
    const seen = new Map();
    names.forEach((name, choice) => {
      const described = JSON.stringify(describe(rigFor({ ...wearing[key], [key]: choice }).group));
      assert.equal(seen.get(described), undefined, `${key}: ${name} looks like ${seen.get(described)}`);
      seen.set(described, name);
    });
  }
});

test('the colors are the tables\'', () => {
  const colors = colorsIn(rigFor({ skin: 3, color: 5, legs: 2, hairColor: 4, hair: 1, hat: 1, accent: 6 }).group);
  for (const hex of ['a8703f', '5a7ae0', '5b7fb5', 'b9b5c4', 'a45ae0']) assert.ok(colors.includes(hex), hex);
});

test('a choice that adds nothing has no meshes', () => {
  for (const race of [null, 'human']) {
    const { parts } = rigFor({}, race);
    for (const part of ['hat', 'hair', 'extra', 'race']) assert.equal(meshesIn(parts[part]).length, 0, part);
    for (const part of ['build', 'top', 'legs']) assert.ok(meshesIn(parts[part]).length > 0, part);
  }
});

test('a race adds pieces in its two tones', () => {
  for (const race of OTHER_RACES) {
    const { main, shade } = RACES[race].tones;
    const wanted = [main, shade].map((hex) => hex.slice(1)).sort();
    assert.deepEqual([...new Set(colorsIn(rigFor({}, race).parts.race))].sort(), wanted, race);
  }
});

test('a race sits clear of every hat', () => {
  for (const race of OTHER_RACES) {
    for (const hat of HATS) {
      const { parts } = rigFor({ hat }, race);
      const hatBoxes = meshesIn(parts.hat).map(box);
      assert.ok(hatBoxes.length > 0);
      meshesIn(parts.race).forEach((piece, index) => {
        for (const hatBox of hatBoxes) {
          assert.equal(box(piece).intersectsBox(hatBox), false, `${race}, hat ${hat}, race mesh ${index}`);
        }
      });
    }
  }
});

/** The part whose surface a ray meets first, coming in toward a point from `from`. */
function firstPartHit(rig, from, toward) {
  const ray = new THREE.Raycaster(from, toward.clone().sub(from).normalize());
  const [hit] = ray.intersectObjects(['build', 'hair', 'hat'].map((part) => rig.parts[part]), true);
  let node = hit?.object;
  while (node && !Object.values(rig.parts).includes(node)) node = node.parent;
  return node?.name;
}

test('the antennae grow from the forehead, each in one length', () => {
  const { parts } = rigFor({}, 'mothfolk');
  const [, eyes] = meshesIn(parts.build);
  const eyeLine = box(eyes).getCenter(new THREE.Vector3()).y;
  const { shade } = RACES.mothfolk.tones;
  const stems = meshesIn(parts.race).filter((mesh) => (
    `#${mesh.material.color.getHexString()}` === shade && box(mesh).min.y > eyeLine - 0.05
  ));
  for (const side of [-1, 1]) {
    const [root, stem] = stems.map(box).filter((bounds) => Math.sign(bounds.min.x) === side && Math.sign(bounds.max.x) === side)
      .sort((a, b) => a.max.y - b.max.y);
    assert.ok(root.getCenter(new THREE.Vector3()).y > eyeLine + 0.03, 'the root is above the eyes');
    const joint = root.clone().intersect(stem).getSize(new THREE.Vector3());
    assert.ok(!root.clone().intersect(stem).isEmpty(), 'the root and the stem meet');
    assert.ok(Math.min(...joint.toArray()) > 0.03, `the joint is ${joint.toArray()} thick`);
  }
});

test('a tail stays inside a cape as far down as the hem', () => {
  const rig = rigFor({ extra: CAPE }, 'mallrat');
  for (const time of [0, 1, 2, 3, 4]) {
    rig.update(0, time, { action: 'idle', facing: 0 });
    rig.group.updateWorldMatrix(true, true);
    const tail = meshesIn(rig.parts.race).find((mesh) => box(mesh).max.y < rig.head.getWorldPosition(new THREE.Vector3()).y);
    const place = tail.geometry.getAttribute('position');
    for (let index = 0; index < place.count; index += 1) {
      const at = new THREE.Vector3().fromBufferAttribute(place, index).applyMatrix4(tail.matrixWorld);
      // Outside is behind the cloth: looking forward from there, the cape is in the way. Below the hem nothing is.
      const ahead = new THREE.Raycaster(at, new THREE.Vector3(0, 0, 1)).intersectObject(rig.cloak, true);
      assert.equal(ahead.length, 0, `outside the cape at ${at.toArray().map((value) => value.toFixed(3))}`);
    }
  }
});

test('a headband goes over big hair all the way round', () => {
  const rig = rigFor({ hair: BIG, hat: HEADBAND });
  const { min, max } = box(meshesIn(rig.parts.hat)[0]);
  const middle = (min.y + max.y) / 2;
  for (let degrees = 0; degrees < 360; degrees += 5) {
    const angle = THREE.MathUtils.degToRad(degrees);
    const from = new THREE.Vector3(Math.sin(angle) * 2, middle, Math.cos(angle) * 2);
    assert.equal(firstPartHit(rig, from, new THREE.Vector3(0, middle, 0)), 'hat', `${degrees} degrees from the front`);
  }
});

test('no ear shows through long or big hair', () => {
  for (const hair of [LONG, BIG]) {
    const rig = rigFor({ hair });
    const [head] = meshesIn(rig.parts.build).map(box);
    const { y } = head.getCenter(new THREE.Vector3());
    for (const side of [-1, 1]) {
      for (let up = -0.06; up <= 0.06; up += 0.01) {
        for (let z = -0.06; z <= 0.04; z += 0.01) {
          const from = new THREE.Vector3(side * 2, y + up, z);
          assert.equal(firstPartHit(rig, from, new THREE.Vector3(0, y + up, z)), 'hair', `hair ${hair}, side ${side}`);
        }
      }
    }
  }
});

test('no scalp shows through the hair in an open crown', () => {
  for (const hair of [1, 2, 3, 4, 5]) {
    const rig = rigFor({ hair, hat: CROWN });
    const { x, z } = box(meshesIn(rig.parts.build)[0]).getCenter(new THREE.Vector3());
    for (let right = -0.12; right <= 0.12; right += 0.02) {
      for (let front = -0.12; front <= 0.12; front += 0.02) {
        const from = new THREE.Vector3(x + right, 4, z + front);
        assert.equal(firstPartHit(rig, from, from.clone().setY(0)), 'hair', `hair ${hair}, ${right}, ${front}`);
      }
    }
  }
});

test('hair stays under a covering hat, and still tells the styles apart', () => {
  for (const hat of COVERING_HATS) {
    const below = [1, 2, 4, 5].map((hair) => JSON.stringify(describe(rigFor({ hair, hat }).parts.hair)));
    assert.equal(new Set(below).size, below.length, `short, long, bun and big under hat ${hat}`);
    for (const hair of [1, 2, 3, 4, 5]) {
      const { parts } = rigFor({ hair, hat });
      assert.ok(box(parts.hair).max.y <= box(parts.hat).max.y, `hair ${hair} under hat ${hat}`);
    }
  }
});

test('the cape is the cloak, and every pose takes a look with or without one', () => {
  const extras = LOOK_PARTS.find(({ key }) => key === 'extra').names;
  extras.forEach((name, extra) => {
    const rig = rigFor({ extra });
    assert.equal(meshesIn(rig.cloak).length > 0, extra === CAPE, name);
    assert.equal(meshesIn(rig.mantle).length > 0, extra === CAPE, name);
  });
  for (const extra of [0, CAPE]) {
    const rig = rigFor({ extra });
    for (const action of ['idle', 'walk', 'attack', 'cast', 'roll', 'flinch']) {
      assert.doesNotThrow(() => rig.update(1 / 60, 1, { speed: 1, action }), action);
    }
  }
});

test('the cape trails behind a walking contestant', () => {
  const rig = rigFor({ extra: CAPE });
  const hemBack = () => {
    rig.group.updateWorldMatrix(true, true);
    return box(rig.cloak).min.z;
  };
  const standing = hemBack();
  rig.update(0, 0, { speed: 1, action: 'walk', walkPhase: Math.PI / 2, facing: 0 });
  assert.ok(hemBack() < standing - 0.03);
});

test('the height goes with the build', () => {
  assert.ok(Math.abs(rigFor({ body: 0 }).height - 1.64 * 1.06) < 1e-9);
  assert.ok(Math.abs(rigFor({ body: 3 }).height - 1.64 * 0.86) < 1e-9);
});

test('a new appearance is the same model as a fresh rig, on the same limbs', () => {
  const look = fullLook({ ...PLAIN, body: 2, hair: 5, hat: 3, top: 4, extra: 2, accent: 6 });
  const rig = rigFor({ extra: CAPE, hat: 6, top: 3 }, 'mothfolk');
  const anchor = rig.getTorchAnchor();
  rig.setAppearance({ look, race: 'gargoyle' });
  assert.deepEqual(describe(rig.group), describe(rigFor(look, 'gargoyle').group));
  assert.equal(rig.getTorchAnchor(), anchor);
  assert.deepEqual(rig.getInfo().parts, { hasSword: true, hasTorchAnchor: true, look, race: 'gargoyle' });
});

test('with no look given it is a plain contestant', () => {
  const plain = new ContestantRig(materialLibrary());
  assert.deepEqual(plain.getInfo().parts.look, fullLook(PLAIN));
  assert.equal(plain.getInfo().parts.race, null);
});

test('it disposes what it made and never the shared materials', () => {
  const materials = materialLibrary();
  const rig = rigFor({ hair: 1, hat: 6, extra: CAPE }, 'mallrat', materials);
  const worn = watchDisposal(rig.parts.build);
  rig.setAppearance({ look: fullLook(PLAIN), race: null });
  assert.ok([...worn.values()].every((count) => count === 1));

  const all = watchDisposal(rig.group);
  rig.dispose();
  for (const [resource, count] of all) {
    const shared = materials.has(resource.name?.replace('mesh:', ''));
    assert.equal(count, shared ? 0 : 1, resource.name || resource.type);
  }
});
