import assert from 'node:assert/strict';

import { createSim } from '../../src/game/sim.js';

/** The empty practice room, with nothing refilled for free unless asked. */
export function practiceSim(options = {}) {
  return createSim({ seed: 'practice', fixture: true, sandbox: false, ...options });
}

export function stepFor(sim, seconds) {
  const outcome = sim.game.act('advance', { seconds });
  assert.equal(outcome.ok, true, outcome.error);
}

/** The local contestant. */
export function local(sim) {
  return sim.game.local();
}

/** Press once: `press(sim, 'dodgePressed')`, or `press(sim, 'skillPressed', 2)`. */
export function press(sim, field, index) {
  const { intent } = local(sim);
  if (index === undefined) intent[field] = true;
  else intent[field][index] = true;
}
