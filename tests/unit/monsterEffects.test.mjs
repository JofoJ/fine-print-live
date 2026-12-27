// What the office's monsters and a contestant do to each other, by the rules both share: power, Grit, Shielded,
// Slowed and Taunted.

import test from 'node:test';
import assert from 'node:assert/strict';

import { LIVE_MONSTERS, monstersOfFloor } from '../../src/game/content/live/monsters.js';
import { hasStatus } from '../../src/game/statuses.js';
import { joinAt, local, openRoom, practiceSim, press, stepFor, withLoadout } from './helpers.mjs';

const STEP = 1 / 60;

/** The open room with one awake monster at the origin, the contestant this far ahead of it, and nothing cooling. */
function duel(kind, { gap = 2, hp = 5000, seed = 'practice', stats = {} } = {}) {
  const sim = practiceSim({ seed });
  openRoom(sim);
  const { body } = local(sim);
  Object.assign(body, { maxHp: hp, hp, stats: { ...body.stats, ...stats } });
  body.setPosition(0, gap, Math.PI);
  const spawn = (which, options) => sim.combat.byId(sim.floor.enemies.spawnEnemy(which, options).id);
  return { sim, body, spawn, enemy: spawn(kind, { x: 0, z: 0, attackCooldown: 0 }) };
}

/** Keep a monster from every move but this one, or from all of them. */
function only(enemy, moveId = null) {
  for (const { id } of LIVE_MONSTERS[enemy.kind].moves) enemy.cooldowns[id] = id === moveId ? 0 : 99;
}

/** Have the monster use a move once, and let everything it leaves play out. */
function use(sim, enemy, moveId) {
  enemy.queued = null; // Not the first move it has promised.
  only(enemy, moveId);
  for (let i = 0; i < 600 && enemy.state !== 'windup'; i += 1) stepFor(sim, STEP);
  assert.equal(enemy.move, moveId);
  enemy.attackCooldown = 99;
  for (let i = 0; i < 300; i += 1) {
    if (enemy.state !== 'windup') enemy.attackCooldown = 99;
    stepFor(sim, STEP);
  }
}

// ---- Damage and healing ----------------------------------------------------------

// Where each move is used from, and every hit it then deals someone with 5 Grit who stands still: what
// the floor was tuned to with the bots of botPerson.js. Two follow a status of the move's own: a trail Reopens, and a
// cloud Overdoses from its second hit on.
const DEALT = {
  paper_cut: [2, [6]],
  synergy: [5, [19]],
  notify: [1.2, [12]],
  per_my_last: [5, [13]],
  shred: [2, [18]],
  confetti: [2, [8]],
  ram: [4, [15]],
  toner_cloud: [4, [6, 7, 7, 7]],
  low_ink: [5, [23]],
  hold_please: [1.2, [11]],
  schedule_conflict: [4, [18]],
  needs_improvement: [3, [24]],
  paper_trail: [4, [11, 10, 10, 10]],
  action_items: [4, [13]],
  circle_back: [4, [9, 9]],
  restructure: [4, [11]],
  quarterly_targets: [4, [16]],
  noted: [3, [15]],
  mind_the_slot: [3, [23]],
  team_spirit: [3, [17]],
  trust_fall: [4, [24]],
  two_truths: [4, [16]],
  itemized_deductions: [4, [30]],
  findings: [5, [32]],
  rounding_error: [4, [24]],
};

/** The hits of a move, status ticks aside. A move that may lie where the contestant stands is tried again. */
function hitsOf(kind, moveId, options) {
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const { sim, enemy } = duel(kind, { gap: DEALT[moveId][0], seed, ...options });
    const hits = [];
    sim.game.events.on('contestantHit', ({ dot, damage }) => { if (!dot) hits.push(damage); });
    use(sim, enemy, moveId);
    if (hits.length > 0) return hits;
  }
  return [];
}

test('every move of the office deals someone with 5 Grit what it was tuned to', () => {
  const damaging = monstersOfFloor(1).flatMap(({ id: kind, moves }) => moves
    .filter(({ effects }) => effects.some((effect) => effect.kind === 'damage'))
    .map(({ id }) => [kind, id]));
  const own = damaging.filter(([kind]) => LIVE_MONSTERS[kind].like === kind); // The others deal a share of the same.
  assert.deepEqual(own.map(([, id]) => id).sort(), Object.keys(DEALT).sort());
  for (const [kind, id] of own) assert.deepEqual(hitsOf(kind, id), DEALT[id][1], `${kind}: ${id}`);
});

test("a move is cut by its target's Grit, at once and from what it leaves on the floor", () => {
  for (const [kind, id] of [['shredder', 'shred'], ['regional_manager', 'quarterly_targets']]) {
    const [soft] = hitsOf(kind, id, { stats: { grit: 0 } });
    const [hard] = hitsOf(kind, id, { stats: { grit: 20 } });
    assert.ok(Math.abs(hard / soft - 0.5) < 0.05, `${id}: ${hard} of ${soft}`);
  }
});

