// What the plays draw on the floor is what the rules go by.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { inLine } from '../../src/game/shapes.js';
import { PlayView } from '../../src/render/playView.js';

test('a strip is drawn where it hurts, whichever way it runs, and is gone with the play', () => {
  const scene = new THREE.Scene();
  const view = new PlayView({ scene });
  const lanes = [{ x: 4, z: -3, facing: 0, length: 9, width: 2 }, { x: 4, z: -3, facing: Math.PI / 2, length: 12, width: 1.5 }];
  view.sync({ id: 'rows', beat: 0, lanes, warn: { left: 0.5, total: 1 } }, {}, 1);
  scene.updateMatrixWorld(true);
  const meshes = view.group.children[0].children.filter(({ visible }) => visible);
  assert.equal(meshes.length, 4);
  const at = (mesh, across, along) => {
    const { x, z } = new THREE.Vector3(across, 0, along).applyMatrix4(mesh.matrixWorld);
    return { x, z, radius: 0 };
  };
  lanes.forEach((lane, i) => {
    const edge = meshes[i * 2];
    for (const [across, along] of [[0, 0.02], [0, 0.98], [0.48, 0.5], [-0.48, 0.5]]) assert.ok(inLine(lane, at(edge, across, along)), `lane ${i}`);
    for (const [across, along] of [[0, -0.05], [0, 1.05], [0.55, 0.5], [-0.55, 0.5]]) assert.ok(!inLine(lane, at(edge, across, along)), `past lane ${i}`);
  });
  view.sync(null, {}, 2);
  assert.equal(view.group.children.length, 0);
  assert.equal(view.drawn, null);
});
