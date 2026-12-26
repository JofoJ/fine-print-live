// Floor 4, the Archive: each move warns, hits who stands in it and nobody else, and each monster's own trait.

import test from 'node:test';
import assert from 'node:assert/strict';
import { crossingOf, gapAhead } from '../../src/game/hazards.js';
import { RNG } from '../../src/core/rng.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { hasStatus } from '../../src/game/statuses.js';
import { telegraphOf } from '../../src/game/telegraph.js';
import { stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, strike, windUp } from './monsterHelpers.mjs';

const MOVES = {
  loose_page: { paper_dive: [3, { x: 3 }] },
  grimoire: { snap_shut: [1.7, { z: 4 }], read_aloud: [5, { x: 4 }], chapter_and_verse: [5, { x: 7 }] },
  ink_blot: { blot: [4, { x: 4 }], run_dry: [5, { x: 3 }] },
  bookend: { hold_the_shelf: [5, { x: 4 }], marble_slam: [1.6, { z: 5 }] },
  shusher: { shush: [4, { z: 9.5 }], overdue_notice: [1.2, { x: 5 }], date_stamp: [1.5, { z: 4 }] },
  reading_lamp: { reading_light: [4, { z: 10 }], hot_bulb: [5, { x: 5 }] },
  footnote: { see_below: [6, { x: 7 }], ibid: [5, { x: 5 }] },
  the_index: {
    pull_a_drawer: [5, { x: 9, z: 1 }], look_you_up: [5, { x: 9, z: -4 }], filed_under_you: [5, { x: 7 }], close_the_drawer: [2, { z: 7 }],
  },
  head_librarian: { the_ruler: [2.2, { z: 7 }], inside_voice: [5, { z: 10.5 }] },
};

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      assert.ok(strike(kind, moveId, { gap, seconds: 4 }).length > 0);
      assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: 1.6 }), []);
    });
  }
}

test('shelves cross a room the long way from the end its foe is further from, with a gap a short run away', () => {
  const room = { minX: 0, maxX: 20, minZ: 0, maxZ: 12 };
  for (let seed = 0; seed < 60; seed += 1) {
    const rng = new RNG(seed);
    const foe = { x: rng.float(1, 19), z: rng.float(1, 11) };
    const crossing = crossingOf(room, foe, { gap: 2.1, count: 1, more: 1 }, rng);
    assert.ok(crossing.alongX && crossing.span === 20);
    assert.ok(Math.abs(foe.x - crossing.from) >= 10);
    assert.equal(crossing.gaps.length, 2);
    let from = foe.z;
    for (const gap of crossing.gaps) {
      assert.ok(gap >= 2.1 && gap <= 9.9, 'a gap has both its sides in the room');
      assert.ok(Math.abs(gap - from) <= 4.21);
      from = gap;
    }
  }
});

/** The Head Librarian's shelves on their way over the practice room. */
function reshelved(phase = 1) {
  const fight = duel('head_librarian', { gap: 5 });
  fight.enemy.phase = phase;
  windUp(fight.sim, fight.enemy, 'reshelving');
  const areas = telegraphOf(fight.enemy);
  finish(fight.sim, fight.enemy, 1.4);
  only(fight.enemy);
  return { ...fight, areas, hazard: fight.sim.fields.hazards.find(({ path }) => path === 'shelves') };
}

test('a wall of shelves hits whoever it reaches, and nobody who stands in its gap', () => {
  const caught = reshelved();
  assert.equal(caught.areas[0].kind, 'strip');
  assert.ok(caught.hazard.bodies.some(({ out }) => !out));
  const before = caught.landed.length;
  stepFor(caught.sim, caught.hazard.life);
  assert.ok(caught.landed.length > before, 'nobody stands still through it');

  const { sim, body, hazard, landed } = reshelved();
  const start = landed.length;
  const gap = gapAhead(hazard, body);
  for (let t = 0; t < hazard.life; t += STEP) {
    body.setPosition(gap.x, gap.z, 0);
    stepFor(sim, STEP);
  }
  assert.equal(landed.length, start);
});

