// The Receiver takes possession of the room it is in, a lot at a time: which lot, who minds it, what it costs
// to stand on, how it is taken back, and that it never has more than half.

import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSheet } from '../../src/game/contestants.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { HALF, heldShare, lotsOf } from '../../src/game/possession.js';
import { inRect } from '../../src/game/shapes.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { enterRoom, joinAt, local, stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, windUp } from './monsterHelpers.mjs';

const { possesses } = LIVE_MONSTERS.the_receiver;
const CLAIM = 'possession_is_taken';
const middleOf = ({ x, z, width, depth }) => ({ x: x + width / 2, z: z + depth / 2 });
const heldBy = ({ lots }) => (lots ?? []).filter(({ held }) => held);
const mindersOf = (sim) => [...sim.floor.enemies.enemies.values()].filter(({ alive, post }) => alive && post);
const beat = (sim, enemy, body) => sim.combat.hurt(enemy, { amount: 1e7, type: 'toxic', source: body, x: body.x, z: body.z, bypassGuard: true });

/** The Receiver in the middle of an open room, having just taken the lot that Ana was on. She has stepped off it. */
function taken({ gap = 6, stay = false } = {}) {
  const { sim, body, enemy, landed } = duel('the_receiver', { gap });
  windUp(sim, enemy, CLAIM);
  if (!stay) body.setPosition(0, -7, 0);
  finish(sim, enemy, 2.2);
  only(enemy);
  return { sim, body, enemy, landed };
}

test('a room is six lots, which are all of its floor between them, and each has a spot to stand on', () => {
  const { sim, body, enemy } = duel('the_receiver', { gap: 6 });
  const lots = lotsOf(body.ctx, enemy);
  assert.equal(lots.length, 6);
  assert.ok(Math.abs(lots.reduce((sum, { share }) => sum + share, 0) - 1) < 1e-9);
  for (const lot of lots) assert.ok(inRect(lot, lot.post) && sim.collision.isFree(lot.post.x, lot.post.z, 0.38));
});

test('it takes the lot its foe is on, which is shown for over a second and hits whoever has not left it', () => {
  const { sim, body, enemy, landed } = duel('the_receiver', { gap: 6 });
  const events = [];
  sim.game.events.on('lotTaken', (event) => events.push(event));
  windUp(sim, enemy, CLAIM);
  assert.ok(inRect(enemy.lots[enemy.fit], body));
  let warned = 0;
  while (enemy.state === 'windup') {
    stepFor(sim, STEP);
    warned += STEP;
  }
  assert.ok(warned > 1);
  assert.equal(landed.length, 1);
  assert.deepEqual([heldBy(enemy).length, events.length], [1, 1]);
});

test('somebody comes to mind it, who waits until it is stepped on, and stays on it', () => {
  const { sim, body, enemy } = taken();
  const [minder] = mindersOf(sim);
  const [lot] = heldBy(enemy);
  assert.equal(minder.kind, possesses.minder);
  assert.ok(minder.unpaid && minder.waiting && inRect(lot, minder));
  stepFor(sim, 3);
  assert.ok(minder.waiting && inRect(lot, minder));
  body.setPosition(middleOf(lot).x + 1.5, middleOf(lot).z, 0);
  stepFor(sim, 0.2);
  assert.equal(minder.waiting, false);
});

test('whoever stands on it is billed a little a second, nobody else is, and the gold comes back when it is beaten', () => {
  const { sim, body, enemy } = taken();
  const me = local(sim);
  changeSheet(body.ctx, me, { ...me.sheet, gold: 500 });
  const full = body.maxHp; // A change of sheet has worked it out again.
  body.hp = full;
  only(mindersOf(sim)[0]);
  stepFor(sim, 2);
  assert.deepEqual([body.hp, me.sheet.gold], [full, 500]);
  const spot = heldBy(enemy)[0].post;
  body.setPosition(spot.x + 2, spot.z, 0);
  stepFor(sim, 3);
  assert.equal(full - body.hp, 3 * Math.max(1, Math.round(full * possesses.share)));
  assert.deepEqual([me.sheet.gold, enemy.taken], [500 - 3 * possesses.gold, 3 * possesses.gold]);
  body.hp = 1;
  stepFor(sim, 3);
  assert.equal(body.hp, 1, 'it never takes the last of it');
});

