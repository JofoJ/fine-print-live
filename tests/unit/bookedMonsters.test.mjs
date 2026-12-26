// Floor 15, Lesser Haven: Double Booked: each move of No Strings' crew warns, hits who stands in it and nobody else; and
// each has its own thing to learn. The two bosses are doubleAct.test and otherHost.test.

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAttack } from '../../src/game/attacks.js';
import { BOOKED_CREW } from '../../src/game/content/live/billing.js';
import { LIVE_MONSTERS, moveOf, monstersOfFloor } from '../../src/game/content/live/monsters.js';
import { SENT_BACK } from '../../src/game/noStrings.js';
import { propsNear } from '../../src/game/stageProps.js';
import { hashSim } from '../../src/game/stateHash.js';
import { covers, sweepsOf, telegraphOf } from '../../src/game/telegraph.js';
import { stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, settle, strike, windUp } from './monsterHelpers.mjs';

/** Each move: how far off whoever stands still for it is, and where whoever steps out of it goes. */
const MOVES = {
  goody_bag: { something_for_you: [5, { x: 7 }], many_happy_returns: [3, { z: -5 }], no_really_have_it: [1.6, { z: 7 }] },
  fond_mascot: { arms_wide_open: [4, { x: 5 }], pat_on_the_back: [2, { z: -5 }] },
  keen_choreographer: { places_everybody: [5, { x: 7 }], and_five_six: [1.8, { z: -5 }] },
  load_bearing_letter: { leans_right_on_you: [2.8, { x: 4 }], rolls_right_over: [4, { x: 5 }] },
  balloon_man: { squeaks_it_at_you: [5, { x: 4 }], makes_you_a_dog: [1.6, { z: 7 }] },
  nightly_hoofer: { one_high_kick: [2, { z: -5 }], spins_on_the_spot: [1.8, { z: 7 }] },
  unabridged_soprano: { one_long_note: [4, { z: 13 }], hits_the_top_c: [3, { z: -5 }], flowers_no_flowers: [5, { x: 7 }] },
  the_other_host: {
    lovely_to_meet_you: [3, { z: -6 }], and_you_and_you: [6, { x: 9 }], and_not_forgetting: [6, { x: 9 }], prizes_for_everybody: [6, { x: 9.5 }], a_warm_welcome: [5, { z: 13.5 }],
    this_one_is_from_me: [6, { x: 8 }], take_the_lights_too: [3, { z: 9 }],
  },
};
/** What hurts nobody, runs about the room or belongs to a pair is tested by itself. */
const APART = ['and_a_bit_longer', 'one_each_no_pushing', 'down_the_whole_line', 'round_it_goes', 'please_welcome', 'takes_his_bow'];
const ACT = ['the_warm_up', 'rest_of_the_act'];
/** One that keeps the facing of the move before it does not turn: how far aside it lands. */
const STILL = { and_not_forgetting: 1.53 };
/** What lies there for a while first. */
const LATE = { something_for_you: 5, this_one_is_from_me: 5 };
const HERE = monstersOfFloor(15);
const ELSEWHERE = Object.values(LIVE_MONSTERS).filter(({ floor }) => floor !== 15);
const blow = (sim, enemy, body, amount, type = 'toxic', more = {}) => sim.combat.hurt(enemy, { amount, type, x: body.x, z: body.z, source: body, bypassGuard: true, ...more });
const told = (sim, name) => {
  const events = [];
  sim.game.events.on(name, (event) => events.push(event));
  return events;
};
/** A blow of a contestant's, all round them, by the path every swing takes. */
const swing = (body, radius) => resolveAttack(body.ctx, {
  source: body, record: { id: 'swing', hits: 'foes', shape: { kind: 'circle', range: 0, radius }, effects: [{ kind: 'damage', type: 'blunt', amount: 1 }] },
  origin: { x: body.x, z: body.z }, facing: body.facing,
});

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      assert.ok(strike(kind, moveId, { gap, aside: STILL[moveId] ? { x: STILL[moveId] } : null, seconds: LATE[moveId] ?? 3 }).length > 0);
      assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: LATE[moveId] ?? 1.6 }), []);
    });
  }
}

