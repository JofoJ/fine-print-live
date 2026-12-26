// Floor 13, The Glasshouse: each move warns, hits who stands in it and nobody else; and each monster's own
// trait. How the Perennial is beaten is perennial.test. The lamps here are a stand-in for growth.js.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS, monstersOfFloor } from '../../src/game/content/live/monsters.js';
import { hashSim } from '../../src/game/stateHash.js';
import { covers, telegraphOf } from '../../src/game/telegraph.js';
import { growWith } from './glasshouseHelpers.mjs';
import { stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, settle, strike, windUp } from './monsterHelpers.mjs';

/** Each move: how far off whoever stands still for it is, and where whoever steps out of it goes. */
const MOVES = {
  the_climber: { growing_attached: [6, { x: 4 }], very_attached: [1.8, { z: 6 }], a_creeping_doubt: [6, { x: 4 }] },
  delayed_bulb: { comes_up_anyway: [5, { x: 4 }], sprouts_an_opinion: [1.4, { z: -4 }] },
  full_snapdragon: { breathes_out: [3.5, { z: -4 }], snaps_at_you: [1.8, { z: -4 }] },
  nodding_poppy: { just_five_minutes: [5, { x: 6 }], nods_firmly: [2.6, { x: 4 }], loose_petal: [6, { x: 4 }] },
  the_pruner: { one_off_the_end: [1.8, { z: -5 }], one_off_the_side: [1.8, { z: -5 }], light_pruning: [4, { x: 4 }] },
  heavy_can: { a_good_soaking: [3, { z: -5 }], set_down_heavily: [1.6, { z: 6 }] },
  the_dimmer: { a_dim_view: [5, { x: 4 }], mind_the_step: [1.4, { z: 6 }] },
  head_gardener: {
    deadheading: [2.8, { z: -5 }], tidy_edges: [6, { z: 1.6 }], and_then_the_middle: [2, { z: 7 }], trowel_with_regret: [6, { x: 1.25 }], trowel_without: [6, { x: 4 }],
  },
  the_perennial: {
    rooted_objection: [6, { x: 1.7 }], deeper_objection: [6, { x: 5 }], loves_you_not: [7, { x: -9 }], under_the_flower: [1.8, { z: 7 }],
    in_full_bloom: [7, { z: 1.8 }], closes_at_dusk: [2, { z: 8 }],
  },
};
/** What sweeps, crosses the room, waters, sends or puts out a lamp is tested by itself. */
const APART = ['when_dry_to_touch', 'saving_electricity', 'mind_the_seedlings', 'lights_out_please', 'not_on_the_lawn', 'hay_fever', 'dark_early_here'];
/** One that keeps the facing of the move before it does not turn: how far aside it lands. */
const STILL = { trowel_without: 1.25, deeper_objection: 1.6 };
const HERE = monstersOfFloor(13);
const ELSEWHERE = Object.values(LIVE_MONSTERS).filter(({ floor }) => floor !== 13);
const blow = (sim, enemy, body, amount, type = 'toxic') => sim.combat.hurt(enemy, { amount, type, x: body.x, z: body.z, source: body, bypassGuard: true });

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      assert.ok(strike(kind, moveId, { gap, aside: STILL[moveId] ? { x: STILL[moveId] } : null, seconds: 3 }).length > 0);
      assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: 1.6 }), []);
    });
  }
}

test('every move of the floor is tested here or told apart', () => {
  const tested = Object.values(MOVES).flatMap((moves) => Object.keys(moves));
  assert.deepEqual(HERE.flatMap(({ moves }) => moves.map(({ id }) => id)).sort(), [...tested, ...APART].sort());
});

test('nothing on the floor lands in less than 0.4 seconds, everything is weak to something, and no two to the same', () => {
  for (const { id, enrage, moves, weak } of HERE) {
    assert.ok(weak.length > 0, id);
    for (const { id: moveId, windup, shape } of moves) assert.ok(windup / (enrage ?? 1) + (shape.delay ?? 0) >= 0.4, `${id}: ${moveId}`);
  }
  assert.equal(new Set(HERE.map(({ weak, resist }) => `${weak} ${resist}`)).size, HERE.length);
});

