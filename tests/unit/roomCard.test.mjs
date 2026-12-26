import test from 'node:test';
import assert from 'node:assert/strict';

import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { SOFTER } from '../../src/game/gravity.js';
import { roomCard } from '../../src/game/roomCard.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';

const office = () => createSim({ seed: 'card', map: 'office' });
const named = (sim, name) => sim.rooms.byId(sim.floor.dungeon.rooms.find((room) => room.name === name).id);

test('a card counts each kind of monster once, by name, with what it is weak to and resists', () => {
  const sim = office();
  const card = roomCard({ floor: sim.floor }, named(sim, 'Cubicle Farm, Row B'));
  assert.deepEqual(card.foes.map(({ recordId, count }) => [recordId, count]), [['poster', 1], ['intern', 3]]);
  for (const foe of card.foes) {
    assert.ok(foe.name.length > 0 && foe.name.length <= 26, foe.name);
    assert.ok(Array.isArray(foe.weak) && Array.isArray(foe.resist));
  }
  assert.deepEqual(card.foes.find(({ recordId }) => recordId === 'intern').weak, ['emotional']);
});

test('a boss comes first', () => {
  const sim = office();
  const { roomId } = [...sim.floor.enemies.enemies.values()].find(({ kind }) => kind === 'regional_manager');
  const card = roomCard({ floor: sim.floor }, sim.rooms.byId(roomId));
  assert.equal(card.foes[0].recordId, 'regional_manager');
  assert.equal(card.foes[0].boss, true);
  assert.equal(card.foes.find(({ recordId }) => recordId === 'executive_assistant').count, 2);
});

test('hazards and what has been lobbed in are counted by name', () => {
  const sim = createSim({ seed: 'rooms' });
  const [trap] = sim.floor.traps.traps;
  const card = roomCard(
    { floor: sim.floor, placed: [{ itemId: 'stasis_plate' }, { itemId: 'explosive_rune' }, { itemId: 'stasis_plate' }] },
    sim.rooms.byId(trap.roomId),
  );
  const inRoom = sim.floor.traps.traps.filter(({ roomId }) => roomId === trap.roomId);
  assert.equal(card.hazards.reduce((sum, { count }) => sum + count, 0), inRoom.length);
  for (const { name, type } of card.hazards) {
    assert.ok(['Floor Spikes', 'Swinging Blade'].includes(name), name);
    assert.equal(type, 'blunt');
  }
  assert.deepEqual(card.placed.map(({ name, count }) => [name, count]), [
    ['Explosive Rune, Misspelled', 1], ['Stasis Plate (Floor Model)', 2],
  ]);
});

test('the dead are off the card, and reading it changes nothing', () => {
  const sim = office();
  const room = named(sim, 'Cubicle Farm, Row A');
  const before = hashSim(sim);
  roomCard({ floor: sim.floor }, room);
  assert.equal(hashSim(sim), before);
  for (const monster of sim.floor.enemies.enemies.values()) if (monster.roomId === room.id) monster.alive = false;
  assert.deepEqual(roomCard({ floor: sim.floor }, room).foes, []);
});

test('a card says which way up a kind is softer, only in a room with a switch, and only if it is', () => {
  const sim = createSim({ seed: 'card', floor: 11 });
  const switched = new Set(sim.floor.dungeon.switches.map(({ roomId }) => roomId));
  const said = new Set();
  for (const { id } of sim.floor.dungeon.rooms) {
    for (const { recordId, softer = null } of roomCard({ floor: sim.floor }, sim.rooms.byId(id)).foes) {
      const kind = LIVE_MONSTERS[recordId];
      const matters = switched.has(id) && (kind.softerBy ?? SOFTER) > 1;
      assert.equal(softer, matters ? kind.softer ?? null : null, `${id}: ${recordId}`);
      if (softer) said.add(softer);
    }
  }
  assert.deepEqual([...said].sort(), ['heavy', 'light']);
  const office = createSim({ seed: 'card', floor: 5 });
  for (const { id } of office.floor.dungeon.rooms) assert.ok(roomCard({ floor: office.floor }, office.rooms.byId(id)).foes.every((foe) => !('softer' in foe)));
});
