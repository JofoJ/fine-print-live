// Shaders are built ahead one after another, once a floor is on the screen, and again after the graphics
// card was lost. That the shelf holds one of everything is for tests/e2e/shaders.spec.js.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { buildFigure } from '../../src/render/monsterFigures.js';
import { ShaderShelf } from '../../src/render/shaderShelf.js';

/** A shelf over a graphics card that has done with a shader when `finish` is called, or at once. */
function shelfOver(t, { atOnce = false, canTell = true } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const programs = [];
  const card = { lost: false, asked: [] };
  const scene = new THREE.Scene();
  const renderer = {
    info: { programs }, extensions: { has: (name) => canTell && name === 'KHR_parallel_shader_compile' }, getContext: () => ({ isContextLost: () => card.lost }),
  };
  const ask = (object) => {
    card.asked.push(object);
    if (programs.some(({ key }) => key === object.material.uuid)) return;
    programs.push({ key: object.material.uuid, ready: atOnce, isReady() { return this.ready; } });
  };
  let now = 1000;
  const shelf = new ShaderShelf({ renderer, scene, ask, clock: () => now });
  const finish = () => { for (const program of programs) program.ready = true; };
  /** So many frames, each so long after the one before, and the time between them. */
  const draw = (count, ms = 16) => {
    for (let i = 0; i < count; i += 1) {
      now += ms;
      shelf.frameDrawn();
      t.mock.timers.tick(ms);
    }
  };
  return { shelf, scene, programs, card, finish, draw };
}

test('nothing is asked for before a floor is on the screen, and then one after another', (t) => {
  const { shelf, programs, finish, draw } = shelfOver(t);
  draw(1);
  shelf.floorUp();
  draw(1);
  assert.equal(programs.length, 0);
  draw(5);
  assert.equal(programs.length, 1, 'the second waits for the first');
  finish();
  draw(5);
  assert.equal(programs.length, 2);
});

test('nothing is asked for while the game itself waits for a shader', (t) => {
  const { shelf, programs, card, draw } = shelfOver(t, { atOnce: true });
  draw(1);
  shelf.floorUp();
  programs.push({ key: 'of the game', ready: false, isReady() { return this.ready; } });
  draw(10);
  assert.equal(card.asked.length, 0);
});

test('nothing is asked for while frames come late, and it goes on once they do not', (t) => {
  const { shelf, programs, draw } = shelfOver(t, { atOnce: true });
  shelf.floorUp();
  draw(50, 60);
  assert.equal(programs.length, 0);
  draw(3);
  assert.equal(programs.length, 3);
  draw(1, 200);
  assert.equal(programs.length, 3);
});

test('where the browser cannot tell when a shader is ready, nothing is built ahead', (t) => {
  const { shelf, scene, card, draw } = shelfOver(t, { atOnce: true, canTell: false });
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
  shelf.floorUp();
  draw(50);
  assert.equal(card.asked.length, 0);
  assert.equal(shelf.timer, null);
});

test('all of the shelf is asked for once, and then no more is done', (t) => {
  const { shelf, programs, card, draw } = shelfOver(t, { atOnce: true });
  shelf.floorUp();
  draw(100);
  assert.equal(programs.length, shelf.shelf.length);
  assert.equal(card.asked.length, shelf.shelf.length);
  assert.equal(shelf.waiting.length, 0);
  assert.equal(shelf.timer, null);
});

test('nothing on the shelf is ever in the scene', (t) => {
  const { shelf, scene, draw } = shelfOver(t, { atOnce: true });
  shelf.floorUp();
  draw(100);
  assert.equal(scene.children.length, 0);
  assert.ok(shelf.shelf.every((mesh) => mesh.parent === null));
});

test('what stands in the rooms is asked for too, once for each material', (t) => {
  const { shelf, scene, programs, card, draw } = shelfOver(t, { atOnce: true });
  const wood = new THREE.MeshStandardMaterial();
  const room = new THREE.Group();
  room.visible = false; // nobody has seen it
  room.add(new THREE.Mesh(new THREE.BoxGeometry(), wood), new THREE.Mesh(new THREE.BoxGeometry(), wood));
  scene.add(room);
  shelf.floorUp();
  draw(100);
  assert.equal(programs.length, shelf.shelf.length + 1);
  assert.equal(card.asked.filter(({ material }) => material === wood).length, 1);
});

test('a material on two kinds of mesh is asked for with both, as each has a shader of its own', (t) => {
  const { shelf, scene, card, draw } = shelfOver(t, { atOnce: true });
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true });
  const belt = new THREE.Mesh(new THREE.BoxGeometry(), painted);
  const treads = new THREE.InstancedMesh(new THREE.BoxGeometry(), painted, 4); // walkwayView.js has both
  const sheet = new THREE.Mesh(new THREE.BoxGeometry().deleteAttribute('normal'), painted);
  Object.entries({ belt, treads, sheet }).forEach(([name, mesh]) => { mesh.name = name; });
  scene.add(belt, treads, sheet, new THREE.Mesh(new THREE.BoxGeometry(), painted));
  shelf.floorUp();
  draw(100);
  assert.deepEqual(card.asked.filter(({ material }) => material === painted).map(({ name }) => name), ['belt', 'treads', 'sheet']);
});

test('a lost graphics card is asked for nothing, and once it is back for all of it', (t) => {
  const { shelf, programs, card, draw } = shelfOver(t, { atOnce: true });
  shelf.floorUp();
  draw(4);
  const had = programs.length;
  assert.ok(had > 0);
  card.lost = true;
  draw(50);
  assert.equal(programs.length, had);
  card.lost = false;
  programs.length = 0;
  shelf.floorUp();
  draw(100);
  assert.equal(programs.length, shelf.shelf.length);
});

test('a graphics card that refuses to be asked ahead is asked once for each floor, and the game goes on', (t) => {
  const { shelf, draw } = shelfOver(t, { atOnce: true });
  t.mock.method(console, 'warn', () => {});
  let asked = 0;
  shelf.ask = () => { asked += 1; throw new Error('no shader today'); };
  shelf.floorUp();
  draw(100);
  assert.deepEqual([asked, shelf.waiting.length, shelf.timer], [1, 0, null]);
  shelf.floorUp();
  draw(100);
  assert.equal(asked, 2);
  assert.equal(console.warn.mock.callCount(), 2);
});

test('a new floor drops what was still to be built for the last', (t) => {
  const { shelf, scene } = shelfOver(t);
  const last = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  scene.add(last);
  shelf.floorUp();
  scene.remove(last);
  shelf.floorUp();
  assert.deepEqual(shelf.waiting, shelf.shelf);
});

test('every monster is painted like the one on the shelf, whatever floor it is of', () => {
  for (const kind of Object.keys(LIVE_MONSTERS)) {
    const { solid, glow, arm, folded } = buildFigure(kind);
    for (const geometry of [solid, glow, arm?.solid, folded].filter(Boolean)) {
      assert.ok(geometry.hasAttribute('normal'), kind);
      assert.equal(geometry.getAttribute('color')?.itemSize, 3, kind);
    }
  }
});
