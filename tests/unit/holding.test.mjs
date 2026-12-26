// The rule of Floor 12: towns that are won and come for. Who holds each, the notices, the fight at
// one green while the neighbours hold or lose the other, a town that is lost and taken back, and all of it saved.

import test from 'node:test';
import assert from 'node:assert/strict';

import { HELD_TOWNS, HOLDING_MONSTERS, HOLDING_TUNING } from '../../src/game/content/live/holding.js';
import { deskCalls } from '../../src/game/careers.js';
import { greenAt, noticeCard } from '../../src/game/holding.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { leftFor } from '../../src/game/shortcuts.js';
import { newWorld, readSave } from '../../src/game/worldSave.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { clearRoom, enterRoom, joinAt, killMonsters, local, MEMBERS, monstersIn, reloaded, send, settle, stepFor, worldSim } from './helpers.mjs';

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
