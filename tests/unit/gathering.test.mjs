import test from 'node:test';
import assert from 'node:assert/strict';

import { enterRoom, floorSim, inwardOf, joinAt, killMonsters, local, monstersIn, stepFor } from './helpers.mjs';

/** Two contestants, the second left in the start room, and a sealed room the first has just walked into. */
function pairSim() {
  const sim = floorSim();
  sim.floor.traps.enabled = false;
  const me = local(sim);
  const other = joinAt(sim, 'c2', me.body.x, me.body.z);
  const { dungeon } = sim.floor;
  const roomId = dungeon.rooms.find(({ id, kind }) => kind === 'sealed' && id !== dungeon.exitRoomId).id;
  const seen = [];
  for (const type of ['roomLive', 'roomBarred', 'broughtIn', 'roomReset']) sim.game.events.on(type, (payload) => seen.push([type, payload]));
  const door = enterRoom(sim, roomId);
  for (const monster of monstersIn(sim, roomId)) sim.combat.applyStatus(monster, 'stunned', 60);
  return { sim, me, other, roomId, door, seen, room: sim.rooms.byId(roomId) };
}

test('with someone still outside a room goes live unbarred, and bars as the last walks in', () => {
  const { sim, other, roomId, door, seen, room } = pairSim();
  assert.deepEqual([room.state, room.barred], ['live', false]);
  assert.ok(room.gathering > 4.9 && room.gathering <= 5);
  assert.ok(sim.rooms.curtains.has(door.id), 'the Curtain keeps the monsters in');
  assert.ok(monstersIn(sim, roomId).every(({ held }) => !held), 'the fight is on');
  const inward = inwardOf(sim, door);
  other.body.setPosition(door.x - inward.x * 0.9, door.z - inward.z * 0.9);
  for (let i = 0; i < 90 && !room.barred; i += 1) {
    Object.assign(other.intent, { moveX: inward.x, moveZ: inward.z });
    sim.game.step();
  }
  assert.equal(sim.rooms.roomAt(other.body)?.id, roomId);
  assert.deepEqual([room.barred, room.gathering, sim.rooms.curtains.size], [true, null, 0]);
  assert.deepEqual(seen, [['roomLive', { roomId, id: 'c1' }], ['roomBarred', { roomId }]]);
});

test('after 5 seconds whoever is outside is brought in just inside the door', () => {
  const { sim, me, other, roomId, seen, room } = pairSim();
  stepFor(sim, 4.8);
  assert.equal(room.barred, false);
  assert.equal(sim.rooms.roomAt(other.body)?.id, sim.floor.dungeon.startRoomId);
  stepFor(sim, 0.4);
  assert.equal(room.barred, true);
  assert.equal(sim.rooms.roomAt(other.body)?.id, roomId);
  assert.equal(sim.rooms.isLive(other.body), true);
  assert.deepEqual(seen.slice(1), [['broughtIn', { id: 'c2', roomId }], ['roomBarred', { roomId }]]);
  assert.equal(sim.rooms.isLive(me.body), true);
});

test('a room won while it waits is won, and its doors open', () => {
  const { sim, other, roomId, room } = pairSim();
  for (let i = 0; i < 5; i += 1) { killMonsters(sim, roomId); sim.game.step(); }
  assert.deepEqual([room.state, room.barred, room.gathering, sim.rooms.curtains.size], ['cleared', false, null, 0]);
  stepFor(sim, 6);
  assert.equal(sim.rooms.roomAt(other.body)?.id, sim.floor.dungeon.startRoomId, 'nobody is moved after');
});

test('if the first falls before the other is in, the other is brought in to finish it', () => {
  const { sim, me, other, roomId, room } = pairSim();
  sim.combat.hurt(me.body, { amount: 9999, type: 'blunt', x: me.body.x, z: me.body.z + 1 });
  stepFor(sim, 3);
  assert.deepEqual([sim.game.gameState, room.state, room.barred], ['playing', 'live', false]);
  stepFor(sim, 2.2);
  assert.equal(sim.rooms.roomAt(other.body)?.id, roomId);
  assert.equal(room.barred, true);
  for (let i = 0; i < 5; i += 1) { killMonsters(sim, roomId); sim.game.step(); }
  assert.equal(room.state, 'cleared');
});

test('monsters go only for those who are in the fight with them', () => {
  const { sim, me, other, roomId, door } = pairSim();
  const inward = inwardOf(sim, door);
  const [monster] = monstersIn(sim, roomId);
  for (const each of monstersIn(sim, roomId)) if (each !== monster) sim.floor.enemies.enemies.delete(each.id);
  sim.combat.clearStatuses(monster);
  // Outside, and the nearer of the two.
  monster.x = door.x + inward.x * 2;
  monster.z = door.z + inward.z * 2;
  other.body.setPosition(door.x - inward.x, door.z - inward.z);
  me.body.setPosition(door.x + inward.x * 5, door.z + inward.z * 5);
  const facing = [];
  for (let i = 0; i < 20; i += 1) {
    me.body.hp = me.body.maxHp;
    sim.game.step();
    facing.push(Math.sin(monster.facing) * inward.x + Math.cos(monster.facing) * inward.z);
  }
  assert.ok(facing.at(-1) > 0, `it faces inward: ${facing.at(-1)}`);
});
