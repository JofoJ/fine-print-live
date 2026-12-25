// Open ground that is shut until others are won: Ride Operations, on Floor 3. The land lets a
// contestant walk straight to it from the town, so a barrier goes round it until any two are cleared.

import test from 'node:test';
import assert from 'node:assert/strict';

import { gateHint } from '../../src/render/hud/stationSigns.js';
import { mapOf } from '../../src/render/hud/floorMap.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { leftFor } from '../../src/game/shortcuts.js';
import { roomToRead } from '../../src/game/screening.js';
import { createSim } from '../../src/game/sim.js';
import { newWorld, saveOf } from '../../src/game/worldSave.js';
import { CLAUSE_LINES } from '../../src/shell/clauseLines.js';
import { clearRoom, local, press, reloaded, settle, stepFor, worldSim } from './helpers.mjs';

const RIDES = 'Ride Operations';
const OTHERS = ['The Midway', 'The Livestock Barn', 'Food Row', 'The Hall of Mirrors', 'The Carousel'];

const onHaven = (options = {}) => createSim({ seed: 'gate', floor: 3, ...options });
const idOf = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name).id;
const gateOf = (sim) => sim.shortcuts.shortcuts.find(({ roomId }) => roomId === idOf(sim, RIDES));
/** Clear a room by hand, as `updateClears` does. */
function win(sim, ...names) {
  for (const name of names) sim.rooms.byId(idOf(sim, name)).state = 'cleared';
  settle(sim);
}
/** Whether somebody can be walked from the town to the middle of a room. */
function canReach(sim, name) {
  const { dungeon, navGrid, layout } = sim.floor;
  const { cx, cz } = dungeon.rooms[idOf(sim, name)];
  return navGrid.findPath(layout.start, { x: cx, z: cz }).reached;
}
const savedWith = (rooms, changes = {}) => worldSim({ world: { ...newWorld('gate'), floor: 3, rooms, ...changes } });
const objective = (sim) => objectiveOf(objectiveFacts(sim));

test('from the town everything can be walked to but Ride Operations, which is solid all round', () => {
  const sim = onHaven();
  settle(sim);
  sim.floor.interactables.openAllDoors();
  for (const name of [...OTHERS, 'First Aid']) assert.ok(canReach(sim, name), name);
  assert.ok(!canReach(sim, RIDES));
  const gate = gateOf(sim);
  assert.deepEqual([gate.open, gate.needs, gate.opensWith.length], [false, 2, OTHERS.length]);
  const { rooms, collision, floor: { interactables } } = sim;
  const { body, intent } = local(sim);
  for (const door of interactables.doors.filter(({ roomId }) => roomId === gate.roomId)) {
    const vertical = door.orientation === 'vertical';
    const inward = { west: -1, north: -1, east: 1, south: 1 }[door.side];
    for (let along = -door.width / 2 + 0.5; along < door.width / 2; along += 1) {
      const at = (depth) => (vertical ? { x: door.x + inward * depth, z: door.z + along } : { x: door.x + along, z: door.z + inward * depth });
      if (!collision.isFree(at(-1).x, at(-1).z, 0.3, { as: 'contestant' })) continue;
      body.setPosition(at(-1).x, at(-1).z, 0);
      Object.assign(intent, vertical ? { moveX: inward, moveZ: 0 } : { moveX: 0, moveZ: inward });
      for (let i = 0; i < 20; i += 1) sim.game.step();
      assert.notEqual(rooms.roomAt(body)?.id, gate.roomId, `over ${door.id}, ${along} along`);
    }
  }
  assert.equal(rooms.byId(gate.roomId).state, 'hold');
});

