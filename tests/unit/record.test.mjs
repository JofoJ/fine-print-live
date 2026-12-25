// The record of a run: what is written in it, by whom, and how long it lasts.

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../../src/core/events.js';
import { MONSTERS } from '../../src/game/content/index.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { BOSS_CONFIGS } from '../../src/game/enemies.js';
import { RECORD_LIMITS, beatEntry, clearedEntry, hasRecord, installRecord, noteDown, readRecord, slugOf, writeRecord } from '../../src/game/record.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { clearRoom, floorSim, killMonsters, stepFor } from './helpers.mjs';

const office = (options = {}) => createSim({ seed: 'record', map: 'office', ...options });
const roomNamed = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name).id;

test('an entry is written once, in order, and told of', () => {
  const { game } = office();
  const told = [];
  game.events.on('recordWritten', ({ id }) => told.push(id));
  assert.deepEqual(game.record, []);
  assert.deepEqual(['f3:beat:ringmaster', 'f1:cleared:copy_room', 'f2:favour:swan:done', 'f1:cleared:copy_room']
    .map((id) => writeRecord(game, id)), [true, true, true, false]);
  assert.deepEqual(game.record, ['f1:cleared:copy_room', 'f2:favour:swan:done', 'f3:beat:ringmaster']);
  assert.deepEqual(told, ['f3:beat:ringmaster', 'f1:cleared:copy_room', 'f2:favour:swan:done']);
  assert.deepEqual([hasRecord(game, 'f3:beat:ringmaster'), hasRecord(game, 'f3:beat')], [true, false]);
});

test('what is no entry is refused', () => {
  const { game } = office();
  for (const id of ['', null, 7, 'beat:ringmaster', 'f3', 'f3:beat', 'f3:beat:The Ringmaster', { id: 'f3:beat:x' }]) {
    assert.throws(() => writeRecord(game, id), /Not a record/);
  }
  assert.deepEqual(game.record, []);
});

test('a record is never too long for a save, and is read from one', () => {
  const { game } = office();
  assert.throws(() => writeRecord(game, `f1:cleared:${'a'.repeat(RECORD_LIMITS.letters)}`), /Not a record/);
  const all = Array.from({ length: RECORD_LIMITS.entries }, (_, i) => `f1:told:n${1000 + i}`);
  assert.ok(all.every((id) => writeRecord(game, id)));
  assert.equal(writeRecord(game, 'f2:told:more'), false);
  assert.ok(JSON.stringify(all.map((id) => id.padEnd(RECORD_LIMITS.letters, 'x'))).length < 21_000);
  assert.deepEqual(readRecord(['f2:beat:x', 'f1:beat:y', 'f2:beat:x']), ['f1:beat:y', 'f2:beat:x']);
  for (const wrong of [null, {}, 'f1:beat:x', ['nothing'], [7], [...all, 'f2:told:more']]) assert.equal(readRecord(wrong), null);
});

test('the entry that fills a record is told of, once', () => {
  const { game } = office();
  const told = [];
  game.events.on('recordFull', (event) => told.push(event));
  for (let i = 1; i < RECORD_LIMITS.entries; i += 1) writeRecord(game, `f1:told:n${1000 + i}`);
  assert.deepEqual(told, []);
  writeRecord(game, 'f2:told:last');
  assert.deepEqual(told, [{ id: 'f2:told:last', entries: RECORD_LIMITS.entries }]);
  for (const id of ['f2:told:last', 'f2:told:more']) assert.equal(writeRecord(game, id), false);
  assert.equal(told.length, 1);
});

test('every monster and every room there is can be written down, on the deepest floor too', () => {
  const kinds = [...new Set([MONSTERS, LIVE_MONSTERS, BOSS_CONFIGS].flatMap(Object.keys))];
  assert.ok(kinds.includes('bone-colossus') && kinds.includes('regional_manager'));
  const { game } = office();
  for (const kind of kinds) assert.equal(writeRecord(game, beatEntry(18, kind)), true, kind);
  for (const { number, build } of Object.values(FLOORS)) {
    game.record.length = 0; // Two floors may have a room of the same name.
    for (const { name } of build({ seed: 'record' }).rooms) {
      assert.ok(name, `a room of Floor ${number} has no name`);
      assert.equal(writeRecord(game, clearedEntry(18, name)), true, `Floor ${number}, ${name}`);
    }
  }
});

