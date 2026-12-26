// The bot plays a country that two shows have booked from the town to the stairs, in each of its three ways: racing them,
// looking away, and going to whatever is nearest. Put down in the middle and opened again, and as two. In a file of its own, as it is slow.

import test from 'node:test';
import assert from 'node:assert/strict';
import { placesWon } from '../../src/game/billing.js';
import { BILLING_TUNING } from '../../src/game/content/live/billing.js';
import { createSim } from '../../src/game/sim.js';
import { newWorld, readSave, readSheet, saveOf } from '../../src/game/worldSave.js';
import { REEL_BUILDS, reelContestant } from '../../src/shell/reelBuilds.js';
import { rebook } from './billingHelpers.mjs';
import { local } from './helpers.mjs';
import { playTwoPages } from './twoPages.mjs';

const MOST = 60 * 60 * 25;
const ready = (more = {}) => ({ ...reelContestant(REEL_BUILDS.find(({ id }) => id === 'still_here')), ...more });

/** Short fights with Health to spare: this is about the way, and who has what. */
function ease(sim) {
  const shorten = ({ enemyId }) => { sim.combat.byId(enemyId).hp *= 0.3; };
  for (const { id } of sim.floor.enemies.enemies.values()) shorten({ enemyId: id });
  sim.game.events.on('enemySpawned', shorten);
  sim.onBeforeStep(() => { for (const { body } of sim.game.contestants) if (body.alive) body.hp = body.maxHp; });
}

function watch(sim) {
  const seen = { arrived: false, ours: 0, theirs: 0, stars: 0, out: 0, back: 0 };
  const { events } = sim.game;
  const lost = new Set();
  events.on('stairsReached', () => { seen.arrived = true; });
  events.on('actWon', ({ roomId, by }) => {
    seen[by] += 1;
    if (by === 'theirs') lost.add(roomId);
    else if (lost.has(roomId)) seen.back += 1;
  });
  events.on('starEnters', () => { seen.stars += 1; });
  events.on('crewPutOut', () => { seen.out += 1; });
  return seen;
}

function begin(sim, way, world = null) {
  rebook(sim, world);
  sim.game.mode = 'attract';
  sim.ai.billWay = way;
  ease(sim);
  return sim;
}

function playOn(sim, seen, isDone = () => false) {
  let ticks = 0;
  for (; ticks < MOST && !seen.arrived && !isDone(); ticks += 1) sim.game.step();
  const { body } = local(sim);
  const cleared = sim.rooms.rooms.filter(({ state }) => state === 'cleared').map(({ id }) => sim.floor.dungeon.rooms[id].name);
  assert.ok(seen.arrived || isDone(), `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, for ${sim.ai.goalReason}, after ${cleared.join(', ')}`);
  return { ...seen, seconds: Math.round(ticks / 60) };
}

test('a person\'s habits get to the stairs in each of the three ways, and none takes half as long again as another', (t) => {
  const took = {};
  for (const way of ['race', 'away', 'near']) {
    const sim = begin(createSim({ seed: 'booked-run', floor: 12, ai: 'person', contestant: ready() }), way);
    took[way] = playOn(sim, watch(sim));
    t.diagnostic(`${way}: ${JSON.stringify(took[way])}`);
    assert.equal(placesWon(sim.game.billing), BILLING_TUNING.needed, way);
  }
  // The shortest way to a place may lead over another one, and then that one is played first.
  assert.ok(took.race.stars >= 2 && took.race.out === took.race.stars && took.race.theirs <= 1, 'who races meets a star every other time, and they get next to nothing');
  assert.ok(took.away.stars === 0 && took.away.theirs >= 3 && took.away.back >= 1, 'who looks away meets none, and has one to win back');
  const seconds = Object.values(took).map((each) => each.seconds);
  assert.ok(Math.max(...seconds) < Math.min(...seconds) * 1.5, JSON.stringify(took));
});

test('so does whoever takes the shortest way', () => {
  for (const way of ['race', 'away', 'near']) {
    const sim = begin(createSim({ seed: 'booked-run', floor: 12, ai: true, contestant: ready() }), way);
    playOn(sim, watch(sim));
    assert.equal(placesWon(sim.game.billing), BILLING_TUNING.needed, way);
  }
});

test('put down in the middle and opened again, it goes on from there and gets to the stairs', () => {
  const { sheet, name, look } = local(createSim({ seed: 'booked-run', floor: 12, contestant: ready() }));
  const open = (world, sheetNow) => begin(createSim({ save: world, contestants: [{ number: 1, name, race: sheet.race, look, sheet: sheetNow }], ai: 'person' }), 'away', world);
  const before = open({ ...newWorld('booked-run'), floor: 12 }, sheet);
  playOn(before, watch(before), () => before.game.billing.turn === 3 && before.rooms.rooms.every(({ state }) => state !== 'live'));
  const { world, members } = JSON.parse(JSON.stringify(saveOf(before)));
  const after = open(readSave(world), readSheet(members[0].sheet, sheet.race));
  assert.deepEqual(after.game.billing, before.game.billing);
  const seen = playOn(after, watch(after));
  assert.deepEqual([seen.ours, placesWon(after.game.billing)], [2, BILLING_TUNING.needed], JSON.stringify(seen));
});

test('two get from the town to the stairs with one running order between them, and both pages have one game all the way', () => {
  let seen = null;
  const { sims: [{ rooms, game, floor: { dungeon } }] } = playTwoPages({
    seed: 'booked-two', floor: 12, who: [ready(), ready({ name: 'Ben' })], limit: MOST, bots: [{ person: 'person' }, { person: 'person' }],
    prepare: (sim) => {
      rebook(sim);
      ease(sim);
      seen ??= watch(sim);
    },
  });
  for (const id of [dungeon.keyRoomId, dungeon.exitRoomId]) assert.equal(rooms.byId(id).state, 'cleared');
  assert.ok(placesWon(game.billing) >= BILLING_TUNING.needed && seen.theirs + seen.out >= 1, JSON.stringify(seen));
});
