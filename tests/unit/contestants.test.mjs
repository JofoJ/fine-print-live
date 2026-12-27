import test from 'node:test';
import assert from 'node:assert/strict';

import { CombatSystem } from '../../src/game/combat.js';
import { ContestantBody } from '../../src/game/contestantBody.js';
import { createContestant } from '../../src/game/contestants.js';
import { BOSS_CONFIGS, EnemySystem } from '../../src/game/enemies.js';
import { Game } from '../../src/game/game.js';
import { InteractableSystem } from '../../src/game/interactables.js';
import { PickupSystem } from '../../src/game/pickups.js';
import { learnEarned, newSheet } from '../../src/game/sheet.js';
import { createStats } from '../../src/game/stats.js';
import { pickTarget } from '../../src/game/targeting.js';
import { TrapSystem } from '../../src/game/traps.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { NavGrid } from '../../src/world/navigation.js';

const STEP = 1 / 60;
const BOUNDS = { minX: -12, maxX: 12, minZ: -12, maxZ: 12 };

/** An open room with one contestant per position, ids c1, c2, ... */
function makeRoom(positions) {
  const game = new Game({ seed: 'contestants' });
  const collision = new CollisionWorld({ bounds: BOUNDS });
  const combat = new CombatSystem({ events: game.events, game, collision });
  const ctx = { game, combat, events: game.events, collision, fields: null };
  positions.forEach(({ x, z }, index) => {
    const id = `c${index + 1}`;
    const body = new ContestantBody({ id, collision, ctx, events: game.events, x, z });
    game.addContestant(createContestant({ id, body }));
  });
  game.localId = 'c1';
  const navGrid = new NavGrid({ bounds: BOUNDS, collision });
  const enemies = new EnemySystem({
    collision, navGrid, combat, contestants: game.contestants, events: game.events, game,
  });
  return { game, collision, combat, navGrid, enemies, contestants: game.contestants };
}

function makeTraps(room, trapSlots) {
  return new TrapSystem({
    dungeon: {},
    plans: new Map([[0, { roomId: 0, trapSlots }]]),
    navGrid: room.navGrid,
    combat: room.combat,
    contestants: room.contestants,
    events: room.game.events,
    game: room.game,
  });
}

test('a body needs no model', () => {
  const body = new ContestantBody({ id: 'c1', collision: new CollisionWorld(), x: 0, z: 0 });
  for (let i = 0; i < 60; i += 1) body.update(STEP, i / 60, { moveX: 1, moveZ: 0 });
  assert.ok(body.x > 1);
  assert.equal(typeof body.pose.action, 'string');
});

test('each step of a living body counts a new pose, and a dead one none', () => {
  const body = new ContestantBody({ id: 'c1', collision: new CollisionWorld(), x: 0, z: 0 });
  const combat = new CombatSystem();
  let time = 0;
  const step = (intent = {}) => {
    const before = body.poseSeq;
    time += STEP;
    body.update(STEP, time, intent);
    return body.poseSeq - before;
  };
  const presses = { attack: 'attackPressed', dodge: 'dodgePressed' };
  assert.ok(step() > 0, 'idle');
  assert.ok(step({ moveX: 1, moveZ: 0 }) > 0, 'walk');
  for (const [action, field] of Object.entries(presses)) {
    body.hp = 1;
    assert.ok(step({ [field]: true }) > 0, `${action} starts`);
    assert.equal(body.action, action);
    for (let i = 0; i < 90; i += 1) assert.ok(step() > 0, `${action} tick ${i}`);
  }
  body.hp = body.maxHp;
  combat.hurt(body, { amount: 1, type: 'blunt', x: 1, z: 0 });
  assert.ok(step() > 0, 'flinch');
  assert.equal(body.action, 'flinch');

  const placed = body.poseSeq;
  body.setPosition(1, 1);
  assert.ok(body.poseSeq > placed, 'placed');

  combat.hurt(body, { amount: 999, type: 'blunt', x: 1, z: 0, dot: true });
  assert.equal(body.dead, true);
  assert.equal(step({ moveX: 1, moveZ: 0 }), 0);
});

