import test from 'node:test';
import assert from 'node:assert/strict';

import { ContestantBody } from '../../src/game/contestantBody.js';
import { createContestant } from '../../src/game/contestants.js';
import { createSim } from '../../src/game/sim.js';
import { SKILLS } from '../../src/game/skills.js';
import { snapshotSim } from '../../src/game/stateHash.js';
import { InputController } from '../../src/input/input.js';
import { floorAtWorld } from '../../src/world/dungeon.js';
import { enterRoom, floorSim, local, stepFor } from './helpers.mjs';

/** Leave one rat with 1 Health alone on the floor, in a live room, with the contestant facing it. */
function faceLoneRat(sim) {
  const { enemies } = sim.floor.enemies;
  const rat = [...enemies.values()].find(({ kind }) => kind === 'rat');
  enterRoom(sim, rat.roomId);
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
  const { body } = sim.game.local();
  // Beside them as the room clears, then on them.
  body.setPosition(x + 1.3, z);
  sim.game.step();
  body.setPosition(x, z);
}

function killContestant(sim) {
  const { body } = sim.game.local();
  const hit = sim.combat.hurt(body, { amount: 999, type: 'blunt', x: body.x + 1, z: body.z });
  assert.equal(hit.killed, true);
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
  stepFor(sim, 0.2);
  assert.equal(sim.game.slain, 1);
  assert.equal(sim.pickups.coinCount, 4);
  stepFor(sim, 1);
  assert.equal(local(sim).sheet.gold, 4);
  assert.equal(sim.game.slain, 1);
});

test('the stairs end the floor once', () => {
  const sim = createSim({ seed: 'stairs' });
  const cleared = [];
  sim.game.events.on('floorCleared', (payload) => cleared.push(payload));
  standOnStairs(sim);
  stepFor(sim, 0.4);
  assert.equal(sim.game.gameState, 'playing');
  stepFor(sim, 2);
  assert.equal(sim.game.gameState, 'results');
  assert.deepEqual(cleared, [{ floor: 1, nextFloor: null, floorSeed: sim.game.floorSeed, slain: 0 }]);
});

/** A sim on the results card, with gold and kills to lose. */
function finishFloor(seed) {
  const sim = createSim({ seed });
  standOnStairs(sim);
  local(sim).sheet = { ...local(sim).sheet, gold: 7 };
  sim.game.slain = 2;
  stepFor(sim, 1);
  assert.equal(sim.game.gameState, 'results');
  return sim;
}

function assertRestarted(sim) {
  const { body } = sim.game.local();
  assert.equal(sim.game.gameState, 'playing');
  assert.deepEqual({ x: body.x, z: body.z }, sim.floor.layout.start);
  assert.equal(local(sim).sheet.gold, 0);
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
  stepFor(sim, 10);
  assert.equal(sim.game.gameState, 'results');
  assert.equal(local(sim).sheet.gold, 7);
  assert.equal(sim.game.slain, 2);
});

test('any contestant can run the floor again', () => {
  const sim = finishFloor('stairs');
  const { collision, game } = sim;
  const body = new ContestantBody({ id: 'c2', collision, ctx: local(sim).body.ctx, events: game.events });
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
    stepFor(sim, 0.5);
    assert.equal(sim.game.gameState, 'results');

    if (pressInteract === 'key') press('KeyE');
    else buttons[3].pressed = true;
    sim.game.step();
    assertRestarted(sim);
    stepFor(sim, 0.5);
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
  stepFor(sim, 1);
  assert.equal(sim.game.tick, 60);
  assert.equal(sim.game.currentRoom, null);
});

test('gold does not change once the floor is cleared', () => {
  const sim = createSim({ seed: 'stairs' });
  standOnStairs(sim);
  stepFor(sim, 1);
  assert.equal(sim.game.gameState, 'results');
  const { body } = sim.game.local();
  sim.pickups.spawnCoins(body.x, body.z, 3);
  stepFor(sim, 2);
  assert.equal(local(sim).sheet.gold, 0);
  assert.equal(sim.pickups.coinCount, 3);
});

