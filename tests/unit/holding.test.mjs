// The rule of Floor 12: towns that are won and come for. Who holds each, the notices, the fight at
// one green while the neighbours hold or lose the other, a town that is lost and taken back, and all of it saved.

import test from 'node:test';
import assert from 'node:assert/strict';

import { HELD_TOWNS, HOLDING_MONSTERS, HOLDING_TUNING, MACHINE_TUNING } from '../../src/game/content/live/holding.js';
import { deskCalls } from '../../src/game/careers.js';
import { greenAt, noticeCard } from '../../src/game/holding.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { isKnown } from '../../src/game/rooms.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { countFor, leftFor } from '../../src/game/shortcuts.js';
import { newWorld, readSave } from '../../src/game/worldSave.js';
import { mapOf } from '../../src/render/hud/floorMap.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { clearRoom, enterRoom, joinAt, killMonsters, local, MEMBERS, monstersIn, openDoorOf, reloaded, send, settle, stepFor, worldSim } from './helpers.mjs';

const { seconds, stand, wait, grace } = HOLDING_TUNING;
const GREENS = ['The Lower Green', 'Keepside Green', 'Makeshift Green'];
const [LOWER, KEEPSIDE, MAKESHIFT] = GREENS;
const COUNTRY = { lower_town: ['The Turnip Barn', 'The Revolving Mill'], keepside: ['The Lost Flock', 'The Lit Beans'], makeshift: ['The Show Castle, Let', 'The Rigging Yard'] };
const EVENTS = ['noticeServed', 'noticeAnswered', 'greenHeld', 'greenLost', 'greenRetaken', 'machineStarted'];
const WHO = { name: 'Bot', race: 'human', look: { body: 0, color: 0 }, level: 51 };

function haven({ sim = null, record = [], ...options } = {}) {
  sim ??= createSim({ seed: 'haven', floor: 12, contestant: WHO, ...options });
  sim.game.record.push(...record);
  sim.holding.tend();
  const heard = [];
  for (const name of EVENTS) sim.game.events.on(name, (event) => heard.push({ name, ...event }));
  const roomOf = (name) => sim.floor.dungeon.rooms.find((room) => room.name === name);
  const idOf = (name) => roomOf(name).id;
  const green = (name) => greenAt(sim.game.holding, idOf(name));
  const goTo = (name, contestant = local(sim), off = 0) => {
    const { cx, cz } = roomOf(name);
    const spot = sim.collision.resolveCircle(cx + off, cz, 0.4, { as: 'contestant' });
    contestant.body.setPosition(spot.x, spot.z, 0);
    contestant.body.hurtInvuln = 1e6;
  };
  const everyoneTo = (name) => sim.game.contestants.forEach((contestant, i) => goTo(name, contestant, i));
  /** Win places, and go back to where nobody comes for. */
  const win = (...names) => {
    for (const name of names) {
      everyoneTo('Lesser Haven');
      clearRoom(sim, idOf(name));
    }
    everyoneTo('Lesser Haven');
    settle(sim);
  };
  const finish = (name) => {
    for (let i = 0; i < 5 && sim.rooms.byId(idOf(name)).state === 'live'; i += 1) {
      killMonsters(sim, idOf(name));
      settle(sim);
    }
    assert.equal(sim.rooms.byId(idOf(name)).state, 'cleared', name);
  };
  const names = () => sim.game.holding.notice?.greens.map((id) => sim.floor.dungeon.rooms[id].name) ?? null;
  const told = (name) => heard.filter((event) => event.name === name);
  return { sim, heard, told, roomOf, idOf, green, goTo, everyoneTo, win, finish, names, holding: () => sim.game.holding };
}

/** With a notice out for the Lower Green and Keepside Green. `hands` are how many each has. */
function served({ hands = [0, 0], ...options } = {}) {
  const it = haven(options);
  it.win(LOWER, KEEPSIDE, ...COUNTRY.makeshift);
  assert.deepEqual(it.names(), [LOWER, KEEPSIDE]);
  [LOWER, KEEPSIDE].forEach((name, i) => {
    it.sim.game.record.push(...HELD_TOWNS[it.green(name).town].hands.slice(0, hands[i]).map(({ record }) => record));
  });
  it.sim.holding.tend();
  assert.deepEqual([LOWER, KEEPSIDE].map((name) => it.green(name).hands), hands);
  it.heard.length = 0;
  return it;
}

