// The floors as one show: a run saved on any of them opens again, one that the six-floor show
// filed goes on to the floors after, and the run is over where the last floor is.
// `saves/six-floors.json` is one run of two as that game wrote it: halfway through each of its
// floors, at the last stairs with the boss beaten, and finished.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { hashSim } from '../../src/game/stateHash.js';
import { SAVE_VERSION, newWorld, readSave, readSheet, saveOf } from '../../src/game/worldSave.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { MEMBERS, clearRoom, enterRoom, local, monstersIn, openPermits, ordinaryRooms, reloaded, stepFor, worldSim } from './helpers.mjs';

const LAST = Math.max(...Object.keys(FLOORS).map(Number));
const OLD = JSON.parse(readFileSync(new URL('./saves/six-floors.json', import.meta.url)));

/** A world the six-floor show filed, as this one opens it. */
function opened(name) {
  const { world, members } = OLD[name];
  return worldSim({
    world: readSave(world),
    members: members.map(({ number, sheet }, i) => ({ ...MEMBERS[i], number, race: sheet.race, sheet: readSheet(sheet, sheet.race) })),
  });
}

/** Everybody onto the stairs of a floor whose last room is won. */
function takeStairs(sim) {
  const { stairs } = sim.floor.interactables;
  for (const [off, seconds] of [[1.6, 0.2], [0, 0.8]]) {
    for (const { body } of sim.game.contestants) body.setPosition(stairs.x + off, stairs.z, 0);
    stepFor(sim, seconds);
  }
  assert.equal(sim.game.gameState, 'results');
}

const lastRoom = (sim) => sim.rooms.byId(sim.floor.dungeon.exitRoomId);

/** From wherever a run stands to the end of the show: the floors it went through. */
function playOut(from) {
  let sim = from;
  const floors = [];
  for (;;) {
    floors.push(sim.game.floorNumber);
    if (lastRoom(sim).state !== 'cleared') {
      if (sim.game.turf) sim.turf.winForStart();
      clearRoom(sim, lastRoom(sim).id);
    }
    takeStairs(sim);
    if (sim.game.nextFloor === null) return { sim, floors };
    sim = reloaded(sim); // As one that is put down for the night after every floor.
  }
}