test('nine kinds, two of them bosses, with names of 26 characters at most that nobody else in the game has', () => {
  assert.equal(HERE.length, 9);
  assert.deepEqual(HERE.filter(({ boss }) => boss).map(({ id }) => id), ['head_gardener', 'the_perennial']);
  const here = HERE.flatMap(({ id, name, moves }) => [{ id, name }, ...moves]);
  const taken = new Set(ELSEWHERE.flatMap(({ id, name, moves }) => [id, name, ...moves.flatMap((move) => [move.id, move.name])]));
  for (const { id, name } of here) {
    assert.ok(name.length <= 26, name);
    assert.ok(!taken.has(id) && !taken.has(name), `${id}: ${name}`);
  }
  assert.equal(new Set(here.map(({ id }) => id)).size, here.length);
  assert.equal(new Set(here.map(({ name }) => name)).size, here.length);
  assert.deepEqual(HERE.map(({ level }) => level), [43, 43, 44, 43, 44, 45, 44, 48, 51]);
  assert.deepEqual(HERE.filter(({ plant }) => plant).map(({ id }) => id), ['the_climber', 'delayed_bulb', 'full_snapdragon', 'nodding_poppy', 'the_perennial']);
});

// ---- The plants --------------------------------------------------------------

test('the Climber reels in whoever it takes hold of, and is all over them', () => {
  const { sim, body, enemy } = duel('the_climber', { gap: 7 });
  const moves = [];
  sim.game.events.on('enemyWindup', ({ attack }) => moves.push(attack));
  windUp(sim, enemy, 'growing_attached');
  stepFor(sim, 1.9);
  assert.ok(Math.hypot(body.x - enemy.x, body.z - enemy.z) < 5.5, 'nobody was reeled in');
  assert.deepEqual(moves.slice(0, 2), ['Growing Attached', 'Very Attached Indeed']);
});

test('the Bulb comes up in the middle of its ring', () => {
  const { sim, enemy } = duel('delayed_bulb', { gap: 6 });
  windUp(sim, enemy, 'comes_up_anyway');
  settle(sim, enemy);
  const [ring] = telegraphOf(enemy);
  assert.ok(Math.hypot(enemy.x, enemy.z) < 1.5 && Math.hypot(ring.x - enemy.x, ring.z - enemy.z) > 3);
  while (enemy.state === 'windup') stepFor(sim, STEP);
  assert.ok(Math.hypot(enemy.x - ring.x, enemy.z - ring.z) < 0.9);
});

test('the Snapdragon leaves whoever it breathes on burning', () => {
  const { sim, body, enemy } = duel('full_snapdragon', { gap: 3 });
  windUp(sim, enemy, 'breathes_out');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  assert.ok(body.statuses.burning);
});

test('whoever stays in the Poppy\'s cloud is slow, and after two seconds asleep; whoever leaves in time is not', () => {
  const stay = (seconds) => {
    const { sim, body, enemy } = duel('nodding_poppy', { gap: 5 });
    const stuns = [];
    sim.game.events.on('statusApplied', ({ targetId, id }) => { if (targetId === body.id && id === 'stunned') stuns.push(sim.game.time); });
    windUp(sim, enemy, 'just_five_minutes');
    while (!sim.fields.zones.some(({ lulls, applied }) => lulls && applied > 0)) { finish(sim, enemy, STEP); }
    const from = sim.game.time;
    for (let t = 0; t < 4; t += STEP) {
      if (t >= seconds) body.setPosition(9, 9, 0);
      finish(sim, enemy, STEP);
    }
    return { slowed: body.slowed, stuns: stuns.map((at) => at - from) };
  };
  const { stuns } = stay(9);
  assert.ok(stuns.length > 0 && stuns[0] > 1.6 && stuns[0] < 2.6, `${stuns}`);
  assert.deepEqual(stay(1.5).stuns, []);
});

// ---- The robots --------------------------------------------------------------

