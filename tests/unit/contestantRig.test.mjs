import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { derive } from '../../src/game/derive.js';
import { GEAR } from '../../src/game/content/index.js';
import { addGear, equip, newSheet } from '../../src/game/sheet.js';
import { LOOK_PARTS, fullLook } from '../../src/game/looks.js';
import { RACES } from '../../src/game/races.js';
import { ContestantRig } from '../../src/render/contestantRig.js';
import { createMaterialLibrary } from '../../src/render/materials.js';
import { PartnerView } from '../../src/render/partnerView.js';
import { createSim } from '../../src/game/sim.js';
import { changeSheet } from '../../src/game/contestants.js';

const PLAIN = { body: 0, color: 0 };
const OTHER_RACES = Object.keys(RACES).filter((id) => id !== 'human');
const HATS = [1, 2, 3, 4, 5, 6, 7];
const COVERING_HATS = [1, 2, 3, 4, 6, 7];
const CAPE = 3;
const LONG = 2;
const BIG = 5;
const HEADBAND = 5;
const CROWN = 6;
const LAYERED_TOPS = { 'striped shirt': 1, jacket: 2, 'suit and tie': 3, overalls: 4, 'contestant bib': 5 };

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

/** What is on the trunk itself: the torso, the torso inside it for its shadow, and what lies over them. */
function trunkOf(rig) {
  const [torso, shadow, ...layers] = rig.parts.top.children.filter(({ isMesh }) => isMesh);
  return { torso, shadow, layers };
}

/** How far from the middle of the body the outside of `meshes` is, at a height and an angle from the front: 0 for nothing on that side. */
function reachOf(meshes, y, degrees) {
  const angle = THREE.MathUtils.degToRad(degrees);
  const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
  const from = out.clone().multiplyScalar(2).setY(y);
  const [hit] = new THREE.Raycaster(from, out.negate()).intersectObjects(meshes, false);
  return hit ? Math.max(0, 2 - hit.distance) : 0;
}

test('the torso never shows through what lies over it', () => {
  for (const [name, top] of Object.entries(LAYERED_TOPS)) {
    const rig = rigFor({ top });
    const { torso, layers } = trunkOf(rig);
    const { min, max } = box(torso);
    let checked = 0;
    for (let y = min.y + 0.005; y < max.y; y += 0.01) {
      for (let degrees = 0; degrees < 360; degrees += 3) {
        // A layer turns in to the torso at its edges, so only what has more of it all round counts.
        const inside = [[-0.015, 0], [0.015, 0], [0, -6], [0, 6]]
          .every(([up, round]) => reachOf(layers, y + up, degrees + round) > 0);
        if (!inside) continue;
        checked += 1;
        const clear = reachOf(layers, y, degrees) - reachOf([torso], y, degrees);
        assert.ok(clear > 0, `${name}: ${clear.toFixed(4)} at ${y.toFixed(3)} up, ${degrees} degrees from the front`);
      }
    }
    assert.ok(checked > 50, `${name}: ${checked} places checked`);
  }
});

test('a jacket hangs clear of the shirt down to its hem', () => {
  const rig = rigFor({ top: LAYERED_TOPS.jacket });
  const { torso, layers: [jacket] } = trunkOf(rig);
  const hem = box(torso).min.y + 0.002;
  assert.ok(box(jacket).min.y < hem - 0.02, 'the jacket is longer than the shirt');
  for (let degrees = 60; degrees <= 300; degrees += 5) {
    const clear = reachOf([jacket], hem, degrees) - reachOf([torso], hem, degrees);
    assert.ok(clear > 0.005, `${clear.toFixed(4)} clear at ${degrees} degrees from the front`);
  }
});

test('the torso made for its shadow is inside the torso', () => {
  const { torso, shadow } = trunkOf(rigFor());
  const { min, max } = box(torso);
  for (let y = min.y + 0.005; y < max.y; y += 0.01) {
    for (let degrees = 0; degrees < 360; degrees += 3) {
      const clear = reachOf([torso], y, degrees) - reachOf([shadow], y, degrees);
      assert.ok(clear > 0.002, `${clear.toFixed(4)} inside at ${y.toFixed(3)} up, ${degrees} degrees from the front`);
    }
  }
});

test('from the front a ruff hides all of a cape but the clasp', () => {
  const rig = rigFor({ extra: CAPE }, 'mothfolk');
  const clasp = meshesIn(rig.parts.extra).at(-1);
  const ruff = meshesIn(rig.parts.race).filter((mesh) => box(mesh).max.y < box(clasp).max.y + 0.1);
  assert.equal(ruff.length, 2);
  const cape = meshesIn(rig.cloakMirror);
  for (let { y } = box(ruff[0]).getCenter(new THREE.Vector3()); y < box(ruff[1]).max.y; y += 0.01) {
    for (let degrees = -90; degrees <= 90; degrees += 3) {
      const over = reachOf(cape, y, degrees) - reachOf(ruff, y, degrees);
      assert.ok(over <= 0, `the cape is ${over.toFixed(3)} outside the ruff at ${y.toFixed(3)} up, ${degrees} degrees`);
    }
  }
  const { x, y } = box(clasp).getCenter(new THREE.Vector3());
  const [first] = new THREE.Raycaster(new THREE.Vector3(x, y, 2), new THREE.Vector3(0, 0, -1)).intersectObject(rig.group, true);
  assert.equal(first.object, clasp);
});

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