test('the game finds the local contestant by id, not by position in the list', () => {
  const { game } = makeRoom([{ x: 0, z: 0 }, { x: 3, z: 0 }]);
  assert.equal(game.local().id, 'c1');
  game.localId = 'c2';
  assert.equal(game.local(), game.contestants[1]);
  game.localId = 'nobody';
  assert.equal(game.local(), null);
  assert.throws(() => game.addContestant(game.contestants[0]), /c1/);
});

test('state lists every contestant as plain data', () => {
  const { game } = makeRoom([{ x: 0, z: 0 }, { x: 3, z: 0 }]);
  const state = game.state();
  assert.equal(state.localId, 'c1');
  assert.deepEqual(state.contestants.map((entry) => entry.id), ['c1', 'c2']);
  assert.deepEqual(state.contestants[1], {
    id: 'c2', x: 3, z: 0, vx: 0, vz: 0, facing: 0.22, action: 'idle',
    hp: 64, maxHp: 64, mp: 32, maxMp: 32, stamina: 32, maxStamina: 32, level: 1,
    stats: { brawn: 5, reflex: 5, grit: 5, smarts: 5, charm: 5 }, dead: false,
    loadout: ['stapler', 'walk_it_off', null, null], spare: [null, null, null, null], bar: 0, cooldowns: {}, encore: { charge: 0, act: null }, cast: null,
    name: null, race: null, look: null, cls: null, second: null, countersign: null, xp: 0, unspent: 0,
    gold: 0, banked: 0, items: { stale_bagel: 2, smelling_salts: 1, stasis_plate: 1 }, locker: {},
    belt: { restorative: 'stale_bagel', gadget: null }, gear: {}, equipped: {}, known: ['stapler', 'walk_it_off'],
    skillLevels: { attack: 1, stapler: 1, walk_it_off: 1 },
    audience: { viewers: 200, resting: 200, subscribers: 0, pending: 0, peak: 200, full: false, fill: 0, perks: false },
  });
  assert.equal('hero' in state, false);
});

/** What a level 1 sheet with these stats of its own learns, beside what every new one knows. */
function learnedAt(stats) {
  const { sheet } = learnEarned({ ...newSheet(), stats: createStats(stats) });
  return { known: Object.keys(sheet.skills), loadout: sheet.loadout, spare: sheet.spare };
}

test('a stat of 16 teaches each of its skills up to there', () => {
  assert.deepEqual(learnedAt({ brawn: 16 }), {
    known: ['stapler', 'walk_it_off', 'gravity_assist', 'filing_cabinet', 'cleave_allegedly'],
    loadout: ['stapler', 'walk_it_off', 'gravity_assist', 'filing_cabinet'],
    spare: ['cleave_allegedly', null, null, null],
  });
});

test('a skill learned with every slot at hand taken goes on the other bar', () => {
  assert.deepEqual(learnedAt({ brawn: 12, grit: 8, reflex: 8 }), {
    known: ['stapler', 'walk_it_off', 'gravity_assist', 'filing_cabinet', 'shield_bash', 'cheap_shot'],
    loadout: ['stapler', 'walk_it_off', 'gravity_assist', 'filing_cabinet'],
    spare: ['shield_bash', 'cheap_shot', null, null],
  });
});

test('pickTarget takes the nearest living contestant', () => {
  const a = { id: 'a', x: 5, z: 0, dead: false };
  const b = { id: 'b', x: 1, z: 0, dead: false };
  const list = [{ id: 'a', body: a }, { id: 'b', body: b }];
  assert.equal(pickTarget({ x: 0, z: 0 }, list), b);
  b.dead = true;
  assert.equal(pickTarget({ x: 0, z: 0 }, list), a);
  a.dead = true;
  assert.equal(pickTarget({ x: 0, z: 0 }, list), null);
  assert.equal(pickTarget({ x: 0, z: 0 }, []), null);
});

