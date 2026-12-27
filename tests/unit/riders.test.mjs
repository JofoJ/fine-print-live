// Riders: which monsters of a run have terms attached, and what each set of terms does.

import test from 'node:test';
import assert from 'node:assert/strict';

import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { RIDERS, RIDER_TUNING, ridersFrom } from '../../src/game/content/live/riders.js';
import { drawRiders, mayRide, ridersOf } from '../../src/game/riders.js';
import { changeSheet } from '../../src/game/contestants.js';
import { hashSim } from '../../src/game/stateHash.js';
import { createSim } from '../../src/game/sim.js';
import { hasStatus } from '../../src/game/statuses.js';
import { worthOf } from '../../src/game/roomPay.js';
import { floorSim, local, showFloors, stepFor } from './helpers.mjs';
import { STEP, duel } from './monsterHelpers.mjs';

const BUILT = showFloors();
const SEEDS = Array.from({ length: 40 }, (_, i) => `rider-${i}`);
/** The drawn rooms of each floor, which no run changes: built once. */
const drawn = new Map(BUILT.map((floor) => [floor, createSim({ seed: 'x', floor }).floor.dungeon.rooms]));
const roomsOf = (floor) => drawn.get(floor);
/** Kill it, without the moment the clock stops for. */
const kill = (sim, enemy) => {
  sim.combat.hurt(enemy, { amount: 1e6, type: 'blunt', source: local(sim).body, x: enemy.x + 1, z: enemy.z });
  sim.game.hitPause = 0;
};

function ridden(rider, { kind = 'intern', gap = 4, ...options } = {}) {
  const set = duel(kind, { gap, ...options });
  set.enemy.rider = rider;
  set.enemy.aggro = true;
  return set;
}

test('a run has riders, one or two on Floor 1 and more below, and never in its first fight', () => {
  for (const floor of BUILT) {
    const rooms = roomsOf(floor);
    const [least, most] = RIDER_TUNING.rooms[floor];
    for (const seed of SEEDS) {
      const found = ridersOf(seed, floor, rooms);
      assert.ok(found.size >= least && found.size <= most, `${seed} floor ${floor}: ${found.size}`);
      assert.equal(new Set([...found.values()].map(({ rider }) => rider)).size, found.size, 'each is a different one');
      for (const [roomId, { post, rider }] of found) {
        const room = rooms[roomId];
        assert.ok(mayRide(room.monsters[post], rider));
        assert.ok((RIDERS[rider].from ?? 1) <= floor, `${rider} waits for its floor`);
        assert.ok(room.role === 'combat' && !LIVE_MONSTERS[room.monsters[post]].boss);
        assert.ok(!(floor === 1 && roomId === 1));
      }
    }
  }
});

test('two runs differ in their riders, and one run always has the same', () => {
  const said = (seed) => JSON.stringify(BUILT.map((floor) => [...ridersOf(seed, floor, roomsOf(floor))]));
  assert.equal(said('a'), said('a'));
  assert.ok(new Set(SEEDS.map(said)).size > 30);
  for (const floor of BUILT) {
    const rooms = roomsOf(floor);
    const seen = new Set(Array.from({ length: 120 }, (_, i) => [...ridersOf(`turn-${i}`, floor, rooms).values()].map(({ rider }) => rider)).flat());
    assert.deepEqual([...seen].sort(), ridersFrom(floor).sort(), `every rider of floor ${floor} turns up`);
  }
});

test('the monsters of a floor have what was drawn, also after their room is reset', () => {
  const sim = createSim({ seed: 'rider-3', floor: 2 });
  const listed = () => [...sim.floor.enemies.enemies.values()].filter(({ rider }) => rider)
    .map(({ roomId, rider, kind, maxHp }) => `${roomId} ${rider} ${kind} ${maxHp}`).sort();
  const before = listed();
  assert.equal(before.length, ridersOf('rider-3', 2, sim.floor.dungeon.rooms).size);
  for (const { id } of sim.rooms.rooms) { sim.floor.enemies.removeRoom(id); sim.floor.enemies.populateRoom(id); }
  assert.deepEqual(listed(), before);
});

