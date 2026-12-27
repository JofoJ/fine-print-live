// One person's way through the whole show, from the first door to the last stairs, with nothing
// given to them: the bot plays as somebody does who has played a game like this before. On every
// floor the run is put down halfway and opened again from its save. In a file of its own, as it is
// the slowest there is.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { newWorld, readSave, readSheet, saveOf } from '../../src/game/worldSave.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { MEMBERS, local } from './helpers.mjs';

const LAST = Math.max(...Object.keys(FLOORS).map(Number));
/** Minutes of play that a floor may take, falls and all. */
const MOST = 60;

const play = (save, contestants) => {
  const sim = createSim({ save, contestants, ai: 'person' });
  sim.game.mode = 'attract';
  return sim;
};

/** The game built again from its save, as a trip to the server leaves it. */
function reopened(sim) {
  const { world, members } = JSON.parse(JSON.stringify(saveOf(sim)));
  const { name, look } = local(sim);
  return play(readSave(world), members.map(({ number, sheet }) => ({ number, name, race: sheet.race, look, sheet: readSheet(sheet, sheet.race) })));
}

/** Step until `isDone`, and give the minutes that took. */
function playUntil(sim, isDone, told) {
  let falls = 0;
  let least = 1; // the least share of its Health it was ever down to
  sim.game.events.on('contestantDied', () => { falls += 1; });
  let ticks = 0;
  for (; ticks < MOST * 3600 && !isDone(); ticks += 1) {
    sim.game.step();
    least = Math.min(least, local(sim).body.hp / local(sim).body.maxHp);
  }
  const { body, sheet } = local(sim);
  const { rooms } = sim.floor.dungeon;
  const cleared = sim.rooms.rooms.filter(({ state }) => state === 'cleared').map(({ id }) => rooms[id].name);
  told.push({ floor: sim.game.floorNumber, minutes: Number((ticks / 3600).toFixed(1)), falls, least: Number(least.toFixed(2)), level: sheet.level, cls: sheet.cls, gold: sheet.gold, weapon: sheet.equipped.weapon });
  assert.ok(isDone(), `Floor ${sim.game.floorNumber}: stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)} for ${sim.ai.goalReason}, after ${cleared.join(', ')}\n${told.map((each) => JSON.stringify(each)).join('\n')}`);
}

test('a person gets from the first door of the show to its last stairs, put down and opened again on every floor', (t) => {
  const told = [];
  let sim = play(newWorld(process.env.SEED ?? 'person'), MEMBERS.slice(0, 1));
  const floors = [];
  for (;;) {
    const { floorNumber } = sim.game;
    floors.push(floorNumber);
    const clearedOf = ({ rooms }) => rooms.rooms.filter(({ kind, state }) => kind === 'sealed' && state === 'cleared').map(({ id }) => id);
    const half = Math.floor(sim.rooms.rooms.filter(({ kind }) => kind === 'sealed').length / 2);
    playUntil(sim, () => clearedOf(sim).length >= half && !sim.rooms.rooms.some(({ state }) => state === 'live'), told);
    const before = { floor: floorNumber, cleared: clearedOf(sim), level: local(sim).sheet.level, record: sim.game.record.length };
    sim = reopened(sim);
    assert.deepEqual({ floor: sim.game.floorNumber, cleared: clearedOf(sim), level: local(sim).sheet.level, record: sim.game.record.length }, before);
    playUntil(sim, () => sim.game.gameState === 'results', told);
    if (sim.game.nextFloor === null) break;
    sim = reopened(sim);
    assert.equal(sim.game.floorNumber, floorNumber + 1);
  }
  for (const each of told) t.diagnostic(JSON.stringify(each));
  assert.deepEqual(floors, Array.from({ length: LAST }, (_, i) => i + 1));
  assert.deepEqual(sim.game.beaten.map(({ floor }) => floor), floors, 'and has beaten somebody on each');
});
