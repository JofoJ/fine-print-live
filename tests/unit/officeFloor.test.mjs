import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { local, press, stepFor } from './helpers.mjs';

const STEP = 1 / 60;
const officeSim = (options = {}) => createSim({ seed: 'office', map: 'office', ...options });
const roomNamed = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name);

function interactAt(sim, x, z) {
  local(sim).body.setPosition(x, z, 0);
  press(sim, 'interactPressed');
  stepFor(sim, STEP);
  local(sim).intent.interactPressed = false;
}

test('Interact shows what a speaker with plain lines says a line at a time, and then nothing', () => {
  const sim = officeSim();
  const dot = sim.floor.interactables.speakers.find(({ id }) => id === 'dot');
  sim.people.personOf = () => null; // As on a floor whose people have no more than their lines.
  dot.lines = ['One.', 'Two.', 'Three.'];
  const heard = [];
  sim.game.events.on('lineSpoken', ({ id, line }) => heard.push([id, line]));
  const reading = () => sim.floor.interactables.readingOf('c1');
  assert.equal(reading(), null);
  for (let line = 0; line < dot.lines.length; line += 1) {
    interactAt(sim, dot.x - 0.9, dot.z);
    assert.deepEqual(reading(), { id: 'dot', name: dot.name, text: dot.lines[line], line, of: dot.lines.length });
  }
  interactAt(sim, dot.x - 0.9, dot.z);
  assert.equal(reading(), null);
  assert.deepEqual(heard, dot.lines.map((_, i) => ['dot', i]));
});

test('the speaker in reach is the one a press would start', () => {
  const sim = officeSim();
  const { interactables } = sim.floor;
  const dot = interactables.speakers.find(({ id }) => id === 'dot');
  assert.equal(interactables.speakerInReach({ x: dot.x - 0.9, z: dot.z, statuses: {} })?.id, 'dot');
  assert.equal(interactables.speakerInReach({ x: dot.x - 4, z: dot.z, statuses: {} }), null);
});

test('walking off ends what someone was saying', () => {
  const sim = officeSim();
  const dot = sim.floor.interactables.speakers.find(({ id }) => id === 'dot');
  interactAt(sim, dot.x - 0.9, dot.z);
  assert.ok(sim.floor.interactables.readingOf('c1'));
  local(sim).body.setPosition(dot.x - 5, dot.z, 0);
  stepFor(sim, STEP);
  assert.equal(sim.floor.interactables.readingOf('c1'), null);
});

test('no line is long, and none speaks of turns', () => {
  for (const { name, lines } of officeSim().floor.interactables.speakers) {
    assert.ok(name.length <= 26, name);
    for (const line of lines) {
      assert.ok(line.length <= 120, line);
      assert.doesNotMatch(line, /\bturns?\b|gauge|\brow\b/i);
    }
  }
});

test('a crate in a sealed room stays shut until the room is cleared, then pays what the map says', () => {
  const sim = officeSim();
  const room = roomNamed(sim, 'Copy Room');
  const crate = sim.floor.interactables.chests.find(({ roomId }) => roomId === room.id);
  const refused = [];
  sim.game.events.on('chestSealed', ({ chestId }) => refused.push(chestId));
  interactAt(sim, crate.x + 1.1, crate.z);
  assert.equal(crate.opened, false);
  assert.deepEqual(refused, [crate.id]);

  sim.floor.enemies.removeRoom(room.id);
  sim.floor.interactables.openRoom(room.id);
  interactAt(sim, crate.x + 1.1, crate.z);
  assert.equal(crate.opened, true);
  assert.equal(sim.pickups.coins.reduce((sum, { value }) => sum + value, 0) + local(sim).sheet.gold, 15);
});

test('the lobby crate opens at once, and holds a healing potion', () => {
  const sim = officeSim();
  const crate = sim.floor.interactables.chests.find(({ roomId }) => roomId === sim.floor.dungeon.startRoomId);
  interactAt(sim, crate.x - 1.1, crate.z);
  assert.equal(crate.opened, true);
  assert.equal(sim.pickups.items.filter(({ itemId }) => itemId === 'healing_potion').length + (local(sim).sheet.items.healing_potion ?? 0), 1);
});

test('the hazards of the office cut', () => {
  const sim = officeSim();
  assert.deepEqual(sim.floor.traps.traps.map(({ kind }) => kind), ['blade', 'spikes', 'spikes']);
  const types = [];
  sim.game.events.on('contestantHit', ({ type }) => types.push(type));
  const trap = sim.floor.traps.traps[1];
  local(sim).body.setPosition(trap.x, trap.z, 0);
  sim.floor.traps.triggerTrap(trap);
  assert.deepEqual(types, ['sharp']);
});

test('the office plays the same twice from one seed', () => {
  const run = () => {
    const sim = officeSim();
    const { intent } = local(sim);
    const hashes = [];
    for (let i = 0; i < 1500; i += 1) {
      Object.assign(intent, { moveX: i < 700 ? 1 : Math.sin(i / 40), moveZ: i < 700 ? 0 : Math.cos(i / 40) });
      intent.attackPressed = i % 20 === 0;
      intent.interactPressed = i % 30 === 0;
      stepFor(sim, STEP);
      if (i % 300 === 0) hashes.push(hashSim(sim));
    }
    return hashes;
  };
  assert.deepEqual(run(), run());
});