test('one with a rider has more Health and is worth more, and drops something for the belt', () => {
  const { sim, spawn } = duel('intern', { gap: 6 });
  const plain = spawn('chair', { x: 3, z: 0 });
  const with_ = spawn('chair', { x: -3, z: 0, rider: 'penalty' });
  assert.equal(with_.maxHp, Math.round(plain.maxHp * RIDER_TUNING.health));
  kill(sim, with_);
  const [least] = worthOf('chair').gold;
  const gold = sim.pickups.coins.filter(Boolean).reduce((sum, { value = 1 }) => sum + value, 0);
  assert.ok(gold >= least * RIDER_TUNING.gold, `${gold}`);
  assert.equal(sim.loot.eventCounts.itemsDropped >= 1, true);
});

test('an underwriter shields the others until it falls', () => {
  const { sim, enemy, spawn } = ridden('underwriter', { gap: 6 });
  const other = spawn('intern', { x: 2, z: 0 });
  stepFor(sim, 0.2);
  assert.ok(hasStatus(other, 'shielded') && !hasStatus(enemy, 'shielded'));
  kill(sim, enemy);
  assert.ok(!hasStatus(other, 'shielded'));
  stepFor(sim, 2);
  assert.ok(!hasStatus(other, 'shielded'));
});

test('one in duplicate gets up as two small ones worth nothing, which do not get up again', () => {
  const { sim, enemy } = ridden('duplicate', { gap: 6 });
  const { maxHp } = enemy;
  kill(sim, enemy);
  stepFor(sim, 0.1);
  const living = () => [...sim.floor.enemies.enemies.values()].filter(({ alive }) => alive);
  assert.equal(living().length, 2);
  for (const copy of living()) {
    assert.deepEqual([copy.kind, copy.size, copy.unpaid, copy.rider], ['intern', 'small', true, null]);
    assert.equal(copy.maxHp, Math.round(maxHp * RIDER_TUNING.copies.share));
    kill(sim, copy);
  }
  stepFor(sim, 0.1);
  assert.equal(living().length, 0);
});

test('a severance package warns, then goes off on whoever is near, friends and foes', () => {
  const { sim, body, enemy, spawn, landed } = ridden('severance', { gap: 1.6 });
  const near = spawn('shredder', { x: 1.2, z: -0.5 });
  near.attackCooldown = 99;
  const before = near.hp;
  kill(sim, enemy);
  assert.ok(RIDER_TUNING.blast.delay >= 0.4);
  stepFor(sim, RIDER_TUNING.blast.delay - 0.1);
  assert.deepEqual([landed.length, near.hp], [0, before]);
  near.attackCooldown = 99;
  stepFor(sim, 0.2);
  assert.equal(landed.length, 1);
  assert.ok(near.hp < before);
  assert.ok(body.hp < body.maxHp);

  const far = ridden('severance', { gap: 5 });
  kill(far.sim, far.enemy);
  stepFor(far.sim, 2);
  assert.equal(far.landed.length, 0);
});

test('a penalty rate hurries only once it is hurt, and warns as long as ever', () => {
  const { sim, enemy } = ridden('penalty', { gap: 9 });
  const pace = () => { const z = enemy.z; const x = enemy.x; stepFor(sim, 0.3); return Math.hypot(enemy.x - x, enemy.z - z); };
  enemy.attackCooldown = 99;
  const slow = pace();
  enemy.hp = enemy.maxHp * 0.4;
  assert.ok(pace() > slow * 1.2);
  let shortest = Infinity;
  for (const { windup } of LIVE_MONSTERS.intern.moves) shortest = Math.min(shortest, windup);
  enemy.attackCooldown = 0;
  while (enemy.state !== 'windup') stepFor(sim, STEP);
  let warned = 0;
  while (enemy.state === 'windup') { stepFor(sim, STEP); warned += STEP; }
  assert.ok(warned >= shortest - 0.02, `${warned}`);
});

test('a repossessor takes gold with each hit, and pays it back double', () => {
  const { sim, body, enemy } = ridden('repossessor', { gap: 5 });
  const me = local(sim);
  changeSheet(me.body.ctx, me, { ...me.sheet, gold: 200 });
  const hit = () => sim.combat.hurt(body, { amount: 3, type: 'blunt', source: enemy, x: enemy.x, z: enemy.z });
  hit();
  assert.equal(me.sheet.gold, 184);
  assert.equal(enemy.taken, 16);
  changeSheet(me.body.ctx, me, { ...me.sheet, gold: 0 });
  body.hurtInvuln = 0;
  hit();
  assert.equal(enemy.taken, 16, 'there was nothing left to take');
  kill(sim, enemy);
  const gold = sim.pickups.coins.filter(Boolean).reduce((sum, { value = 1 }) => sum + value, 0);
  assert.ok(gold >= 32);
});