test('three greens each hold a town, and a floor that names none has no such rule', () => {
  const { holding, idOf } = haven();
  assert.deepEqual(holding(), {
    greens: [
      ['the_lower_green', LOWER, 'lower_town', 'The Lower Town', 'weather'], ['keepside_green', KEEPSIDE, 'keepside', 'Keepside', 'spot'], ['makeshift_green', MAKESHIFT, 'makeshift', 'Makeshift', 'crane'],
    ].map(([id, room, town, townRoom, machine]) => ({ id, roomId: idOf(room), town, townRoomId: idOf(townRoom), machine, state: 'new', hands: 0 })),
    notice: null, served: 0, due: false, refreshed: [], last: null,
  });
  assert.equal(createSim({ seed: 'haven', floor: 9 }).game.holding, null);
  assert.equal(createSim({ seed: 'haven' }).game.holding, null);
});

test('a green that is won is held, and its machine is started, once', () => {
  const { heard, win, green, idOf } = haven();
  win(LOWER);
  assert.equal(green(LOWER).state, 'held');
  assert.deepEqual(heard, [{ name: 'machineStarted', machine: 'weather', roomId: idOf(LOWER) }]);
});

test('a hand is somebody who was helped on an earlier visit, or a place of the town that is won, and never more than three', () => {
  const { sim, win, green } = haven({ record: [HELD_TOWNS.lower_town.hands[0].record, ...HELD_TOWNS.keepside.hands.map(({ record }) => record)] });
  assert.deepEqual(GREENS.map((name) => green(name).hands), [1, 2, 0]);
  win('The Turnip Barn', 'The Lit Beans', 'The Lost Flock');
  assert.deepEqual(GREENS.map((name) => green(name).hands), [2, 3, 0]);
  assert.equal(sim.game.holding.notice, null, 'nothing is held yet');
});

test('a run that starts here can have two hands for any town, by its rooms', () => {
  for (const [name, rooms] of [[LOWER, COUNTRY.lower_town], [KEEPSIDE, COUNTRY.keepside], [MAKESHIFT, COUNTRY.makeshift]]) {
    const { win, green } = haven();
    win(...rooms);
    assert.equal(green(name).hands, 2, name);
  }
});

test('a notice comes after the second, the fourth and the fifth country room, and by nothing else', () => {
  const { sim, told, win, holding } = haven();
  win(LOWER, KEEPSIDE, 'The Rigging Yard');
  stepFor(sim, 200);
  assert.equal(told('noticeServed').length, 0, 'no clock brings one');
  const after = () => {
    if (holding().notice) holding().notice.left = 0.01;
    settle(sim);
    settle(sim);
    for (const { roomId, state } of holding().greens) if (state === 'lost') win(sim.floor.dungeon.rooms[roomId].name);
    return holding().served;
  };
  const counts = ['The Show Castle, Let', 'The Turnip Barn', 'The Revolving Mill', 'The Lost Flock', 'The Lit Beans'].map((name) => {
    win(name);
    return after();
  });
  assert.deepEqual(counts, [1, 1, 2, 3, 3]);
});

test('it names two greens that are held, and gives 75 seconds', () => {
  const { sim, told, win, idOf, holding } = haven();
  win(LOWER, ...COUNTRY.makeshift);
  assert.equal(holding().notice, null, 'one is not enough');
  win(KEEPSIDE);
  assert.deepEqual(told('noticeServed'), [{ name: 'noticeServed', greens: [idOf(LOWER), idOf(KEEPSIDE)], seconds: 75 }]);
  assert.deepEqual(noticeCard(sim.game, sim.floor.dungeon).greens.map(({ name, town, hands, manned, at }) => [name, town, hands, manned, at]), [
    [LOWER, 'The Lower Town', 0, false, false], [KEEPSIDE, 'Keepside', 0, false, false],
  ]);
  assert.equal(noticeCard({ holding: null }, sim.floor.dungeon), null);
});

test('with three held it names two of them, the same two for the same run', () => {
  const named = (seed) => {
    const { win, names } = haven({ seed });
    win(...GREENS, 'The Turnip Barn', 'The Lit Beans');
    return names();
  };
  const [a, b] = ['haven', 'haven'].map(named);
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, 2);
  const seen = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((seed) => named(seed).join()));
  assert.ok(seen.size > 1, 'and not always those');
});

test('none is served while anybody stands on what it would name, or fights, or once the last door is open', () => {
  const { sim, holding, win, goTo, idOf, everyoneTo } = haven();
  win(LOWER, KEEPSIDE, 'The Rigging Yard');
  const other = joinAt(sim, 'c2', 0, 0);
  goTo(LOWER, other);
  local(sim).body.hurtInvuln = 1e6;
  enterRoom(sim, idOf('The Turnip Barn'));
  assert.equal(holding().notice, null);
  goTo('The Turnip Barn', other);
  for (let i = 0; i < 4; i += 1) { killMonsters(sim, idOf('The Turnip Barn')); sim.game.step(); }
  goTo(KEEPSIDE, other);
  stepFor(sim, 1);
  assert.ok(holding().notice === null || holding().served === 1);
  everyoneTo('Lesser Haven');
  settle(sim);
  assert.equal(holding().served, 1);

  const late = haven();
  late.win(LOWER, KEEPSIDE, 'The Rigging Yard');
  Object.assign(late.sim.floor.interactables.doors.find(({ roomId }) => roomId === late.sim.floor.dungeon.exitRoomId), { locked: false });
  late.win('The Turnip Barn');
  assert.equal(late.holding().served, 0);
});

