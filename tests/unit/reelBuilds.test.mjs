// Every build of the Highlight Reel is one the rules would allow, and starts where it says.

import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR } from '../../src/game/content/index.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { createSim } from '../../src/game/sim.js';
import { REEL_BUILDS, reelContestant, reelPlaces } from '../../src/shell/reelBuilds.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { local, stepFor } from './helpers.mjs';

test('no two are alike or start in the same place, and between them they start on every floor, at every kind of place', () => {
  const each = (key) => new Set(REEL_BUILDS.map((build) => build[key])).size;
  for (const key of ['id', 'title', 'name', 'show']) assert.equal(each(key), REEL_BUILDS.length, key);
  const signed = REEL_BUILDS.filter(({ cls }) => cls);
  assert.equal(new Set(signed.map(({ cls }) => cls)).size, signed.length);
  const [places, starts] = [reelPlaces(), REEL_BUILDS].map((list) => list.map(({ floor, startAt }) => `${floor} ${startAt}`));
  assert.equal(new Set(starts).size, starts.length);
  for (const start of starts) assert.ok(places.includes(start), start);
  assert.equal(each('floor'), Object.keys(FLOORS).length);
  assert.equal(each('startAt'), 3);
});

test('who stands before the boss is said to have the key only on a floor that has one', () => {
  for (const { floor, startAt, kind } of reelPlaces()) {
    const { keyRoomId } = FLOORS[floor].build({ seed: 'reel' });
    assert.equal(kind, startAt !== 'keeper' ? undefined : keyRoomId === null ? 'Leads a gang' : 'Has the key', `${floor} ${startAt}`);
  }
});

test('nobody on the reel has a class before Floor 3, and everybody past Floor 1 has two bars', () => {
  for (const { id, cls, floor, spare } of REEL_BUILDS) {
    assert.equal(Boolean(cls), floor >= 3, id);
    assert.equal(Boolean(spare), floor > 1, id);
  }
});

for (const build of REEL_BUILDS) {
  test(`${build.title}: the sheet holds what the build says, and the place is there`, () => {
    assert.ok(build.title.length <= 26 && build.show.replace(/\{\w+\}/g, '1').length <= 90);
    const { floor, startAt } = build;
    const sim = createSim({ seed: 'reel', floor, startAt, contestant: reelContestant(build) });
    const { sheet, derived } = local(sim);
    assert.equal(sheet.cls, build.cls);
    assert.equal(sheet.unspent, 0);
    if (build.loadout) {
      assert.deepEqual(sheet.loadout, build.loadout);
      assert.ok(build.loadout.every((id) => derived.known.includes(id)));
    }
    if (build.spare) {
      assert.deepEqual(sheet.spare, build.spare);
      assert.ok(build.spare.every((id) => derived.known.includes(id)));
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