test('a tie goes to the lower id', () => {
  const list = [
    { id: 'b', body: { id: 'b', x: 2, z: 0, dead: false } },
    { id: 'a', body: { id: 'a', x: -2, z: 0, dead: false } },
  ];
  assert.equal(pickTarget({ x: 0, z: 0 }, list).id, 'a');
  assert.equal(pickTarget({ x: 0, z: 0 }, [...list].reverse()).id, 'a');
});

test('a Taunted monster goes for the farther contestant who did it, and for the nearer once that one is dead', () => {
  const { enemies, combat, contestants } = makeRoom([{ x: 0, z: 3 }, { x: 6, z: 0 }]);
  const spawn = () => enemies.enemies.get(enemies.spawnEnemy('skeleton', { x: 0, z: 0 }).id);
  const run = (monster, steps = 60) => { for (let i = 0; i < steps; i += 1) enemies.update(STEP, i / 60); return monster; };
  const skeleton = spawn();
  skeleton.aggro = true; // A status wakes nothing.
  combat.applyStatus(skeleton, 'taunted', 30, { source: contestants[1].body });
  assert.ok(run(skeleton).x > 0.5, `at ${skeleton.x}, ${skeleton.z}`);

  contestants[1].body.dead = true;
  const { x, z } = skeleton;
  run(skeleton);
  assert.ok(skeleton.x < x && skeleton.z > z, `went from ${x}, ${z} to ${skeleton.x}, ${skeleton.z}`);
});

test('pickTarget takes the taunter, and the nearest when nobody has its id', () => {
  const near = { id: 'a', x: 1, z: 0, dead: false };
  const far = { id: 'b', x: 5, z: 0, dead: false };
  const list = [{ id: 'a', body: near }, { id: 'b', body: far }];
  const from = (sourceId) => ({ x: 0, z: 0, statuses: { taunted: { sourceId } } });
  assert.equal(pickTarget(from('b'), list), far);
  assert.equal(pickTarget(from('nobody'), list), near);
  assert.equal(pickTarget(from(null), list), near);
  far.dead = true;
  assert.equal(pickTarget(from('b'), list), near);
});

test('a monster goes for the nearer of two contestants', () => {
  const { enemies } = makeRoom([{ x: 6, z: 0 }, { x: 0, z: 3 }]);
  const { id } = enemies.spawnEnemy('skeleton', { x: 0, z: 0 });
  for (let i = 0; i < 120; i += 1) enemies.update(STEP, i / 60);
  const skeleton = enemies.enemies.get(id);
  assert.ok(skeleton.z > 0.5 && Math.abs(skeleton.x) < 0.5);
});

test('a monster turns to the survivor when its target dies', () => {
  const { enemies, contestants } = makeRoom([{ x: 6, z: 0 }, { x: 0, z: 3 }]);
  const { id } = enemies.spawnEnemy('skeleton', { x: 0, z: 0 });
  for (let i = 0; i < 30; i += 1) enemies.update(STEP, i / 60);
  contestants[1].body.dead = true;
  for (let i = 30; i < 150; i += 1) enemies.update(STEP, i / 60);
  const skeleton = enemies.enemies.get(id);
  assert.equal(skeleton.aggro, true);
  assert.ok(skeleton.x > 0.5);
});

for (const [kind, damage] of [['skeleton', 12], ['rat', 12], ['slime', 12], ['bone-colossus', 24]]) {
  test(`one ${kind} swing hurts every contestant inside it`, () => {
    const { game, enemies, contestants } = makeRoom([{ x: -0.05, z: 1 }, { x: 0.05, z: 1 }, { x: 0, z: 8 }]);
    const swings = [];
    game.events.on('enemySwing', ({ hit }) => swings.push(hit));
    enemies.spawnEnemy(kind, { x: 0, z: 0, attackCooldown: 0 });
    for (let i = 0; i < 300 && swings.length === 0; i += 1) enemies.update(STEP, i / 60);
    assert.deepEqual(swings, [true]);
    assert.deepEqual(contestants.map(({ body }) => body.hp), [64 - damage, 64 - damage, 64]);
  });
}