test('no time of it passes while anybody is in a fight', () => {
  const { sim, holding, idOf } = served();
  stepFor(sim, 1);
  local(sim).body.hurtInvuln = 1e6;
  enterRoom(sim, idOf('The Turnip Barn'));
  const { left } = holding().notice;
  stepFor(sim, 5);
  assert.ok(Math.abs(holding().notice.left - left) < 0.05);
});

test('one contestant on a green brings the movers there, once it has stood for a moment, and none on top of it', () => {
  const { sim, told, holding, goTo, idOf } = served();
  goTo(LOWER);
  stepFor(sim, stand - 0.2);
  assert.equal(holding().notice.at, null);
  stepFor(sim, 0.3);
  assert.deepEqual(told('noticeAnswered'), [{ name: 'noticeAnswered', roomId: idOf(LOWER) }]);
  settle(sim);
  assert.equal(sim.rooms.byId(idOf(LOWER)).state, 'live');
  const { body } = local(sim);
  const movers = monstersIn(sim, idOf(LOWER));
  assert.deepEqual(movers.map(({ kind }) => kind), [...HOLDING_MONSTERS.movers]);
  for (const { x, z } of movers) assert.ok(Math.hypot(x - body.x, z - body.z) > 3.5, `${x}, ${z}`);
});

test('whoever beats them has held it, and the other is lost for want of hands', () => {
  const { sim, heard, holding, green, goTo, finish, idOf } = served();
  goTo(LOWER);
  stepFor(sim, stand + 0.2);
  finish(LOWER);
  assert.deepEqual(heard.filter(({ name }) => name.startsWith('green')), [
    { name: 'greenHeld', roomId: idOf(LOWER), by: 'contestants' }, { name: 'greenLost', roomId: idOf(KEEPSIDE) },
  ]);
  assert.equal(holding().notice, null);
  assert.deepEqual([LOWER, KEEPSIDE].map((name) => green(name).state), ['held', 'lost']);
  assert.equal(sim.rooms.byId(idOf(KEEPSIDE)).state, 'hold');
});

test('two hands hold a green with nobody there, and one does not', () => {
  for (const [hands, by] of [[1, null], [2, 'neighbours']]) {
    const { sim, told, green, goTo, finish, idOf } = served({ hands: [0, hands] });
    goTo(LOWER);
    stepFor(sim, stand + 0.2);
    finish(LOWER);
    assert.equal(green(KEEPSIDE).state, by ? 'held' : 'lost');
    assert.equal(told('greenHeld').some(({ roomId }) => roomId === idOf(KEEPSIDE)), Boolean(by));
  }
});

test('the last notice asks for three, which is somebody helped on the floors before, and whoever wins the country first has that one at once', () => {
  const { record } = HELD_TOWNS.keepside.hands[0];
  for (const helped of [false, true]) {
    const { sim, green, goTo, win, finish, holding } = haven({ record: helped ? [record] : [] });
    win(...Object.values(COUNTRY).flat(), LOWER, KEEPSIDE);
    assert.deepEqual([holding().served, green(KEEPSIDE).hands], [3, helped ? 3 : 2]);
    goTo(LOWER);
    stepFor(sim, stand + 0.2);
    finish(LOWER);
    assert.deepEqual([green(LOWER).state, green(KEEPSIDE).state], ['held', helped ? 'held' : 'lost']);
    assert.equal(holding().due, false);
  }
});

test('a notice nobody answers is settled by the hands at both', () => {
  const { sim, told, green, idOf } = served({ hands: [2, 1] });
  stepFor(sim, seconds + 0.2);
  assert.deepEqual([LOWER, KEEPSIDE].map((name) => green(name).state), ['held', 'lost']);
  assert.deepEqual(told('greenHeld'), [{ name: 'greenHeld', roomId: idOf(LOWER), by: 'neighbours' }]);
  assert.equal(sim.game.hardship.falls[idOf(KEEPSIDE)], undefined);
});

