// The bot plays Holding Over from the town to the stairs: as one who goes where the hands are few, one who never
// goes to a notice and one who always does, put down in the middle of one, and two of them. In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { newWorld, readSave, readSheet, saveOf } from '../../src/game/worldSave.js';
import { REEL_BUILDS, reelContestant } from '../../src/shell/reelBuilds.js';
import { local, send } from './helpers.mjs';
import { playTwoPages } from './twoPages.mjs';

const MOST = 60 * 60 * 25;
/** Somebody with one class and the points and gear of whoever has come this far. */
const ready = (more = {}) => ({ ...reelContestant(REEL_BUILDS.find(({ id }) => id === 'still_here')), ...more });

/** Short fights with Health to spare: this is about the way, and who holds what. */
function ease(sim) {
  const shorten = ({ enemyId }) => { sim.combat.byId(enemyId).hp *= 0.3; };
  for (const { id } of sim.floor.enemies.enemies.values()) shorten({ enemyId: id });
  sim.game.events.on('enemySpawned', shorten);
  sim.onBeforeStep(() => { for (const { body } of sim.game.contestants) if (body.alive) body.hp = body.maxHp; });
}

/** Watch a sim from now on. */
function watch(sim, seen = { arrived: false, served: 0, answered: 0, held: 0, byNeighbours: 0, lost: 0, retaken: 0 }) {
  const { events } = sim.game;
  events.on('stairsReached', () => { seen.arrived = true; });
  events.on('noticeServed', () => { seen.served += 1; });
  events.on('noticeAnswered', () => { seen.answered += 1; });
  events.on('greenHeld', ({ by }) => { seen[by === 'neighbours' ? 'byNeighbours' : 'held'] += 1; });
  events.on('greenLost', () => { seen.lost += 1; });
  events.on('greenRetaken', () => { seen.retaken += 1; });
  return seen;
}

function begin(sim, way) {
  sim.game.mode = 'attract';
  sim.ai.noticeWay = way;
  ease(sim);
  return sim;
}

function playOn(sim, seen, isDone = () => false) {
  for (let tick = 0; tick < MOST && !seen.arrived && !isDone(); tick += 1) sim.game.step();
  const { body } = local(sim);
  const cleared = sim.rooms.rooms.filter(({ state }) => state === 'cleared').map(({ id }) => sim.floor.dungeon.rooms[id].name);
  assert.ok(seen.arrived || isDone(), `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, for ${sim.ai.goalReason}, after ${cleared.join(', ')}`);
  return seen;
}

const played = (way, contestant = ready()) => {
  const sim = begin(createSim({ seed: 'holding-run', floor: 12, ai: 'person', contestant }), way);
  return { sim, seen: playOn(sim, watch(sim)) };
};

test('one who goes where the hands are few gets to the stairs, and holds what it goes to', () => {
  const { sim, seen } = played('weigh');
  assert.ok(seen.served >= 1 && seen.answered >= 1 && seen.held >= 1, JSON.stringify(seen));
  assert.equal(local(sim).sheet.second, null, 'with one class');
});

test('whoever takes the shortest way to the stairs has a notice served all the same', () => {
  const sim = createSim({ seed: 'holding-run', floor: 12, ai: true, contestant: ready() });
  sim.game.mode = 'attract';
  ease(sim);
  const seen = playOn(sim, watch(sim));
  assert.ok(seen.served >= 1, JSON.stringify(seen));
});

test('one who never goes to a notice gets there too, and loses a town by it', () => {
  const { seen } = played('never');
  assert.ok(seen.served >= 1 && seen.answered === 0 && seen.held === 0, JSON.stringify(seen));
  assert.ok(seen.lost >= 1, JSON.stringify(seen));
});

test('and so does one who always goes, who signed for a second class at the desk first', () => {
  const sim = createSim({ seed: 'holding-run', floor: 12, ai: 'person', contestant: ready() });
  const desk = sim.floor.interactables.stations.find(({ station }) => station === 'careers');
  local(sim).body.setPosition(desk.x, desk.z + 1.2, 0);
  assert.equal(send(sim, { type: 'signClass', cls: 'roadie' }).event, 'commandDone');
  begin(sim, 'always');
  const seen = playOn(sim, watch(sim));
  assert.equal(seen.answered, seen.served, JSON.stringify(seen));
  assert.equal(local(sim).sheet.second, 'roadie');
});

test('put down in the middle of a notice and opened again, it answers that one and gets there', () => {
  const { sheet, name, look } = local(createSim({ seed: 'holding-run', floor: 12, contestant: ready() }));
  const open = (world, sheetNow) => begin(createSim({ save: world, contestants: [{ number: 1, name, race: sheet.race, look, sheet: sheetNow }], ai: 'person' }), 'always');
  const before = open({ ...newWorld('holding-run'), floor: 12 }, sheet);
  playOn(before, watch(before), () => before.game.holding.notice?.left < 60 && before.game.holding.notice.at === null);
  const { world, members } = JSON.parse(JSON.stringify(saveOf(before)));
  const after = open(readSave(world), readSheet(members[0].sheet, sheet.race));
  assert.deepEqual(after.game.holding.notice.greens, before.game.holding.notice.greens);
  assert.deepEqual(after.game.holding.greens, before.game.holding.greens);
  const seen = playOn(after, watch(after));
  assert.ok(seen.answered >= 1, JSON.stringify(seen));
});

test('two get from the town to the stairs, holding two greens at once, and both pages have one game all the way', () => {
  let seen = null;
  const { sims: [{ rooms, floor: { dungeon } }] } = playTwoPages({
    seed: 'holding-two', floor: 12, who: [ready(), ready({ name: 'Ben' })], limit: MOST, bots: [{ person: 'person', noticeWay: 'always' }, { person: 'person', noticeWay: 'always' }],
    prepare: (sim) => {
      ease(sim);
      const its = watch(sim);
      its.both = 0;
      sim.game.events.on('noticeAnswered', () => { if (sim.game.holding.notice.both) its.both += 1; });
      seen ??= its;
    },
  });
  for (const id of [dungeon.keyRoomId, dungeon.exitRoomId]) assert.equal(rooms.byId(id).state, 'cleared');
  assert.ok(seen.served >= 1 && seen.both >= 1, JSON.stringify(seen));
});