test('with two contestants, only the one who stands on it pays', () => {
  const { sim, body, enemy } = taken();
  const spot = heldBy(enemy)[0].post;
  const ben = joinAt(sim, 'c2', spot.x + 2, spot.z).body;
  Object.assign(ben, { maxHp: 1000, hp: 1000 });
  Object.assign(body, { maxHp: 1000, hp: 1000 });
  only(mindersOf(sim)[0]);
  stepFor(sim, 2);
  assert.ok(ben.hp < 1000);
  assert.equal(body.hp, 1000);
});

test('it is anybody\'s again once whoever minds it is beaten', () => {
  const { sim, body, enemy } = taken();
  const back = [];
  sim.game.events.on('lotRetaken', ({ held }) => back.push(held));
  beat(sim, mindersOf(sim)[0], body);
  stepFor(sim, 0.4);
  assert.deepEqual([heldBy(enemy).length, back], [0, [0]]);
});

test('it holds more as it is beaten down, and never more than half the floor', () => {
  const { sim, body, enemy } = duel('the_receiver', { gap: 6 });
  const most = [];
  for (const share of [1, 0.6, 0.4]) {
    enemy.hp = Math.round(enemy.maxHp * share);
    for (let i = 0; i < 5; i += 1) {
      only(enemy, CLAIM);
      Object.assign(enemy, { enraged: true, queued: null, attackCooldown: 0, claimIn: 0 });
      stepFor(sim, 3.5);
      body.setPosition([0, 8, -8][i % 3], [6, -6][i % 2], 0);
      assert.ok(heldShare(enemy.lots) <= HALF + 1e-9);
    }
    most.push(heldBy(enemy).length);
  }
  assert.deepEqual(most, possesses.most);
  assert.equal(mindersOf(sim).length, 3);
});

test('it takes another in its own time once one is taken back, and no sooner', () => {
  const { sim, body, enemy } = taken();
  beat(sim, mindersOf(sim)[0], body);
  Object.assign(body, { maxHp: 1e6, hp: 1e6 });
  stepFor(sim, possesses.every - 1);
  assert.equal(heldBy(enemy).length, 0);
  stepFor(sim, 7);
  assert.equal(heldBy(enemy).length, 1);
});

test('when it is beaten, whoever minded a lot for it goes home, and the room can be cleared', () => {
  const { sim, body, enemy } = taken();
  beat(sim, enemy, body);
  stepFor(sim, 0.5);
  assert.deepEqual(mindersOf(sim), []);
});

/** The Receiver in the last room of a real floor, in place of whoever is there. */
function inRoomOf(floor) {
  const sim = createSim({ seed: 'lots', floor });
  sim.game.hasKey = true;
  const { exitRoomId } = sim.floor.dungeon;
  const { enemies } = sim.floor;
  const [was] = [...enemies.enemies.values()].filter(({ roomId }) => roomId === exitRoomId);
  const { x, z } = was;
  enemies.removeRoom(exitRoomId);
  const enemy = enemies.enemies.get(enemies.spawnEnemy('the_receiver', { x, z, roomId: exitRoomId }).id);
  enemy.held = true;
  enterRoom(sim, exitRoomId);
  const { body } = local(sim);
  Object.assign(body, { maxHp: 1e6, hp: 1e6 });
  return { sim, enemy, body, room: sim.floor.dungeon.rooms[exitRoomId] };
}

for (const floor of [9, 11]) {
  test(`in the last room of Floor ${floor} its lots are the room's, and it has never more than half`, () => {
    const { sim, enemy, room } = inRoomOf(floor);
    enemy.hp = Math.round(enemy.maxHp * 0.44);
    let held = 0;
    for (let i = 0; i < 80; i += 1) {
      stepFor(sim, 1);
      held = Math.max(held, heldBy(enemy).length);
      assert.ok(heldShare(enemy.lots) <= HALF + 1e-9);
    }
    assert.ok(held >= 2, `it held ${held}`);
    const whole = enemy.lots.reduce((sum, { width, depth }) => sum + width * depth, 0);
    assert.ok(Math.abs(whole - room.width * room.depth) < 1e-6);
  });
}

test('the same seed gives the same fight, lots and all', () => {
  const run = () => {
    const { sim } = inRoomOf(9);
    stepFor(sim, 25);
    return hashSim(sim);
  };
  assert.equal(run(), run());
});
