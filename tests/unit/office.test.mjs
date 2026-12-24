import test from 'node:test';
import assert from 'node:assert/strict';
import { MONSTERS, ITEMS } from '../../src/game/content/index.js';
import { createSim } from '../../src/game/sim.js';
import { activeRoomsAt, corridorAtWorld, roomAtWorld, summarizeDungeon } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';

const office = FLOORS[1].build({ seed: 'office' });
const named = (name) => office.rooms.find((room) => room.name === name);

const EXPECTED = {
  'Entrance Lobby': ['safe', []],
  'Cubicle Farm, Row A': ['sealed', ['intern', 'intern', 'intern']],
  'Cubicle Farm, Row B': ['sealed', ['intern', 'intern', 'intern', 'poster']],
  Suggestions: ['sealed', ['suggestion_box']],
  'Open Plan': ['sealed', ['reply_all', 'reply_all', 'intern', 'intern', 'poster']],
  'Copy Room': ['sealed', ['shredder', 'chair']],
  'Conference Room B': ['sealed', ['icebreaker', 'fun_coordinator', 'icebreaker']],
  'Break Room': ['safe', []],
  'Records, Sub-Level': ['sealed', ['discrepancy', 'auditor', 'discrepancy']],
  'Executive Wing, South': ['sealed', ['shredder', 'chair', 'toner_wraith']],
  'Executive Wing, North': ['sealed', ['toner_wraith', 'reply_all', 'reply_all']],
  'The Performance Review': ['sealed', ['performance_review']],
  'The Corner Office': ['sealed', ['executive_assistant', 'regional_manager', 'executive_assistant']],
};

test('the office has the thirteen rooms of the design, with who is in each', () => {
  assert.deepEqual(office.rooms.map(({ name }) => name).sort(), Object.keys(EXPECTED).sort());
  for (const [name, [kind, monsters]] of Object.entries(EXPECTED)) {
    assert.equal(named(name).kind, kind, name);
    assert.deepEqual(named(name).monsters, monsters, name);
    for (const id of monsters) assert.ok(MONSTERS[id], id);
    assert.ok(name.length <= 26, name);
  }
  assert.deepEqual(office.rooms.map(({ id }) => id), office.rooms.map((_, i) => i));
});

test('the rooms join up as the design draws them', () => {
  const joins = (name) => named(name).connections.map((id) => office.rooms[id].name).sort();
  assert.deepEqual(joins('Entrance Lobby'), ['Cubicle Farm, Row A']);
  assert.deepEqual(joins('Cubicle Farm, Row B'), ['Cubicle Farm, Row A', 'Open Plan', 'Suggestions']);
  assert.deepEqual(joins('Copy Room'), [
    'Break Room', 'Conference Room B', 'Executive Wing, South', 'Open Plan', 'Records, Sub-Level',
  ]);
  assert.deepEqual(joins('The Corner Office'), ['The Performance Review']);
  assert.equal(office.startRoomId, named('Entrance Lobby').id);
  assert.equal(office.keyRoomId, named('The Performance Review').id);
  assert.equal(office.exitRoomId, named('The Corner Office').id);
});

test('rated rooms have a rank, Records alone is dark, and hazards are where the design puts them', () => {
  assert.deepEqual(office.rooms.filter(({ rank }) => rank).map(({ name, rank }) => [name, rank]).sort(), [
    ['Conference Room B', 1], ['Records, Sub-Level', 2], ['Suggestions', 1],
  ]);
  assert.deepEqual(office.rooms.filter(({ dark }) => dark).map(({ name }) => name), ['Records, Sub-Level']);
  const hazards = office.rooms.flatMap(({ id, name }) => office.plans.get(id).trapSlots.map(({ type }) => `${name}: ${type}`));
  assert.deepEqual([...new Set(hazards)].sort(), ['Copy Room: blade', 'Executive Wing, South: spikes']);
});

test('every door joins a corridor to its own room', () => {
  const inward = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
  assert.ok(office.doors.length >= 13);
  for (const door of office.doors) {
    const [x, z] = inward[door.side];
    assert.equal(roomAtWorld(office, door.x + x * 0.5, door.z + z * 0.5)?.id, door.roomId);
    assert.ok(corridorAtWorld(office, door.x - x * 0.5, door.z - z * 0.5));
    assert.equal(door.width, 2);
  }
});

test('a corridor that branches makes every room on it active', () => {
  const door = office.doors.find(({ roomId, side }) => roomId === named('Records, Sub-Level').id && side === 'south');
  const active = activeRoomsAt(office, door.x, door.z - 0.5).map((id) => office.rooms[id].name);
  for (const name of ['Copy Room', 'Break Room', 'Records, Sub-Level', 'Executive Wing, South']) assert.ok(active.includes(name), name);
});

test('the summary of the office finds nothing wrong with it', () => {
  assert.deepEqual(summarizeDungeon(office).validation.errors, []);
});

test('every room, crate, person, sign and station can be walked to, and stood beside', () => {
  const sim = createSim({ seed: 'office', map: 'office' });
  const { floor, collision } = sim;
  const { start } = floor.layout;
  floor.interactables.openAllDoors();
  const things = [
    ...floor.interactables.chests, ...floor.interactables.stations, ...floor.interactables.speakers, floor.interactables.stairs,
  ];
  assert.equal(floor.interactables.chests.length, 8);
  assert.equal(floor.interactables.speakers.filter(({ kind }) => kind === 'person').length, 4);
  assert.equal(floor.interactables.speakers.filter(({ kind }) => kind === 'sign').length, 5);
  for (const thing of things) {
    const reached = [0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
      const beside = { x: thing.x + Math.sin(i * Math.PI / 4) * 1.1, z: thing.z + Math.cos(i * Math.PI / 4) * 1.1 };
      return collision.isFree(beside.x, beside.z, 0.3) && floor.navGrid.findPath(start, beside).reached;
    });
    assert.ok(reached, `${thing.kind} at ${thing.x},${thing.z}`);
  }
  for (const { id, doorPoints } of floor.layout.plans.values()) assert.ok(doorPoints.length > 0, String(id));
});

test('monsters stand clear of doors, hazards and furniture, at posts the seed picks', () => {
  const posts = (seed) => {
    const sim = createSim({ seed, map: 'office' });
    for (const enemy of sim.floor.enemies.enemies.values()) {
      for (const door of sim.floor.dungeon.doors.filter(({ roomId }) => roomId === enemy.roomId)) {
        assert.ok(Math.hypot(door.x - enemy.x, door.z - enemy.z) >= 2, `${enemy.id} by a door`);
      }
      assert.ok(sim.collision.isFree(enemy.x, enemy.z, enemy.radius - 0.02), `${enemy.id} in furniture`);
    }
    return [...sim.floor.enemies.enemies.values()].map(({ kind, x, z }) => [kind, x, z]);
  };
  assert.deepEqual(posts('a'), posts('a'));
  assert.notDeepEqual(posts('a'), posts('b'));
  assert.deepEqual(posts('a').map(([kind]) => kind), posts('b').map(([kind]) => kind));
});

test('a crate holds what the main game puts in it, and every item is in the content', () => {
  const crates = [...office.plans.values()].flatMap(({ chestSlots }) => chestSlots);
  for (const { loot } of crates) {
    assert.ok(loot.gold > 0);
    for (const id of Object.keys(loot.items)) assert.ok(ITEMS[id], id);
  }
  assert.ok(crates.some(({ loot }) => loot.items.toner_cartridge === 1));
});