test('a blade of the Pruner stops what whoever it hits is casting, and it rests after two', () => {
  const { sim, enemy, body } = duel('the_pruner', { gap: 1.8 });
  const me = sim.game.local();
  windUp(sim, enemy, 'one_off_the_end');
  settle(sim, enemy);
  me.cast = { skillId: 'x', phase: 'windup', time: 0, duration: 9 };
  while (enemy.state === 'windup') { enemy.stateTime = 1; sim.floor.enemies.update(STEP, 0); }
  assert.ok(me.cast === null || me.cast.phase !== 'windup');
  for (let i = 0; i < 90 && enemy.move !== 'one_off_the_side'; i += 1) stepFor(sim, STEP);
  assert.equal(enemy.move, 'one_off_the_side');
  while (enemy.state !== 'recover') stepFor(sim, STEP);
  stepFor(sim, 1.3);
  assert.equal(enemy.state, 'recover');
  assert.ok(body.alive);
});

test('a heavy Can waters the plant that is worst off, and nobody else, unless it is hit hard as it pours', () => {
  const poured = (harm) => {
    const { sim, body, enemy: can, spawn } = duel('heavy_can', { gap: 8 });
    const [climber, dimmer, boss] = [spawn('the_climber', { x: 2, z: 0 }), spawn('the_dimmer', { x: -2, z: 0 }), spawn('the_perennial', { x: -6, z: -6 })];
    for (const each of [climber, dimmer, boss]) { only(each); each.hp = Math.round(each.maxHp * 0.3); }
    const before = [climber.hp, dimmer.hp, boss.hp];
    windUp(sim, can, 'when_dry_to_touch');
    assert.equal(can.allyId, climber.id);
    if (harm) blow(sim, can, body, can.maxHp * 0.14);
    finish(sim, can, 1.9);
    return { healed: (climber.hp - before[0]) / climber.maxHp, others: [dimmer.hp - before[1], boss.hp - before[2]] };
  };
  const { healed, others } = poured(false);
  assert.ok(healed > 0.12 && healed < 0.35, `${healed}`);
  assert.deepEqual(others, [0, 0]);
  assert.equal(poured(true).healed, 0);
});

test('the Dimmer goes to the nearest lamp that is lit, takes its time there, and puts it out', () => {
  const { sim, enemy } = duel('the_dimmer', { gap: 9 });
  const { lamps, out } = growWith(sim, null, [{ x: 7, z: 0, lit: true }, { x: -10, z: 0, lit: true }, { x: 1, z: 0, lit: false }]);
  windUp(sim, enemy, 'saving_electricity');
  assert.ok(Math.hypot(enemy.x - 7, enemy.z) <= 1.6);
  assert.ok(telegraphOf(enemy).some((area) => area.helps && covers(area, { x: 7, z: 0, radius: 0.1 })));
  stepFor(sim, 1.6);
  assert.ok(lamps[0].lit);
  finish(sim, enemy, 0.5);
  assert.deepEqual(lamps.map(({ lit }) => lit), [false, true, false]);
  assert.deepEqual(out, [{ lampId: lamps[0].id, why: 'the_dimmer' }]);
});

test('a word stops the Dimmer, and with nothing lit it does not go for a lamp at all', () => {
  const { sim, body, enemy } = duel('the_dimmer', { gap: 3 });
  const { lamps } = growWith(sim, null, [{ x: 3, z: 0, lit: true }]);
  windUp(sim, enemy, 'saving_electricity');
  blow(sim, enemy, body, 5, 'emotional');
  assert.notEqual(enemy.state, 'windup');
  assert.ok(enemy.hushed > 3);
  only(enemy);
  stepFor(sim, 3);
  assert.ok(lamps[0].lit);
  for (const set of [() => { lamps[0].lit = false; }, () => { sim.game.growth = null; }]) {
    set();
    Object.assign(enemy, { state: 'chase', hushed: 0, attackCooldown: 0 });
    only(enemy, 'saving_electricity');
    stepFor(sim, 2);
    assert.notEqual(enemy.state, 'windup');
  }
});

// ---- The Head Gardener -------------------------------------------------------

test('Lights Out, Please takes every lamp of the room, after a long warning, unless it is hit hard', () => {
  for (const harm of [false, true]) {
    const { sim, body, enemy } = duel('head_gardener', { gap: 6 });
    const { lamps } = growWith(sim, null, [{ x: 7, z: 0, lit: true }, { x: -10, z: 0, lit: true }]);
    windUp(sim, enemy, 'lights_out_please');
    assert.equal(telegraphOf(enemy).length, 3);
    stepFor(sim, 2);
    assert.ok(lamps.every(({ lit }) => lit));
    if (harm) blow(sim, enemy, body, enemy.maxHp * 0.08);
    finish(sim, enemy, 1.5);
    assert.equal(lamps.some(({ lit }) => lit), harm);
  }
});