test('two contestants, one on each green, hold both: one more comes, and the other is fetched to the fight', () => {
  const it = served({ sim: null });
  const { sim, told, holding, goTo, finish, idOf, green } = it;
  const other = joinAt(sim, 'c2', 0, 0);
  goTo(LOWER);
  stepFor(sim, 1);
  goTo(KEEPSIDE, other);
  stepFor(sim, stand - 0.2);
  assert.equal(holding().notice.at, null, 'the second has not stood long enough');
  stepFor(sim, 0.4);
  assert.equal(holding().notice.at, idOf(LOWER), 'the one that was stood on longest');
  assert.equal(monstersIn(sim, idOf(LOWER)).length, HOLDING_MONSTERS.movers.length + 1);
  stepFor(sim, 5.5);
  assert.equal(sim.rooms.roomAt(other.body).id, idOf(LOWER));
  finish(LOWER);
  assert.deepEqual(told('greenHeld').map(({ roomId, by }) => [roomId, by]), [[idOf(LOWER), 'contestants'], [idOf(KEEPSIDE), 'contestants']]);
  assert.deepEqual([LOWER, KEEPSIDE].map((name) => green(name).state), ['held', 'held']);
});

test('with two contestants, one who waits long enough on a green brings them alone, and both on one hold that one', () => {
  const alone = served();
  joinAt(alone.sim, 'c2', local(alone.sim).body.x, local(alone.sim).body.z);
  alone.goTo(LOWER);
  stepFor(alone.sim, wait - 0.3);
  assert.equal(alone.holding().notice.at, null);
  stepFor(alone.sim, 0.5);
  assert.equal(alone.holding().notice.at, alone.idOf(LOWER));

  const both = served();
  const other = joinAt(both.sim, 'c2', 0, 0);
  both.goTo(KEEPSIDE);
  both.goTo(KEEPSIDE, other, 1);
  stepFor(both.sim, stand + 0.2);
  assert.equal(both.holding().notice.at, both.idOf(KEEPSIDE));
  both.finish(KEEPSIDE);
  assert.deepEqual([LOWER, KEEPSIDE].map((name) => both.green(name).state), ['lost', 'held']);
});

test('movers who beat everybody have the green, and those who are down wake where they would', () => {
  const { sim, told, green, goTo, idOf } = served({ hands: [0, 2] });
  goTo(LOWER);
  stepFor(sim, stand + 0.2);
  local(sim).body.hurtInvuln = 0;
  sim.combat.hurt(local(sim).body, { amount: 1e6, type: 'blunt', x: 0, z: 0, bypassGuard: true });
  for (let i = 0; i < 900 && sim.game.gameState !== 'deathCard'; i += 1) sim.game.step();
  sim.wake();
  settle(sim);
  assert.deepEqual([LOWER, KEEPSIDE].map((name) => green(name).state), ['lost', 'held']);
  assert.deepEqual(told('greenLost').map(({ roomId }) => roomId), [idOf(LOWER)]);
  assert.deepEqual(monstersIn(sim, idOf(LOWER)).map(({ kind }) => kind), [...HOLDING_MONSTERS.holdouts]);
});

test('whoever backs out of it has time to go back, and loses it by not going, with no fall counted', () => {
  const { sim, green, goTo, idOf, holding } = served();
  goTo(LOWER);
  holding().notice.left = 5;
  stepFor(sim, stand + 0.2);
  sim.rooms.backOut(idOf(LOWER), sim.game.contestants);
  assert.equal(holding().notice.left, grace);
  settle(sim);
  goTo(LOWER);
  settle(sim);
  assert.equal(sim.rooms.byId(idOf(LOWER)).state, 'live', 'they are still there');
  sim.rooms.backOut(idOf(LOWER), sim.game.contestants);
  stepFor(sim, grace + 0.2);
  assert.equal(green(LOWER).state, 'lost');
  assert.deepEqual(sim.game.hardship.falls, {});
});

test('a town that is lost is sealed until its green is taken back from the holdouts', () => {
  const { sim, told, green, win, idOf, holding } = served();
  local(sim).cotRoomId = idOf('Keepside');
  const stations = () => sim.floor.interactables.stations.filter(({ roomId }) => roomId === idOf('Keepside')).map(({ closed }) => closed);
  assert.ok(stations().length > 0 && stations().every((closed) => !closed));
  holding().notice.left = 0.01;
  settle(sim);
  settle(sim);
  assert.equal(green(KEEPSIDE).state, 'lost');
  assert.ok(stations().every(Boolean));
  assert.equal(local(sim).cotRoomId, null, 'nobody wakes in a town that is sealed');
  assert.deepEqual(monstersIn(sim, idOf(KEEPSIDE)).map(({ kind }) => kind), [...HOLDING_MONSTERS.holdouts]);
  win(KEEPSIDE);
  assert.equal(green(KEEPSIDE).state, 'held');
  assert.ok(stations().every((closed) => !closed));
  assert.deepEqual(told('greenRetaken').map(({ roomId }) => roomId), [idOf(KEEPSIDE)]);
  assert.equal(told('machineStarted').length, 0);
});