test('a kill or a clear never throws because of the record', () => {
  // A bus of its own: the office's rules would write down its own rooms by the same events.
  const events = new EventBus();
  const game = { floorNumber: 1, record: [], events };
  const enemies = new Map([['e1', { boss: true }]]);
  installRecord({ game, events, rooms: { enemies: { enemies }, dungeon: { rooms: [{ name: '!?' }, { name: 'A Room' }] } } });
  for (const kind of ['Bad Id', '', undefined, 'x'.repeat(99)]) events.emit('kill', { targetId: 'e1', kind });
  events.emit('roomCleared', { roomId: 0 });
  assert.deepEqual(game.record, []);
  assert.equal(noteDown(game, 'nothing'), false);
  events.emit('kill', { targetId: 'e1', kind: 'bone-colossus' });
  events.emit('roomCleared', { roomId: 1 });
  assert.deepEqual(game.record, ['f1:beat:bone-colossus', 'f1:cleared:a_room']);
});

test('a room is written down by its name', () => {
  assert.equal(slugOf('Cubicle Farm, Row A'), 'cubicle_farm_row_a');
  assert.equal(slugOf('The Midway'), 'the_midway');
  assert.equal(slugOf('Records, Sub-Level'), 'records_sub_level');
});

test('a cleared room is in the record, and so is a mini-boss that fell', () => {
  const sim = office();
  clearRoom(sim, roomNamed(sim, 'Copy Room'));
  assert.deepEqual(sim.game.record, ['f1:cleared:copy_room']);
  stepFor(sim, 1);
  clearRoom(sim, roomNamed(sim, 'The Performance Review'));
  assert.deepEqual(sim.game.record, ['f1:beat:performance_review', 'f1:cleared:copy_room', 'f1:cleared:the_performance_review']);
});

test('nothing is written of a generated floor, whose rooms have no names', () => {
  const sim = floorSim();
  clearRoom(sim, sim.floor.dungeon.rooms.find(({ kind }) => kind === 'sealed').id);
  assert.deepEqual(sim.game.record.filter((id) => id.includes('cleared')), []);
});

test('it is in the hash, goes down the stairs, outlasts a death, and ends with the run', () => {
  const [sim, other] = [office(), office()];
  assert.equal(hashSim(sim), hashSim(other));
  writeRecord(sim.game, 'f1:cleared:copy_room');
  assert.notEqual(hashSim(sim), hashSim(other));
  sim.goToFloor(2);
  assert.ok(hasRecord(sim.game, 'f1:cleared:copy_room'));
  const { body } = sim.game.local();
  sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x, z: body.z });
  stepFor(sim, 6);
  assert.equal(body.dead, false);
  assert.ok(hasRecord(sim.game, 'f1:cleared:copy_room'));
  sim.restartFloor();
  assert.deepEqual(sim.game.record, []);
});

test('a boss with a hyphen in its id is written down', () => {
  const sim = floorSim();
  const { x, z } = sim.game.local().body;
  const boss = sim.floor.enemies.enemies.get(sim.floor.enemies.spawnEnemy('bone-colossus', { x: x + 2, z }).id);
  sim.combat.hurt(boss, { amount: 99999, type: 'blunt', x, z, bypassGuard: true });
  assert.deepEqual(sim.game.record, ['f1:beat:bone-colossus']);
});

test('each floor writes its own number', () => {
  const sim = office({ floor: 2 });
  const { keyRoomId } = sim.floor.dungeon;
  clearRoom(sim, keyRoomId);
  killMonsters(sim, keyRoomId);
  assert.ok(sim.game.record.length === 2 && sim.game.record.every((id) => id.startsWith('f2:')), `${sim.game.record}`);
});