test('death restarts the same floor', () => {
  const sim = createSim({ seed: 'death' });
  const seed = sim.game.floorSeed;
  const rooms = JSON.stringify(sim.floor.dungeon.rooms);
  const started = [];
  sim.game.events.on('runStarted', (payload) => started.push(payload));
  local(sim).sheet = { ...local(sim).sheet, gold: 7 };
  sim.game.slain = 2;
  sim.game.local().body.potions = 2;
  local(sim).body.spend('mp', 20);
  local(sim).body.spend('stamina', 20);
  killContestant(sim);
  assert.equal(sim.game.gameState, 'deathCard');
  assert.equal(sim.game.deathCard.slain, 2);

  sim.game.local().intent.attackPressed = true;
  stepFor(sim, 4.1);
  const { body } = sim.game.local();
  assert.equal(sim.game.gameState, 'playing');
  assert.equal(sim.game.deathCard, null);
  assert.equal(sim.game.floorSeed, seed);
  assert.equal(JSON.stringify(sim.floor.dungeon.rooms), rooms);
  assert.deepEqual([body.hp, body.mp, body.stamina], [64, 32, 32]);
  assert.equal(body.dead, false);
  assert.equal(body.potions, 0);
  assert.notEqual(body.action, 'attack');
  assert.equal(local(sim).sheet.gold, 0);
  assert.equal(sim.game.slain, 0);
  assert.equal(started.length, 1);
});

