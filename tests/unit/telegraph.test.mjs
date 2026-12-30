import test from 'node:test';
import assert from 'node:assert/strict';
import { HELPING, LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { covers, telegraphOf } from '../../src/game/telegraph.js';
import { local, openRoom, practiceSim, stepFor } from './helpers.mjs';

const LOTS = Array.from({ length: 6 }, (_, i) => ({ x: i * 4, z: 0, width: 4, depth: 4, held: false }));
/** A monster winding up a move, aimed at (0, 4) from the origin. One that takes a lot is about to take the fifth. */
const winding = (kind, move, more = {}) => ({
  kind, move, state: 'windup', telegraph: 0.5, x: 0, z: 0, facing: 0, aimX: 0, aimZ: 4, radius: 0.4, charge: null, fit: 4, lots: LOTS, ...more,
});

test('only a monster of the live content that is winding up warns of anything', () => {
  assert.deepEqual(telegraphOf({ kind: 'skeleton', state: 'windup' }), []);
  assert.deepEqual(telegraphOf(winding('intern', 'paper_cut', { state: 'chase' })), []);
  assert.equal(telegraphOf(winding('intern', 'paper_cut')).length, 1);
});

test('every move that hurts, and does not warn once it has landed, is drawn as it winds up', () => {
  for (const [kind, { moves }] of Object.entries(LIVE_MONSTERS)) {
    for (const move of moves) {
      const steps = move.shape.kind === 'dance' ? { fit: [{ x: 0, z: 0 }, { x: 0, z: 4 }, { x: 3, z: 1 }] } : {}; // Picked as it winds up.
      const areas = telegraphOf(winding(kind, move.id, steps));
      const help = ['aid', 'summon'].includes(move.shape.kind) || HELPING.includes(move.hits);
      if (move.shape.delay || move.shape.kind === 'aid') assert.deepEqual(areas, [], move.id);
      else assert.ok(areas.length > 0 && areas.every((area) => area.helps === help), move.id);
    }
  }
});

test('what is drawn is what is hit', () => {
  const inside = (kind, move, x, z) => telegraphOf(winding(kind, move)).some((area) => covers(area, { x, z, radius: 0.26 }));
  assert.equal(inside('performance_review', 'needs_improvement', 0, 4), true);
  assert.equal(inside('performance_review', 'needs_improvement', 4, 0), false);
  assert.equal(inside('auditor', 'findings', 0, 12), true);
  assert.equal(inside('auditor', 'findings', 1.5, 12), false);
  assert.equal(inside('chair', 'ram', 0, 7), true);
  assert.equal(inside('chair', 'ram', 1.5, 7), false);
  assert.equal(inside('fun_coordinator', 'trust_fall', 0, 4), true);
  assert.equal(inside('fun_coordinator', 'trust_fall', 0, 0.5), false);
  assert.equal(inside('executive_assistant', 'schedule_conflict', 1, 5), true);
  assert.equal(inside('executive_assistant', 'schedule_conflict', 0, 7), false);
});

test('the bot rolls out of what a live monster warns of', () => {
  const sim = practiceSim({ ai: true });
  openRoom(sim);
  sim.game.mode = 'attract';
  const { body } = local(sim);
  body.setPosition(0, 3, Math.PI);
  sim.floor.enemies.spawnEnemy('suggestion_box', { x: 0, z: 0, attackCooldown: 0 });
  let rolls = 0;
  sim.game.events.on('dodge', () => { rolls += 1; });
  stepFor(sim, 8);
  assert.ok(rolls > 0);
});
