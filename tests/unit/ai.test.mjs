import test from 'node:test';
import assert from 'node:assert/strict';

import { AIController, AI_CONFIG } from '../../src/game/ai.js';
import { createContestant } from '../../src/game/contestants.js';
import { Game } from '../../src/game/game.js';
import { BARE_SWINGS } from '../../src/game/swings.js';
import { generateDungeon } from '../../src/world/dungeon.js';

function makeFixture({ blocked = true } = {}) {
  const seed = 'ai-unit';
  const game = new Game({ seed });
  game.mode = 'attract';
  game.gold = 0;
  game.hasKey = false;
  const dungeon = generateDungeon({ seed });
  const start = dungeon.rooms[dungeon.startRoomId];
  const keyRoom = dungeon.rooms[dungeon.keyRoomId];
  const enemy = {
    id: 1,
    kind: 'skeleton',
    x: keyRoom.cx,
    z: keyRoom.cz,
    roomId: keyRoom.id,
    alive: true,
    aggro: false,
    keyGuardian: true,
    boss: false,
    hp: 5,
    maxHp: 5,
  };
  const body = {
    x: start.cx,
    z: start.cz,
    facing: 0,
    hp: 4,
    maxHp: 4,
    dead: false,
    action: 'idle',
    swings: BARE_SWINGS,
    applyDerived() {}, // a stand-in that no sheet changes
  };
  const { intent } = game.addContestant(createContestant({ id: 'c1', body }));
  game.localId = 'c1';
  const floor = {
    fixture: false,
    dungeon,
    interactables: { doors: [], chests: [], stairs: null },
    enemies: { enemies: new Map([[enemy.id, enemy]]) },
    navGrid: {
      findPath: () => (blocked
        ? { points: [], reached: false }
        : { points: [{ x: keyRoom.cx, z: keyRoom.cz }], reached: true }),
      pathOutOf: () => null,
      lineOfSight: () => !blocked,
    },
  };
  const pickups = { getInfo: () => ({ key: null, items: [], coins: [] }) };
  const ai = new AIController({
    game,
    getFloor: () => floor,
    pickups,
    enabled: () => true,
    seed,
  });
  return { game, body, intent, floor, enemy, ai, dungeon, keyRoom };
}

test('AI writes Intent only and keeps a stable goal between progress events', () => {
  const { game, body, intent, ai, dungeon, keyRoom } = makeFixture();
  const start = dungeon.rooms[dungeon.startRoomId];
  const before = { x: body.x, z: body.z };
  for (let i = 0; i < 60; i += 1) ai.update(1 / 60, i / 60);
  assert.equal(body.x, before.x);
  assert.equal(body.z, before.z);
  assert.equal(ai.goal, 'clear');
  assert.equal(ai.getInfo().goalReason, 'key-guardian');
  assert.equal(ai.getInfo().goalSwitches, 0);
  assert.equal(ai.watchdogTriggers, 0);
  assert.ok(Math.abs(ai.progressAge - 1) < 1e-6);
  assert.ok(ai.getInfo().target);
  assert.equal(ai.getInfo().target.enemyId, 1);
  assert.ok(ai.getInfo().target.x === keyRoom.cx);
  assert.equal(game.goal, 'clear');
  assert.ok(Number.isFinite(intent.moveX));
  assert.ok(Number.isFinite(intent.moveZ));
});

test('watchdog fires after six seconds of blocked progress, blacklists the target, and picks a new goal', () => {
  const { game, body, ai } = makeFixture({ blocked: true });
  const startX = body.x;
  const startZ = body.z;
  const steps = Math.ceil((AI_CONFIG.watchdogSeconds + 0.1) * 60);
  let goalBefore = null;
  for (let i = 0; i < steps; i += 1) {
    if (i === steps - 12) goalBefore = ai.goal;
    ai.update(1 / 60, i / 60);
  }
  assert.equal(goalBefore, 'clear');
  assert.equal(ai.watchdogTriggers, 1);
  assert.equal(ai.getInfo().lastWatchdogGoal, 'clear');
  assert.notEqual(ai.goal, 'clear');
  assert.equal(game.goal, ai.goal);
  assert.ok(ai.progressAge < 0.2, 'progress timer resets after watchdog');
  const blacklist = ai.getInfo().blacklist.map((entry) => entry.key);
  assert.ok(blacklist.includes('enemy:1'));
  assert.equal(body.x, startX);
  assert.equal(body.z, startZ);

  // After the blacklist window expires the AI can re-engage the blocked goal.
  for (let i = 0; i < 60 * 4.4; i += 1) ai.update(1 / 60, (steps + i) / 60);
  assert.equal(ai.getInfo().blacklist.length, 0);
  assert.equal(ai.goal, 'clear');
});

