// A world saved in the middle of the turf war of Floor 7, and opened again.

import test from 'node:test';
import assert from 'node:assert/strict';
import { newWorld, readSave, saveOf } from '../../src/game/worldSave.js';
import { TURF_TUNING } from '../../src/game/content/live/gangs.js';
import { MEMBERS, enterRoom, killMonsters, local, monstersIn, reloaded, settle, stepFor, worldSim } from './helpers.mjs';

const EVENTS = ['roomCleared', 'roomPaid', 'blockTaken', 'gangBroken', 'towerUnsealed', 'raidCalled', 'raidWon', 'blockLost', 'warOver', 'parcelGranted'];

function onFloor7(options) {
  const sim = worldSim({ world: { ...newWorld('war'), floor: 7 }, ...options });
  const { rooms } = sim.floor.dungeon;
  const idOf = (name) => rooms.find((room) => room.name === name).id;
  const toStreet = () => {
    const { cx, cz } = rooms[idOf('The Strip')];
    for (const { body } of sim.game.contestants) body.setPosition(cx, cz, 0);
  };
  const beat = (name) => {
    const { body } = local(sim);
    const { cx, cz } = rooms[idOf(name)];
    if (sim.rooms.byId(idOf(name)).state === 'unseen') enterRoom(sim, idOf(name));
    else body.setPosition(cx, cz, 0);
    for (let i = 0; i < 40 && sim.rooms.byId(idOf(name)).state !== 'cleared'; i += 1) {
      body.hp = body.maxHp;
      killMonsters(sim, idOf(name));
      stepFor(sim, 0.1);
    }
    assert.equal(sim.rooms.byId(idOf(name)).state, 'cleared', name);
    toStreet();
    settle(sim);
  };
  const callRaid = () => {
    sim.game.turf.clock = 0.01;
    stepFor(sim, 0.1);
    assert.ok(sim.game.turf.raid);
    return sim.game.turf.raid;
  };
  return { sim, idOf, beat, callRaid };
}

/** How the war stands, without the clock, which a save lets go. */
const standing = ({ game: { turf: { clock, ...turf } } }) => turf;
const crews = (sim) => sim.floor.dungeon.rooms.map(({ id }) => monstersIn(sim, id).map(({ kind }) => kind).sort());
const roomStates = (sim) => sim.rooms.rooms.map(({ id, state, seen }) => ({ id, state, seen }));
const stalls = (sim) => sim.floor.interactables.stations.map(({ roomId, station, closed }) => ({ roomId, station, closed }));
const doors = (sim) => sim.floor.interactables.doors.map(({ id, locked, collider }) => ({ id, locked, shut: Boolean(collider) })); // One may still be swinging open.

test('a world saved halfway through the war opens as it was: two blocks held, a leader broken and a raid spent', () => {
  const { sim, idOf, beat, callRaid } = onFloor7();
  beat('Chop Row');
  beat('The Wash');
  beat(sim.floor.dungeon.rooms[callRaid().roomId].name);
  assert.equal(sim.game.turf.blocks.filter(({ holder }) => holder === 'contestants').length, 2);
  assert.equal(sim.game.turf.gangs.warranties.broken, true);
  assert.equal(Object.values(sim.game.turf.gangs).reduce((sum, { raids }) => sum + raids, 0), 3 * TURF_TUNING.raids - 1);

  const next = reloaded(sim);
  assert.deepEqual(standing(next), standing(sim));
  assert.deepEqual(crews(next), crews(sim));
  assert.deepEqual(roomStates(next), roomStates(sim));
  assert.deepEqual(stalls(next), stalls(sim));
  assert.deepEqual(doors(next), doors(sim));
  assert.deepEqual(saveOf(next), saveOf(sim));

  const heard = [];
  for (const type of EVENTS) next.game.events.on(type, () => heard.push(type));
  stepFor(next, 1);
  assert.deepEqual(heard, [], 'nobody is told or paid again');
  assert.equal(next.game.turf.blocks.find(({ roomId }) => roomId === idOf('The Wash')).holder, 'contestants');
});

