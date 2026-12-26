// What is drawn of Floor 15's crew and its two bosses follows from their state: showView.js.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stepFor } from './helpers.mjs';
import { STEP, duel, only } from './monsterHelpers.mjs';
import { drawApplause } from '../../src/render/hud/applauseMark.js';
import { ShowView } from '../../src/render/showView.js';

const viewOf = (isHidden = () => false) => new ShowView({ scene: new THREE.Scene(), isHidden });
const of = (sim) => ({ enemies: sim.floor.enemies.enemies });

test('a balloon, a hug, a count, a note and a parcel are each drawn while they are there, and not after', () => {
  const { sim, enemy, spawn } = duel('unabridged_soprano', { gap: 5 });
  const [bag, mascot, dancer] = ['goody_bag', 'fond_mascot', 'keen_choreographer'].map((kind, i) => spawn(kind, { x: i * 2 - 2, z: -3 }));
  const view = viewOf();
  view.sync(of(sim), 0);
  assert.deepEqual([view.balloons, view.hugs, view.notes, view.rings, view.beats].map(({ mesh }) => mesh.count), [0, 0, 0, 0, 1]);
  Object.assign(enemy, { loud: 3, balloon: 4 });
  mascot.holding = { id: 'x', left: 1, next: 1 };
  bag.parcels = [{ id: 1, x: 2, z: 2, left: 1 }];
  const before = JSON.stringify([enemy.loud, bag.parcels, mascot.holding, dancer.beat]);
  view.sync(of(sim), 0.1);
  assert.deepEqual([view.balloons, view.hugs, view.notes, view.rings, view.beats].map(({ mesh }) => mesh.count), [1, 1, 3, 1, 1]);
  assert.equal(JSON.stringify([enemy.loud, bag.parcels, mascot.holding, dancer.beat]), before, 'the view changes nothing');
  assert.equal(viewOf(() => true).getInfo().beats, 0);
  view.dispose();
});

test('of the act one is shut and the other open, and in the air both are open', () => {
  const { sim, enemy: first } = duel('the_warm_up', { gap: 8 });
  for (let i = 0; i < 60; i += 1) { only(first); stepFor(sim, STEP); }
  const view = viewOf();
  view.sync(of(sim), 1);
  assert.deepEqual([view.shells.mesh.count, view.stars.mesh.count, view.mics.mesh.count], [1, 1, 1]);
  Object.assign(first.mic, { at: 'air', to: 'second', left: 1, of: 1.25, x: 0, z: 0, fromX: 0, fromZ: 0 });
  view.sync(of(sim), 1.1);
  assert.deepEqual([view.shells.mesh.count, view.stars.mesh.count, view.mics.mesh.count, view.rings.mesh.count], [0, 2, 1, 1]);
  assert.ok(view.dashes.mesh.count > 3);
});

test('the Host has a Wheel and a dial, and once he has given the lights away there is the dark', () => {
  const { sim, enemy: host } = duel('the_other_host', { gap: 8 });
  only(host);
  stepFor(sim, STEP * 3);
  const view = viewOf();
  view.sync(of(sim), 0);
  view.sync(of(sim), 0.1);
  assert.deepEqual([view.getInfo().stage, view.getInfo().dark], [true, false]);
  Object.assign(host.show, { applause: 2, dark: true, lights: [{ x: 0, z: 0 }, { x: 3, z: 0 }, { x: 0, z: 3 }] });
  for (let i = 0; i < 30; i += 1) view.sync(of(sim), 0.2 + i * 0.05);
  assert.equal(view.getInfo().dark, true);
  assert.deepEqual(view.stage.lamps.map(({ lamp }) => lamp.scale.x > 0.9), [false, false, false, true, true, false]);
  view.sync({ enemies: new Map() }, 3);
  assert.equal(view.getInfo().stage, false);
  view.dispose();
});

test('the marks on his bar are told by shape, and light up from the middle', () => {
  const colours = (applause) => {
    const used = [];
    const ctx = { set fillStyle(value) { used.push(value); }, fillRect() {} };
    drawApplause(ctx, applause, { x: 100, y: 10, scale: 2 });
    return used.slice(1, 7);
  };
  const out = colours(0)[0];
  assert.deepEqual(colours(0), Array(6).fill(out));
  assert.deepEqual(colours(-2).map((each) => each === out), [true, false, false, true, true, true]);
  assert.deepEqual(colours(3).map((each) => each === out), [true, true, true, false, false, false]);
});
