// The bot that plays as a person does, by which the floors are measured.

import test from 'node:test';
import assert from 'node:assert/strict';
import { RNG } from '../../src/core/rng.js';
import { FIRST_TIMER, PERSON, PersonHabits } from '../../src/game/botPerson.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { local } from './helpers.mjs';

const habits = (seed = 'person') => new PersonHabits(new RNG(seed));

test('it does something about half of the dangers it sees, and makes up its mind once for each', () => {
  const person = habits();
  let acted = 0;
  for (let i = 0; i < 400; i += 1) {
    const first = person.reacts(`danger ${i}`, i, null);
    if (first) acted += 1;
    for (const later of [0.1, 0.2]) assert.equal(person.reacts(`danger ${i}`, i + later, null), first);
  }
  assert.ok(Math.abs(acted / 400 - PERSON.dodges) < 0.08, `${acted} of 400`);
});

test('it is never quicker than a person, however early the wind-up can be read', () => {
  const person = habits();
  for (let i = 0; i < 50; i += 1) {
    for (let step = 0; step * (1 / 60) < PERSON.reaction - 0.01; step += 1) {
      assert.equal(person.reacts(`swing ${i}`, i + step / 60, 0.9), false);
    }
  }
  const late = Array.from({ length: 50 }, (_, i) => {
    person.reacts(`blow ${i}`, 100 + i, 0.2);
    return person.reacts(`blow ${i}`, 100 + i + PERSON.reaction, 0.4) || person.reacts(`blow ${i}`, 100 + i + PERSON.reaction, 0.8);
  });
  assert.ok(late.includes(true) && late.includes(false));
});

test('it uses its skills in its own time, and never two close together', () => {
  const sim = createSim({ seed: 'casts', floor: 1, ai: 'firstTimer' });
  sim.game.mode = 'attract';
  const at = [];
  sim.game.events.on('skillCast', () => at.push(sim.game.time));
  for (let i = 0; i < 60 * 90; i += 1) sim.game.step();
  assert.ok(at.length >= 5, `${at.length} casts`);
  const gaps = at.slice(1).map((time, i) => time - at[i]);
  assert.ok(Math.min(...gaps) >= FIRST_TIMER.skillPause[0] - 0.7, `${gaps.map((gap) => gap.toFixed(1))}`);
});

/** What it did in its first four minutes on Floor 1, and the hash after each second. */
function play(seed) {
  const sim = createSim({ seed, floor: 1, ai: 'person' });
  sim.game.mode = 'attract';
  const did = { skills: 0, points: 0, dodges: 0, cleared: 0 };
  sim.game.events.on('skillCast', () => { did.skills += 1; });
  sim.game.events.on('roomCleared', () => { did.cleared += 1; });
  sim.game.events.on('commandDone', ({ type }) => { if (type === 'spendPoints') did.points += 1; });
  const hashes = [];
  for (let second = 0; second < 240; second += 1) {
    for (let step = 0; step < 60; step += 1) sim.game.step();
    hashes.push(hashSim(sim));
  }
  return { hashes, did: { ...did, dodges: sim.ai.dodgePresses }, sheet: local(sim).sheet };
}

test('it clears rooms with its skills, spends its points at a cot, and plays the same twice', () => {
  const first = play('person');
  assert.ok(first.did.cleared >= 2, JSON.stringify(first.did));
  assert.ok(first.did.skills >= 3 && first.did.points >= 1 && first.did.dodges >= 1, JSON.stringify(first.did));
  assert.deepEqual(play('person').hashes, first.hashes);
});
