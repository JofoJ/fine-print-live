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
  for (const type of ['dodge', 'skillCast', 'skillFailed', 'itemStarted']) sim.game.events.on(type, (event) => heard.push({ type, ...event }));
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

test('a swing that has landed gives way to a skill or a bite, and the combo goes on after it', () => {
  for (const field of ['skillPressed', 'restorativePressed']) {
    const { sim, me, heard, run } = setup(['warhammer_dented']);
    me.sheet = { ...me.sheet, items: { stale_bagel: 1 }, belt: { ...me.sheet.belt, restorative: 'stale_bagel' } };
    me.body.hp = 10;
    me.intent.attackPressed = true;
    sim.game.step();
    const { windup, active, recovery } = me.body.attack.record;
    if (field === 'skillPressed') me.intent.skillPressed[0] = true;
    else me.intent[field] = true;
    sim.game.step();
    assert.deepEqual(heard, [], 'not before it has landed');
    run(windup + active + 0.02);
    assert.equal(heard.length, 1, `${field}, with ${recovery} s of the swing to go`);
    assert.notEqual(me.cast, null);
    assert.equal(me.body.attack, null);
  }
});

test('a skill that is refused breaks off no swing', () => {
  const { sim, me, heard, run } = setup();
  me.cooldowns[me.sheet.loadout[0]] = 9;
  me.intent.attackPressed = true;
  sim.game.step();
  run(me.body.attack.record.windup + me.body.attack.record.active + 0.02);
  me.intent.skillPressed[0] = true;
  sim.game.step();
  assert.equal(heard[0].reason, 'cooldown');
  assert.ok(me.body.attack);
});

test('an attack pressed in a roll or a cast comes after it, and a held one makes nothing else wait', () => {
  for (const first of ['dodgePressed', 'skillPressed']) {
    const { sim, me, run } = setup();
    if (first === 'dodgePressed') me.intent.dodgePressed = true;
    else me.intent.skillPressed[0] = true;
    sim.game.step();
    while (first === 'skillPressed' ? me.cast?.phase !== 'recovery' : me.body.dodge.time < 0.2) sim.game.step();
    me.intent.attackPressed = true;
    sim.game.step();
    assert.equal(me.body.attack, null);
    for (let i = 0; i < 24 && !me.body.attack; i += 1) sim.game.step();
    assert.ok(me.body.attack, first);
    run(1);
  }
  const { sim, me, heard } = setup();
  me.intent.skillPressed[0] = true;
  for (let i = 0; i < 40; i += 1) {
    me.intent.attackPressed = true;
    if (i === 5) me.intent.dodgePressed = true;
    sim.game.step();
  }
  assert.ok(heard.some(({ type }) => type === 'dodge'), 'J held down');
});

test('a press as the longest cast begins is still there when it ends', () => {
  const { sim, me } = setup();
  me.intent.skillPressed[0] = true;
  sim.game.step();
  me.cast.time -= 1; // as one that takes a second longer
  me.intent.attackPressed = true;
  sim.game.step();
  for (let i = 0; i < 180 && me.cast; i += 1) sim.game.step();
  for (let i = 0; i < 2; i += 1) sim.game.step();
  assert.ok(me.body.attack);
});

test('what is asked for while reeling from a hit comes as it ends', () => {
  const { sim, me, heard, run } = setup();
  me.body.flinchTime = 0.2;
  me.intent.dodgePressed = true;
  sim.game.step();
  run(0.3);
  assert.deepEqual(heard.map(({ type }) => type), ['dodge']);
});