test('an auto-renewal mends itself only while nobody hits it, and never past full', () => {
  const { sim, body, enemy } = ridden('renewal', { gap: 9 });
  enemy.attackCooldown = 99;
  const { wait, every, share } = RIDER_TUNING.renewal;
  sim.combat.hurt(enemy, { amount: enemy.maxHp * 0.5, type: 'blunt', source: body, x: body.x, z: body.z });
  sim.game.hitPause = 0;
  const low = enemy.hp;
  stepFor(sim, wait - 0.2);
  assert.equal(enemy.hp, low);
  stepFor(sim, 0.4);
  assert.equal(enemy.hp, low + Math.round(share * enemy.maxHp));
  sim.combat.hurt(enemy, { amount: 1, type: 'blunt', source: body, x: body.x, z: body.z });
  sim.game.hitPause = 0;
  const again = enemy.hp;
  stepFor(sim, every + 0.5);
  assert.equal(enemy.hp, again, 'a hit starts the wait again');
  body.setPosition(body.x, body.z);
  for (let i = 0; i < 30 && enemy.hp < enemy.maxHp; i += 1) { enemy.attackCooldown = 99; stepFor(sim, 1); }
  assert.equal(enemy.hp, enemy.maxHp);
});

test('a life insurance pays out half their Health to the others as it falls, and to nobody outside', () => {
  const { sim, enemy, spawn } = ridden('insurance', { gap: 6 });
  const hurt = spawn('intern', { x: 2, z: 0 });
  const well = spawn('intern', { x: -2, z: 0 });
  hurt.hp = 1;
  kill(sim, enemy);
  assert.equal(hurt.hp, 1 + Math.round(hurt.maxHp * RIDER_TUNING.insurance.share));
  assert.equal(well.hp, well.maxHp);
});

test('one that is about the others is never on a monster by itself, and a debt draws only what its floor has', () => {
  const rng = { shuffle: (list) => list };
  for (const floor of [1, 2, 3, 6]) {
    const alone = drawRiders(rng, [{ kind: 'intern' }], 9, floor);
    assert.ok(!['underwriter', 'insurance'].includes(alone[0].rider));
    const drawn = drawRiders(rng, Array.from({ length: 9 }, () => ({ kind: 'intern' })), 9, floor).map(({ rider }) => rider);
    assert.deepEqual(drawn, ridersFrom(floor));
  }
});

test('riders are in the hash, and two sims with them stay one', () => {
  const run = () => {
    const sim = createSim({ seed: 'rider-3', floor: 3, ai: 'person', contestant: { name: 'B', race: 'human', look: { body: 0, color: 0 }, level: 14, gear: ['spear_shortened'] } });
    sim.game.mode = 'attract';
    const hashes = [];
    for (let i = 0; i < 60 * 40; i += 1) { sim.game.step(); if (i % 300 === 0) hashes.push(hashSim(sim)); }
    return { sim, hashes };
  };
  const [a, b] = [run(), run()];
  assert.deepEqual(a.hashes, b.hashes);
  const enemy = [...a.sim.floor.enemies.enemies.values()].find(({ rider, alive }) => rider && alive);
  const was = hashSim(a.sim);
  enemy.taken += 1;
  assert.notEqual(hashSim(a.sim), was);
});

test('every rider is named within 22 letters and explained in a few words', () => {
  for (const { name, terms, does } of Object.values(RIDERS)) {
    assert.ok(name.length <= 22 && terms.length <= 24 && does.length <= 90, `${name}: ${terms} ${does}`);
  }
});

test('settling with a rider mends everybody in the room a little', () => {
  const sim = floorSim({ map: 'office', floor: 1, seed: 'a', contestants: [null, null] });
  const { id: roomId } = sim.floor.dungeon.rooms.find(({ role }) => role === 'combat');
  const { cx, cz } = sim.floor.dungeon.rooms[roomId];
  const [a, b] = sim.game.contestants.map(({ body }) => body);
  a.setPosition(cx, cz);
  Object.assign(a, { hp: 10 });
  Object.assign(b, { hp: 10 });
  const enemy = sim.floor.enemies.spawnEnemy('intern', { x: cx + 5, z: cz, roomId, rider: 'penalty' });
  kill(sim, sim.floor.enemies.enemies.get(enemy.id));
  assert.equal(a.hp, 10 + Math.round(a.maxHp * RIDER_TUNING.mends));
  assert.equal(b.hp, 10, 'one outside is not');
});