test('what was won counts for the Toll House though it is lost again', () => {
  const { sim, holding } = served();
  const [round] = sim.shortcuts.shortcuts.filter(({ roomId }) => roomId !== undefined);
  assert.equal(leftFor(round, sim.rooms.rooms).done, 4);
  holding().notice.left = 0.01;
  settle(sim);
  settle(sim);
  assert.equal(leftFor(round, sim.rooms.rooms).done, 4);
});

test('five places of the country and one green do not open the Toll House: a second green does, and it says so', () => {
  const rooms = (...won) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({ id, state: won.includes(id) ? 'cleared' : 'unseen' }));
  const gate = { opensWith: [0, 1, 2, 3, 4, 5, 6, 7, 8], needs: 5, among: { rooms: [0, 1, 2], needs: 2, one: 'green', many: 'greens' } };
  assert.equal(countFor(gate, rooms()), '0 of 5, with 2 greens to come');
  assert.equal(countFor(gate, rooms(3, 4, 5, 6, 7, 8)), '3 of 5, with 2 greens to come');
  assert.equal(countFor(gate, rooms(0, 3, 4, 5, 6, 7)), '4 of 5, with 1 green to come');
  assert.equal(countFor(gate, rooms(0, 1, 3)), '3 of 5');
  assert.deepEqual(leftFor(gate, rooms(0, 1, 3, 4, 5)), { done: 5, needs: 5, short: 0 });
});

test('beating the last boss ends a notice, whoever has come', () => {
  const { sim, holding, goTo, idOf, green } = served();
  goTo(LOWER);
  stepFor(sim, stand + 0.2);
  sim.rooms.backOut(idOf(LOWER), sim.game.contestants);
  sim.rooms.settle(sim.floor.dungeon.exitRoomId);
  sim.game.events.emit('roomCleared', { roomId: sim.floor.dungeon.exitRoomId });
  settle(sim);
  assert.equal(holding().notice, null);
  assert.equal(sim.rooms.byId(idOf(LOWER)).state, 'cleared');
  assert.equal(green(LOWER).state, 'held');
});

test('a start at the last door has all three towns held', () => {
  const { holding, sim } = haven({ startAt: 'boss' });
  assert.ok(holding().greens.every(({ state, roomId }) => state === 'held' && sim.rooms.byId(roomId).state === 'cleared'));
  stepFor(sim, 1);
  assert.equal(holding().notice, null);
});

test('the same Intents make the same game, notice and all', () => {
  const play = () => {
    const { sim, goTo, finish } = served();
    goTo(LOWER);
    stepFor(sim, 6);
    finish(LOWER);
    stepFor(sim, 1);
    return hashSim(sim);
  };
  assert.equal(play(), play());
});

// ---- Saved -------------------------------------------------------------------

const world12 = (members = MEMBERS.slice(0, 1)) => worldSim({ world: { ...newWorld('haven'), floor: 12 }, members });
const servedWorld = (members) => {
  const it = haven({ sim: world12(members) });
  it.win(LOWER, KEEPSIDE, ...COUNTRY.makeshift);
  assert.deepEqual(it.names(), [LOWER, KEEPSIDE]);
  return it;
};

test('a save in the middle of a notice brings the same one back, with the whole time to answer it, and it is won there', () => {
  for (const count of [1, 2]) {
    const before = servedWorld(MEMBERS.slice(0, count));
    before.goTo(LOWER);
    stepFor(before.sim, 1);
    const after = haven({ sim: reloaded(before.sim) });
    assert.deepEqual(after.names(), [LOWER, KEEPSIDE]);
    assert.deepEqual([after.holding().notice.left, after.holding().notice.at, after.holding().served], [seconds, null, 1]);
    assert.deepEqual(after.holding().greens, before.holding().greens);
    after.everyoneTo(LOWER);
    stepFor(after.sim, stand + 0.2);
    after.finish(LOWER);
    assert.deepEqual([LOWER, KEEPSIDE].map((name) => after.green(name).state), ['held', 'lost']);
  }
});

test('a save after backing out of the movers keeps the green, and the notice', () => {
  const before = servedWorld();
  before.goTo(LOWER);
  stepFor(before.sim, stand + 0.2);
  before.sim.rooms.backOut(before.idOf(LOWER), before.sim.game.contestants);
  const after = haven({ sim: reloaded(before.sim) });
  assert.equal(after.holding().notice.at, null);
  assert.equal(after.sim.rooms.byId(after.idOf(LOWER)).state, 'cleared');
});

