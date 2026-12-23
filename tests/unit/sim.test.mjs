import test from 'node:test';
import assert from 'node:assert/strict';

import { ContestantBody } from '../../src/game/contestantBody.js';
import { createContestant } from '../../src/game/contestants.js';
import { createSim } from '../../src/game/sim.js';
import { InputController } from '../../src/input/input.js';

function advance(sim, seconds) {
  const outcome = sim.game.act('advance', { seconds });
  assert.equal(outcome.ok, true, outcome.error);
}

/** Leave one rat with 1 hp alone on the floor, with the contestant facing it. */
function faceLoneRat(sim) {
  const { enemies } = sim.floor.enemies;
  const rat = [...enemies.values()].find(({ kind }) => kind === 'rat');
  for (const id of [...enemies.keys()]) {
    if (id === rat.id) continue;
    enemies.delete(id);
    sim.combat.targets.delete(id);
  }
  rat.hp = 1;
  const { body } = sim.game.local();
  body.setPosition(rat.x - 0.8, rat.z);
  body.facing = Math.atan2(rat.x - body.x, rat.z - body.z);
  return rat;
}

function standOnStairs(sim) {
  sim.floor.enemies.clearEnemies();
  sim.floor.traps.enabled = false;
  sim.game.hasKey = true;
  sim.floor.interactables.openAllDoors();
  const { x, z } = sim.floor.interactables.stairs;
  sim.game.local().body.setPosition(x, z);
}

function killContestant(sim) {
  const { body } = sim.game.local();
  assert.equal(body.takeDamage(999, body.x + 1, body.z), true);
}

test('a floor runs in Node', () => {
  const sim = createSim({ seed: 's1' });
  assert.equal(sim.game.contestants.length, 1);
  assert.equal(sim.game.localId, 'c1');
  assert.ok(sim.floor.enemies.enemies.size > 0);
  assert.equal(sim.floor.fixture, false);
  assert.ok(sim.floor.layout.colliders.length > 0);
  assert.equal(sim.game.act('advance', { seconds: 5 }).ok, true);
});

test('a seed is required, and may be a number', () => {
  assert.throws(() => createSim(), TypeError);
  assert.throws(() => createSim({}), TypeError);
  assert.throws(() => createSim({ seed: null }), TypeError);
  assert.throws(() => createSim({ seed: '' }), TypeError);
  assert.equal(createSim({ seed: 12345 }).game.floorSeed, createSim({ seed: '12345' }).game.floorSeed);
  assert.equal(createSim({ seed: 0 }).game.floorSeed, createSim({ seed: '0' }).game.floorSeed);
});

test('a kill pays coins and counts', () => {
  const sim = createSim({ seed: 'kill' });
  faceLoneRat(sim);
  sim.game.act('attack');
  // Look before the coins are old enough to fly to the contestant.
  advance(sim, 0.2);
  assert.equal(sim.game.slain, 1);
  assert.equal(sim.pickups.coinCount, 4);
  advance(sim, 1);
  assert.equal(sim.game.gold, 4);
  assert.equal(sim.game.slain, 1);
});

test('the stairs end the floor once', () => {
  const sim = createSim({ seed: 'stairs' });
  const cleared = [];
  sim.game.events.on('floorCleared', (payload) => cleared.push(payload));
  standOnStairs(sim);
  advance(sim, 0.4);
  assert.equal(sim.game.gameState, 'playing');
  advance(sim, 2);
  assert.equal(sim.game.gameState, 'results');
  assert.deepEqual(cleared, [{ floorSeed: sim.game.floorSeed, gold: 0, slain: 0 }]);
});

/** A sim on the results card, with gold and kills to lose. */
function finishFloor(seed) {
  const sim = createSim({ seed });
  standOnStairs(sim);
  sim.game.gold = 7;
  sim.game.slain = 2;
  advance(sim, 1);
  assert.equal(sim.game.gameState, 'results');
  return sim;
}

function assertRestarted(sim) {
  const { body } = sim.game.local();
  assert.equal(sim.game.gameState, 'playing');
  assert.deepEqual({ x: body.x, z: body.z }, sim.floor.layout.start);
  assert.equal(sim.game.gold, 0);
  assert.equal(sim.game.slain, 0);
}

test('an interact press on the results card runs the floor again', () => {
  const sim = finishFloor('stairs');
  const { floorSeed } = sim.game;
  sim.game.local().intent.interactPressed = true;
  sim.game.step();
  assertRestarted(sim);
  assert.equal(sim.game.floorSeed, floorSeed);
  assert.equal(sim.game.local().intent.interactPressed, false);
});

test('the results card stays up until interact is pressed', () => {
  const sim = finishFloor('stairs');
  sim.game.act('attack');
  advance(sim, 10);
  assert.equal(sim.game.gameState, 'results');
  assert.equal(sim.game.gold, 7);
  assert.equal(sim.game.slain, 2);
});

