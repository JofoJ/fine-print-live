// What is drawn on the floor of a room ends at its walls.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FieldView } from '../../src/render/fieldView.js';
import { createEdges, fitEdges } from '../../src/render/roomEdges.js';
import { TelegraphView } from '../../src/render/telegraphView.js';
import { duel, windUp } from './monsterHelpers.mjs';

const room = { x: -3, z: -2, width: 6, depth: 10 };
const isKept = (planes, x, z) => planes.every((plane) => plane.distanceToPoint(new THREE.Vector3(x, 0, z)) >= 0);

test('the planes keep the floor of the room and nothing past its walls', () => {
  const planes = createEdges();
  assert.ok(isKept(planes, 500, -500));
  fitEdges(planes, room);
  for (const [x, z] of [[-2.9, -1.9], [2.9, 7.9], [0, 0]]) assert.ok(isKept(planes, x, z), `${x}, ${z}`);
  for (const [x, z] of [[-3.1, 0], [3.1, 0], [0, -2.1], [0, 8.1]]) assert.ok(!isKept(planes, x, z), `${x}, ${z}`);
  fitEdges(planes, null);
  assert.ok(isKept(planes, 500, -500));
});

/** The clipping planes of all that is showing in a scene. */
function planesIn(scene) {
  const found = [];
  scene.traverseVisible(({ material }) => { if (material) found.push(material.clippingPlanes); });
  return found;
}

test('a warning, a mark and a spreading ring are cut off at the walls', () => {
  const { sim, enemy } = duel('shredder');
  windUp(sim, enemy, 'confetti');
  const warnings = new THREE.Scene();
  new TelegraphView({ scene: warnings, isHidden: () => false, isWall: () => false, roomAt: () => room }).sync(sim.floor.enemies.enemies);

  const fields = {
    zones: [{ id: 1, skillId: 'red_flag', x: 0, z: 0, radius: 9, delay: 1, duration: 0, time: 0.5 }],
    waves: [{ id: 1, skillId: 'restructure', x: 0, z: 0, radius: 9, width: 0.8 }],
    projectiles: [],
  };
  const marks = new THREE.Scene();
  new FieldView({ fields, game: sim.game, materials: null, scene: marks, isHidden: () => false, roomAt: () => room }).sync();

  for (const scene of [warnings, marks]) {
    const planes = planesIn(scene);
    assert.ok(planes.length >= 2);
    for (const each of planes) assert.ok(isKept(each, 2.9, 7.9) && !isKept(each, 3.1, 0) && !isKept(each, 0, 8.1));
  }
});