test("a leap is the roll's pose, raised 1 m at its middle", () => {
  const rig = rigFor();
  const pose = (leap) => {
    rig.update(0, 0, { action: 'cast', castKind: 'physical', castProgress: 0.5, leap, facing: 0 });
    return [rig.rollPivot.position.y, rig.rollPivot.rotation.x].map((value) => Number(value.toFixed(4)));
  };
  assert.deepEqual(pose(0), [0.62, 0]);
  assert.deepEqual(pose(0.5), [1.62, Number(Math.PI.toFixed(4))]);
  assert.deepEqual(pose(0.25), [1.37, Number((Math.PI / 2).toFixed(4))]);
  rig.update(0, 0, { action: 'idle', facing: 0 });
  assert.equal(rig.rollPivot.position.y, 0.62);
});

/** A rig with this weapon in hand. */
function holding(gearId) {
  const rig = rigFor();
  const sheet = equip(addGear(newSheet(), gearId), 'weapon', gearId);
  rig.wear({ sheet, derived: derive(sheet) });
  return rig;
}

test('there is something to hold for every weapon, and it goes through all three swings', () => {
  for (const id of Object.keys(GEAR).filter((each) => GEAR[each].attack)) {
    const rig = holding(id);
    assert.ok(meshesIn(rig.sword).length > 0, id);
    for (const attackIndex of [0, 1, 2]) for (const attackProgress of [0, 0.3, 0.5, 0.8, 1]) {
      rig.update(1 / 60, 1, { action: 'attack', facing: 0, attackIndex, attackProgress });
      rig.group.updateWorldMatrix(true, true);
      const tip = rig.getSwordTipWorld();
      assert.ok([tip.x, tip.y, tip.z].every(Number.isFinite), id);
    }
  }
});

test('the hand is empty while what it threw is out', () => {
  const rig = holding('loyal_disc');
  const at = (attackProgress) => { rig.update(1 / 60, 1, { action: 'attack', facing: 0, attackIndex: 0, attackProgress }); return rig.sword.visible; };
  assert.deepEqual([at(0.1), at(0.5), at(1)], [true, false, true]);
  at(0.5);
  rig.update(1 / 60, 1, { action: 'walk', speed: 1, facing: 0 });
  assert.equal(rig.sword.visible, true);
});

test('a leash is let out as it is swung, and wound in after', () => {
  const rig = holding('astral_leash');
  const long = (attackProgress) => { rig.update(1 / 60, 1, { action: 'attack', facing: 0, attackIndex: 0, attackProgress }); return rig.sword.scale.y; };
  assert.ok(long(0.58) > 2.5 * long(0.1));
  assert.equal(long(1), 1);
});

test('a second class is worn as a sash with its mark, whatever the pair, and is taken off with it', () => {
  const worn = (cls, second) => {
    const rig = rigFor();
    const sheet = { ...newSheet(), cls, second };
    rig.wear({ sheet, derived: derive(sheet) });
    return { rig, count: meshesIn(rig.group).length };
  };
  for (const [cls, second] of [['lifeguard', 'electrician'], ['electrician', 'lifeguard'], ['exterminator', 'bouncer']]) {
    const one = worn(cls, null);
    const two = worn(cls, second);
    assert.ok(two.count > one.count, `${cls} and ${second}`);
    const sheet = { ...newSheet(), cls, second: null };
    two.rig.wear({ sheet, derived: derive(sheet) });
    assert.equal(meshesIn(two.rig.group).length, one.count, 'off again');
  }
});

test('the other contestant is drawn in what they have signed for, from the moment they sign', () => {
  const { game } = createSim({ seed: 'partner', fixture: true, contestants: ['Ana', 'Ben'].map((name) => ({ name, race: 'human', look: PLAIN })) });
  const [, ben] = game.contestants;
  const scene = new THREE.Scene();
  const view = new PartnerView({ game, materials: materialLibrary(), scene, isHidden: () => false });
  const drawn = () => { view.update(1 / 60, 0); return meshesIn(scene).length; };
  const ctx = { game, events: game.events };
  const plain = drawn();
  changeSheet(ctx, ben, { ...ben.sheet, cls: 'lifeguard' });
  const one = drawn();
  changeSheet(ctx, ben, { ...ben.sheet, second: 'electrician' });
  assert.ok(plain < one && one < drawn());
});

test('a portrait that is kept is drawn again once a second class is signed', async () => {
  const { kitKey } = await import('../../src/render/contestantRig.js');
  const derived = { attack: { weapon: 'fists', kind: 'melee', type: 'blunt' } };
  assert.notEqual(kitKey({ sheet: { cls: 'bouncer', second: null }, derived }), kitKey({ sheet: { cls: 'bouncer', second: 'pyromancer' }, derived }));
});