test('presses are dropped while the floor is not being played', () => {
  const sim = createSim({ seed: 'edges' });
  killContestant(sim);
  const { intent } = sim.game.local();
  stepFor(sim, 0.5);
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
  stepFor(sim, 0.3);
  assert.ok(body.x > bootX + 0.3, 'the first key press after boot moves the contestant');

  killContestant(sim);
  press('KeyD');
  press('Space');
  stepFor(sim, 4.2);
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
  stepFor(sim, 2);
  assert.equal(sim.game.gameState, 'deathCard');
  assert.equal(local(sim).sheet.gold, 0);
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
  stepFor(sim, 0.2);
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
  enterRoom(sim, guardian.roomId);
  sim.combat.hurt(guardian, { amount: 99, type: 'sharp', x: guardian.x, z: guardian.z, bypassGuard: true });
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
  stepFor(sim, 0.5);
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

/** Kill a room's monsters where they stand. */
function killRoom(sim, roomId) {
  for (const enemy of sim.floor.enemies.enemies.values()) {
    if (enemy.roomId !== roomId) continue;
    enemy.hp = 0;
    enemy.alive = false;
  }
}

test('clearing a room pays a quarter of the MP bar, once', () => {
  const sim = createSim({ seed: 'mp-room' });
  sim.floor.traps.enabled = false;
  const { body } = local(sim);
  const cleared = [];
  sim.game.events.on('roomCleared', (payload) => cleared.push(payload));
  const roomId = sim.floor.dungeon.keyRoomId;
  enterRoom(sim, roomId);
  assert.equal(snapshotSim(sim).rooms.rooms[roomId].state, 'live');

  body.mp = 0;
  killRoom(sim, roomId);
  sim.game.step();
  assert.deepEqual(cleared, [{ roomId }]);
  assert.equal(body.mp, 8);
  stepFor(sim, 10);
  assert.equal(body.dead, false);
  assert.deepEqual(cleared, [{ roomId }]);
  assert.equal(body.mp, 8);

  // The next load has the room to clear again.
  sim.restartFloor();
  assert.equal(body.mp, 32);
  assert.equal(sim.rooms.byId(roomId).state, 'unseen');
});

test('a room is not clear until the halves of its last slime are dead', () => {
  const sim = createSim({ seed: 'mp-room' });
  sim.floor.traps.enabled = false;
  const { enemies } = sim.floor.enemies;
  const slime = [...enemies.values()].find(({ kind }) => kind === 'slime');
  const { roomId } = slime;
  enterRoom(sim, roomId);
  const cleared = [];
  sim.game.events.on('roomCleared', (payload) => cleared.push(payload));
  killRoom(sim, roomId);
  slime.alive = true;
  slime.hp = 1;
  // Killed after the monsters' turn, as a trap does it: the halves are not out yet.
  const stop = sim.game.addSystem(() => {
    stop();
    sim.combat.hurt(slime, { amount: 12, type: 'sharp', x: slime.x, z: slime.z });
  });
  sim.game.step();
  assert.equal(slime.alive, false);
  stepFor(sim, 0.1);
  assert.deepEqual(cleared, []);
  killRoom(sim, roomId);
  sim.game.step();
  assert.deepEqual(cleared, [{ roomId }]);
});

test('a dead contestant gains nothing from a cleared room', () => {
  const sim = createSim({ seed: 'mp-room' });
  const { collision, game } = sim;
  const { x, z } = sim.floor.layout.start;
  enterRoom(sim, sim.floor.dungeon.keyRoomId);
  const body = new ContestantBody({ id: 'c2', collision, ctx: local(sim).body.ctx, events: game.events, x, z });
  game.addContestant(createContestant({ id: 'c2', body }));
  body.dead = true;
  body.mp = 0;
  local(sim).body.mp = 30;
  killRoom(sim, sim.floor.dungeon.keyRoomId);
  game.step();
  assert.equal(body.mp, 0);
  assert.equal(local(sim).body.mp, 32);
});

test('the bot finishes a floor', () => {
  const sim = createSim({ seed: 'det-a', ai: true });
  let deaths = 0;
  let finished = false;
  sim.game.events.on('contestantDied', () => { deaths += 1; });
  sim.game.events.on('floorCleared', () => { finished = true; });
  for (let i = 0; i < 180 && !finished; i += 1) stepFor(sim, 1);
  assert.equal(finished, true);
  assert.equal(deaths, 0);
});

test('the bot plays only when asked', () => {
  const quiet = createSim({ seed: 'bot' });
  stepFor(quiet, 1);
  assert.equal(quiet.game.mode, 'player');
  assert.equal(quiet.game.goal, 'idle');

  const sim = createSim({ seed: 'bot', ai: true });
  stepFor(sim, 1);
  assert.equal(sim.game.mode, 'attract');
  assert.notEqual(sim.game.goal, 'idle');
});

test('the fixture room has no monsters', () => {
  const sim = createSim({ seed: 'f', fixture: true });
  assert.equal(sim.floor.fixture, true);
  assert.equal(sim.floor.dungeon, null);
  assert.equal(sim.floor.enemies.enemies.size, 0);
  stepFor(sim, 1);
  sim.restartFloor();
  assert.equal(sim.floor.fixture, true);
});

test('the aim and skill play actions write the local Intent', () => {
  const sim = createSim({ seed: 'aim', fixture: true });
  const { intent } = sim.game.local();
  assert.equal(sim.game.act('aim', { x: 2, z: -3 }).ok, true);
  assert.deepEqual([intent.aimX, intent.aimZ, intent.hasAim], [2, -3, true]);
  assert.equal(sim.game.act('aim', { x: 'left' }).ok, false);
  assert.equal(sim.game.act('skill', { slot: 3 }).ok, true);
  assert.deepEqual(intent.skillPressed, [false, false, false, true]);
  for (const slot of [-1, 4, 1.5, undefined]) {
    assert.equal(sim.game.act('skill', { slot }).ok, false, `slot ${slot}`);
  }
});

// ---- The practice room --------------------------------------------------------

function dummiesOf(sim) {
  return [...sim.combat.targets.values()].filter(({ kind }) => kind === 'dummy');
}

const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function assertDummiesPlaced(sim) {
  const dummies = dummiesOf(sim);
  assert.deepEqual(
    dummies.map(({ name }) => name), ['PLAIN', 'WEAK TO FIRE', 'WEAK TO SHOCK', 'RESISTS SHARP', 'PLAIN'],
  );
  assert.deepEqual(dummies.map(({ weak }) => weak), [[], ['fire'], ['shock'], [], []]);
  assert.deepEqual(dummies.map(({ resist }) => resist), [[], [], [], ['sharp'], []]);
  for (const { x, z, hp, maxHp, radius } of dummies) {
    assert.deepEqual([hp, maxHp], [600, 600]);
    assert.ok(apart({ x, z }, sim.floor.layout.start) >= 3, `too near the start: ${x}, ${z}`);
    assert.ok(sim.collision.isFree(x, z, radius), `not on free floor: ${x}, ${z}`);
    const cell = sim.floor.navGrid.worldToCell(x, z);
    assert.equal(sim.floor.navGrid.isBlocked(cell.ix, cell.iz), false);
  }
  const [, , shock, one, two] = dummies;
  for (const [a, b] of [[shock, one], [shock, two], [one, two]]) assert.ok(apart(a, b) <= 2.5);
  for (const a of dummies) for (const b of dummies) assert.ok(a === b || apart(a, b) >= 1, 'on top of each other');
}

test('a sandbox has five dummies, on a generated floor too', () => {
  const practice = createSim({ seed: 'practice', fixture: true });
  assertDummiesPlaced(practice);
  assert.deepEqual(dummiesOf(practice).map(({ x, z }) => [x, z]), [
    [-3.2, -0.4], [-1.2, -3.2], [3.1, -0.9], [2.3, -2.7], [4.4, -2.5],
  ]);
  // Floors with room for all of it. On a tight one the group spreads out: sandbox.test.mjs.
  for (const seed of ['s1', 's2', 's4']) assertDummiesPlaced(createSim({ seed, sandbox: true }));
});

test('a sharp hit is halved on RESISTS SHARP, and whole on WEAK TO SHOCK', () => {
  const sim = createSim({ seed: 'practice', fixture: true });
  const lost = (name) => {
    const dummy = dummiesOf(sim).find((entry) => entry.name === name);
    return sim.combat.hurt(dummy, { amount: 20, type: 'sharp', x: dummy.x - 1, z: dummy.z }).damage;
  };
  assert.deepEqual([lost('RESISTS SHARP'), lost('WEAK TO SHOCK')], [10, 20]);
});

test('only a sandbox has dummies, every skill and a full loadout', () => {
  const plain = createSim({ seed: 'practice', fixture: true, sandbox: false });
  assert.equal(dummiesOf(plain).length, 0);
  assert.deepEqual(local(plain).derived.known, ['stapler', 'walk_it_off']);
  assert.deepEqual(local(plain).sheet.loadout, ['stapler', 'walk_it_off', null, null]);

  const sandbox = createSim({ seed: 'practice', fixture: true });
  assert.deepEqual(local(sandbox).derived.known, Object.keys(SKILLS));
  assert.deepEqual(
    local(sandbox).sheet.loadout,
    ['hot_coffee', 'localized_weather', 'extension_cord', 'stapler'],
  );
});

test('a dead dummy comes back after 3 s where it stood, as good as new', () => {
  const sim = createSim({ seed: 'practice', fixture: true });
  const dummy = dummiesOf(sim)[2];
  const spot = { x: dummy.x, z: dummy.z };
  sim.combat.applyStatus(dummy, 'soaked', 60);
  sim.combat.heal(dummy, 50, 60);
  dummy.x += 0.5; // It has been pushed about.
  sim.combat.hurt(dummy, { amount: 9999, type: 'blunt', x: dummy.x - 1, z: dummy.z, knockback: 4 });
  // Whatever a corpse was given must not come back with it.
  dummy.statuses.bleeding = { time: 60, sourceId: null, tick: 0, owed: 0, mult: 1 };
  dummy.regen = { perSecond: 1, time: 60, owed: 0 };

  stepFor(sim, 2.9);
  assert.equal(dummy.alive, false);
  stepFor(sim, 0.2);
  const back = sim.combat.byId(dummy.id);
  assert.deepEqual([back.alive, back.hp, back.name], [true, 600, 'WEAK TO SHOCK']);
  assert.deepEqual({ x: back.x, z: back.z }, spot);
  assert.deepEqual([back.vx, back.vz, back.stagger, back.deadTimer], [0, 0, 0, 0]);
  assert.deepEqual([back.statuses, back.regen], [{}, null]);
  assert.equal(dummiesOf(sim).length, 5);

  // And again: the timer starts over.
  sim.combat.hurt(back, { amount: 9999, type: 'blunt', x: back.x - 1, z: back.z });
  stepFor(sim, 2.9);
  assert.equal(back.alive, false);
  stepFor(sim, 0.2);
  assert.equal(back.alive, true);
});

test('a restart sets the dummies up again', () => {
  const sim = createSim({ seed: 'practice', fixture: true });
  sim.combat.hurt(dummiesOf(sim)[0], { amount: 9999, type: 'blunt', x: 0, z: 0 });
  sim.restartFloor();
  assertDummiesPlaced(sim);
  assert.deepEqual(snapshotSim(sim).floor.dummies, dummiesOf(sim).map(({ id, x, z }) => ({ id, x, z })));
});

test('what a target is called and suffers can be read from outside', () => {
  const sim = createSim({ seed: 's1', sandbox: true });
  const dummy = dummiesOf(sim)[1];
  const [enemy] = sim.floor.enemies.enemies.values();
  enterRoom(sim, enemy.roomId);
  for (const target of [dummy, enemy]) sim.combat.applyStatus(target, 'soaked', 5);
  const entry = sim.combat.getInfo().targets.find(({ id }) => id === dummy.id);
  assert.deepEqual([entry.name, entry.statuses], ['WEAK TO FIRE', ['soaked']]);
  const info = sim.floor.enemies.getInfo().enemies.find(({ id }) => id === enemy.id);
  assert.deepEqual([info.name, info.statuses], [enemy.bossName, ['soaked']]);
});

// ---- Safe rooms ---------------------------------------------------------------

const monstersOf = (sim) => [...sim.floor.enemies.enemies.values()];

test('no monster is in a safe room or a corridor', () => {
  for (let i = 0; i < 20; i += 1) {
    const sim = floorSim({ seed: `rooms-${i}` });
    const { dungeon } = sim.floor;
    for (const monster of monstersOf(sim)) {
      assert.equal(dungeon.rooms[monster.roomId].kind, 'sealed');
      assert.equal(floorAtWorld(dungeon, monster.x, monster.z).type, 'room');
    }
    for (const room of dungeon.rooms) {
      assert.equal(monstersOf(sim).some(({ roomId }) => roomId === room.id), room.kind === 'sealed');
    }
  }
});

test('a room filled twice gets the same monsters at the same posts', () => {
  const sim = floorSim();
  const { enemies, dungeon } = sim.floor;
  const posts = (roomId) => monstersOf(sim)
    .filter((monster) => monster.roomId === roomId)
    .map(({ kind, x, z }) => ({ kind, x, z }));
  const refill = (roomId) => {
    enemies.clearEnemies();
    enemies.populateRoom(roomId);
    return posts(roomId);
  };
  const sealed = dungeon.rooms.filter(({ kind }) => kind === 'sealed').map(({ id }) => ({ id, loaded: posts(id) }));
  for (const { id, loaded } of sealed) {
    const first = refill(id);
    assert.ok(first.length > 0);
    assert.deepEqual(refill(id), first);
    assert.deepEqual(first, loaded);
  }
  enemies.clearEnemies();
  enemies.populateRoom(dungeon.safeRoomId);
  enemies.populateRoom(dungeon.startRoomId);
  assert.equal(monstersOf(sim).length, 0);
});

test('traps keep floor time, so a restart sets them off as a new floor does', () => {
  const fresh = floorSim();
  stepFor(fresh, 1);
  const sim = floorSim();
  stepFor(sim, 5);
  sim.restartFloor();
  assert.equal(sim.floor.time, 0);
  assert.equal(local(sim).body.facing, 0);
  assert.equal(snapshotSim(sim).floor.time, 0);
  stepFor(sim, 1);
  assert.ok(fresh.floor.traps.traps.length > 0);
  assert.ok(Math.abs(sim.floor.time - 1) < 1e-9);
  assert.deepEqual(sim.floor.traps.snapshot(), fresh.floor.traps.snapshot());
});

test('a floor loads and restarts with the contestant facing 0, by the cot', () => {
  const sim = floorSim();
  const { body } = local(sim);
  const cot = sim.floor.layout.plans.get(sim.floor.dungeon.startRoomId).stations.find(({ kind }) => kind === 'cot');
  assert.deepEqual({ x: body.x, z: body.z }, cot.wake);
  body.facing = 2;
  sim.restartFloor();
  assert.equal(body.facing, 0);
});
