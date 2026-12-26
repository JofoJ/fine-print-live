// What is drawn of the running order in a fight, for the stand-in country of billingHelpers.mjs. Whose a place is, and the van, are
// asked in doubleBookedFloor.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BillingView } from '../../src/render/billingView.js';
import { BARN, FLOCK, LOWER, country, roomIdOf, stand } from './billingHelpers.mjs';

function viewOf(sim, { billing = sim.game.billing } = {}) {
  const scene = new THREE.Scene();
  const view = new BillingView({ scene, billing });
  const enemies = new Map();
  /** What shows, `seconds` into the picture. */
  const shown = (seconds, state = sim.game.billing) => {
    view.sync(state, enemies, seconds);
    return view.getInfo();
  };
  return { view, scene, shown, enemies };
}

test('there is a light on a star who has walked on, for a while, and none on one who was there', () => {
  const sim = country();
  const { shown, enemies } = viewOf(sim);
  enemies.set('e9', { alive: true, x: 3, z: 4 });
  const on = { roomId: roomIdOf(sim, BARN), of: 4, star: 'e9' };
  assert.equal(shown(0, { ...sim.game.billing, on: { ...on, booked: false } }).light, false);
  assert.equal(shown(1, { ...sim.game.billing, on: { ...on, booked: true } }).light, true);
  assert.equal(shown(9, { ...sim.game.billing, on: { ...on, booked: true } }).light, false);
});

test('the floor that turns is drawn while it does, and at no other time', () => {
  const sim = country();
  const { shown } = viewOf(sim);
  const last = (round) => ({ ...sim.game.billing, last: { round } });
  assert.equal(shown(0, last(null)).round, false);
  assert.equal(shown(1, last({ x: 1, z: 2, radius: 3.2, phase: 'turning', left: 2 })).round, true);
});

test('a floor that nobody has booked has none of it, and all of it is let go', () => {
  const sim = country();
  const none = viewOf(sim, { billing: null });
  none.view.sync(null, new Map(), 0);
  assert.equal(none.view.group.children.length, 0);
  const { view, scene } = viewOf(sim);
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('drawing it changes nothing of the state', () => {
  const sim = country();
  stand(sim, [[LOWER, 'ours'], [FLOCK, 'theirs']]);
  const before = JSON.stringify(sim.game.billing);
  const { shown } = viewOf(sim);
  for (let i = 0; i < 30; i += 1) shown(i / 5);
  assert.equal(JSON.stringify(sim.game.billing), before);
});
