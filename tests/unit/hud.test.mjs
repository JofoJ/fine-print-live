// What the HUD keeps between frames, read back from a canvas that draws nothing.

import test from 'node:test';
import assert from 'node:assert/strict';

import { Hud } from '../../src/render/hud.js';
import { local, practiceSim } from './helpers.mjs';

test('a new run clears a running flash of the skill bar', () => {
  const sim = practiceSim();
  const canvas = { width: 1280, height: 720, getContext: () => ({}) };
  const hud = new Hud({ canvas, game: sim.game, isHidden: () => false });
  const flashes = () => hud.getInfo().skills.map(({ flash }) => flash);

  sim.game.events.emit('hastened', { id: local(sim).id, seconds: 1 });
  assert.deepEqual(flashes(), [0.4, 0.4, 0, 0]);
  sim.game.events.emit('runStarted', { seed: sim.game.runSeed });
  assert.deepEqual(flashes(), [0, 0, 0, 0]);
});
