// Floor 7, The Blocks: each move warns, hits who stands in it and nobody else, and each monster's own trait.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { local, stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, strike, windUp } from './monsterHelpers.mjs';

const MOVES = {
  aftermarket: { spare_arm: [1.7, { z: 5 }], over_spec: [3, { x: 4 }] },
  tinkerer: { hot_solder: [5, { x: 3 }] },
  extended_warranty: { covered_parts: [1.8, { z: 6 }], existing_damage: [5, { x: 4 }], small_parts: [5, { x: 6 }] },
  vendetta: { selection_c4: [5, { x: 7 }], tipping_point: [2, { x: 4 }] },
  expired_meter: { time_is_up: [4, { z: 1 }], wheel_clamp: [6, { x: 4 }] },
  keep_the_change: { heavy_rinse: [4, { x: 6 }], loose_change: [5, { x: 7 }] },
  backup_singer: { ooh: [5, { x: 3 }], aah: [5, { x: 4 }] },
  feedback: { the_squeal: [4, { x: 6 }], again_louder: [5, { x: 5 }] },
  opening_act: { warm_up: [4, { z: 12 }], mic_drop: [5, { x: 5 }] },
  stringer: { red_eye: [3, { x: 6 }], exclusive: [4, { x: 4 }] },
  factory_reset: { recall_notice: [6, { x: 10 }], both_left_arms: [2.4, { z: 8 }], assembly_line: [6, { x: 1.8 }], drop_test: [6, { x: 6 }] },
  out_of_order: { insert_coin: [6, { x: 9 }], the_claw: [6, { x: 4 }], tilt: [2.2, { z: 7 }], attract_mode: [4, { z: 12 }] },
  headliner: { first_number: [4, { z: 12 }], high_note: [6, { x: 4 }], crowd_work: [6, { x: 9 }], off_the_stage: [2, { z: 7 }], the_encore: [6, { x: 10 }] },
  kingpin: {
    opening_offer: [6, { x: 9 }], the_cane: [2.4, { z: 7 }], shake_on_it: [6, { x: 4 }], firm_grip: [2.2, { z: 7 }], going_down: [6, { x: 6 }], floor_below: [4, { z: 12 }], protection_money: [6, { x: 9 }],
  },
};
/** What falls on a grid, runs round, sweeps with room to stand in, helps, follows another or sends somebody in is tested by itself, or in monsters.test. */
const APART = [
  'field_repair', 'spin_cycle', 'one_more_song', 'and_the_right', 'restore_defaults', 'high_score', 'the_backing', 'follow_spot', 'searchlights', 'city_planning', 'friends_in_low_places',
];

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      assert.ok(strike(kind, moveId, { gap, seconds: 4 }).length > 0);
      assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: 1.6 }), []);
    });
  }
}

test('every move of the floor is tested here or told apart', () => {
  const all = Object.values(LIVE_MONSTERS).filter(({ floor }) => floor === 7).flatMap(({ moves }) => moves.map(({ id }) => id));
  const tested = Object.values(MOVES).flatMap((moves) => Object.keys(moves));
  assert.deepEqual([...all].sort(), [...tested, ...APART].sort());
});

test('its levels follow on from the floor above, and every name fits', () => {
  const floorOf = (number) => Object.values(LIVE_MONSTERS).filter(({ floor }) => floor === number);
  const least = (kinds) => Math.min(...kinds.map(({ level }) => level));
  const most = (kinds) => Math.max(...kinds.map(({ level }) => level));
  const ordinary = (number) => floorOf(number).filter(({ boss }) => !boss);
  assert.ok(least(ordinary(7)) >= most(ordinary(6)));
  assert.ok(most(floorOf(7)) > most(floorOf(6)));
  for (const { name } of floorOf(7)) assert.ok(name.length <= 26, name);
  assert.equal(floorOf(7).filter(({ boss }) => boss).length, 4);
});

const hit = (sim, enemy, body, amount, type) => sim.combat.hurt(enemy, { amount, type, x: body.x, z: body.z, source: body, bypassGuard: true });
const heard = (sim, name) => {
  const list = [];
  sim.game.events.on(name, (event) => list.push(event));
  return list;
};

for (const [kind, moveId, type, other] of [['aftermarket', 'over_spec', 'shock', 'sharp'], ['vendetta', 'tipping_point', 'blunt', 'shock'], ['factory_reset', 'assembly_line', 'shock', 'sharp']]) {
  test(`${kind} is knocked over by a ${type} hit as it gets over ${moveId}, and by no other`, () => {
    for (const [with_, falls] of [[type, true], [other, false]]) {
      const { sim, body, enemy } = duel(kind, { gap: 2.6 });
      windUp(sim, enemy, moveId);
      while (enemy.state !== 'recover') stepFor(sim, STEP);
      hit(sim, enemy, body, 5, with_);
      assert.equal(Boolean(enemy.statuses.stunned), falls, with_);
    }
  });
}

