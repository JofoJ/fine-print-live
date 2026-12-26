import test from 'node:test';
import assert from 'node:assert/strict';

import { createSim } from '../../src/game/sim.js';
import { healthFactor } from '../../src/game/party.js';

const simFor = (count, options = { floor: 1 }) => createSim({ seed: 'party', contestants: Array(count).fill(null), ...options });
const healths = (sim) => [...sim.floor.enemies.enemies.values()].map(({ maxHp }) => maxHp);
const step = (sim, seconds) => { for (let i = 0; i < seconds * 60; i += 1) sim.game.step(); };

test('monsters have more Health for two, and less again when one leaves', () => {
  const [one, two] = [simFor(1), simFor(2)];
  assert.deepEqual(healths(two), healths(one).map((hp) => Math.round(hp * healthFactor(2))));
  const [monster] = two.floor.enemies.enemies.values();
  monster.hp = monster.maxHp / 2;
  two.game.removeContestant('c2');
  healths(two).forEach((hp, i) => assert.ok(Math.abs(hp - healths(one)[i]) <= 1));
  assert.ok(Math.abs(monster.hp / monster.maxHp - 0.5) < 0.05);
});

test('a kind may have a Health of its own for two, and keeps to it when one leaves', () => {
  const [one, two] = [1, 2].map((count) => simFor(count, { floor: 12 }));
  const [alone, together] = [one, two].map((sim) => [...sim.floor.enemies.enemies.values()].find(({ kind }) => kind === 'the_receiver'));
  assert.ok(healthFactor(2, 'the_receiver') > healthFactor(2));
  assert.equal(together.maxHp, Math.round(alone.maxHp * healthFactor(2, 'the_receiver')));
  two.game.removeContestant('c2');
  assert.ok(Math.abs(together.maxHp - alone.maxHp) <= 1);
});

test('a hit stops the clock for one alone and not for two', () => {
  const [one, two] = [simFor(1, { fixture: true }), simFor(2, { fixture: true })];
  for (const { game } of [one, two]) game.triggerHitPause(0.05);
  assert.deepEqual([one, two].map(({ game }) => game.hitPause), [0.05, 0]);
});

test('contestants start side by side, none in another', () => {
  for (const options of [{ floor: 1 }, { floor: 2 }, { floor: 3 }]) {
    const [a, b] = simFor(2, options).game.contestants.map(({ body }) => body);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1, JSON.stringify(options));
  }
});

test('the stairs wait for both, and one who leaves is not waited for', () => {
  const sim = simFor(2);
  const { game, floor, rooms } = sim;
  const { stairs } = floor.interactables;
  const heard = [];
  game.events.on('stairsWaiting', () => heard.push('waiting'));
  rooms.byId(floor.dungeon.exitRoomId).state = 'cleared';
  step(sim, 0.1);
  const [a, b] = game.contestants.map(({ body }) => body);
  a.setPosition(stairs.x, stairs.z, 0);
  step(sim, 1);
  assert.equal(game.gameState, 'playing');
  assert.deepEqual(heard, ['waiting']);
  b.setPosition(stairs.x, stairs.z, 0);
  step(sim, 1);
  assert.equal(game.gameState, 'results');

  const alone = simFor(2);
  alone.rooms.byId(alone.floor.dungeon.exitRoomId).state = 'cleared';
  step(alone, 0.1);
  alone.game.contestants[0].body.setPosition(stairs.x, stairs.z, 0);
  step(alone, 0.5);
  alone.game.removeContestant('c2');
  step(alone, 1);
  assert.equal(alone.game.gameState, 'results');
});

test('one who leaves in the middle of a fight leaves nothing broken behind', () => {
  const sim = createSim({ seed: 'leaver', fixture: true, monsters: 4, contestants: [null, null] });
  const { game } = sim;
  const [, leaver] = game.contestants;
  const skills = ['hot_coffee', 'localized_weather', 'extension_cord', 'stapler'];
  for (let tick = 0; tick < 240; tick += 1) {
    Object.assign(leaver.intent, { hasAim: true, aimX: -2.5, aimZ: 2.5 });
    if (tick % 30 === 0) leaver.intent.skillPressed[(tick / 30) % skills.length] = true;
    game.step();
  }
  game.removeContestant(leaver.id);
  step(sim, 12); // Its zones, bolts and Burning run out, and what it Taunted finds somebody else.
  assert.equal(game.contestants.length, 1);
});

for (const [name, left] of [['still falling', 0.5], ['on the floor', -5]]) {
  test(`one who leaves with a live drop ${name} takes it with them, and the other plays on`, () => {
    const sim = createSim({ seed: 'leaver', fixture: true, contestants: [null, null] });
    const { game, sponsors } = sim;
    const entry = { kind: 'item', itemId: 'healing_potion', count: 1 };
    const dropFor = (contestantId) => ({ id: `drop_${contestantId}`, contestantId, sponsorId: 'grubb', entry, x: 50, z: 50, left });
    sponsors.drops.push(dropFor('c1'), dropFor('c2'));
    sponsors.lent.c2 = { slot: 'restorative', was: null, itemId: 'healing_potion' };
    game.removeContestant('c2');
    step(sim, 10);
    assert.deepEqual(sponsors.drops.map(({ id }) => id), ['drop_c1'], 'only the drop of the one who stays');
    assert.deepEqual(sponsors.lent, {});
  });
}

test('one who is down when the other takes the stairs comes along, on their feet', () => {
  const sim = simFor(2);
  const { game, floor, rooms, combat } = sim;
  const { stairs } = floor.interactables;
  rooms.byId(floor.dungeon.exitRoomId).state = 'cleared';
  step(sim, 0.1);
  const [a, b] = game.contestants.map(({ body }) => body);
  a.setPosition(stairs.x, stairs.z, 0);
  combat.hurt(b, { amount: 1e6, type: 'blunt', x: b.x + 1, z: b.z, knockback: 0 });
  step(sim, 0.2);
  assert.equal(b.alive, false);
  step(sim, 0.5);
  assert.equal(game.gameState, 'results');
  game.contestants[0].intent.interactPressed = true;
  step(sim, 0.2);
  assert.deepEqual([game.floorNumber, game.gameState], [2, 'playing']);
  assert.deepEqual(game.contestants.map(({ body }) => body.alive && body.hp === body.maxHp), [true, true]);
});

test('one who went down far away gets up there, and the stairs wait until they come', () => {
  const sim = simFor(2);
  const { game, floor, rooms, combat } = sim;
  const { stairs } = floor.interactables;
  rooms.byId(floor.dungeon.exitRoomId).state = 'cleared';
  step(sim, 0.1);
  const [a, b] = game.contestants.map(({ body }) => body);
  combat.hurt(b, { amount: 1e6, type: 'blunt', x: b.x + 1, z: b.z, knockback: 0 });
  step(sim, 2);
  assert.equal(b.alive, true);
  a.setPosition(stairs.x, stairs.z, 0);
  step(sim, 60);
  assert.equal(game.gameState, 'playing');
  b.setPosition(stairs.x, stairs.z, 0);
  step(sim, 1);
  assert.equal(game.gameState, 'results');
});
