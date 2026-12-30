import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Lamps } from '../../src/render/lamps.js';

const lampsAt = (...xs) => xs.map((x) => ({ x, z: 0, color: 0xffffff, intensity: 10, distance: 8 }));
const lit = (scene) => scene.children.filter(({ intensity }) => intensity > 0).map(({ position }) => position.x).sort((a, b) => a - b);
const settle = (lamps, x) => { for (let i = 0; i < 120; i += 1) lamps.update({ x, z: 0 }, 1 / 60); };

test('the nearest lamps are lit, and the count of lights never changes', () => {
  const scene = new THREE.Scene();
  const lamps = new Lamps(scene);
  lamps.addRoom(0, lampsAt(0, 1, 2, 3, 4, 5, 6, 7));
  lamps.addRoom(1, lampsAt(40, 41));
  settle(lamps, 0);
  assert.deepEqual(lit(scene), [0, 1, 2, 3, 4, 5]);
  const count = scene.children.length;
  settle(lamps, 41);
  assert.deepEqual(lit(scene), [4, 5, 6, 7, 40, 41]);
  assert.equal(scene.children.length, count);
});

test('a room nobody has seen keeps its lamps out, and a floor without lamps has no lights', () => {
  const scene = new THREE.Scene();
  const lamps = new Lamps(scene);
  lamps.addRoom(0, []);
  assert.equal(scene.children.length, 0);
  lamps.addRoom(1, lampsAt(3));
  lamps.setRoomSeen(1, false);
  settle(lamps, 0);
  assert.deepEqual(lit(scene), []);
  lamps.setRoomSeen(1, true);
  settle(lamps, 0);
  assert.deepEqual(lit(scene), [3]);
  lamps.clear();
  assert.equal(scene.children.length, 0);
});