test('any contestant can run the floor again', () => {
  const sim = finishFloor('stairs');
  const { collision, combat, game } = sim;
  const body = new ContestantBody({ id: 'c2', collision, combat, events: game.events });
  const { intent } = game.addContestant(createContestant({ id: 'c2', body }));
  intent.interactPressed = true;
  game.step();
  assertRestarted(sim);
});

test('E and the pad reach the results card, and nothing else held there carries over', () => {
  for (const pressInteract of ['key', 'pad']) {
    const sim = finishFloor('stairs');
    const windowTarget = new EventTarget();
    const buttons = [0, 1, 2, 3].map(() => ({ pressed: false }));
    const input = new InputController({
      game: sim.game, windowTarget, navigatorTarget: { getGamepads: () => [{ axes: [0, 0], buttons }] },
    });
    sim.onBeforeStep((dt) => input.update(dt));
    const press = (code, repeat = false) => windowTarget
      .dispatchEvent(Object.assign(new Event('keydown'), { code, repeat }));

    press('KeyD');
    press('Space');
    press('KeyE', true); // held since before the card came up
    advance(sim, 0.5);
    assert.equal(sim.game.gameState, 'results');

    if (pressInteract === 'key') press('KeyE');
    else buttons[3].pressed = true;
    sim.game.step();
    assertRestarted(sim);
    advance(sim, 0.5);
    const { body } = sim.game.local();
    assert.equal(body.action, 'idle');
    assert.deepEqual({ x: body.x, z: body.z }, sim.floor.layout.start);
  }
});

test('a press can be read by every system in the step, and is gone by the next', () => {
  const sim = createSim({ seed: 'skills', fixture: true });
  const { intent } = sim.game.local();
  const atStart = [];
  const afterBody = [];
  sim.onBeforeStep(() => atStart.push(intent.skillPressed[0]));
  sim.game.addSystem(() => afterBody.push(intent.skillPressed[0]));
  intent.skillPressed[0] = true;
  sim.game.step();
  sim.game.step();
  assert.deepEqual(atStart, [true, false]);
  assert.deepEqual(afterBody, [true, false]);
});

test('a sim with no local contestant still steps', () => {
  const sim = createSim({ seed: 's1' });
  sim.game.localId = 'nobody';
  advance(sim, 1);
  assert.equal(sim.game.tick, 60);
  assert.equal(sim.game.currentRoom, null);
});

test('gold does not change once the floor is cleared', () => {
  const sim = createSim({ seed: 'stairs' });
  standOnStairs(sim);
  advance(sim, 1);
  assert.equal(sim.game.gameState, 'results');
  const { body } = sim.game.local();
  sim.pickups.spawnCoins(body.x, body.z, 3);
  advance(sim, 2);
  assert.equal(sim.game.gold, 0);
  assert.equal(sim.pickups.coinCount, 3);
});

test('death restarts the same floor', () => {
  const sim = createSim({ seed: 'death' });
  const seed = sim.game.floorSeed;
  const rooms = JSON.stringify(sim.floor.dungeon.rooms);
  const started = [];
  sim.game.events.on('runStarted', (payload) => started.push(payload));
  sim.game.gold = 7;
  sim.game.slain = 2;
  sim.game.local().body.potions = 2;
  killContestant(sim);
  assert.equal(sim.game.gameState, 'deathCard');
  assert.equal(sim.game.deathCard.slain, 2);

  sim.game.local().intent.attackPressed = true;
  advance(sim, 4.1);
  const { body } = sim.game.local();
  assert.equal(sim.game.gameState, 'playing');
  assert.equal(sim.game.deathCard, null);
  assert.equal(sim.game.floorSeed, seed);
  assert.equal(JSON.stringify(sim.floor.dungeon.rooms), rooms);
  assert.equal(body.hp, body.maxHp);
  assert.equal(body.dead, false);
  assert.equal(body.potions, 0);
  assert.notEqual(body.action, 'attack');
  assert.equal(sim.game.gold, 0);
  assert.equal(sim.game.slain, 0);
  assert.equal(started.length, 1);
});

test('presses are dropped while the floor is not being played', () => {
  const sim = createSim({ seed: 'edges' });
  killContestant(sim);
  const { intent } = sim.game.local();
  advance(sim, 0.5);
  intent.attackPressed = true;
  intent.interactPressed = true;
  intent.skillPressed[1] = true;
  sim.game.step();
  assert.equal(intent.attackPressed, false);
  assert.equal(intent.interactPressed, false);
  assert.equal(intent.skillPressed[1], false);
});

test('a key held on the death card does nothing on the restarted floor', () => {
  const sim = createSim({ seed: 'held' });
  const windowTarget = new EventTarget();
  const input = new InputController({ game: sim.game, windowTarget, navigatorTarget: {} });
  sim.onBeforeStep((dt) => input.update(dt));
  sim.floor.enemies.clearEnemies();
  const press = (code) => windowTarget.dispatchEvent(Object.assign(new Event('keydown'), { code }));
  const { body } = sim.game.local();

  const bootX = body.x;
  press('KeyD');
  advance(sim, 0.3);
  assert.ok(body.x > bootX + 0.3, 'the first key press after boot moves the contestant');

  killContestant(sim);
  press('KeyD');
  press('Space');
  advance(sim, 4.2);
  assert.equal(sim.game.gameState, 'playing');
  assert.equal(body.action, 'idle');
  const { start } = sim.floor.layout;
  assert.deepEqual({ x: body.x, z: body.z }, start);
});

