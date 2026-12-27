// Floor 9, the Eviction: each move warns, hits who stands in it and nobody else, and each monster's own trait.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { stepFor } from './helpers.mjs';
import { duel, finish, only, strike, windUp } from './monsterHelpers.mjs';

const MOVES = {
  bailiff: { final_knock: [4, { x: 3.5 }], possession_order: [1.6, { z: 5 }] },
  process_server: { by_hand: [5, { x: 9 }], deemed_served: [6, { x: 5 }] },
  removal_golem: { this_way_up: [5, { x: 5 }], heavy_end: [1.8, { z: 6 }] },
  flat_packed: { some_assembly: [1.4, { z: 5 }], allen_key: [4, { x: 4 }] },
  dust_sheet: { cold_spot: [2.4, { z: 9 }], under_the_sheet: [1.5, { z: 5 }] },
  distressed_chair: { pulled_out: [4, { x: 3 }], rocked_back: [1.1, { z: 4 }] },
  auction_gavel: { going_going: [5, { x: 8 }], lot_closed: [1.5, { z: 5 }] },
  the_surveyor: { boundary_line: [6, { x: 5 }], driven_stake: [6, { x: 6 }], tape_measure: [6, { x: 4 }], rolled_up: [2.4, { z: 7 }] },
  the_undersigned: { sign_here: [6, { x: 5 }], initial_each_page: [6, { x: 9 }], in_witness_whereof: [2.6, { z: 7 }], notice_to_quit: [4, { z: 14 }] },
};
/** What falls on a grid, sweeps, leaves room close to it, or sends somebody in is tested by itself, or in monsters.test. */
const APART = ['by_the_square_foot', 'turned_the_corner', 'struck_out', 'the_small_print', 'the_addendum', 'vacant_possession'];

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      assert.ok(strike(kind, moveId, { gap, seconds: 4 }).length > 0);
      assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: 1.6 }), []);
    });
  }
}

test('every move of the floor is tested here or told apart', () => {
  const all = Object.values(LIVE_MONSTERS).filter(({ floor }) => floor === 9).flatMap(({ moves }) => moves.map(({ id }) => id));
  const tested = Object.values(MOVES).flatMap((moves) => Object.keys(moves));
  assert.deepEqual([...all].sort(), [...tested, ...APART].sort());
});

test('the floor has its own monsters and no others, with the two bosses where the story has them', () => {
  const { rooms, keyRoomId, exitRoomId } = FLOORS[9].build({ seed: 'whose' });
  const met = new Set(rooms.flatMap(({ monsters }) => monsters));
  assert.deepEqual([...met].sort(), Object.keys(MOVES).sort());
  assert.deepEqual([rooms[keyRoomId].monsters, rooms[exitRoomId].monsters], [['the_surveyor'], ['the_undersigned']]);
});

const blow = (sim, enemy, body, amount) => sim.combat.hurt(enemy, { amount, type: 'sharp', x: 0, z: 1, source: body, bypassGuard: true });

test('whoever reads the small print up close is not hurt by it, and whoever stands off is', () => {
  for (const [gap, isHurt] of [[1.8, false], [7, true]]) {
    const { sim, enemy, landed } = duel('the_undersigned', { gap });
    only(enemy);
    windUp(sim, enemy, 'the_small_print');
    finish(sim, enemy, 2);
    assert.equal(landed.length > 0, isHurt, `${gap} metres off`);
  }
});

test('at half Health the Undersigned wants vacant possession', () => {
  const { sim, body, enemy: first, spawn } = duel('dust_sheet', { gap: 6, hp: 1e6 });
  blow(sim, first, body, 1e6);
  const enemy = spawn('the_undersigned', { x: 0, z: 0 });
  const until = (seconds, moveId = null) => {
    for (let i = 0; i < 60 * seconds; i += 1) {
      sim.game.step();
      if (enemy.state === 'windup' && (!moveId || enemy.move === moveId)) return enemy.move;
    }
    return null;
  };
  assert.equal(until(5), 'sign_here');
  blow(sim, enemy, body, enemy.maxHp * 0.55);
  assert.equal(until(12, 'vacant_possession'), 'vacant_possession');
  assert.equal(enemy.phase, 2);
});

test('the Flat-Packed Mimic is a box until somebody is near', () => {
  const { sim, body, enemy } = duel('flat_packed', { gap: 6, folded: true });
  stepFor(sim, 1);
  assert.equal(enemy.folded, true);
  body.setPosition(enemy.x, enemy.z + 1.5, 0);
  stepFor(sim, 0.2);
  assert.equal(enemy.folded, false);
});