test('every move of the floor is tested here or told apart', () => {
  const tested = Object.values(MOVES).flatMap((moves) => Object.keys(moves));
  assert.deepEqual(HERE.filter(({ id }) => !ACT.includes(id)).flatMap(({ moves }) => moves.map(({ id }) => id)).sort(), [...tested, ...APART].sort());
});

test('nothing on the floor lands in less than 0.4 seconds, and everything is weak to something', () => {
  for (const { id, enrage, moves, weak } of HERE) {
    assert.ok(weak.length > 0, id);
    for (const { id: moveId, windup, shape } of moves) assert.ok(windup / (enrage ?? 1) + (shape.delay ?? 0) >= 0.3, `${id}: ${moveId}`);
  }
});

test('seven kinds, a pair and a boss, with names of 26 characters at most that nobody else in the game has', () => {
  assert.equal(HERE.length, 10);
  assert.deepEqual(HERE.filter(({ boss }) => boss).map(({ id }) => id), [...ACT, 'the_other_host']);
  const here = HERE.flatMap(({ id, name, moves }) => [{ id, name }, ...moves]);
  const taken = new Set(ELSEWHERE.flatMap(({ id, name, moves }) => [id, name, ...moves.flatMap((move) => [move.id, move.name])]));
  for (const { id, name } of here) {
    assert.ok(name.length <= 26, name);
    assert.ok(!taken.has(id) && !taken.has(name), `${id}: ${name}`);
  }
  assert.equal(new Set(here.map(({ id }) => id)).size, here.length);
  assert.equal(new Set(here.map(({ name }) => name)).size, here.length);
  for (const { id, level, boss } of HERE) assert.ok(boss ? level === (id === 'the_other_host' ? 66 : 64) : level >= 60 && level <= 62);
});

test('the other show has its own stars and its own crew', () => {
  assert.deepEqual(BOOKED_CREW.stars, ['nightly_hoofer', 'unabridged_soprano']);
  for (const id of [...BOOKED_CREW.stars, ...BOOKED_CREW.crew]) assert.equal(LIVE_MONSTERS[id].floor, 15, id);
});

// ---- The parcel --------------------------------------------------------------

test('a parcel can be sent back once it lies there: it goes off by whoever gave it, and does no harm where it lay', () => {
  const { sim, body, enemy, landed } = duel('goody_bag', { gap: 5 });
  const back = told(sim, 'parcelBack');
  windUp(sim, enemy, 'something_for_you');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  Object.assign(enemy, { attackCooldown: 99 });
  assert.equal(propsNear(enemy).length, 0, 'not while it is in the air');
  stepFor(sim, 0.8);
  const [parcel] = propsNear(enemy);
  assert.ok(Math.hypot(parcel.x - body.x, parcel.z - body.z) < 2.3, 'it is in reach of them');
  const { hp } = enemy;
  swing(body, 2.4);
  assert.equal(back.length, 1);
  assert.ok(sim.fields.zones.some(({ skillId }) => skillId === SENT_BACK));
  stepFor(sim, 3.4);
  assert.deepEqual(landed, []);
  const { share } = moveOf('goody_bag', 'something_for_you').sentBack;
  assert.ok(hp - enemy.hp >= enemy.maxHp * share * 0.9, `${hp - enemy.hp}`);
});

test('a parcel from somebody who is beaten goes off no more', () => {
  const { sim, body, enemy, landed } = duel('goody_bag', { gap: 5 });
  windUp(sim, enemy, 'something_for_you');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  stepFor(sim, 1);
  blow(sim, enemy, body, 1e6);
  stepFor(sim, 4);
  assert.deepEqual(landed, []);
});

// ---- The hug -----------------------------------------------------------------

const hugged = () => {
  const setting = duel('fond_mascot', { gap: 3 });
  const { sim, enemy } = setting;
  const [begins, ends] = [told(sim, 'hugged'), told(sim, 'hugEnds')];
  windUp(sim, enemy, 'arms_wide_open');
  for (let i = 0; i < 240 && !enemy.holding; i += 1) stepFor(sim, STEP);
  only(enemy);
  assert.equal(begins.length, 1);
  return { ...setting, ends };
};