for (const type of ['cone', 'charge']) {
  test(`a boss's ${type} hurts every contestant inside it, and none behind`, () => {
    const { game, enemies, contestants } = makeRoom([{ x: -0.05, z: 1.6 }, { x: 0.05, z: 1.6 }, { x: 0, z: -2 }]);
    const swings = [];
    game.events.on('enemySwing', ({ hit }) => swings.push(hit));
    const [kind, { attacks }] = Object.entries(BOSS_CONFIGS)
      .find(([, config]) => config.attacks.some((attack) => attack.type === type));
    const { id } = enemies.spawnEnemy(kind, { x: 0, z: 0, attackCooldown: 0 });
    const index = attacks.findIndex((attack) => attack.type === type);
    enemies.enemies.get(id).patternIndex = index;
    for (let i = 0; i < 300 && swings.length === 0; i += 1) enemies.update(STEP, i / 60);
    const left = 64 - attacks[index].damage;
    assert.deepEqual(swings, [true]);
    assert.deepEqual(contestants.map(({ body }) => body.hp), [left, left, 64]);
  });
}

test('a contestant behind a skeleton is outside its swing', () => {
  const { game, enemies, contestants } = makeRoom([{ x: 0, z: 1 }, { x: 0, z: -1.1 }]);
  let swung = false;
  game.events.on('enemySwing', () => { swung = true; });
  enemies.spawnEnemy('skeleton', { x: 0, z: 0, attackCooldown: 0 });
  for (let i = 0; i < 300 && !swung; i += 1) enemies.update(STEP, i / 60);
  assert.deepEqual(contestants.map(({ body }) => body.hp), [52, 64]);
});

test('with everyone dead, monsters and traps keep stepping', () => {
  const room = makeRoom([{ x: 1, z: 0 }, { x: 0, z: 1 }]);
  const { enemies, contestants } = room;
  for (const kind of ['skeleton', 'rat', 'slime', 'bone-colossus']) {
    enemies.spawnEnemy(kind, { x: 0, z: 0 });
  }
  const traps = makeTraps(room, [{ type: 'spikes', x: 1, z: 0 }, { type: 'blade', x: 0, z: 1 }]);
  for (let i = 0; i < 30; i += 1) enemies.update(STEP, i / 60);
  for (const { body } of contestants) body.dead = true;
  assert.doesNotThrow(() => {
    for (let i = 0; i < 120; i += 1) {
      enemies.update(STEP, i / 60);
      traps.update(STEP, i / 60);
    }
  });
  assert.equal(enemies.getInfo().aggroCount, 0);
  assert.equal(traps.getInfo().eventCounts.contestantHit, 0);
});

test('a trap hurts every contestant standing on it and no one else', () => {
  const room = makeRoom([{ x: 0.2, z: 0 }, { x: -0.2, z: 0 }, { x: 8, z: 0 }]);
  const hurt = [];
  room.game.events.on('contestantHit', ({ id }) => hurt.push(id));
  const traps = makeTraps(room, [{ type: 'spikes', x: 0, z: 0 }]);
  traps.triggerTrap(traps.traps[0]);
  assert.deepEqual(hurt, ['c1', 'c2']);
  assert.deepEqual(room.contestants.map(({ body }) => body.hp), [52, 52, 64]);
});

test('a trap hurts every monster on it, through a guard', () => {
  const room = makeRoom([{ x: 8, z: 0 }]);
  const spawn = (x) => room.enemies.enemies.get(room.enemies.spawnEnemy('skeleton', { x, z: 0, facing: 0 }).id);
  const [near, far] = [spawn(0), spawn(3)];
  const swings = [];
  for (const type of ['swingHit', 'swingMiss']) room.game.events.on(type, () => swings.push(type));
  const traps = makeTraps(room, [{ type: 'spikes', x: 0, z: 0.3 }]);
  assert.equal(traps.triggerTrap(traps.traps[0]).enemyHits, 1);
  assert.deepEqual([near.hp, far.hp], [near.maxHp - 12, far.maxHp]);
  assert.deepEqual(swings, [], 'a trap does not swing');
});