test('any two of the others open it, whichever they are, and it is said once', () => {
  for (let i = 0; i < OTHERS.length; i += 1) {
    for (let j = i + 1; j < OTHERS.length; j += 1) {
      const sim = onHaven();
      const said = [];
      sim.game.events.on('shortcutOpened', ({ shortcutId, says }) => said.push([shortcutId, says]));
      settle(sim);
      win(sim, OTHERS[i]);
      assert.deepEqual([gateOf(sim).open, canReach(sim, RIDES)], [false, false], OTHERS[i]);
      win(sim, OTHERS[j]);
      assert.deepEqual([gateOf(sim).open, canReach(sim, RIDES)], [true, true], `${OTHERS[i]}, ${OTHERS[j]}`);
      settle(sim);
      assert.deepEqual(said, [['ride_permit', 'ride_permit']]);
      assert.ok(CLAUSE_LINES.ride_permit.length > 0);
    }
  }
});

test('once open it stays open: through a fight that is lost there, and a room that is played in again', () => {
  const sim = onHaven();
  settle(sim);
  win(sim, 'Food Row', 'The Carousel');
  const id = idOf(sim, RIDES);
  const door = sim.floor.interactables.doors.find(({ roomId, side }) => roomId === id && side === 'north');
  const { body, intent } = local(sim);
  body.setPosition(door.x, door.z + 1);
  for (let i = 0; i < 90 && sim.rooms.byId(id).state !== 'live'; i += 1) {
    intent.moveZ = -1;
    sim.game.step();
  }
  assert.equal(sim.rooms.byId(id).state, 'live');
  sim.rooms.reset(id);
  sim.rooms.byId(idOf(sim, 'Food Row')).state = 'live';
  body.setPosition(sim.floor.layout.start.x, sim.floor.layout.start.z);
  sim.shortcuts.update(1 / 60);
  assert.ok(gateOf(sim).open);
  assert.equal(sim.rooms.byId(id).state, 'hold');
});

test('the objective says how many are left, and sends nobody to a barrier', () => {
  const sim = onHaven({ contestant: { name: 'B', race: 'human', look: { body: 0, color: 0 }, level: 16, cls: 'electrician' } });
  settle(sim);
  const rides = sim.floor.dungeon.rooms[idOf(sim, RIDES)];
  const { body } = local(sim);
  Object.assign(local(sim).sheet, { unspent: 0, parcels: [], offers: [] }); // nothing else to be told of
  for (const [names, text] of [[[], '0 of 2'], [['The Midway'], '1 of 2']]) {
    win(sim, ...names);
    body.setPosition(rides.x - 2, rides.cz); // by the barrier, so that they know who is in there
    settle(sim);
    const now = objective(sim);
    assert.deepEqual([now.id, now.text], ['permit', `Clear any two places to open Ride Operations: ${text}`]);
    assert.notEqual(sim.rooms.roomAt({ x: now.target.x, z: now.target.z })?.id, rides.id);
    const door = sim.floor.interactables.doors.filter(({ roomId }) => roomId === rides.id);
    assert.ok(door.every(({ x, z }) => Math.hypot(x - now.target.x, z - now.target.z) > 1));
    assert.equal(roomToRead(sim.rooms, local(sim)), null, 'there is nothing to sign for yet');
  }
  win(sim, 'Food Row');
  assert.equal(objective(sim).id, 'keeper');
  assert.equal(roomToRead(sim.rooms, local(sim))?.room.id, rides.id);
});