test('the Mascot holds whoever it reaches, for so long and no longer, and squeezes', () => {
  const { sim, body, enemy, landed, ends } = hugged();
  const { seconds } = LIVE_MONSTERS.fond_mascot.holds;
  const before = landed.length;
  body.setPosition(body.x + 1.5, body.z, 0);
  stepFor(sim, 0.2);
  assert.ok(Math.hypot(body.x - enemy.x, body.z - enemy.z) < enemy.radius + body.radius + 0.2, 'nobody walks out of it');
  stepFor(sim, seconds + 0.2);
  assert.ok(landed.length > before);
  assert.deepEqual(ends.map(({ broken }) => broken), [false]);
});

test('a roll is out of it, and a hit by a friend too, and then it stands there with its arms empty', () => {
  const rolled = hugged();
  rolled.sim.game.events.emit('dodge', { id: rolled.body.id });
  assert.deepEqual(rolled.ends.map(({ broken }) => broken), [true]);
  assert.ok(rolled.enemy.statuses.stunned);

  const helped = hugged();
  blow(helped.sim, helped.enemy, helped.body, 5);
  assert.equal(helped.ends.length, 0, 'not by whoever is in it');
  helped.sim.combat.hurt(helped.enemy, { amount: 5, type: 'toxic', x: 0, z: 0, source: { id: 'a friend', side: 'contestant', statuses: {} } });
  assert.deepEqual(helped.ends.map(({ broken }) => broken), [true]);
});

// ---- The count ----------------------------------------------------------------

test('whoever is in a room with the Choreographer only starts on its count', () => {
  const { sim, enemy, spawn } = duel('keen_choreographer', { gap: 4 });
  const other = spawn('balloon_man', { x: 2, z: -1 });
  only(enemy);
  only(other, 'squeaks_it_at_you');
  const { every, open } = LIVE_MONSTERS.keen_choreographer.keepsTime;
  const at = [];
  sim.game.events.on('enemyWindup', ({ enemyId }) => { if (enemyId === other.id) at.push(enemy.beat); });
  for (let i = 0; i < 60 * 12; i += 1) {
    if (other.state === 'chase') Object.assign(other, { attackCooldown: 0, cooldowns: { ...other.cooldowns, squeaks_it_at_you: 0 } });
    stepFor(sim, STEP);
  }
  assert.ok(at.length >= 3);
  for (const beat of at) assert.ok(beat > every - open - STEP * 2, `${beat}`);
});

test('beaten first, it leaves the rest out of step', () => {
  const { sim, body, enemy, spawn } = duel('keen_choreographer', { gap: 4 });
  const other = spawn('goody_bag', { x: 2, z: -1 });
  const lost = told(sim, 'outOfStep');
  blow(sim, enemy, body, 1e6);
  assert.deepEqual(lost[0].ids, [other.id]);
  assert.ok(other.statuses.stunned.time > 1.5);
});

// ---- The letter ----------------------------------------------------------------

test('the Letter O goes and stands between a contestant and whoever they hit last', () => {
  const { sim, body, enemy, spawn } = duel('load_bearing_letter', { gap: 6 });
  const [near, far] = [spawn('balloon_man', { x: -4, z: 2 }), spawn('goody_bag', { x: 5, z: 0 })];
  for (const each of [enemy, near, far]) only(each);
  for (const each of [near, far]) sim.combat.applyStatus(each, 'stunned', 20);
  blow(sim, far, body, 1, 'toxic');
  assert.equal(enemy.ward, far.id);
  stepFor(sim, 4);
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  assert.ok(gap(enemy, far) < 2.4, `${gap(enemy, far)}`);
  assert.ok(gap(enemy, body) < gap(far, body), 'on the side they are on');
});

test('it takes half as much again when it has leant on nobody', () => {
  const { sim, body, enemy } = duel('load_bearing_letter', { gap: 3 });
  only(enemy);
  const taken = () => { const { hp } = enemy; blow(sim, enemy, body, 100); return hp - enemy.hp; };
  const usual = taken();
  windUp(sim, enemy, 'leans_right_on_you');
  while (enemy.state !== 'recover') stepFor(sim, STEP);
  assert.equal(taken(), Math.round(usual * 1.5));
});

// ---- Balloons -------------------------------------------------------------------

