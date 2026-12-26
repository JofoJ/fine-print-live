// What is drawn of the running order, for the stand-in country of billingHelpers.mjs. It asks the shapes and what shows when. Whether
// theirs is told from ours at a glance is for a picture to say.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BillingView, vanStand } from '../../src/render/billingView.js';
import { floorAtWorld } from '../../src/world/dungeon.js';
import { BARN, BEANS, FLOCK, KEEPSIDE, LOWER, MILL, country, nameOf, roomIdOf, stand } from './billingHelpers.mjs';

function viewOf(sim, { isHidden = () => false, billing = sim.game.billing } = {}) {
  const scene = new THREE.Scene();
  const view = new BillingView({ scene, dungeon: sim.floor.dungeon, billing, isHidden });
  const enemies = new Map();
  /** What shows at a place, `seconds` into the picture. */
  const shown = (seconds, state = sim.game.billing) => {
    view.sync(state, enemies, seconds);
    const { places, ...rest } = view.getInfo();
    return { ...rest, places: Object.fromEntries(places.map((place, i) => [nameOf(sim, sim.game.billing.places[i].roomId), place])) };
  };
  return { view, scene, shown, enemies };
}

test('a place shows whose it is, and the three headliners have a star over them whoever has them', () => {
  const sim = country();
  stand(sim, [[LOWER, 'ours'], [FLOCK, 'theirs']]);
  const { places } = viewOf(sim).shown(0);
  assert.deepEqual(places[LOWER], { theirs: false, ours: true, open: false, star: false });
  assert.deepEqual(places[FLOCK], { theirs: true, ours: false, open: false, star: true });
  assert.deepEqual(places[KEEPSIDE], { theirs: false, ours: false, open: true, star: false });
  assert.deepEqual(Object.entries(places).filter(([, { star }]) => star).map(([name]) => name).sort(), [BEANS, FLOCK, MILL].sort());
});

test('nothing on the ground tells of a place that nobody has seen', () => {
  const sim = country();
  stand(sim, [[LOWER, 'ours'], [FLOCK, 'theirs']]);
  const { places } = viewOf(sim, { isHidden: () => true }).shown(0);
  for (const [name, { theirs, ours, open }] of Object.entries(places)) assert.deepEqual([theirs, ours, open], [false, false, false], name);
});

test('the van stands outside each place, with room for it, and drives from the last to the next', () => {
  const sim = country();
  const { dungeon } = sim.floor;
  for (const { roomId } of sim.game.billing.places) {
    const { x, z } = vanStand(dungeon, roomId);
    assert.notEqual(sim.rooms.roomAt({ x, z })?.id, roomId, nameOf(sim, roomId));
    assert.equal(floorAtWorld(dungeon, x, z)?.type, 'corridor', `${nameOf(sim, roomId)}: it stands on the land`);
  }
  const { shown } = viewOf(sim);
  const [first, next] = [BARN, KEEPSIDE].map((name) => roomIdOf(sim, name));
  const state = (to) => ({ ...sim.game.billing, van: { at: null, to } });
  const spot = (roomId) => { const { x, z } = vanStand(dungeon, roomId); return { x, z, visible: true }; };
  assert.deepEqual(shown(0, state(first)).van, spot(first), 'there from the start, with no drive');
  shown(10, state(next));
  const { van } = shown(12, state(next));
  assert.notDeepEqual(van, spot(first));
  assert.notDeepEqual(van, spot(next));
  assert.deepEqual(shown(15, state(next)).van, spot(next));
  assert.equal(shown(16, { ...sim.game.billing, van: { at: null, to: null } }).van.visible, false);
});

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