test('items and gold go to the contestant that picked them up', () => {
  const { game, contestants } = makeRoom([{ x: -5, z: 0 }, { x: 5, z: 0 }]);
  const pickups = new PickupSystem({ events: game.events, ctx: { game, events: game.events } });
  pickups.spawnItem(5, 0, 'panacea');
  pickups.spawnCoins(-5, 0, 2, { value: 1 });
  pickups.spawnCoins(5, 0, 3, { value: 1 });
  for (let i = 0; i < 120; i += 1) pickups.update(STEP, i / 60, contestants);
  assert.deepEqual(contestants.map(({ sheet }) => sheet.items.panacea ?? 0), [0, 1]);
  assert.deepEqual(contestants.map(({ sheet }) => sheet.gold), [2, 3]);
});

test('gold with an owner waits for its owner', () => {
  const { game, contestants } = makeRoom([{ x: 0, z: 0 }, { x: 5, z: 0 }]);
  const pickups = new PickupSystem({ events: game.events, ctx: { game, events: game.events } });
  pickups.spawnCoins(0, 0, 3, { value: 2, ownerId: 'c2' });
  for (let i = 0; i < 120; i += 1) pickups.update(STEP, i / 60, contestants);
  assert.deepEqual(contestants.map(({ sheet }) => sheet.gold), [0, 0]);
  Object.assign(contestants[1].body, { x: 0, z: 0 });
  for (let i = 0; i < 120; i += 1) pickups.update(STEP, i / 60, contestants);
  assert.deepEqual(contestants.map(({ sheet }) => sheet.gold), [0, 6]);
});

test('each contestant interacts with its own Intent, and the stairs want them all', () => {
  const { game, collision, contestants } = makeRoom([{ x: -5, z: 0 }, { x: 5, z: 0 }]);
  const interactables = new InteractableSystem({
    dungeon: { doors: [], exitRoomId: 1, rooms: [{ id: 0 }, { id: 1, kind: 'combat' }] },
    collision,
    events: game.events,
    plans: new Map([[1, {
      roomId: 1, chestSlots: [{ x: 6, z: 0 }], stairsSlot: { x: 5, z: 0.5 },
    }]]),
  });
  const [chest] = interactables.chests;
  // Nobody is on the stairs yet.
  contestants[1].body.z = 3;
  interactables.update(STEP, contestants);
  contestants[1].body.z = 0;

  contestants[0].intent.interactPressed = true;
  interactables.update(STEP, contestants);
  assert.equal(chest.opened, false, 'the far contestant pressed, not the near one');
  assert.deepEqual([interactables.stairs.inside, interactables.stairs.waiting], [false, true]);
  contestants[0].intent.interactPressed = false;
  const { body } = contestants[0];
  Object.assign(body, { x: 5, z: 1 });
  interactables.update(STEP, contestants);
  assert.equal(interactables.stairs.inside, true);
  Object.assign(body, { x: -5, z: 0 });

  contestants[1].intent.interactPressed = true;
  interactables.update(STEP, contestants);
  assert.equal(chest.opened, true);
});

test('the interact key opens a door from 2 m off, one to a press, and unlocks the exit with the key', () => {
  const { game, collision, contestants } = makeRoom([{ x: 0, z: 0 }]);
  const door = (id, roomId, x) => ({ id, corridorId: 0, roomId, side: 'north', x, z: 2, orientation: 'horizontal', width: 2 });
  const interactables = new InteractableSystem({
    dungeon: { doors: [door(0, 1, 0), door(1, 2, 0.5)], exitRoomId: 2 },
    collision,
    events: game.events,
    plans: new Map(),
  });
  const [plain, exit] = interactables.doors;
  const [{ intent }] = contestants;

  interactables.update(STEP, contestants);
  assert.deepEqual([plain.state, exit.state], ['closed', 'locked'], 'no press');

  intent.interactPressed = true;
  interactables.update(STEP, contestants);
  assert.deepEqual([plain.state, exit.state], ['opening', 'locked'], 'the nearer one');

  interactables.update(STEP, contestants);
  assert.deepEqual([exit.state, interactables.eventCounts.doorLocked], ['locked', 1], 'no key yet');

  interactables.update(STEP, contestants, { hasKey: true });
  assert.deepEqual([exit.state, exit.locked], ['opening', false]);
});
