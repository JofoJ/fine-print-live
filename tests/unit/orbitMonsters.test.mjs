// Floor 11, Low Orbit: each move warns, hits who stands in it and nobody else, with its weight and in a light room;
// and each monster's own trait. What a switch does to everybody is gravity.test and gravityRun.test.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS, monstersOfFloor } from '../../src/game/content/live/monsters.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, strike, windUp } from './monsterHelpers.mjs';

/** Each move: how far off whoever stands still for it is, and where whoever steps out of it goes. */
const MOVES = {
  unoccupied_suit: { left_glove: [1.6, { z: 5 }], small_step: [6, { x: 6 }] },
  the_vacuum: { nature_abhors: [5, { x: 6 }], full_bag: [1.6, { z: 7 }] },
  slack_tether: { reeled_in: [6, { x: 3 }], end_of_the_rope: [1.8, { z: 6 }] },
  the_ballast: { dead_weight: [4, { z: 10 }], leans_on_you: [2.4, { x: 4 }] },
  freeze_dried_dinner: { just_add_you: [3, { x: 3 }], frozen_inside: [1.2, { z: 5 }] },
  lapsed_satellite: { low_battery: [6, { x: 4 }], deorbit: [6, { x: 9 }] },
  night_shift: { clocking_off: [1.6, { z: 5 }], not_my_department: [5, { x: 4 }] },
  life_support: { breathe_out: [4, { z: -4 }], breathe_in: [5, { z: -5 }], filter_change: [2, { z: 8 }], holding_its_breath: [5, { z: 16 }] },
  mission_control: {
    go_no_go: [4, { z: 1.4 }], abort_button: [2.4, { z: 7 }], say_your_status: [5, { z: -5 }], slight_delay: [6, { x: 11 }], minor_anomaly: [6, { x: 11 }],
    liftoff: [5, { z: 19 }], skipping_a_few: [3, { z: 9 }],
  },
};
/** What sweeps, falls on a grid, brings somebody or only throws the switch is tested by itself. */
const APART = ['as_you_were', 'all_eleven_vents', 'launch_window', 'polling_the_desks', 'splashdown'];
const HERE = monstersOfFloor(11);
const moveOf = (kind, moveId) => LIVE_MONSTERS[kind].moves.find(({ id }) => id === moveId);
const blow = (sim, enemy, body, amount, type = 'toxic') => sim.combat.hurt(enemy, { amount, type, x: body.x, z: body.z, source: body, bypassGuard: true });

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    for (const way of ['heavy', 'light']) {
      const { when = way } = moveOf(kind, moveId);
      if (when !== way) continue;
      test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out, ${way === 'light' ? 'in a light room' : 'with its weight'}`, () => {
        const light = way === 'light';
        assert.ok(strike(kind, moveId, { gap, seconds: 4, light }).length > 0);
        assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: 1.6, light }), []);
      });
    }
  }
}

test('every move of the floor is tested here or told apart', () => {
  const tested = Object.values(MOVES).flatMap((moves) => Object.keys(moves));
  assert.deepEqual(HERE.flatMap(({ moves }) => moves.map(({ id }) => id)).sort(), [...tested, ...APART].sort());
});

test('nothing on the floor lands in less than 0.4 seconds, and no two are weak to and resist the same', () => {
  for (const { id, enrage, moves } of HERE) {
    for (const { id: moveId, windup, shape } of moves) assert.ok(windup / (enrage ?? 1) + (shape.delay ?? 0) >= 0.4, `${id}: ${moveId}`);
  }
  assert.equal(new Set(HERE.map(({ weak, resist }) => `${weak} ${resist}`)).size, HERE.length);
});

test('the floor has its own monsters and no others, with the two bosses at the key and at the way out', () => {
  const { rooms, keyRoomId, exitRoomId } = FLOORS[11].build({ seed: 'whose' });
  assert.deepEqual([...new Set(rooms.flatMap(({ monsters }) => monsters))].sort(), Object.keys(MOVES).sort());
  assert.deepEqual([rooms[keyRoomId].monsters, rooms[exitRoomId].monsters], [['life_support'], ['mission_control']]);
});

test('of the seven kinds three are better fought light and three with their weight, and one does not mind', () => {
  const softer = HERE.filter(({ boss }) => !boss).map((each) => each.softer ?? null);
  assert.deepEqual(['light', 'heavy', null].map((way) => softer.filter((each) => each === way).length), [3, 3, 1]);
});

/** Everything a monster winds up for in this long, with everything it has to choose from. */
function winds(kind, { light, gap, seconds, ready = () => {} }) {
  const { sim, enemy } = duel(kind, { gap, light });
  ready(sim, enemy);
  const seen = new Set();
  for (let i = 0; i < 60 * seconds; i += 1) {
    stepFor(sim, STEP);
    if (enemy.state === 'windup') seen.add(enemy.move);
  }
  return { sim, enemy, seen };
}

test('a Suit takes its one small step in a light room alone, and a Ballast is dead weight only with some', () => {
  const has = (kind, moveId, light, gap) => winds(kind, { light, gap, seconds: 12 }).seen.has(moveId);
  assert.deepEqual([has('unoccupied_suit', 'small_step', true, 6), has('unoccupied_suit', 'small_step', false, 6)], [true, false]);
  assert.deepEqual([has('the_ballast', 'dead_weight', true, 4), has('the_ballast', 'dead_weight', false, 4)], [false, true]);
});

test('a Ballast has its guard up and stands its ground with its weight, and neither in a light room', () => {
  const pushed = (light) => {
    const { sim, body, enemy } = duel('the_ballast', { gap: 3, light });
    only(enemy);
    stepFor(sim, 0.2);
    const { guarding } = enemy;
    enemy.hushed = 99;
    sim.combat.hurt(enemy, { amount: 1, type: 'toxic', x: body.x, z: body.z, source: body, knockback: 8, bypassGuard: true });
    return { guarding, speed: Math.hypot(enemy.vx, enemy.vz) };
  };
  const [heavy, light] = [pushed(false), pushed(true)];
  assert.deepEqual([heavy.guarding, light.guarding], [true, false]);
  assert.ok(light.speed >= heavy.speed && light.speed > 2, `${light.speed}, and ${heavy.speed}`);
});

test('the Vacuum and the Tether follow a pull with what the pull was for, either way up', () => {
  for (const [kind, first, then] of [['the_vacuum', 'nature_abhors', 'full_bag'], ['slack_tether', 'reeled_in', 'end_of_the_rope']]) {
    for (const light of [false, true]) {
      const { sim, enemy } = duel(kind, { gap: 5, light });
      windUp(sim, enemy, first);
      let next = null;
      for (let i = 0; i < 240 && !next; i += 1) {
        stepFor(sim, STEP);
        if (enemy.state === 'windup' && enemy.move !== first) next = enemy.move;
      }
      assert.equal(next, then, `${kind}, ${light ? 'light' : 'with weight'}`);
    }
  }
});

test('the Night Shift puts a switch back as it was drawn, and leaves alone one that is', () => {
  const { sim, enemy } = duel('night_shift', { gap: 5, light: true });
  const [each] = sim.game.gravity.switches;
  only(enemy, 'as_you_were');
  stepFor(sim, 4);
  assert.notEqual(enemy.move, 'as_you_were');
  sim.gravity.press('c1', each.id);
  stepFor(sim, 1);
  assert.equal(each.light, false);
  // Not while the lock is on.
  assert.notEqual(enemy.state, 'windup');
  windUp(sim, enemy, 'as_you_were');
  assert.ok(each.lock <= 0);
  finish(sim, enemy, 2.5);
  assert.deepEqual([each.light, each.by], [true, enemy.id]);
});

test('whoever stops the Night Shift in its wind-up keeps the room as they had it', () => {
  const { sim, body, enemy } = duel('night_shift', { gap: 2 });
  sim.gravity.load({ switches: [{ id: 'practice', roomId: null, x: 0, z: 0, starts: true }] });
  const [each] = sim.game.gravity.switches;
  each.light = false;
  windUp(sim, enemy, 'as_you_were');
  blow(sim, enemy, body, 1, 'emotional');
  assert.ok(enemy.hushed > 0 && enemy.state !== 'windup');
  stepFor(sim, 2);
  assert.equal(each.light, false);
});

test('all eleven vents and the Splashdown leave every other square alone, and hit whoever stands on the rest', () => {
  for (const [kind, moveId, light] of [['life_support', 'all_eleven_vents', false], ['life_support', 'all_eleven_vents', true], ['mission_control', 'splashdown', false]]) {
    const { sim, body, enemy, landed } = duel(kind, { gap: 5, light });
    windUp(sim, enemy, moveId);
    while (enemy.state === 'windup') stepFor(sim, STEP);
    stepFor(sim, STEP);
    const { zones } = sim.fields;
    const dues = [...new Set(zones.map(({ delay }) => delay))].sort((a, b) => a - b);
    assert.ok(dues.length >= 2, `${kind}: ${moveId} is in ${dues.length} beats`);
    const [now, then] = dues.map((due) => zones.filter(({ delay }) => delay === due));
    for (const one of then) assert.ok(now.every(({ x, z, radius }) => Math.hypot(x - one.x, z - one.z) > radius), 'the second lands beside the first');
    body.setPosition(now[0].x, now[0].z, 0);
    finish(sim, enemy, 5);
    assert.ok(landed.length > 0, `${kind}: ${moveId}`);
  }
});

test('the Launch Window sweeps whoever stands still, and stands off from whoever is far enough', () => {
  for (const light of [false, true]) {
    assert.ok(strike('mission_control', 'launch_window', { gap: 5, seconds: 5, light }).length > 0);
    assert.deepEqual(strike('mission_control', 'launch_window', { gap: 5, aside: { z: 10.5 }, seconds: 3, light }), []);
  }
});

test('Mission Control polls the desks twice at the most, and who answers is of this floor and worth nothing', () => {
  const { sim, enemy } = duel('mission_control', { gap: 6 });
  windUp(sim, enemy, 'polling_the_desks');
  finish(sim, enemy, 2);
  const sent = [...sim.floor.enemies.enemies.values()].filter(({ id }) => id !== enemy.id);
  assert.ok(sent.length >= 1 && sent.length <= 2);
  assert.ok(sent.every(({ kind, unpaid }) => LIVE_MONSTERS[kind].floor === 11 && unpaid));
  assert.equal(moveOf('mission_control', 'polling_the_desks').shape.times, 2);
});

test('the count goes to nothing, and what comes then is for the switch as it stands at that moment', () => {
  for (const light of [false, true]) {
    const { sim, enemy } = duel('mission_control', { gap: 6, light });
    only(enemy);
    const { counts } = LIVE_MONSTERS.mission_control;
    let last = Infinity;
    let seconds = 0;
    while (enemy.state !== 'windup' && seconds < 30) {
      stepFor(sim, STEP);
      seconds += STEP;
      if (enemy.state === 'chase' && !enemy.queued && seconds > 0.1) {
        assert.ok(enemy.count <= last + 1e-9);
        last = enemy.count;
      }
    }
    assert.equal(enemy.move, light ? 'liftoff' : 'splashdown');
    assert.ok(Math.abs(seconds - counts.from) < 1, `it took ${seconds} s`);
  }
});

test('Liftoff throws whoever is near a wall into it, and the last point is not the wall\'s to take', () => {
  const { sim, body, enemy } = duel('mission_control', { gap: 5, light: true });
  const { maxZ } = sim.collision.bounds;
  enemy.z = maxZ - 5;
  body.setPosition(0, maxZ - 1.6, Math.PI);
  const slams = [];
  sim.game.events.on('slammed', (event) => slams.push(event));
  windUp(sim, enemy, 'liftoff');
  finish(sim, enemy, 3);
  assert.equal(slams.filter(({ contestant }) => contestant).length, 1);
  assert.ok(body.alive);
});

test('at half Health Life Support holds its breath in a light room, and Mission Control skips a few the other way up', () => {
  for (const [kind, first, signature] of [['life_support', 'breathe_out', 'holding_its_breath'], ['mission_control', 'go_no_go', 'skipping_a_few']]) {
    const { sim, body, enemy: other, spawn } = duel('unoccupied_suit', { gap: 4 });
    sim.gravity.load({ switches: [{ id: 'practice', roomId: null, x: 0, z: 0, starts: false }] });
    sim.onBeforeStep(() => Object.assign(body, { maxHp: 1e6, hp: 1e6 })); // The kill is a level, and a level is Health of its own.
    blow(sim, other, body, 1e6);
    const enemy = spawn(kind, { x: 0, z: 0 });
    const nextOf = (seconds, wanted = null) => {
      for (let i = 0; i < 60 * seconds; i += 1) {
        stepFor(sim, STEP);
        if (enemy.state === 'windup' && (!wanted || enemy.move === wanted)) return enemy.move;
      }
      return null;
    };
    assert.equal(nextOf(5), first, 'it opens with what it promised');
    blow(sim, enemy, body, enemy.maxHp * 0.55, 'sharp');
    assert.equal(nextOf(6, signature), signature);
    assert.equal(enemy.phase, 2);
    finish(sim, enemy, 3);
    assert.equal(sim.game.gravity.switches[0].light, true);
  }
});