test("a monster's Grit cuts what a contestant deals it", () => {
  const dealt = (kind) => {
    const { sim, enemy } = duel(kind, { gap: 1.4 });
    enemy.attackCooldown = 99;
    only(enemy);
    press(sim, 'attackPressed');
    stepFor(sim, 0.3);
    return enemy.maxHp - enemy.hp;
  };
  // A guest's first swing is worth 10.2: 0.6 x (6 + 2 x 5 Brawn + 1). An intern has 2 Grit, an Auditor 9.
  assert.deepEqual([dealt('intern'), dealt('auditor')], [Math.round(10.2 * (20 / 22)), Math.round(10.2 * (20 / 29))]);
});

for (const [kind, id, ally, amount] of [
  ['intern', 'fetch_coffee', 'shredder', 26],
  ['regional_manager', 'delegate', 'executive_assistant', 50],
  ['auditor', 'reconcile', 'discrepancy', 56],
]) {
  test(`${id} gives back ${amount} Health at once, whatever its own Health is`, () => {
    const { sim, enemy, spawn } = duel(kind, { gap: 9 });
    const other = spawn(ally, { x: 1.2, z: 0 });
    only(other);
    other.hp = 10;
    use(sim, enemy, id);
    assert.deepEqual([other.hp, other.regen], [10 + amount, null]);
  });
}

// ---- Statuses -------------------------------------------------------------------

test('Hang in There Shields the poster and what is near it for 6 s, and a Shielded one takes 30% less', () => {
  const { sim, enemy, spawn, body } = duel('poster', { gap: 11 });
  const near = spawn('shredder', { x: 1.5, z: 0 });
  only(near);
  const shields = [];
  sim.game.events.on('statusApplied', ({ targetId, id, seconds }) => { if (id === 'shielded') shields.push([targetId, seconds]); });
  use(sim, enemy, 'hang_in_there');
  assert.deepEqual(shields.sort(), [[enemy.id, 6], [near.id, 6]].sort());
  assert.equal(hasStatus(body, 'shielded'), false);

  const hit = () => sim.combat.hurt(enemy, { amount: 20, type: 'blunt', x: 0, z: 1 }).damage;
  sim.combat.clearStatuses(enemy);
  assert.equal(hit(), 20);
  sim.combat.applyStatus(enemy, 'shielded', 6);
  assert.equal(hit(), 14);
});

test('no move has an effect on its own user that would wait for a cast to land', () => {
  for (const [kind, { moves }] of Object.entries(LIVE_MONSTERS)) {
    for (const { id, effects } of moves) assert.ok(effects.every(({ to }) => to !== 'self'), `${kind}: ${id}`);
  }
});

test('Per My Last Slows whoever it hits, who then walks slower', () => {
  const { sim, body, enemy } = duel('reply_all', { gap: 5 });
  only(enemy, 'per_my_last');
  const slowed = [];
  sim.game.events.on('slowed', ({ targetId, seconds }) => slowed.push([targetId, seconds]));
  for (let i = 0; i < 600 && !slowed.length; i += 1) stepFor(sim, STEP);
  assert.deepEqual(slowed, [[body.id, 2.5]]);
  assert.ok(body.slowed > 2.4);
  stepFor(sim, 2.6);
  assert.equal(body.slowed, 0);
});

test('a Taunted monster of the office goes for whoever taunted it, past the one nearer', () => {
  const { sim, body, enemy } = duel('chair', { gap: 4 });
  only(enemy, 'ram');
  const other = joinAt(sim, 'c2', -6, 0);
  const aimOf = () => {
    enemy.attackCooldown = 0;
    only(enemy, 'ram');
    for (let i = 0; i < 600 && enemy.state !== 'windup'; i += 1) stepFor(sim, STEP);
    assert.equal(enemy.state, 'windup');
    return Math.hypot(enemy.aimX - body.x, enemy.aimZ - body.z) < 0.5 ? 'c1' : 'c2';
  };
  assert.equal(aimOf(), 'c1');
  while (enemy.state !== 'chase') stepFor(sim, STEP);
  body.setPosition(enemy.x, enemy.z + 4, Math.PI);
  other.body.setPosition(enemy.x > 0 ? enemy.x - 6 : enemy.x + 6, enemy.z, 0);
  sim.combat.applyStatus(enemy, 'taunted', 30, { source: other.body });
  assert.equal(aimOf(), 'c2');
});

test('Make a Scene Taunts an office monster and stops its wind-up', () => {
  const { sim, body, enemy } = duel('chair', { gap: 2.5 });
  withLoadout(sim, ['make_a_scene', null, null, null]);
  only(enemy, 'ram');
  for (let i = 0; i < 600 && enemy.state !== 'windup'; i += 1) stepFor(sim, STEP);
  press(sim, 'skillPressed', 0);
  stepFor(sim, 0.25);
  assert.equal(enemy.statuses.taunted?.sourceId, body.id);
  assert.notEqual(enemy.state, 'windup');
  assert.equal(body.hp, body.maxHp);
});

test('an office monster that is a boss takes a third from damage over time', () => {
  const lost = (kind) => {
    const { sim, enemy } = duel(kind);
    only(enemy);
    Object.assign(enemy, { hp: 600, maxHp: 600, weak: [], resist: [] });
    sim.combat.applyStatus(enemy, 'burning', 1.8);
    stepFor(sim, 2.5);
    return 600 - enemy.hp;
  };
  assert.deepEqual([lost('performance_review'), lost('intern')], [9, 28]);
});