test('there are fifteen floors, one after the other', () => {
  assert.deepEqual(Object.keys(FLOORS).map(Number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  for (const [number, floor] of Object.entries(FLOORS)) assert.equal(floor.number, Number(number));
});

test('a world of the six-floor show, at its last stairs, goes on to the end of this one', () => {
  const sim = opened('stairs');
  assert.deepEqual([sim.game.floorNumber, lastRoom(sim).state, monstersIn(sim, lastRoom(sim).id).length], [6, 'cleared', 0]);
  const { floors, sim: after } = playOut(sim);
  assert.deepEqual(floors, [6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  const { world, members } = saveOf(after);
  assert.deepEqual([world.floor, world.finished], [15, true]);
  assert.deepEqual(world.beaten.map(({ floor }) => floor).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  for (const entry of OLD.stairs.world.record) assert.ok(world.record.includes(entry), `it forgot ${entry}`);
  assert.deepEqual(members.map(({ number }) => number), OLD.stairs.members.map(({ number }) => number));
  assert.ok(JSON.stringify(saveOf(after)).length < 32 * 1024);
});

test('one that was finished there opens on Floor 7, which nobody has touched, and goes on to the end', () => {
  const { world: { seed, slain, deaths, record }, members } = OLD.finished;
  assert.equal(OLD.finished.world.finished, true);
  const sim = opened('finished');
  const fresh = worldSim({ world: { ...newWorld(seed), floor: 7 }, members: MEMBERS.slice(0, 2) });
  assert.equal(sim.game.floorNumber, 7);
  assert.deepEqual(sim.game.turf, fresh.game.turf);
  assert.deepEqual([sim.game.slain, sim.game.deaths, sim.game.record], [slain, deaths, record]);
  sim.game.contestants.forEach(({ sheet }, i) => assert.deepEqual([sheet.level, sheet.gold, sheet.gear], [members[i].sheet.level, members[i].sheet.gold, members[i].sheet.gear]));
  assert.deepEqual(playOut(sim).floors, [7, 8, 9, 10, 11, 12, 13, 14, 15]);
});

for (const name of Object.keys(OLD).filter((key) => key.startsWith('floor'))) {
  test(`${name}: a world of the six-floor show opens where it stood, plays, and is filed as it was read`, () => {
    const sim = opened(name);
    const { world } = OLD[name];
    assert.equal(sim.game.floorNumber, world.floor);
    const cleared = sim.rooms.rooms.filter(({ state }) => state === 'cleared').map(({ id }) => sim.floor.dungeon.rooms[id].name);
    assert.deepEqual(cleared.sort(), [...world.rooms].sort());
    assert.deepEqual([saveOf(sim).world.v, saveOf(sim).world.turf, saveOf(sim).world.record], [SAVE_VERSION, null, world.record]);
    stepFor(sim, 1);
    clearRoom(sim, ordinaryRooms(sim).find(({ id }) => sim.rooms.byId(id).state !== 'cleared').id);
  });
}

for (const floor of Object.keys(FLOORS).map(Number)) {
  test(`floor ${floor}: a run of two saved halfway opens the same, twice over, and goes on alike`, () => {
    const sim = worldSim({ world: { ...newWorld('show'), floor }, members: MEMBERS.slice(0, 2) });
    const toClear = sim.floor.dungeon.rooms.filter(({ kind, role }) => kind === 'sealed' && !['exit', 'key'].includes(role)).slice(0, 3);
    for (const { id } of toClear) if (sim.rooms.byId(id).state !== 'cleared') clearRoom(sim, id);
    const { cx, cz } = sim.floor.dungeon.rooms[sim.floor.dungeon.startRoomId];
    for (const { body } of sim.game.contestants) body.setPosition(cx, cz, 0);
    stepFor(sim, 3);
    const [one, two] = [reloaded(sim), reloaded(sim)];
    const states = (of) => of.rooms.rooms.map(({ id, state }) => `${of.floor.dungeon.rooms[id].name} ${state}`);
    assert.deepEqual(states(one).filter((each) => each.endsWith('cleared')), states(sim).filter((each) => each.endsWith('cleared')));
    assert.ok(states(one).some((each) => each.endsWith('cleared')));
    assert.deepEqual(saveOf(one), saveOf(sim));
    for (const each of [one, two]) stepFor(each, 5);
    assert.equal(hashSim(one), hashSim(two));
  });
}

test('the last floor ends the run, as Floor 6 did when it was the last', () => {
  const { sim, floors } = playOut(worldSim({ world: { ...newWorld('show'), floor: LAST } }));
  assert.deepEqual(floors, [LAST]);
  assert.equal(sim.game.nextFloor, null);
  const { world } = saveOf(sim);
  assert.deepEqual([world.floor, world.finished, world.rooms, world.turf, world.revolves], [LAST, true, [], null, []]);
  // What the six-floor show filed at its own end has the same shape: nothing of a floor is left in it.
  assert.deepEqual([OLD.finished.world.floor, OLD.finished.world.finished, OLD.finished.world.rooms], [6, true, []]);
  stepFor(sim, 5);
  assert.deepEqual([sim.game.gameState, sim.game.floorNumber], ['results', LAST]);
});

test('on every floor, a boss who falls before his guards leaves the objective something to say', () => {
  for (let floor = 1; floor <= LAST; floor += 1) {
    const bosses = worldSim({ world: { ...newWorld('first'), floor } }).floor.dungeon.rooms
      .filter(({ monsters }) => monsters?.some((kind) => LIVE_MONSTERS[kind]?.boss)).map(({ id }) => id);
    assert.ok(bosses.length > 0, `Floor ${floor}`);
    for (const roomId of bosses) {
      const sim = worldSim({ world: { ...newWorld('first'), floor } });
      sim.game.hardship.falls[roomId] = 3;
      const { body } = local(sim);
      sim.onBeforeStep(() => Object.assign(body, { hp: body.maxHp, hurtInvuln: 5 }));
      openPermits(sim);
      if (sim.game.turf) sim.turf.restore({ ...sim.turf.record(), unsealed: true });
      enterRoom(sim, roomId);
      for (const boss of monstersIn(sim, roomId).filter((monster) => monster.boss)) {
        sim.combat.hurt(boss, { amount: 1e6, type: 'blunt', x: boss.x, z: boss.z, bypassGuard: true });
      }
      for (let second = 0; second < 10; second += 1) {
        stepFor(sim, 1);
        assert.ok(objectiveOf(objectiveFacts(sim))?.text, `${sim.floor.dungeon.rooms[roomId].name}, ${second} s after`);
      }
    }
  }
});
