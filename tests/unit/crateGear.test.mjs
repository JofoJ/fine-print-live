import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR } from '../../src/game/content/index.js';
import { floorSim, joinAt, local } from './helpers.mjs';

const [first, second] = Object.keys(GEAR);

/** Open a crate that holds this. */
function open(sim, loot) {
  const looted = [];
  sim.game.events.on('chestLooted', (payload) => looted.push(payload));
  sim.game.events.emit('chestOpened', { chestId: 'crate', roomId: 1, x: 0, z: 0, loot });
  return looted;
}

test('the gear in a crate is on the sheet of every contestant, one more of each, and not put on', () => {
  const sim = floorSim();
  const me = local(sim);
  const friend = joinAt(sim, 'c2', 0, 0);
  const had = [me, friend].map(({ sheet }) => ({ ...sheet.gear }));
  const equipped = structuredClone(me.sheet.equipped);
  const looted = open(sim, { gold: 5, items: { stale_bagel: 1 }, gear: [first, second, first] });
  for (const [i, { sheet }] of [me, friend].entries()) {
    assert.equal(sheet.gear[first], (had[i][first] ?? 0) + 2);
    assert.equal(sheet.gear[second], (had[i][second] ?? 0) + 1);
  }
  assert.deepEqual(me.sheet.equipped, equipped);
  assert.deepEqual(looted.map(({ gold, items, gear }) => [gold, items, gear]), [[5, ['stale_bagel'], [first, second, first]]]);
});

test('a crate with no gear, or gear nobody has heard of, leaves the sheet as it is', () => {
  const sim = floorSim();
  const { sheet } = local(sim);
  open(sim, { gold: 5, items: {} });
  open(sim, { gold: 5, items: {}, gear: ['no_such_gear'] });
  open(sim, undefined);
  assert.deepEqual(local(sim).sheet.gear, sheet.gear);
});
