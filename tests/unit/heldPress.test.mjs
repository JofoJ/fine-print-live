import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { local } from './helpers.mjs';

const STEP = 1 / 60;

function setup(gear = []) {
  const sim = createSim({
    seed: 'held', fixture: true, sandbox: false, contestant: { name: 'A', race: 'human', look: { body: 0, color: 0 }, gear },
  });
  const me = local(sim);
  const heard = [];
  for (const type of ['dodge', 'skillCast', 'skillFailed']) sim.game.events.on(type, (event) => heard.push({ type, ...event }));
  const run = (seconds) => { for (let i = 0; i < Math.round(seconds / STEP); i += 1) sim.game.step(); };
  return { sim, me, heard, run };
}

for (const gear of [[], ['spear_shortened'], ['warhammer_dented']]) {
  test(`a dodge pressed as a swing starts comes once it has landed: ${gear[0] ?? 'fists'}`, () => {
    const { sim, me, heard, run } = setup(gear);
    me.intent.attackPressed = true;
    sim.game.step();
    const { windup, active } = me.body.attack.record;
    me.intent.dodgePressed = true;
    sim.game.step();
    assert.ok(me.body.attack, 'a swing is not cut short');
    run(windup + active + 0.02);
    assert.deepEqual(heard.map(({ type }) => type), windup + active < 0.38 ? ['dodge'] : []);
  });
}

test('a skill pressed in a swing comes after it, before the next swing of the combo', () => {
  const { sim, me, heard, run } = setup();
  me.intent.attackPressed = true;
  sim.game.step();
  run(0.1);
  me.intent.attackPressed = true; // the second swing is asked for
  sim.game.step();
  me.intent.skillPressed[0] = true;
  sim.game.step();
  run(0.5);
  assert.equal(heard[0]?.type, 'skillCast');
  assert.equal(heard.length, 1);
});

test('a press is forgotten in the end, and by a hit', () => {
  const { sim, me, heard, run } = setup();
  me.intent.dodgePressed = true;
  sim.game.step();
  heard.length = 0;
  me.intent.dodgePressed = true; // in the roll, whose cooldown outlasts the press
  sim.game.step();
  assert.ok(me.held);
  run(0.5);
  assert.equal(me.held, null);

  const other = setup();
  other.me.intent.attackPressed = true;
  other.sim.game.step();
  other.me.intent.skillPressed[0] = true;
  other.sim.game.step();
  other.me.body.flinchTime = 0.2;
  other.run(0.6);
  assert.deepEqual(other.heard.filter(({ type }) => type === 'skillCast'), []);
});

test('the last of two early presses is the one that counts', () => {
  const { sim, me, heard, run } = setup();
  me.intent.attackPressed = true;
  sim.game.step();
  me.intent.skillPressed[0] = true;
  sim.game.step();
  me.intent.dodgePressed = true;
  sim.game.step();
  run(0.3);
  assert.deepEqual(heard.map(({ type }) => type), ['dodge']);
});