test('a town that is lost is lost when the world is opened again, and can be taken back', () => {
  const before = servedWorld();
  before.holding().notice.left = 0.01;
  settle(before.sim);
  settle(before.sim);
  const after = haven({ sim: reloaded(before.sim) });
  assert.deepEqual(after.holding().greens, before.holding().greens);
  assert.equal(after.holding().served, 1);
  assert.deepEqual(monstersIn(after.sim, after.idOf(KEEPSIDE)).map(({ kind }) => kind), [...HOLDING_MONSTERS.holdouts]);
  assert.ok(after.sim.floor.interactables.stations.filter(({ roomId }) => roomId === after.idOf('Keepside')).every(({ closed }) => closed));
  after.win(KEEPSIDE);
  assert.equal(after.green(KEEPSIDE).state, 'held');
});

test('a world with no word of it opens, and what was won there is held; a bad one is refused', () => {
  const { holding, ...old } = { ...newWorld('haven'), floor: 12, rooms: [LOWER] };
  assert.equal(holding, null);
  assert.equal(readSave(old).holding, null);
  assert.equal(haven({ sim: worldSim({ world: readSave(old) }) }).green(LOWER).state, 'held');
  for (const bad of [{ greens: [{ room: LOWER, state: 'sold' }], served: 0, due: false, notice: null }, { greens: [], served: -1, due: false, notice: null }, 7]) {
    assert.equal(readSave({ ...old, holding: bad }), null);
  }
});

test('a notice alone does not have the world saved over and over', () => {
  const { sim } = servedWorld();
  stepFor(sim, 5);
  let saves = 0;
  sim.game.events.on('checkpoint', () => { saves += 1; });
  stepFor(sim, 40);
  assert.equal(saves, 0);
});

// ---- The machines ------------------------------------------------------------------

const use = (sim, station, roomId, contestant = local(sim)) => {
  sim.game.events.emit('stationUsed', { id: contestant.id, station, roomId });
  settle(sim);
};
const hear = (sim, ...names) => {
  const heard = [];
  for (const name of names) sim.game.events.on(name, (event) => heard.push({ name, ...event }));
  return heard;
};

test('whoever rests in the Lower Town while it is held is Refreshed, until the next fight, each for itself', () => {
  const { sim, holding, win, idOf, goTo } = haven();
  const heard = hear(sim, 'refreshed');
  use(sim, 'cot', idOf('The Lower Town'));
  assert.deepEqual(holding().refreshed, [], 'not before it is held');
  win(LOWER);
  use(sim, 'cot', idOf('Keepside'));
  assert.deepEqual(holding().refreshed, [], 'nor anywhere else');
  const other = joinAt(sim, 'c2', local(sim).body.x + 1, local(sim).body.z);
  use(sim, 'cot', idOf('The Lower Town'));
  use(sim, 'cot', idOf('The Lower Town'));
  assert.deepEqual([holding().refreshed, heard.length], [['c1'], 1]);
  goTo('The Turnip Barn');
  goTo('The Turnip Barn', other, 2);
  settle(sim);
  assert.equal(sim.rooms.byId(idOf('The Turnip Barn')).state, 'live');
  assert.deepEqual(Object.keys(local(sim).body.statuses).sort(), ['hyped', 'shielded']);
  assert.deepEqual(other.body.statuses, {});
  assert.deepEqual(holding().refreshed, []);
});

test('the Follow Spot shows who is in every place that is still to be won, while it is held', () => {
  const { sim, win, idOf, holding } = haven();
  const map = () => mapOf({
    dungeon: sim.floor.dungeon, rooms: sim.rooms.rooms, doors: sim.floor.interactables.doors, stairs: null, hasKey: false, holding: holding(), monsters: [...sim.floor.enemies.enemies.values()],
  }).rooms;
  const nameOf = (name) => map().find(({ id }) => id === idOf(name))?.name;
  assert.equal(nameOf('The Deed Hall'), undefined);
  assert.equal(nameOf('The Turnip Barn'), 'The Turnip Barn');
  win(KEEPSIDE);
  assert.equal(nameOf('The Turnip Barn'), 'The Turnip Barn, 4 there');
  assert.equal(nameOf('The Deed Hall'), 'The Deed Hall, 1 there');
  assert.equal(nameOf(LOWER), 'The Lower Green, 4 there');
  assert.ok(isKnown(sim.rooms.byId(idOf('The Toll House'))));
  win(LOWER, ...COUNTRY.makeshift);
  holding().notice.left = 0.01;
  settle(sim);
  settle(sim);
  assert.equal(nameOf('The Turnip Barn'), 'The Turnip Barn', 'and not when it is lost');
});

