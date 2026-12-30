// Floor 2, the Lido Deck: each move warns, hits who stands in it and nobody else, and each monster's own trait.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { hasStatus } from '../../src/game/statuses.js';
import { local, stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, settle, strike, windUp } from './monsterHelpers.mjs';

// How far off each move is used from here, and a spot that is out of it.
const MOVES = {
  sample_pusher: { toothpick: [2.5, { x: 3 }], try_this: [4, { x: 4 }] },
  slush: { splash: [5, { x: 4 }], ice_chunk: [5, { x: 3 }] },
  hawker: { hard_sell: [2, { z: 5 }], limited_offer: [5, { x: 3 }] },
  neon_sign: { zap: [6, { x: 3 }], buzz: [4, { z: 11 }] },
  pretzel: { bear_hug: [2, { z: 5 }], salt: [4, { x: 6 }], turndown_service: [4, { x: 5 }] },
  fryer_sludge: { grease_splash: [4, { x: 5 }], second_helping: [4, { x: 6 }], engulf: [2, { z: 5 }] },
  side_order: { fry_jab: [2.5, { x: 3 }], ketchup: [4, { x: 4 }] },
  mall_cop: {
    baton: [5, { x: 4 }], rescue_sweep: [2.5, { z: 6 }], detain: [4, { z: 11.5 }], cannonball: [5, { x: 6 }], radio_backup: [5, { z: 11 }],
  },
  combo_meal: {
    free_refill: [5, { x: 8 }], heat_lamp: [5, { x: -5, z: -6 }], photo_opportunity: [2.6, { z: 6 }], conga_line: [5, null],
    bug_zapper: [5, null],
  },
};

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still${aside ? ', and misses whoever steps out' : ''}`, () => {
      assert.ok(strike(kind, moveId, { gap, seconds: 5 }).length > 0);
      if (aside) assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: 5 }), []);
    });
  }
}

test('a pusher throws at where a runner will be, and hits one who runs on', () => {
  for (const [stops, hit] of [[false, true], [true, false]]) {
    const { sim, enemy, landed } = duel('sample_pusher', { gap: 5 });
    const { intent } = local(sim);
    intent.moveX = 1;
    only(enemy);
    stepFor(sim, 0.4);
    windUp(sim, enemy, 'try_this');
    while (enemy.state === 'windup') stepFor(sim, STEP);
    if (stops) intent.moveX = -1;
    finish(sim, enemy, 1.2);
    assert.equal(landed.length > 0, hit);
  }
});

test('a splash leaves the floor wet, and wet floor Soaks and Slows either side', () => {
  const { sim, body, enemy, spawn } = duel('slush', { gap: 5 });
  windUp(sim, enemy, 'splash');
  finish(sim, enemy, 1.5);
  const puddle = sim.fields.zones.find(({ skillId }) => skillId === 'wet_floor');
  assert.ok(puddle);
  const other = spawn('sample_pusher', { x: puddle.x + 1, z: puddle.z });
  only(other);
  body.setPosition(puddle.x, puddle.z, 0);
  stepFor(sim, 0.6);
  for (const each of [body, other]) assert.ok(hasStatus(each, 'soaked') && each.slowed > 0, each.id);
  body.setPosition(puddle.x + 6, puddle.z, 0);
  stepFor(sim, 1);
  assert.equal(body.slowed, 0);
  assert.ok(hasStatus(body, 'soaked'), 'and one stays wet for a while');
});

test('a Brain Freeze that dies leaves a puddle', () => {
  const { sim, enemy } = duel('slush', { gap: 5 });
  sim.combat.hurt(enemy, { amount: 9999, type: 'fire', x: 0, z: 1 });
  assert.deepEqual(sim.fields.zones.map(({ skillId }) => skillId), ['wet_floor']);
});

test("a Karaoke Machine's shock is half as bad again on whoever is wet", () => {
  const dealt = (wet) => {
    const { sim, body, enemy, landed } = duel('neon_sign', { gap: 5 });
    if (wet) sim.combat.applyStatus(body, 'soaked', 20);
    windUp(sim, enemy, 'zap');
    finish(sim, enemy, 1);
    return landed[0];
  };
  assert.ok(Math.abs(dealt(true) / dealt(false) - 1.5) < 0.05);
});

test('a blunt hit shuts a Karaoke Machine up, and a sharp one does not', () => {
  for (const [type, quiet] of [['blunt', true], ['sharp', false]]) {
    const { sim, body, enemy } = duel('neon_sign', { gap: 5 });
    windUp(sim, enemy, 'zap');
    stepFor(sim, 0.2);
    sim.combat.hurt(enemy, { amount: 1, type, source: body, x: 0, z: 1 });
    let sang = 0;
    sim.game.events.on('enemyWindup', () => { sang += 1; });
    only(enemy, 'zap');
    enemy.attackCooldown = 0;
    for (let i = 0; i < 150; i += 1) {
      enemy.attackCooldown = 0;
      stepFor(sim, STEP);
    }
    assert.equal(sang === 0, quiet, type);
  }
});

test('a seller insures another, stands between it and you, shoves you off, and pulls you in', () => {
  const { sim, body, enemy, spawn } = duel('hawker', { gap: 6 });
  const ward = spawn('neon_sign', { x: 0, z: -2 });
  only(ward);
  only(enemy);
  enemy.x = 3;
  stepFor(sim, 2.5);
  assert.ok(Math.abs(enemy.x) < 0.6 && enemy.z > ward.z + 0.5 && enemy.z < body.z, `${enemy.x}, ${enemy.z}`);
  windUp(sim, enemy, 'screen_protector');
  finish(sim, enemy, 1);
  assert.ok(hasStatus(ward, 'shielded'));

  for (const [move, gap, nearer] of [['hard_sell', 2, false], ['limited_offer', 5, true]]) {
    const one = duel('hawker', { gap });
    windUp(one.sim, one.enemy, move);
    settle(one.sim, one.enemy);
    const before = Math.hypot(one.body.x - one.enemy.x, one.body.z - one.enemy.z);
    finish(one.sim, one.enemy, 0.8);
    const after = Math.hypot(one.body.x - one.enemy.x, one.body.z - one.enemy.z);
    assert.ok(nearer ? after < before - 1 : after > before + 1, `${move}: ${before} to ${after}`);
  }
});

test('a towel animal lies folded until somebody comes near, hits it or waits too long', () => {
  const wake = (setup, seconds) => {
    const fight = duel('pretzel', { gap: 8, folded: true });
    const other = fight.spawn('neon_sign', { x: 8, z: -8 });
    only(other);
    setup(fight);
    stepFor(fight.sim, seconds);
    return !fight.enemy.folded;
  };
  assert.equal(wake(() => {}, 3), false);
  assert.equal(wake(({ body }) => body.setPosition(0, 3, 0), 0.1), true);
  assert.equal(wake(({ sim, enemy }) => sim.combat.hurt(enemy, { amount: 5, type: 'sharp', x: 0, z: 1 }), 0.4), true);
  assert.equal(wake(() => {}, LIVE_MONSTERS.pretzel.folds.seconds + 0.1), true);
});

test('the buffet gets Health back out of what it deals, and pulls you in to eat', () => {
  const { sim, enemy, landed } = duel('fryer_sludge', { gap: 2 });
  enemy.hp = 50;
  windUp(sim, enemy, 'engulf');
  finish(sim, enemy, 1.4);
  assert.ok(landed.length > 0 && enemy.hp > 50 + landed[0] * 0.5);

  const pull = duel('fryer_sludge', { gap: 5 });
  windUp(pull.sim, pull.enemy, 'second_helping');
  while (pull.enemy.move === 'second_helping') stepFor(pull.sim, STEP);
  assert.equal(pull.enemy.move, 'engulf', 'it bites next');
  assert.ok(pull.body.z < 3.5, `${pull.body.z}`);
});

test('when one of the staff jabs, the others near it follow, one after another', () => {
  const { sim, body, enemy, spawn } = duel('side_order', { gap: 2.4 });
  const others = [spawn('side_order', { x: 2.4, z: 2.2 }), spawn('side_order', { x: -2.4, z: 2.2 })];
  for (const other of others) other.attackCooldown = 99;
  const starts = [];
  sim.game.events.on('enemyWindup', ({ enemyId }) => starts.push([enemyId, sim.game.time]));
  for (const each of [enemy, ...others]) only(each, 'fry_jab');
  body.maxHp = 1e6;
  stepFor(sim, 1.6);
  assert.deepEqual(new Set(starts.slice(0, 3).map(([id]) => id)).size, 3);
  assert.ok(starts[1][1] - starts[0][1] > 0.3 && starts[2][1] - starts[1][1] > 0.3);
});

test('past Floor 1 a light hit stops a wind-up once, and the next is seen through', () => {
  const { sim, body, enemy } = duel('side_order', { gap: 2.4 });
  const tap = () => sim.combat.hurt(enemy, { amount: 1, type: 'blunt', source: body, x: enemy.x, z: enemy.z + 1 });
  windUp(sim, enemy, 'fry_jab');
  tap();
  stepFor(sim, STEP);
  assert.equal(enemy.state, 'stagger');
  stepFor(sim, 0.4);
  body.setPosition(enemy.x, enemy.z + 2.4, Math.PI);
  windUp(sim, enemy, 'fry_jab');
  tap();
  stepFor(sim, STEP);
  assert.equal(enemy.state, 'windup');
  sim.combat.hurt(enemy, { amount: 1, type: 'blunt', heavy: true, source: body, x: enemy.x, z: enemy.z + 1 });
  stepFor(sim, STEP);
  assert.equal(enemy.state, 'stagger');
});

// ---- The Lifeguard ----------------------------------------------------------------

test('the rescue tube goes out and comes back, and can hit each way', () => {
  const { sim, body, enemy, landed } = duel('mall_cop', { gap: 5 });
  windUp(sim, enemy, 'baton');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  let furthest = 0;
  for (let i = 0; i < 180 && sim.fields.projectiles.length; i += 1) {
    furthest = Math.max(furthest, sim.fields.projectiles[0].z - enemy.z);
    body.setPosition(0, 5, 0); // It would be shoved off its line.
    only(enemy);
    stepFor(sim, STEP);
  }
  assert.ok(furthest > 7.5, `${furthest}`);
  assert.equal(sim.fields.projectiles.length, 0, 'he catches it');
  assert.equal(landed.length, 2);
});

test('No Running stops short, and catches whoever has already rolled', () => {
  const { sim, enemy } = duel('mall_cop', { gap: 4 });
  windUp(sim, enemy, 'detain');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  only(enemy);
  const reach = [];
  for (let i = 0; i < 100 && sim.fields.waves.length; i += 1) {
    reach.push(sim.fields.waves[0].radius);
    stepFor(sim, STEP);
  }
  const still = reach.filter((radius, i) => i > 0 && radius === reach[i - 1]);
  assert.ok(still.length > 35 && still[0] < 3, `${still.length} at ${still[0]}`);
});

test('at half Health he whistles everybody in, then swings', () => {
  const { sim, body, enemy } = duel('mall_cop', { gap: 6 });
  only(enemy);
  enemy.hp = Math.floor(enemy.maxHp / 2);
  stepFor(sim, STEP * 3);
  assert.equal(enemy.move, 'radio_backup');
  while (enemy.move === 'radio_backup') stepFor(sim, STEP);
  assert.equal(enemy.move, 'rescue_sweep');
  assert.ok(body.z < 4, `${body.z}`);
});

test('a cannonball leaves a puddle where it comes down', () => {
  const { sim, enemy } = duel('mall_cop', { gap: 6 });
  windUp(sim, enemy, 'cannonball');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  const puddle = sim.fields.zones.find(({ skillId }) => skillId === 'wet_floor');
  assert.ok(Math.hypot(puddle.x - enemy.x, puddle.z - enemy.z) < 1.2 && enemy.z > 4); // He lands on his foe, and one of them gives way.
});

// ---- The Cruise Director ------------------------------------------------------------

test('the dance floor can be danced: the dark tile, then the one that was lit', () => {
  const { sim, body, enemy, landed } = duel('combo_meal', { gap: 5 });
  windUp(sim, enemy, 'bug_zapper');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  const tiles = sim.fields.zones.filter(({ skillId }) => skillId === 'bug_zapper');
  assert.ok(tiles.length > 40);
  for (let i = 0; i < 240; i += 1) {
    const due = sim.fields.zones.filter(({ skillId, applied }) => skillId === 'bug_zapper' && applied === 0);
    if (!due.length) break;
    // The next to land are left for a tile of the other colour.
    const next = Math.min(...due.map(({ delay }) => delay));
    const lit = due.filter(({ delay }) => delay === next);
    const safe = due.filter((tile) => !lit.some(({ x, z }) => x === tile.x && z === tile.z));
    const dark = safe.sort((a, b) => Math.hypot(a.x - body.x, a.z - body.z) - Math.hypot(b.x - body.x, b.z - body.z))[0];
    if (dark) body.setPosition(dark.x, dark.z, 0);
    else body.setPosition(11, -11, 0);
    only(enemy);
    enemy.attackCooldown = 99;
    stepFor(sim, STEP);
  }
  assert.deepEqual(landed, []);
});

test('Mandatory Fun sends in two staff, who are worth nothing, and never more than two at once', () => {
  const { sim, enemy } = duel('combo_meal', { gap: 6 });
  const staff = () => [...sim.floor.enemies.enemies.values()].filter(({ kind, alive }) => kind === 'side_order' && alive);
  windUp(sim, enemy, 'mandatory_fun');
  finish(sim, enemy, 1.5);
  assert.equal(staff().length, 2);
  assert.ok(staff().every(({ unpaid }) => unpaid));
  only(enemy, 'mandatory_fun');
  enemy.attackCooldown = 0;
  stepFor(sim, 2);
  assert.equal(staff().length, 2);
});

test('the conga line follows whoever it is after, each where the last one was, and ends with him', () => {
  const { sim, body, enemy } = duel('combo_meal', { gap: 6 });
  windUp(sim, enemy, 'conga_line');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  only(enemy);
  enemy.attackCooldown = 99;
  const [line] = sim.fields.hazards;
  assert.equal(line.bodies.length, 7);
  body.setPosition(-9, 9, 0);
  stepFor(sim, 3);
  const [lead, second] = line.bodies;
  const gap = Math.hypot(lead.x - second.x, lead.z - second.z);
  assert.ok(gap > 0.6 && gap < 1.2, `${gap}`);
  assert.ok(Math.hypot(lead.x - body.x, lead.z - body.z) < 5);
  sim.combat.hurt(enemy, { amount: 1e6, type: 'blunt', x: 0, z: 0 });
  stepFor(sim, STEP * 2);
  assert.equal(sim.fields.hazards.length, 0);
});

test('the sun deck beam sweeps round, and a roll goes under it', () => {
  const { sim, body, enemy, landed } = duel('combo_meal', { gap: 5 });
  windUp(sim, enemy, 'heat_lamp');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  assert.deepEqual(landed, [], 'it starts beside its foe');
  const from = enemy.facing;
  only(enemy);
  while (enemy.state === 'swing') {
    const toBody = Math.atan2(body.x - enemy.x, body.z - enemy.z);
    const off = Math.atan2(Math.sin(toBody - enemy.facing), Math.cos(toBody - enemy.facing)) * enemy.sweep.dir;
    if (off > 0 && off < 0.25 && body.action !== 'dodge') Object.assign(local(sim).intent, { dodgePressed: true, moveX: -enemy.sweep.dir, moveZ: 0 });
    stepFor(sim, STEP);
  }
  assert.ok(Math.abs(enemy.facing - from) > 2);
  assert.deepEqual(landed, []);
});