test('the Tinkerer mends the worst off of its own, and a Shock hit keeps it from it', () => {
  for (const shocked of [false, true]) {
    const { sim, body, enemy, spawn } = duel('tinkerer', { gap: 8 });
    const hurt = spawn('aftermarket', { x: 3, z: 0 });
    only(hurt);
    hurt.hp = Math.round(hurt.maxHp * 0.3);
    const before = hurt.hp;
    windUp(sim, enemy, 'field_repair');
    if (shocked) hit(sim, enemy, body, 1, 'shock');
    finish(sim, enemy, 2);
    assert.equal(hurt.hp > before, !shocked);
  }
});

test('a Sharp hit cuts Feedback off, and it says nothing for a while', () => {
  const { sim, body, enemy } = duel('feedback', { gap: 4 });
  windUp(sim, enemy, 'the_squeal');
  hit(sim, enemy, body, 1, 'sharp');
  assert.notEqual(enemy.state, 'windup');
  enemy.attackCooldown = 0;
  enemy.cooldowns.the_squeal = 0;
  stepFor(sim, 2);
  assert.notEqual(enemy.state, 'windup');
});

test('Backup Singers come in one after another', () => {
  const { sim, enemy, spawn } = duel('backup_singer', { gap: 6 });
  const other = spawn('backup_singer', { x: 2, z: 0 });
  only(other);
  other.attackCooldown = 99;
  windUp(sim, enemy, 'ooh');
  assert.equal(other.queued?.move, 'ooh');
});

test('the Expired Meter stays where it is planted', () => {
  const { sim, enemy } = duel('expired_meter', { gap: 9 });
  stepFor(sim, 4);
  assert.ok(Math.hypot(enemy.x, enemy.z) < 0.3);
});

test('an Extended Warranty covers one death', () => {
  const { sim, body, enemy } = duel('extended_warranty', { gap: 6 });
  only(enemy);
  hit(sim, enemy, body, 1e6, 'sharp');
  assert.deepEqual([enemy.alive, enemy.state], [true, 'down']);
  stepFor(sim, LIVE_MONSTERS.extended_warranty.rises.seconds + 0.2);
  assert.equal(enemy.hp, Math.round(enemy.maxHp * LIVE_MONSTERS.extended_warranty.rises.share));
  hit(sim, enemy, body, 1e6, 'sharp');
  assert.equal(enemy.alive, false);
});

for (const [kind, moveId] of [['opening_act', 'one_more_song'], ['headliner', 'the_backing'], ['kingpin', 'friends_in_low_places']]) {
  test(`${kind}: ${moveId} sends somebody in who is worth nothing`, () => {
    const { sim, enemy } = duel(kind, { gap: 8 });
    windUp(sim, enemy, moveId);
    finish(sim, enemy, 3);
    const sent = [...sim.floor.enemies.enemies.values()].filter((other) => other !== enemy);
    assert.ok(sent.length > 0 && sent.every(({ unpaid }) => unpaid));
  });
}

test('Factory Reset gets a good part of his Health back, unless he is hurt enough to let go', () => {
  for (const hurt of [false, true]) {
    const { sim, body, enemy } = duel('factory_reset', { gap: 6 });
    enemy.hp = Math.round(enemy.maxHp * 0.4);
    const before = enemy.hp;
    windUp(sim, enemy, 'restore_defaults');
    if (hurt) hit(sim, enemy, body, enemy.maxHp * 0.05, 'sharp');
    finish(sim, enemy, 6);
    const gained = (enemy.hp - before) / enemy.maxHp;
    if (hurt) assert.ok(gained < 0, `${gained}`);
    else assert.ok(gained > 0.06 && gained < 0.2, `${gained}`);
  }
});

test('Protection Money takes a share of the gold somebody carries, heals him, and is paid back', () => {
  const run = (gold) => {
    const { sim, body, enemy } = duel('kingpin', { gap: 6 });
    local(sim).sheet.gold = gold;
    enemy.hp = Math.round(enemy.maxHp * 0.4);
    const before = enemy.hp;
    const taken = heard(sim, 'repossessed');
    windUp(sim, enemy, 'protection_money');
    finish(sim, enemy, 3);
    return { sim, body, enemy, taken, gained: enemy.hp - before };
  };
  const rich = run(1000);
  assert.ok(rich.taken.length > 0);
  assert.equal(rich.taken[0].amount, 150);
  assert.equal(local(rich.sim).sheet.gold + rich.enemy.taken, 1000);
  assert.equal(rich.gained, rich.taken.length * Math.round(rich.enemy.maxHp * 0.03));
  const poor = run(0);
  assert.deepEqual(poor.taken, []);
  assert.equal(poor.gained, 0, 'there is nothing in it for him');
});

test('the Kingpin opens with an offer, and at half Health asks for Protection Money', () => {
  const { sim, body, enemy, spawn } = duel('kingpin', { gap: 6, hp: 1e6 });
  assert.equal(spawn('kingpin', { x: 6, z: 0 }).queued.move, 'opening_offer');
  hit(sim, enemy, body, enemy.maxHp * 0.55, 'sharp');
  let seen = false;
  for (let i = 0; i < 60 * 12 && !seen; i += 1) { sim.game.step(); seen = enemy.move === 'protection_money'; }
  assert.ok(seen);
  assert.equal(enemy.phase, 2);
});