test('the Big Crane goes round the towns that are held, and Lesser Haven, and nowhere while it is not', () => {
  const { sim, win, idOf, holding } = haven();
  const heard = hear(sim, 'craneRode', 'craneRefused');
  const hook = (name) => use(sim, 'crane', idOf(name));
  hook('Lesser Haven');
  assert.deepEqual(heard, [{ name: 'craneRefused', id: 'c1', reason: 'machine' }]);
  win(MAKESHIFT);
  const rides = (from, times) => {
    heard.length = 0;
    let at = from;
    for (let i = 0; i < times; i += 1) {
      hook(at);
      at = sim.floor.dungeon.rooms[heard.at(-1).roomId].name;
      assert.equal(sim.rooms.roomAt(local(sim).body).id, idOf(at));
    }
    return heard.map(({ roomId }) => sim.floor.dungeon.rooms[roomId].name);
  };
  assert.deepEqual(rides('Lesser Haven', 2), ['Makeshift', 'Lesser Haven']);
  win(LOWER, KEEPSIDE);
  assert.deepEqual(rides('Lesser Haven', 4), ['The Lower Town', 'Keepside', 'Makeshift', 'Lesser Haven']);
  holding().greens.find(({ town }) => town === 'keepside').state = 'lost';
  assert.deepEqual(rides('Lesser Haven', 3), ['The Lower Town', 'Makeshift', 'Lesser Haven']);
  holding().greens.find(({ town }) => town === 'makeshift').state = 'lost';
  heard.length = 0;
  hook('Lesser Haven');
  assert.equal(heard[0].name, 'craneRefused');
});

/** In the last room with its boss, who does nothing, and the greens in these states. */
function lastFight(states, { count = 1 } = {}) {
  const it = haven({ startAt: 'boss' });
  const { sim, holding, idOf } = it;
  holding().greens.forEach((green, i) => { green.state = states[i]; });
  sim.holding.tend();
  for (let i = 1; i < count; i += 1) joinAt(sim, `c${i + 1}`, 0, 0);
  const heard = hear(sim, 'machineWorked');
  openDoorOf(sim, idOf('The Deed Hall'));
  const { cx, cz } = it.roomOf('The Deed Hall');
  sim.game.contestants.forEach(({ body }, i) => {
    body.setPosition(cx - 6 + i * 2, cz + 4, 0);
    body.hurtInvuln = 1e6;
  });
  settle(sim);
  assert.equal(sim.rooms.byId(idOf('The Deed Hall')).state, 'live');
  const [boss] = monstersIn(sim, idOf('The Deed Hall'));
  Object.assign(boss, { x: cx + 4, z: cz - 3, maxHp: 1e6, hp: 1e6 });
  /** The seconds, with the boss Stunned all the while. */
  const wait = (time) => {
    for (let i = 0; i < time * 60; i += 1) {
      sim.combat.applyStatus(boss, 'stunned', 1);
      sim.game.step();
    }
  };
  return { ...it, heard, boss, wait };
}

test('in the last fight the Weather soaks whoever comes', () => {
  const { sim, boss, heard } = lastFight(['held', 'new', 'new']);
  sim.floor.enemies.walkIn(boss.roomId, [{ kind: 'next_in_line', x: boss.x + 2, z: boss.z }], sim.combat.rng);
  const [, mover] = monstersIn(sim, boss.roomId);
  assert.ok(mover.statuses.soaked);
  assert.equal(boss.statuses.soaked, undefined);
  assert.deepEqual(heard.map(({ machine, by }) => [machine, by]), [['weather', 'contestants']]);
});

test('while the Follow Spot is held an Autocue reads to its own side as a fight begins, and then turns back', () => {
  for (const isHeld of [true, false]) {
    const it = haven();
    const { sim, idOf } = it;
    if (isHeld) it.win(KEEPSIDE);
    const turned = hear(sim, 'turnedOver');
    const mill = idOf('The Revolving Mill');
    openDoorOf(sim, mill);
    it.goTo('The Revolving Mill');
    settle(sim);
    assert.equal(sim.rooms.byId(mill).state, 'live');
    const autocue = monstersIn(sim, mill).find(({ kind }) => kind === 'the_autocue');
    assert.equal(autocue.side, isHeld ? 'contestant' : 'monster');
    assert.equal(turned.length, isHeld ? 1 : 0);
    stepFor(sim, MACHINE_TUNING.turns + 0.5);
    if (autocue.alive) assert.equal(autocue.side, 'monster');
  }
});

test('and the Follow Spot finds the boss, now and then', () => {
  const { heard, wait: pass } = lastFight(['new', 'held', 'new']);
  pass(MACHINE_TUNING.dazzles.first + 0.5);
  assert.deepEqual(heard.map(({ machine, by, seconds: long }) => [machine, by, long]), [['spot', 'contestants', 2]]);
  pass(MACHINE_TUNING.dazzles.again + 2);
  assert.equal(heard.length, 2);
});