test('a dead contestant collects nothing', () => {
  const sim = createSim({ seed: 'dead' });
  killContestant(sim);
  const { body } = sim.game.local();
  sim.pickups.spawnCoins(body.x, body.z, 3);
  advance(sim, 2);
  assert.equal(sim.game.gameState, 'deathCard');
  assert.equal(sim.game.gold, 0);
  assert.equal(sim.pickups.coinCount, 3);
});

test('a restart repeats the drops as well as the floor', () => {
  const sim = createSim({ seed: 'drops' });
  const drops = () => {
    for (let i = 0; i < 10; i += 1) {
      sim.game.events.emit('kill', { kind: 'skeleton', x: i, z: 0 });
    }
    sim.game.events.emit('chestOpened', { chestId: -1, x: 0, z: 0 });
    const place = ({ x, z, vx, vz }) => ({ x, z, vx, vz });
    return { coins: sim.pickups.coins.map(place), potions: sim.pickups.potions.map(place) };
  };
  const first = drops();
  assert.ok(first.coins.length > 0 && first.potions.length > 0);
  sim.restartFloor();
  assert.equal(sim.pickups.coinCount, 0);
  assert.deepEqual(drops(), first);
});

test('restarting does not pile up listeners', () => {
  const sim = createSim({ seed: 'listeners' });
  const base = sim.game.events.listenerCount();
  sim.restartFloor();
  assert.equal(sim.game.events.listenerCount(), base);
  for (let i = 0; i < 9; i += 1) sim.restartFloor();
  assert.equal(sim.game.events.listenerCount(), base);
  // One kill still counts once.
  faceLoneRat(sim);
  sim.game.act('attack');
  advance(sim, 0.2);
  assert.equal(sim.game.slain, 1);
});

test('opening a chest frees the ground it stood on', () => {
  const sim = createSim({ seed: 's1' });
  const { navGrid, interactables, enemies, traps } = sim.floor;
  enemies.clearEnemies();
  traps.enabled = false;
  const chest = interactables.chests[0];
  const cell = navGrid.worldToCell(chest.x, chest.z);
  assert.equal(navGrid.isBlocked(cell.ix, cell.iz), true);
  sim.game.local().body.setPosition(chest.x + 0.9, chest.z);
  sim.game.act('interact');
  sim.game.step();
  assert.equal(chest.opened, true);
  assert.equal(navGrid.isBlocked(cell.ix, cell.iz), false);
});

test('the key guardian drops the key', () => {
  const sim = createSim({ seed: 's1' });
  const guardian = [...sim.floor.enemies.enemies.values()].find((enemy) => enemy.keyGuardian);
  sim.combat.applySwing({
    x: guardian.x, z: guardian.z, facing: 0, range: 0.1, arcHalf: Math.PI, damage: 99, knockback: 0, bypassGuard: true,
  });
  assert.ok(sim.pickups.key);
});

test('onBeforeStep runs before the contestant is stepped', () => {
  const sim = createSim({ seed: 'hook', fixture: true });
  const calls = [];
  sim.onBeforeStep((dt, time) => {
    calls.push({ dt, time });
    sim.game.local().intent.attackPressed = true;
  });
  sim.game.step();
  assert.deepEqual(calls, [{ dt: 1 / 60, time: 1 / 60 }]);
  assert.equal(sim.game.local().body.action, 'attack');
});

test('the play actions drive the local contestant', () => {
  const sim = createSim({ seed: 'acts', fixture: true });
  const { body, intent } = sim.game.local();
  assert.equal(sim.game.act('move', { x: 1, z: 0 }).ok, true);
  advance(sim, 0.5);
  assert.ok(body.x > 0.3);
  sim.game.act('releaseMove');
  assert.equal(intent.moveX, 0);
  sim.game.act('dodge');
  sim.game.step();
  assert.equal(body.action, 'dodge');
  sim.game.act('potion');
  assert.equal(intent.restorativePressed, true);
  assert.equal(sim.game.act('move', { x: 'left' }).ok, false);
});

test('the bot plays only when asked', () => {
  const quiet = createSim({ seed: 'bot' });
  advance(quiet, 1);
  assert.equal(quiet.game.mode, 'player');
  assert.equal(quiet.game.goal, 'idle');

  const sim = createSim({ seed: 'bot', ai: true });
  advance(sim, 1);
  assert.equal(sim.game.mode, 'attract');
  assert.notEqual(sim.game.goal, 'idle');
});

test('the fixture room has no monsters', () => {
  const sim = createSim({ seed: 'f', fixture: true });
  assert.equal(sim.floor.fixture, true);
  assert.equal(sim.floor.dungeon, null);
  assert.equal(sim.floor.enemies.enemies.size, 0);
  advance(sim, 1);
  sim.restartFloor();
  assert.equal(sim.floor.fixture, true);
});
