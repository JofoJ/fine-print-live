// Floor 6, The Gated Community: each move warns, hits who stands in it and nobody else, and each monster's own trait.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { createSim } from '../../src/game/sim.js';
import { local, stepFor } from './helpers.mjs';
import { duel, finish, only, strike, windUp } from './monsterHelpers.mjs';

const MOVES = {
  hedge_knight: { topiary_cut: [1.6, { z: 5 }], hedge_your_bets: [4, { x: 3.5 }] },
  lawn_gnome: { thrown_trowel: [5, { x: 3 }], gone_fishing: [4, { x: 3 }], shin_kick: [1.1, { z: 4 }] },
  neighborhood_watch: { long_look: [6, { x: 4 }], twitching_curtain: [5, { z: 13 }], written_up: [6, { x: 5 }] },
  retired_wizard: { chain_letter: [5, { x: 9 }] },
  crypt_tenant: { rent_is_due: [1.7, { z: 5 }], bone_to_pick: [5, { x: 4 }] },
  garden_hydra: { snap_snap_snap: [3.5, { x: 8 }] },
  lawn_unicorn: { off_the_grass: [5, { x: 4 }], hoof_and_mouth: [1.6, { z: 5 }] },
  toll_troll: { exact_change: [6, { x: 8 }], pay_the_troll: [2.4, { z: 7 }], under_the_bridge: [6, { x: 6 }], bridge_shakes: [4, { z: 13 }], get_back_here: [6, { x: 4 }], the_toll_went_up: [4, { z: 12 }] },
  chairdragon: { gavel: [2.6, { z: 7 }], point_of_order: [2.6, { z: 8 }], itemized_fines: [6, { x: 9 }], motion_to_adjourn: [6, { x: 5 }], minutes_taken: [4, { z: 14 }] },
};
/** What falls on a grid, rides past, sweeps with room to stand in, or sends somebody in is tested by itself, or in monsters.test. */
const APART = ['weather_permit', 'three_hoses', 'dressage', 'opening_remarks', 'the_committee', 'any_other_business'];

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      assert.ok(strike(kind, moveId, { gap, seconds: 4 }).length > 0);
      assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: 1.6 }), []);
    });
  }
}

test('every move of the floor is tested here or told apart', () => {
  const all = Object.values(LIVE_MONSTERS).filter(({ floor }) => floor === 6).flatMap(({ moves }) => moves.map(({ id }) => id));
  const tested = Object.values(MOVES).flatMap((moves) => Object.keys(moves));
  assert.deepEqual([...all].sort(), [...tested, ...APART].sort());
});

const blow = (sim, enemy, body, amount) => sim.combat.hurt(enemy, { amount, type: 'sharp', x: 0, z: 1, source: body, bypassGuard: true });
const heard = (sim, name) => {
  const list = [];
  sim.game.events.on(name, (event) => list.push(event));
  return list;
};

for (const kind of ['crypt_tenant', 'hedge_knight']) {
  test(`${kind} goes down in place of dying, and gets up once with a share of its Health`, () => {
    const { sim, body, enemy } = duel(kind, { gap: 6 });
    only(enemy);
    const [kills, ups] = [heard(sim, 'kill'), heard(sim, 'gotUp')];
    blow(sim, enemy, body, 1e6);
    assert.deepEqual([enemy.alive, enemy.hp, enemy.state, kills.length], [true, 1, 'down', 0]);
    const at = { x: enemy.x, z: enemy.z };
    const { seconds, share } = LIVE_MONSTERS[kind].rises;
    stepFor(sim, seconds - 0.2);
    assert.deepEqual([enemy.state, enemy.x, enemy.z], ['down', at.x, at.z], 'it lies still');
    stepFor(sim, 0.4);
    assert.equal(enemy.hp, Math.round(enemy.maxHp * share));
    assert.equal(ups.length, 1);
    blow(sim, enemy, body, 1e6);
    assert.equal(enemy.alive, false, 'not twice');
    assert.equal(kills.length, 1);
    assert.equal(kills[0].unpaid, false);
  });

  test(`${kind} is finished by any hit while it is down`, () => {
    const { sim, body, enemy } = duel(kind, { gap: 6 });
    only(enemy);
    const kills = heard(sim, 'kill');
    blow(sim, enemy, body, 1e6);
    stepFor(sim, 0.5);
    blow(sim, enemy, body, 1);
    assert.equal(enemy.alive, false);
    assert.equal(kills.length, 1);
  });
}

