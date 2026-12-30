// Every build of the Highlight Reel is one the rules would allow, and starts where it says.

import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR } from '../../src/game/content/index.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { createSim } from '../../src/game/sim.js';
import { REEL_BUILDS, reelContestant, reelPlaces } from '../../src/shell/reelBuilds.js';
import { local, stepFor } from './helpers.mjs';

test('there are nine, no two alike, and between them they start at every kind of place on every floor', () => {
  assert.equal(REEL_BUILDS.length, 9);
  const each = (key) => new Set(REEL_BUILDS.map((build) => build[key])).size;
  for (const key of ['id', 'title', 'name', 'cls', 'show']) assert.equal(each(key), 9, key);
  const places = reelPlaces().map(({ floor, startAt }) => `${floor} ${startAt}`);
  assert.deepEqual(REEL_BUILDS.map(({ floor, startAt }) => `${floor} ${startAt}`).sort(), places.sort());
});

for (const build of REEL_BUILDS) {
  test(`${build.title}: the sheet holds what the build says, and the place is there`, () => {
    assert.ok(build.title.length <= 26 && build.show.length <= 90);
    const { floor, startAt } = build;
    const sim = createSim({ seed: 'reel', floor, startAt, contestant: reelContestant(build) });
    const { sheet, derived } = local(sim);
    assert.equal(sheet.cls, build.cls);
    assert.equal(sheet.unspent, 0);
    if (build.loadout) {
      assert.deepEqual(sheet.loadout, build.loadout);
      assert.ok(build.loadout.every((id) => derived.known.includes(id)));
    }
    if (build.items) assert.deepEqual(sheet.items, build.items);
    // Everything it owns is worn: a piece in the bag is a mistake in the data.
    assert.deepEqual(Object.values(sheet.equipped).sort(), [...build.gear].sort());
    for (const id of build.gear) assert.ok(GEAR[id].live !== false, id);
    stepFor(sim, 1);
    assert.equal(sim.game.gameState, 'playing');
    assert.ok(local(sim).body.alive);
  });
}

test('a door goes by the name of who is behind it', () => {
  const names = Object.values(LIVE_MONSTERS).filter(({ boss }) => boss).map(({ name, bossName }) => bossName ?? name);
  for (const { startAt, name } of reelPlaces()) if (startAt === 'boss') assert.ok(names.includes(name), name);
});
