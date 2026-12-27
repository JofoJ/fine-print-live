// Which of the weapons on offer are drawn, and for whom.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OfferView } from '../../src/render/offerView.js';
import { clearRoom, floorSim, joinAt, local } from './helpers.mjs';

test('a contestant sees what they may take, and goes on seeing the rest once they have chosen', () => {
  const sim = floorSim({ map: 'office' });
  const partner = joinAt(sim, 'c2', 0, 0);
  clearRoom(sim, 1);
  const { interactables } = sim.floor;
  interactables.offers = interactables.offers.filter(({ rack }) => !rack); // They have been to the rack.
  const view = new OfferView({ interactables, scene: new THREE.Scene(), isHidden: () => false });
  const drawnFor = (contestant) => {
    view.sync(contestant, 0);
    return view.drawn.size;
  };
  const offered = interactables.offers.length;
  assert.ok(offered > 1);
  assert.equal(drawnFor(local(sim)), offered);
  assert.equal(drawnFor(partner), offered);
  assert.equal(drawnFor(joinAt(sim, 'c3', 0, 0)), 0, 'who came too late for them');

  const { x, z } = interactables.offers[0];
  local(sim).body.setPosition(x, z, 0);
  local(sim).intent.interactPressed = true;
  sim.game.step();
  assert.equal(interactables.mayTake(1, local(sim).id), false);
  assert.equal(drawnFor(local(sim)), offered, 'the other one has yet to choose');
  view.dispose();
});