test('the sign by it, the barrier itself and the map all give the same count', () => {
  const sim = onHaven();
  settle(sim);
  const { interactables, dungeon } = sim.floor;
  const sign = interactables.speakers.find(({ id }) => id === 'f3_sign_rides');
  const { body } = local(sim);
  const read = () => {
    body.setPosition(sign.x, sign.z + 0.8, 0);
    settle(sim);
    const lines = [];
    for (let i = 0; i < 9; i += 1) {
      press(sim, 'interactPressed');
      settle(sim);
      const now = interactables.readingOf(body.id);
      if (!now) break;
      assert.ok(now.text.length <= 120, now.text);
      lines.push(now.text);
    }
    return lines.join(' ');
  };
  const onMap = () => mapOf({
    dungeon, rooms: sim.rooms.rooms, doors: interactables.doors, stairs: interactables.stairs, hasKey: false, shortcuts: sim.shortcuts.shortcuts,
  });
  const rides = (map) => map.rooms.find(({ name }) => name.startsWith(RIDES));
  const edges = interactables.doors.filter(({ roomId }) => roomId === idOf(sim, RIDES));
  const hint = () => {
    const [door] = edges;
    const beside = door.orientation === 'vertical' ? { x: door.x, z: door.z + door.width / 2 - 1 } : { x: door.x + door.width / 2 - 1, z: door.z };
    return gateHint({ shortcuts: sim.shortcuts.shortcuts, rooms: sim.rooms.rooms, nameOf: (id) => dungeon.rooms[id].name, body: beside });
  };
  for (const [name, count] of [[null, '0 of 2'], ['The Hall of Mirrors', '1 of 2']]) {
    if (name) win(sim, name);
    assert.match(read(), new RegExp(count));
    assert.ok(hint().text.includes(count.toUpperCase()));
    assert.deepEqual([rides(onMap()).name, rides(onMap()).look, rides(onMap()).mark], [`${RIDES}, ${count}`, 'fenced', 'lock']);
    assert.equal(onMap().doors.filter(({ width }) => edges.some((door) => door.width === width)).length >= edges.length, true);
  }
  win(sim, 'The Midway');
  assert.doesNotMatch(read(), / of 2/);
  assert.equal(hint(), null);
  assert.deepEqual([rides(onMap()).name, rides(onMap()).look], [RIDES, 'unfought']);
});

test('in a save it follows from what was cleared, and nothing else is kept of it', () => {
  const said = [];
  for (const [rooms, open] of [
    [[], false], [['Food Row'], false], [['Food Row', 'The Hall of Mirrors'], true], [[RIDES], true], [[...OTHERS, RIDES], true],
  ]) {
    const sim = savedWith(rooms);
    sim.game.events.on('shortcutOpened', (event) => said.push(event));
    settle(sim);
    assert.equal(gateOf(sim).open, open, rooms.join());
    const again = reloaded(sim);
    settle(again);
    assert.deepEqual([gateOf(again).open, leftFor(gateOf(again), again.rooms.rooms)], [open, leftFor(gateOf(sim), sim.rooms.rooms)]);
    assert.ok(!/permit|barrier|shut/.test(JSON.stringify(saveOf(sim).world)));
  }
  assert.deepEqual(said, []);
});

test('the Reel begins at the Ride Operator or the Ringmaster with it open', () => {
  for (const startAt of ['keeper', 'boss']) {
    const sim = onHaven({ startAt });
    const said = [];
    sim.game.events.on('shortcutOpened', (event) => said.push(event));
    assert.ok(gateOf(sim).open && canReach(sim, RIDES), startAt);
    settle(sim);
    assert.deepEqual([gateOf(sim).open, said.length, sim.rooms.byId(idOf(sim, RIDES)).state], [true, 0, 'hold']);
    if (startAt === 'keeper') clearRoom(sim, idOf(sim, RIDES));
  }
});

test('the plain bot goes and clears two others first', () => {
  const sim = onHaven({ ai: true, contestant: { name: 'B', race: 'human', look: { body: 0, color: 0 }, level: 16, gear: ['spear_shortened'] } });
  const cleared = [];
  sim.game.events.on('roomCleared', ({ roomId }) => cleared.push(sim.floor.dungeon.rooms[roomId].name));
  sim.onBeforeStep(() => { local(sim).body.hp = local(sim).body.maxHp; });
  for (let i = 0; i < 30 && !cleared.includes(RIDES); i += 1) stepFor(sim, 10);
  assert.ok(cleared.indexOf(RIDES) >= 2, cleared.join());
});
