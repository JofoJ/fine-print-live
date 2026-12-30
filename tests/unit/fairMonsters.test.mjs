// Floor 3, the Fairgrounds: each move warns, hits who stands in it and nobody else, and each monster's own trait.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { hasStatus } from '../../src/game/statuses.js';
import { telegraphOf } from '../../src/game/telegraph.js';
import { stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, settle, strike, windUp } from './monsterHelpers.mjs';

const MOVES = {
  ticket_taker: { punch_ticket: [1.7, { z: 4 }], no_reentry: [4, { z: 1.4 }] },
  prize_plush: { smother: [4, { x: 5 }], button_eyes: [4, { x: 5 }] },
  fried_thing: { hot_oil: [5, { x: 4 }], heartburn: [5, null] },
  carousel_horse: { trample: [5, { x: 0, z: 9 }], up_and_down: [4, { x: 5 }] },
  barker: { sales_pitch: [4, { x: 9, z: 0 }] },
  reflection: { distort: [4, { x: 4 }], shatter: [4, { x: 8, z: -3 }] },
  stilt_walker: { stomp: [4, { x: 5 }], long_reach: [5, { x: 4 }] },
  ride_operator: {
    arms_inside: [5, { z: 1.4 }], safety_bar: [3, { z: 7 }], one_more_spin: [4, { z: 10 }], pull_lever: [5, { z: 10 }],
    faster: [2.8, { z: 8 }],
  },
  ringmaster: {
    spotlight: [5, null], crack_whip: [5, { x: 5 }], encore: [0.9, { x: 0, z: 4 }], take_a_bow: [2.4, { z: 6 }],
  },
};

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still${aside ? ', and misses whoever steps out' : ''}`, () => {
      const seconds = moveId === 'spotlight' ? 9 : 5;
      assert.ok(strike(kind, moveId, { gap, seconds }).length > 0);
      if (aside) assert.deepEqual(strike(kind, moveId, { gap, aside, seconds }), []);
    });
  }
}

test('a plush barely moves while it is looked at, and hurries when it is not', () => {
  const walked = (facing) => {
    const { sim, body, enemy } = duel('prize_plush', { gap: 9 });
    only(enemy);
    body.setPosition(0, 9, facing);
    stepFor(sim, 1);
    return enemy.z;
  };
  const [watched, unwatched] = [walked(Math.PI), walked(0)];
  assert.ok(unwatched > 3 && watched < 1 && watched > 0.3, `${watched}, ${unwatched}`);
});

test('a horse runs a circle back to where it began, and can be stood inside of', () => {
  const { sim, body, enemy, landed } = duel('carousel_horse', { gap: 6 });
  windUp(sim, enemy, 'trample');
  settle(sim, enemy);
  const [area] = telegraphOf(enemy);
  body.setPosition(area.x, area.z, 0);
  while (enemy.state === 'windup') stepFor(sim, STEP);
  const from = { x: enemy.x, z: enemy.z };
  let furthest = 0;
  while (enemy.state === 'swing') {
    furthest = Math.max(furthest, Math.hypot(enemy.x - from.x, enemy.z - from.z));
    stepFor(sim, STEP);
  }
  assert.ok(furthest > 5 && Math.hypot(enemy.x - from.x, enemy.z - from.z) < 0.6);
  assert.deepEqual(landed, []);
});

test('something fried bursts into hot oil where it dies, after a warning', () => {
  const { sim, body, enemy, landed } = duel('fried_thing', { gap: 1.2 });
  sim.combat.hurt(enemy, { amount: 1e6, type: 'sharp', x: 0, z: 1 });
  stepFor(sim, 0.7);
  assert.deepEqual(landed, []);
  stepFor(sim, 0.3);
  assert.ok(landed.length > 0);
  assert.equal(body.dead, false);
});

test('a barker hurries the others along, insures them, and calls to nobody when alone', () => {
  const { sim, enemy, spawn } = duel('barker', { gap: 8 });
  const plush = spawn('prize_plush', { x: 2, z: 0, folded: false });
  only(plush);
  windUp(sim, enemy, 'step_right_up');
  finish(sim, enemy, 1.3);
  assert.ok(plush.hastened > 0);
  windUp(sim, enemy, 'everyone_wins');
  finish(sim, enemy, 1.2);
  assert.ok(hasStatus(plush, 'shielded'));

  const alone = duel('barker', { gap: 8 });
  only(alone.enemy, 'step_right_up');
  stepFor(alone.sim, 2);
  assert.equal(alone.enemy.state, 'chase');
});

test("a reflection's Distort takes the shape of the last skill its foe used", () => {
  const { sim, body, enemy } = duel('reflection', { gap: 3 });
  const shapeAfter = (skillId) => {
    sim.game.events.emit('skillCast', { id: body.id, skillId, slot: 0, x: body.x, z: body.z });
    windUp(sim, enemy, 'distort');
    const [area] = telegraphOf(enemy);
    finish(sim, enemy, 2.5);
    body.setPosition(enemy.x, enemy.z + 3, 0);
    return area?.kind;
  };
  windUp(sim, enemy, 'distort');
  assert.equal(telegraphOf(enemy)[0].kind, 'strip', 'its own, before any');
  finish(sim, enemy, 2);
  body.setPosition(enemy.x, enemy.z + 1.5, 0);
  assert.equal(shapeAfter('cleave_allegedly'), 'sector');
  assert.equal(enemy.borrowed.kind, 'arc');
  assert.equal(shapeAfter('before_you_blink'), 'strip');
  assert.equal(enemy.borrowed.kind, 'charge');
});

test('a blunt hit while its foot is down topples a stilt walker, and a sharp one does not', () => {
  for (const [type, falls] of [['blunt', true], ['sharp', false]]) {
    const { sim, body, enemy } = duel('stilt_walker', { gap: 4 });
    windUp(sim, enemy, 'stomp');
    while (enemy.state !== 'recover') stepFor(sim, STEP);
    sim.combat.hurt(enemy, { amount: 1, type, source: body, x: 0, z: 1 });
    assert.equal(hasStatus(enemy, 'stunned'), falls, type);
  }
});

// ---- The Ride Operator ---------------------------------------------------------------

test('Pull the Lever sends three carts round, out of the walls, with a way between them', () => {
  const { sim, enemy } = duel('ride_operator', { gap: 6 });
  windUp(sim, enemy, 'pull_lever');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  only(enemy);
  enemy.attackCooldown = 99;
  const [ride] = sim.fields.hazards;
  assert.equal(ride.bodies.length, 3);
  const [first] = ride.bodies;
  const from = { x: first.x, z: first.z };
  stepFor(sim, 1);
  assert.ok(Math.hypot(first.x - from.x, first.z - from.z) > 2.5);
  assert.ok(ride.bodies.every(({ x, z }) => sim.collision.isFree(x, z, ride.radius * 0.8)));
  stepFor(sim, 16);
  assert.equal(sim.fields.hazards.length, 0, 'the ride stops');
});

test('One More Spin turns back on itself in the second half', () => {
  const turns = (phase) => {
    const { sim, enemy } = duel('ride_operator', { gap: 5 });
    windUp(sim, enemy, 'one_more_spin');
    enemy.phase = phase;
    while (enemy.state === 'windup') stepFor(sim, STEP);
    const ways = new Set();
    while (enemy.state === 'swing') {
      ways.add(enemy.sweep.dir);
      stepFor(sim, STEP);
    }
    return ways.size;
  };
  assert.deepEqual([turns(1), turns(2)], [1, 2]);
});

// ---- The Ringmaster ------------------------------------------------------------------

test('a spotlight hits only whoever stays in it', () => {
  const { sim, body, enemy, landed } = duel('ringmaster', { gap: 5 });
  windUp(sim, enemy, 'spotlight');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  for (let i = 0; i < 9 * 60; i += 1) {
    only(enemy);
    enemy.attackCooldown = 99;
    const [light] = sim.fields.hazards;
    if (light) {
      // Always walking, never faster than a contestant can.
      const angle = i * 0.008;
      const goal = { x: Math.sin(angle) * 7, z: Math.cos(angle) * 7 };
      const gap = Math.hypot(goal.x - body.x, goal.z - body.z);
      const share = Math.min(1, 0.058 / Math.max(gap, 1e-6));
      body.setPosition(body.x + (goal.x - body.x) * share, body.z + (goal.z - body.z) * share, 0);
    }
    stepFor(sim, STEP);
  }
  assert.deepEqual(landed, []);
});

test('And Now brings on an act at a time, a different one each time', () => {
  const { sim, enemy } = duel('ringmaster', { gap: 6 });
  const acts = [];
  for (let i = 0; i < 3; i += 1) {
    windUp(sim, enemy, 'and_now');
    finish(sim, enemy, 2);
    const on = [...sim.floor.enemies.enemies.values()].filter(({ unpaid, alive }) => unpaid && alive);
    acts.push(on.map(({ kind }) => kind));
    for (const each of on) sim.combat.hurt(each, { amount: 1e6, type: 'blunt', x: 0, z: 0 });
    stepFor(sim, 0.2);
  }
  assert.deepEqual(acts, [['carousel_horse'], ['fried_thing', 'fried_thing'], ['stilt_walker']]);
});

test('Center Ring spares whoever is in the ring, which is a walk away', () => {
  for (const goes of [true, false]) {
    const { sim, body, enemy, landed } = duel('ringmaster', { gap: 6 });
    windUp(sim, enemy, 'center_ring');
    const [ring] = telegraphOf(enemy);
    const gap = Math.hypot(ring.x - body.x, ring.z - body.z);
    assert.ok(gap > ring.inner && gap < 4.5, `${gap}`);
    if (goes) body.setPosition(ring.x, ring.z, 0);
    settle(sim, enemy);
    assert.deepEqual([telegraphOf(enemy)[0].x, telegraphOf(enemy)[0].z], [ring.x, ring.z], 'it does not move');
    finish(sim, enemy, 1);
    assert.equal(landed.length, goes ? 0 : 1);
  }
});

test('an Intermission mends him, unless he is hurt enough to fall off his chair', () => {
  for (const hurt of [false, true]) {
    const { sim, enemy } = duel('ringmaster', { gap: 6 });
    enemy.hp = Math.round(enemy.maxHp * 0.4);
    enemy.enraged = true;
    windUp(sim, enemy, 'intermission');
    const before = enemy.hp;
    if (hurt) sim.combat.hurt(enemy, { amount: Math.ceil(enemy.maxHp * 0.06), type: 'blunt', x: 0, z: 0 });
    finish(sim, enemy, hurt ? 0.5 : 6);
    assert.equal(hasStatus(enemy, 'stunned'), hurt);
    assert.equal(enemy.hp > before, !hurt);
  }
});

test('a boss makes its first move first, and its signature at half Health', () => {
  for (const [kind, opens, signature] of [['ride_operator', 'pull_lever', 'faster'], ['ringmaster', 'spotlight', 'intermission']]) {
    assert.deepEqual([LIVE_MONSTERS[kind].opens, LIVE_MONSTERS[kind].signature], [opens, signature]);
    const { sim, spawn } = duel('fried_thing', { gap: 9 });
    const boss = spawn(kind, { x: 0, z: -3 });
    stepFor(sim, 2);
    assert.equal(boss.lastMove, opens);
    const next = duel(kind, { gap: 5 });
    only(next.enemy);
    next.enemy.hp = Math.floor(next.enemy.maxHp / 2);
    stepFor(next.sim, 0.1);
    assert.equal(next.enemy.move, signature);
  }
});