test('a block lost to a raid is lost when the world opens, with its crew in it and its doors shut', () => {
  const { sim, beat, callRaid } = onFloor7();
  beat('The Wash');
  const raid = callRaid();
  raid.left = 0.01;
  stepFor(sim, 0.2);
  assert.equal(sim.game.turf.raid, null);
  const next = reloaded(sim);
  assert.deepEqual(standing(next), standing(sim));
  assert.deepEqual(crews(next), crews(sim));
  assert.notEqual(next.rooms.byId(raid.roomId).state, 'cleared');
  assert.deepEqual(saveOf(next), saveOf(sim));
});

test('the war can be won from where it was left, and is over when it is opened again', () => {
  const { sim, beat } = onFloor7();
  for (const name of ['Chop Row', 'The Arcade', 'The Wash', 'Karaoke Alley']) beat(name);
  assert.equal(sim.game.turf.unsealed, true);
  const next = reloaded(sim);
  assert.equal(next.floor.interactables.doors.find(({ roomId }) => roomId === next.floor.dungeon.exitRoomId).locked, false);
  assert.equal(monstersIn(next, next.floor.dungeon.exitRoomId).length, 1, 'no gang is left to send anybody');
  beat('The Penthouse');
  const won = reloaded(sim);
  assert.equal(won.game.turf.over, true);
  assert.equal(monstersIn(won, won.floor.dungeon.exitRoomId).length, 0);
});

test('a run that ended at the stairs of Floor 6, before there was a Floor 7, goes on to a war not begun', () => {
  // As the live game wrote it: version 1, finished, and with no word of a record or a war.
  const { record, turf, ...old } = { ...newWorld('old'), v: 1, floor: 6, finished: true, saves: 9, slain: 160, deaths: 3, beaten: [{ floor: 6, name: 'The Chairdragon' }], seconds: 5000 };
  const world = readSave(JSON.parse(JSON.stringify(old)));
  assert.ok(world);
  const sim = worldSim({ world, members: MEMBERS.slice(0, 2) });
  const fresh = worldSim({ world: { ...newWorld('old'), floor: 7 }, members: MEMBERS.slice(0, 2) });
  assert.equal(sim.game.floorNumber, 7);
  assert.deepEqual(sim.game.turf, fresh.game.turf);
  assert.deepEqual(crews(sim), crews(fresh));
  stepFor(sim, 2);
  assert.deepEqual(standing(reloaded(sim)), standing(sim));
});

test('a world of version 2 with no word of a war opens as one not begun, whatever rooms it says were cleared', () => {
  const { turf, ...world } = { ...newWorld('none'), floor: 7, rooms: ['The Wash'] };
  const sim = worldSim({ world: readSave(world) });
  assert.ok(sim.game.turf.blocks.every(({ holder }) => holder === 'gang'));
  // Else it would be a block that is neither anybody's nor to be won.
  assert.ok(sim.floor.dungeon.rooms.filter(({ gang }) => gang).every(({ id }) => sim.rooms.byId(id).state === 'unseen' && monstersIn(sim, id).length > 0));
});

test('a war that makes no sense is refused, and gangs the game no longer has are dropped', () => {
  const { sim, beat } = onFloor7();
  beat('The Wash');
  const { world } = JSON.parse(JSON.stringify(saveOf(sim)));
  assert.deepEqual(readSave(world).turf, world.turf);
  for (const wrong of [7, [], { ...world.turf, blocks: null }, { ...world.turf, unsealed: 'yes' }, { ...world.turf, called: -1 },
    { ...world.turf, blocks: [{ ...world.turf.blocks[0], holder: 'nobody' }] }, { ...world.turf, gangs: { choir: { broken: false, raids: 0.5 } } }]) {
    assert.equal(readSave({ ...world, turf: wrong }), null, JSON.stringify(wrong));
  }
  const odd = readSave({ ...world, turf: { ...world.turf, gangs: { ...world.turf.gangs, constructor: { broken: true, raids: 0 }, florists: { broken: true, raids: 0 } } } });
  assert.deepEqual(odd.turf, world.turf);
  const greedy = readSave({ ...world, turf: { ...world.turf, gangs: { ...world.turf.gangs, choir: { broken: false, raids: 99 } } } });
  assert.equal(worldSim({ world: greedy }).game.turf.gangs.choir.raids, TURF_TUNING.raids);
});

test('the war is small in a save, and null on a floor that has none', () => {
  const { sim } = onFloor7();
  assert.ok(JSON.stringify(saveOf(sim).world.turf).length < 800);
  assert.equal(saveOf(worldSim({ world: { ...newWorld('6'), floor: 6 } })).world.turf, null);
});