test('progress events reset the watchdog timer', () => {
  const { game, ai } = makeFixture({ blocked: true });
  for (let i = 0; i < 240; i += 1) ai.update(1 / 60, i / 60);
  assert.equal(ai.watchdogTriggers, 0);
  game.events.emit('hit', { targetId: 1, damage: 1 });
  assert.equal(ai.progressAge, 0);
  for (let i = 0; i < 240; i += 1) ai.update(1 / 60, (240 + i) / 60);
  assert.equal(ai.watchdogTriggers, 0);
});

test('the bot heads for the stairs with the key and is done once it stands on them', () => {
  const { game, floor, body, intent, ai } = makeFixture({ blocked: false });
  floor.enemies.enemies.clear();
  game.hasKey = true;
  const stairs = { x: body.x + 3, z: body.z, inside: false };
  floor.interactables.stairs = stairs;
  ai.update(1 / 60, 0);
  assert.equal(game.goal, 'exit');
  assert.ok(intent.moveX > 0);

  body.x = stairs.x;
  stairs.inside = true;
  for (let i = 1; i < (AI_CONFIG.watchdogSeconds + 1) * 60; i += 1) ai.update(1 / 60, i / 60);
  assert.equal(game.goal, 'done');
  assert.equal(intent.moveX, 0);
  assert.equal(ai.watchdogTriggers, 0);
});

/** The key held, one room not seen, and the stairs a long way off with nothing on the way there. */
function longWalk(way) {
  const made = makeFixture({ blocked: false });
  const { game, floor, body, ai, dungeon } = made;
  floor.enemies.enemies.clear();
  game.hasKey = true;
  for (const { id } of dungeon.rooms) if (id !== dungeon.keyRoomId) ai.visitedRooms.add(id);
  Object.assign(body, way[0], { action: 'walk' });
  const stairs = { ...way.at(-1), inside: false };
  floor.interactables.stairs = stairs;
  floor.navGrid = {
    lineOfSight: (from, to) => from.z === to.z && Math.abs(from.x - to.x) < 5,
    findPath: (from, to) => ({ reached: true, points: to.x === stairs.x && to.z === stairs.z ? way.slice(1) : [to] }),
  };
  return { ...made, stairs };
}

test('a walk longer than the watchdog waits is not given up, though it leads further off at first', () => {
  const way = [{ x: -100, z: -100 }, { x: -130, z: -100 }, { x: -130, z: -60 }, { x: -60, z: -60 }];
  const { body, intent, ai, stairs } = longWalk(way);
  const goals = new Set();
  let time = 0;
  for (; time < 60 && Math.hypot(body.x - stairs.x, body.z - stairs.z) > 0.3; time += 1 / 60) {
    if (way.length > 2 && Math.hypot(body.x - way[1].x, body.z - way[1].z) < 0.3) way.splice(1, 1); // Round this corner.
    ai.update(1 / 60, time);
    goals.add(ai.goalKey);
    body.x += intent.moveX * (4 / 60);
    body.z += intent.moveZ * (4 / 60);
  }
  assert.deepEqual([...goals], ['stairs'], `it was at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}`);
  assert.equal(ai.watchdogTriggers, 0);
  assert.ok(time < 38, `${time.toFixed(1)} s for 140 m`);
});

test('one who moves and gets no nearer is still caught by the watchdog', () => {
  const { body, ai } = longWalk([{ x: -100, z: -100 }, { x: -60, z: -100 }]);
  for (let i = 0; i < (AI_CONFIG.watchdogSeconds + 1) * 60; i += 1) {
    body.x = -100 + Math.sin(i / 20);
    ai.update(1 / 60, i / 60);
  }
  assert.equal(ai.watchdogTriggers, 1);
});

test('two goals that take turns are caught by the watchdog, however far it walks', () => {
  const { floor, body, intent, ai } = longWalk([{ x: -100, z: -100 }, { x: -60, z: -100 }]);
  const { stairs } = floor.interactables;
  const other = { ...stairs, x: -140 };
  for (let i = 0; i < (AI_CONFIG.watchdogSeconds * 2) * 60 && ai.watchdogTriggers === 0; i += 1) {
    // Every second and a half something else is wanted, the other way.
    const isBack = Math.floor(i / 90) % 2 === 1;
    floor.interactables.stairs = isBack ? null : stairs;
    floor.interactables.doors = isBack ? [{ id: 9, locked: true, ...other }] : [];
    ai.update(1 / 60, i / 60);
    body.x += intent.moveX * (4 / 60);
  }
  assert.equal(ai.watchdogTriggers, 1);
});

test('one who fell sets out again from further off, and is not held to how near it had been', () => {
  const { body, intent, ai, game } = longWalk([{ x: -100, z: -100 }, { x: -60, z: -100 }]);
  let time = 0;
  const walk = (seconds) => {
    for (const until = time + seconds; time < until; time += 1 / 60) {
      ai.update(1 / 60, time);
      body.x += intent.moveX * (4 / 60);
    }
  };
  walk(8);
  body.dead = true;
  walk(1);
  Object.assign(body, { dead: false, x: -100 });
  walk(9);
  assert.equal(ai.watchdogTriggers, 0);
  assert.equal(game.goal, 'exit');
});
