import test from 'node:test';
import assert from 'node:assert/strict';

import { CombatSystem } from '../../src/game/combat.js';
import { EnemySystem } from '../../src/game/enemies.js';
import { Game } from '../../src/game/game.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { generateDungeon, roomAtWorld } from '../../src/world/dungeon.js';
import { NavGrid } from '../../src/world/navigation.js';
import { planRoom } from '../../src/world/templates.js';

function makeEnemies(seed) {
  const dungeon = generateDungeon({ seed });
  const plans = new Map(dungeon.rooms.map((room) => [room.id, planRoom(room, dungeon)]));
  const game = new Game({ seed });
  const collision = new CollisionWorld();
  collision.setBounds(dungeon.bounds);
  const enemies = new EnemySystem({
    collision,
    navGrid: new NavGrid({ bounds: dungeon.bounds, collision }),
    combat: new CombatSystem({ events: game.events, game, collision }),
    heroController: null,
    events: game.events,
    game,
    dungeon,
    plans,
    seed,
  });
  return { dungeon, enemies };
}

test('there is one floor and one theme', () => {
  const d = generateDungeon({ seed: 'floor-a' });
  assert.equal(d.depth, 1);
  assert.equal(d.theme.id, 'orientation');
  assert.deepEqual(generateDungeon({ seed: 'floor-a' }).rooms, d.rooms);
});

test('monsters stand in rooms, never corridors, and there is no boss', () => {
  const { dungeon, enemies } = makeEnemies('floor-a');
  enemies.populateFloor();
  assert.ok(enemies.enemies.size > 0);
  for (const e of enemies.enemies.values()) {
    assert.notEqual(roomAtWorld(dungeon, e.x, e.z), null, `${e.kind} at ${e.x},${e.z}`);
  }
  assert.equal(enemies.getBossInfo(), null);
  assert.equal([...enemies.enemies.values()].filter((e) => e.keyGuardian).length, 1);
});

test('no room plan has a shrine', () => {
  const d = generateDungeon({ seed: 'floor-a' });
  for (const room of d.rooms) assert.equal('shrineSlot' in planRoom(room, d), false);
});
