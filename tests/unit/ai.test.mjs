import test from 'node:test';
import assert from 'node:assert/strict';

import { AIController, AI_CONFIG } from '../../src/game/ai.js';
import { Game } from '../../src/game/game.js';
import { generateDungeon } from '../../src/world/dungeon.js';

function makeFixture({ blocked = true } = {}) {
  const seed = 'ai-unit';
  const game = new Game({ seed });
  game.mode = 'attract';
  game.hero.hp = 4;
  game.hero.maxHp = 4;
  game.hero.potions = 0;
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
  const hero = {
    x: start.cx,
    z: start.cz,
    facing: 0,
    hp: 4,
    maxHp: 4,
    dead: false,
    drink: null,
    action: 'idle',
    potions: 0,
  };
  const floor = {
    fixture: false,
    dungeon,
    interactables: { doors: [], chests: [], stairs: null },
    enemies: { enemies: new Map([[enemy.id, enemy]]) },
    navGrid: {
      findPath: () => (blocked
        ? { points: [], reached: false }
        : { points: [{ x: keyRoom.cx, z: keyRoom.cz }], reached: true }),
      lineOfSight: () => !blocked,
    },
  };
  const pickups = { getInfo: () => ({ key: null, potions: [], coins: [] }) };
  const ai = new AIController({
    game,
    hero,
    getFloor: () => floor,
    pickups,
    enabled: () => true,
    seed,
  });
  return { game, hero, floor, enemy, ai, dungeon, keyRoom };
}

test('AI writes Intent only and keeps a stable goal between progress events', () => {
  const { game, hero, ai, dungeon, keyRoom } = makeFixture();
  const start = dungeon.rooms[dungeon.startRoomId];
  const before = { x: hero.x, z: hero.z };
  for (let i = 0; i < 60; i += 1) ai.update(1 / 60, i / 60);
  assert.equal(hero.x, before.x);
  assert.equal(hero.z, before.z);
  assert.equal(ai.goal, 'clear');
  assert.equal(ai.getInfo().goalReason, 'key-guardian');
  assert.equal(ai.getInfo().goalSwitches, 0);
  assert.equal(ai.watchdogTriggers, 0);
  assert.ok(Math.abs(ai.progressAge - 1) < 1e-6);
  assert.ok(ai.getInfo().target);
  assert.equal(ai.getInfo().target.enemyId, 1);
  assert.ok(ai.getInfo().target.x === keyRoom.cx);
  assert.equal(game.goal, 'clear');
  assert.ok(Number.isFinite(game.intent.moveX));
  assert.ok(Number.isFinite(game.intent.moveZ));
});

test('watchdog fires after six seconds of blocked progress, blacklists the target, and picks a new goal', () => {
  const { game, hero, ai } = makeFixture({ blocked: true });
  const startX = hero.x;
  const startZ = hero.z;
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
  assert.equal(hero.x, startX);
  assert.equal(hero.z, startZ);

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
  const { game, floor, hero, ai } = makeFixture({ blocked: false });
  floor.enemies.enemies.clear();
  game.hasKey = true;
  const stairs = { x: hero.x + 3, z: hero.z, inside: false };
  floor.interactables.stairs = stairs;
  ai.update(1 / 60, 0);
  assert.equal(game.goal, 'exit');
  assert.ok(game.intent.moveX > 0);

  hero.x = stairs.x;
  stairs.inside = true;
  for (let i = 1; i < (AI_CONFIG.watchdogSeconds + 1) * 60; i += 1) ai.update(1 / 60, i / 60);
  assert.equal(game.goal, 'done');
  assert.equal(game.intent.moveX, 0);
  assert.equal(ai.watchdogTriggers, 0);
});