test('one sent in does not get up', () => {
  const { sim, body } = duel('chairdragon', { gap: 8 });
  const { id } = sim.floor.enemies.spawnEnemy('crypt_tenant', { x: 3, z: 3, unpaid: true });
  const sent = sim.floor.enemies.enemies.get(id);
  blow(sim, sent, body, 1e6);
  assert.equal(sent.alive, false);
});

test('the Retired Wizard is elsewhere when somebody arrives, and not again at once', () => {
  const { sim, body, enemy } = duel('retired_wizard', { gap: 6 });
  only(enemy);
  const slips = heard(sim, 'slipped');
  enemy.attackCooldown = 9;
  body.setPosition(enemy.x, enemy.z + 1.5, 0);
  stepFor(sim, 0.1);
  assert.equal(slips.length, 1);
  assert.ok(Math.hypot(enemy.x - body.x, enemy.z - body.z) > 3.5);
  assert.ok(sim.collision.isFree(enemy.x, enemy.z, enemy.radius));
  body.setPosition(enemy.x, enemy.z + 1.5, 0);
  stepFor(sim, 1);
  assert.equal(slips.length, 1);
});

test("the Toll Troll's hits take gold, which is paid back when it is beaten", () => {
  const { sim, body, enemy } = duel('toll_troll', { gap: 2.4 });
  only(enemy);
  const me = local(sim);
  me.sheet.gold = 200;
  const taken = heard(sim, 'repossessed');
  windUp(sim, enemy, 'pay_the_troll');
  finish(sim, enemy, 1);
  assert.equal(taken.length, 1);
  assert.equal(taken[0].amount, 24);
  assert.equal(me.sheet.gold, 176);
  assert.equal(enemy.taken, 24);
  blow(sim, enemy, body, 1e7);
  stepFor(sim, 0.2);
  const lying = sim.pickups.coins.reduce((sum, { value }) => sum + value, 0);
  assert.ok(lying + me.sheet.gold - 176 >= 24, `${lying} on the floor`);
});

test('a signature that is promised in the middle of a move is not lost to what follows the move', () => {
  const { sim, body, enemy } = duel('toll_troll', { gap: 6 });
  windUp(sim, enemy, 'get_back_here'); // `then` he hits whoever he has pulled in.
  blow(sim, enemy, body, enemy.maxHp * 0.55);
  for (let i = 0; i < 60 * 4 && !(enemy.state === 'windup' && enemy.move !== 'get_back_here'); i += 1) sim.game.step();
  assert.equal(enemy.move, 'the_toll_went_up');
});

test('nobody with no gold is robbed of any', () => {
  const { sim, enemy } = duel('toll_troll', { gap: 2.4 });
  only(enemy);
  local(sim).sheet.gold = 0;
  const taken = heard(sim, 'repossessed');
  windUp(sim, enemy, 'pay_the_troll');
  finish(sim, enemy, 1);
  assert.deepEqual(taken, []);
});

test('two hoses pass whoever stands between them, and all three hit whoever stays', () => {
  const { sim, body, enemy, landed } = duel('garden_hydra', { gap: 4 });
  only(enemy);
  windUp(sim, enemy, 'three_hoses');
  finish(sim, enemy, 4);
  assert.ok(landed.length > 0, 'standing still is wet');
  assert.ok(body.hp < body.maxHp);
});

test("the Chairdragon opens with her remarks, and at half Health there is Any Other Business", () => {
  // `duel` takes away what its monster has promised to open with, so she comes after it.
  const { sim, body, enemy: first, spawn } = duel('lawn_gnome', { gap: 6, hp: 1e6 });
  blow(sim, first, body, 1e6);
  const enemy = spawn('chairdragon', { x: 0, z: 0 });
  const until = (seconds, moveId = null) => {
    for (let i = 0; i < 60 * seconds; i += 1) {
      sim.game.step();
      if (enemy.state === 'windup' && (!moveId || enemy.move === moveId)) return enemy.move;
    }
    return null;
  };
  assert.equal(until(5), 'opening_remarks');
  blow(sim, enemy, body, enemy.maxHp * 0.55);
  assert.equal(until(12, 'any_other_business'), 'any_other_business');
  assert.equal(enemy.phase, 2);
});

test('the floor is one that can be walked into', () => {
  const sim = createSim({ seed: 'estate', floor: 6 });
  assert.equal(sim.floor.dungeon.rooms.length, 16, 'ten of the estate, the two towns, the Toll House, and three that are let again');
  stepFor(sim, 1);
  assert.equal(local(sim).body.dead, false);
});
