import assert from 'node:assert/strict';

import { createSim } from '../../src/game/sim.js';

/** The empty practice room, with nothing refilled for free unless asked. */
export function practiceSim(options = {}) {
  return createSim({ seed: 'practice', fixture: true, sandbox: false, ...options });
}

/** A generated floor of six rooms. */
export function floorSim(options = {}) {
  return createSim({ seed: 'rooms', ...options });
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

/** Give the local contestant these four slots, and know what is in them. */
export function withLoadout(sim, slots) {
  const me = local(sim);
  me.known = slots.filter(Boolean);
  me.loadout = [...slots];
}

/** An open room, 24 m across, with the contestant at the origin, facing +z. */
export function openRoom(sim) {
  sim.collision.clear();
  sim.collision.setBounds({ minX: -12, maxX: 12, minZ: -12, maxZ: 12 });
  local(sim).body.setPosition(0, 0, 0);
}

/** A dummy that lives through anything a test does to it, as the combatant itself. */
export function dummyAt(sim, x, z, hp = 600) {
  return sim.combat.byId(sim.combat.spawnDummy({ x, z, hp }).id);
}