test('it plants three bulbs, twice at most, and at half Health it has had enough', () => {
  const { sim, body, enemy } = duel('head_gardener', { gap: 6 });
  windUp(sim, enemy, 'mind_the_seedlings');
  finish(sim, enemy, 2);
  const bulbs = [...sim.floor.enemies.enemies.values()].filter(({ kind }) => kind === 'delayed_bulb');
  assert.deepEqual([bulbs.length, bulbs.every(({ unpaid }) => unpaid)], [3, true]);
  for (const bulb of bulbs) only(bulb);
  const phases = [];
  sim.game.events.on('bossPhase', ({ kind }) => phases.push(kind));
  only(enemy);
  Object.assign(enemy, { state: 'chase', queued: null });
  blow(sim, enemy, body, enemy.maxHp * 0.7);
  stepFor(sim, 0.2);
  assert.deepEqual([phases, enemy.move], [['head_gardener'], 'not_on_the_lawn']);
});

test('Not on the Lawn goes round and back, and a roll\'s length outside it is safe', () => {
  assert.ok(strike('head_gardener', 'not_on_the_lawn', { gap: 5, seconds: 8 }).length > 0);
  assert.deepEqual(strike('head_gardener', 'not_on_the_lawn', { gap: 5, aside: { z: 11.6 }, seconds: 8 }), []);
});

// ---- The Perennial, up -------------------------------------------------------

test('the pollen crosses the room with a gap to stand in', () => {
  const crossing = (inGap) => {
    const { sim, body, enemy, landed } = duel('the_perennial', { gap: 5 });
    windUp(sim, enemy, 'hay_fever');
    const { alongX, gaps } = enemy.fit;
    while (enemy.state === 'windup') stepFor(sim, STEP);
    for (let t = 0; t < 8; t += STEP) {
      const at = inGap ? gaps[0] : gaps[0] + (gaps[0] > 0 ? -5 : 5);
      body.setPosition(alongX ? 5 : at, alongX ? at : 5, 0);
      finish(sim, enemy, STEP);
    }
    return landed.length;
  };
  assert.equal(crossing(true), 0);
  assert.ok(crossing(false) > 0);
});

test('it has roots: it is not pushed, and whoever walks into it is put out of it', () => {
  const { sim, body, enemy } = duel('the_perennial', { gap: 6 });
  only(enemy);
  sim.combat.hurt(enemy, { amount: 5, type: 'blunt', x: 0, z: 3, source: body, knockback: 30, heavy: true });
  stepFor(sim, 0.5);
  assert.deepEqual([enemy.x, enemy.z], [0, 0]);
  body.setPosition(0.2, 0.1, 0);
  stepFor(sim, STEP * 2);
  assert.ok(Math.hypot(body.x, body.z) >= enemy.radius + body.radius - 1e-6);
  assert.deepEqual([enemy.x, enemy.z], [0, 0]);
});

test('it sends for the Dimmer, one at a time', () => {
  const { sim, enemy } = duel('the_perennial', { gap: 6 });
  windUp(sim, enemy, 'dark_early_here');
  finish(sim, enemy, 1.6);
  const dimmers = () => [...sim.floor.enemies.enemies.values()].filter(({ kind, alive }) => kind === 'the_dimmer' && alive).length;
  assert.equal(dimmers(), 1);
  only(enemy, 'dark_early_here');
  Object.assign(enemy, { state: 'chase', attackCooldown: 0 });
  stepFor(sim, 2);
  assert.equal(dimmers(), 1);
});

test('the same fight twice is the same fight', () => {
  const run = (kind) => {
    const { sim, spawn } = duel(kind, { gap: 4 });
    growWith(sim, null, [{ x: 7, z: 0, lit: true }, { x: -9, z: 3, lit: true }]);
    for (const [i, other] of ['the_dimmer', 'nodding_poppy', 'heavy_can', 'delayed_bulb'].entries()) spawn(other, { x: i * 2 - 4, z: -5 });
    stepFor(sim, 20);
    return hashSim(sim);
  };
  for (const kind of ['head_gardener', 'the_perennial']) assert.equal(run(kind), run(kind));
});