test('and the Big Crane hangs washing between somebody and the boss at each quarter, that stops both ways', () => {
  for (const count of [1, 2]) {
    const { sim, boss, heard, wait: pass } = lastFight(['new', 'new', 'held'], { count });
    boss.hp = boss.maxHp * 0.74;
    pass(0.1);
    const [line] = sim.placed.items;
    assert.equal(line.itemId, 'washing_line');
    const { body } = local(sim);
    assert.equal(sim.collision.lineOfSight?.(body, boss) ?? false, false);
    assert.deepEqual(sim.collision.colliders.find(({ tag }) => tag === line.id).stops, ['monster', 'effect']);
    boss.hp = boss.maxHp * 0.2;
    pass(0.1);
    assert.equal(heard.length, 3);
    sim.rooms.reset(boss.roomId);
    assert.deepEqual([sim.placed.items, sim.game.holding.last], [[], null]);
  }
});

test('one that is lost works for the Receiver, and shows on the floor long before it does anything', () => {
  for (const count of [1, 2]) {
    const { sim, heard, wait: pass } = lastFight(['lost', 'lost', 'lost'], { count });
    const zones = [];
    sim.game.events.on('zoneSpawned', (zone) => zones.push(zone));
    pass(MACHINE_TUNING.receiver.crane.first + 0.5);
    const by = Object.fromEntries(['weather', 'spot', 'crane'].map((machine) => [machine, zones.find(({ skillId }) => skillId === machine)]));
    for (const [machine, zone] of Object.entries(by)) assert.ok(zone.delay >= 1.5 && zone.radius <= 2.3, machine);
    assert.ok(heard.length >= 3 && heard.every((event) => event.by === 'receiver'));
    const marked = new Set(zones.map(({ x }) => x));
    assert.ok(marked.size >= count, 'each in turn');
  }
});

test('each does what it says to whoever stays in it: soaked, slowed, and hurt a little', () => {
  const { sim, wait: pass } = lastFight(['lost', 'lost', 'lost']);
  const { body } = local(sim);
  const was = body.hp;
  body.hurtInvuln = 0;
  const { weather, spot, crane } = MACHINE_TUNING.receiver;
  pass(weather.first + 1.7);
  assert.ok(body.statuses.soaked);
  assert.equal(body.hp, was);
  pass(spot.first - weather.first);
  assert.ok(body.slowed > 0);
  pass(crane.first - spot.first + 0.3);
  assert.ok(body.hp < was && body.hp > was * 0.8, `${body.hp} of ${was}`);
});

test('a machine nobody has started does nothing for anybody', () => {
  const { heard, boss, wait: pass } = lastFight(['new', 'new', 'new']);
  boss.hp = boss.maxHp * 0.2;
  pass(30);
  assert.deepEqual(heard, []);
});

test('the objective says which greens, and how long, and points at the one that nobody holds', () => {
  const { sim, goTo, idOf } = served({ hands: [2, 0] });
  const says = () => objectiveOf(objectiveFacts(sim));
  assert.equal(says().text, 'Stand on the Lower Green or Keepside Green: 75 s');
  const { cx, cz } = sim.floor.dungeon.rooms[idOf(KEEPSIDE)];
  assert.ok(Math.hypot(says().target.x - cx, says().target.z - cz) < 14);
  goTo(KEEPSIDE);
  stepFor(sim, stand + 0.2);
  sim.rooms.backOut(idOf(KEEPSIDE), sim.game.contestants);
  assert.match(says().text, /^Go back to Keepside Green in 7\d s$/);
});

// ---- The second contract ---------------------------------------------------------

test('whoever arrives with one class is called to the desk in Lesser Haven, and can sign for a second there and nowhere else', () => {
  const sim = createSim({ seed: 'haven', floor: 12, contestant: { ...WHO, cls: 'bouncer' } });
  const me = local(sim);
  const desk = sim.floor.interactables.stations.find(({ station }) => station === 'careers');
  assert.equal(desk.roomId, sim.floor.dungeon.startRoomId);
  assert.equal(deskCalls(me.sheet, 12, { fair: FLOORS[12].fair }), true);
  assert.equal(objectiveOf(objectiveFacts(sim))?.id, 'careers');
  const { cx, cz } = sim.floor.dungeon.rooms.find(({ name }) => name === 'Keepside');
  me.body.setPosition(cx, cz, 0);
  assert.equal(send(sim, { type: 'signClass', cls: 'courier' }).event, 'commandRejected');
  me.body.setPosition(desk.x, desk.z + 1.2, 0);
  assert.equal(send(sim, { type: 'signClass', cls: 'courier' }).event, 'commandDone');
  assert.deepEqual([me.sheet.cls, me.sheet.second], ['bouncer', 'courier']);
  assert.equal(deskCalls(me.sheet, 12, { fair: true }), false);
});