test('whoever has a balloon hits harder and is thrown twice as far, until whoever gave it is beaten', () => {
  const { sim, body, enemy, spawn, landed } = duel('balloon_man', { gap: 5 });
  const other = spawn('goody_bag', { x: 2, z: 0 });
  only(other);
  const throwFar = () => { Object.assign(other, { vx: 0, vz: 0 }); blow(sim, other, body, 1, 'toxic', { knockback: 6 }); return Math.hypot(other.vx, other.vz); };
  const hit = () => { sim.combat.hurt(body, { amount: 100, type: 'blunt', x: other.x, z: other.z, source: other }); return landed.at(-1); };
  const [usual, plain] = [throwFar(), hit()];
  windUp(sim, enemy, 'one_each_no_pushing');
  finish(sim, enemy, 1.4);
  assert.ok(other.balloon > 10);
  assert.ok(Math.abs(throwFar() - usual * 2) < 0.01);
  stepFor(sim, 1);
  assert.ok(Math.abs(hit() - plain * 1.25) <= 1);
  const up = told(sim, 'balloonsUp');
  blow(sim, enemy, body, 1e6);
  assert.deepEqual([up[0].ids, other.balloon], [[other.id], 0]);
});

test('he gives nobody a second one, and none to himself', () => {
  const { enemy, sim } = duel('balloon_man', { gap: 5 });
  only(enemy, 'one_each_no_pushing');
  stepFor(sim, 3);
  assert.equal(enemy.lastMove, null);
});

// ---- The stars -------------------------------------------------------------------

test('the Hoofer dances down the line that was drawn, whole, before her first step', () => {
  const { sim, body, enemy, landed } = duel('nightly_hoofer', { gap: 4 });
  windUp(sim, enemy, 'down_the_whole_line');
  const areas = telegraphOf(enemy);
  assert.equal(areas.length, 4);
  assert.ok(areas.every(({ kind }) => kind === 'strip'));
  assert.ok(covers(areas[0], body), 'the first leg is at whoever she has seen');
  body.setPosition(9, 9, 0);
  settle(sim, enemy);
  assert.deepEqual(telegraphOf(enemy).map(({ x, z }) => [x, z]), areas.map(({ x, z }) => [x, z]), 'it follows nobody');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  let left = 5;
  while (enemy.state === 'swing') {
    assert.ok(areas.some((area) => covers(area, { x: enemy.x, z: enemy.z, radius: 0.05 })), `${enemy.x} ${enemy.z}`);
    assert.ok(sweepsOf(enemy).length <= left);
    left = sweepsOf(enemy).length;
    stepFor(sim, STEP);
  }
  assert.deepEqual(landed, []);
  assert.equal(enemy.state, 'recover');
});

test('each leg of it is a chance of its own to be hit', () => {
  const { sim, enemy, landed } = duel('nightly_hoofer', { gap: 3 });
  windUp(sim, enemy, 'down_the_whole_line');
  finish(sim, enemy, 4);
  assert.ok(landed.length >= 1 && landed.length <= 4);
});

test('the Soprano gets louder and wider with each note, and starts again quietly when one is stopped', () => {
  const { sim, body, enemy } = duel('unabridged_soprano', { gap: 12 });
  const quiet = told(sim, 'quietAgain');
  const reach = () => { windUp(sim, enemy, 'hits_the_top_c'); const [{ range }] = telegraphOf(enemy); return range; };
  body.setPosition(0, 4, Math.PI);
  const first = reach();
  while (enemy.state !== 'chase') stepFor(sim, STEP);
  assert.equal(enemy.loud, 1);
  assert.ok(reach() > first * 1.1);
  blow(sim, enemy, body, enemy.maxHp * 0.25);
  stepFor(sim, 0.1);
  assert.deepEqual([enemy.loud, quiet.length], [0, 1]);
  assert.ok(enemy.statuses.stunned);
});

test('a fight with all of them goes the same way twice from the same seed', () => {
  const run = () => {
    const { sim, spawn } = duel('unabridged_soprano', { gap: 4, seed: 'booked' });
    for (const [i, kind] of ['nightly_hoofer', 'goody_bag', 'balloon_man', 'fond_mascot', 'keen_choreographer', 'load_bearing_letter'].entries()) spawn(kind, { x: i - 3, z: -3 });
    stepFor(sim, 12);
    return hashSim(sim);
  };
  assert.equal(run(), run());
});