test('in the second half another wall comes after the first, and there is a gap in each', () => {
  const { hazard } = reshelved(2);
  const walls = new Set(hazard.bodies.map(({ wall }) => wall));
  assert.equal(walls.size, 2);
  assert.equal(hazard.crossing.gaps.length, 2);
  assert.equal(new Set(reshelved().hazard.bodies.map(({ wall }) => wall)).size, 1);
});

test('the closing bell does not ring if the Head Librarian is hurt enough before it, and stuns her', () => {
  const { sim, enemy, landed } = duel('head_librarian', { gap: 3 });
  windUp(sim, enemy, 'closing_time');
  stepFor(sim, 1);
  sim.combat.hurt(enemy, { amount: enemy.maxHp * 0.05, type: 'blunt', x: 0, z: 1 });
  stepFor(sim, 0.1);
  assert.ok(hasStatus(enemy, 'stunned'));
  only(enemy);
  stepFor(sim, 4.5);
  assert.deepEqual(landed, []);
});

test('a shush breaks off a cast, and stuns for a moment', () => {
  const { sim, body, enemy } = duel('shusher', { gap: 3 });
  windUp(sim, enemy, 'shush');
  for (let i = 0; i < 120 && !hasStatus(body, 'stunned'); i += 1) stepFor(sim, STEP);
  assert.ok(hasStatus(body, 'stunned'));
  stepFor(sim, 0.8);
  assert.ok(!hasStatus(body, 'stunned'));
});

test('ink slows whoever stands in it and soaks nobody', () => {
  const { sim, body, enemy } = duel('ink_blot', { gap: 3 });
  sim.combat.hurt(enemy, { amount: 1e6, type: 'shock', x: 0, z: 1 });
  stepFor(sim, 0.4);
  const ink = sim.fields.zones.find(({ skillId }) => skillId === 'spilled_ink');
  assert.ok(ink);
  body.setPosition(ink.x, ink.z, 0);
  stepFor(sim, 0.8);
  assert.ok(body.slowed > 0);
  assert.ok(!hasStatus(body, 'soaked'));
});

test('a footnote stands on the far side of whoever is nearest to it', () => {
  const { sim, body, enemy, spawn } = duel('footnote', { gap: 8 });
  const cover = spawn('bookend', { x: 2, z: 1 });
  only(cover);
  only(enemy);
  Object.assign(cover, { keepStill: true });
  stepFor(sim, 2.5);
  const reach = (each) => Math.hypot(each.x - body.x, each.z - body.z);
  assert.ok(reach(enemy) > reach(cover) + 0.4, `${reach(enemy)} against ${reach(cover)}`);
});

test('a lamp goes up in flames where it is put out, after a warning', () => {
  const { sim, body, enemy, landed } = duel('reading_lamp', { gap: 1.2 });
  sim.combat.hurt(enemy, { amount: 1e6, type: 'blunt', x: 0, z: 1 });
  body.setPosition(enemy.x, enemy.z, 0);
  stepFor(sim, 0.6);
  assert.deepEqual(landed, []);
  stepFor(sim, 1.6);
  assert.ok(landed.length > 0);
});

test('every one of them is on Floor 4, and none has a move that anybody else has', () => {
  const kinds = Object.keys(LIVE_MONSTERS).filter((kind) => LIVE_MONSTERS[kind].floor === 4);
  assert.deepEqual(kinds.toSorted(), Object.keys(MOVES).toSorted());
  // But for the framed poster of The Season, which is the poster again.
  const all = Object.entries(LIVE_MONSTERS).filter(([kind]) => kind !== 'perseverance').flatMap(([, monster]) => monster).flatMap(({ moves }) => moves.map(({ id }) => id));
  assert.equal(new Set(all).size, all.length);
});
