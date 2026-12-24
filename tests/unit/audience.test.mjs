import test from 'node:test';
import assert from 'node:assert/strict';
import {
  charmFactor, createAudience, restingViewers, stageOf,
} from '../../src/game/audience.js';
import { createSim } from '../../src/game/sim.js';
import {
  enterRoom, floorSim, joinAt, killMonsters, local, monstersIn, practiceSim, dummyAt, stepFor,
} from './helpers.mjs';

const near = (actual, expected, slack, note) => assert.ok(
  Math.abs(actual - expected) <= slack,
  `${note ?? 'value'}: ${actual} is not within ${slack} of ${expected}`,
);
const officeSim = (seed = 'audience') => createSim({ seed, map: 'office' });
const roomNamed = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name).id;
/** Nothing can hurt the contestant, so nothing happens that a test did not do. */
const untouchable = (sim) => { local(sim).body.hurtInvuln = 1e6; };
const listen = (sim, type) => {
  const heard = [];
  sim.game.events.on(type, (payload) => heard.push(payload));
  return heard;
};
const strike = (sim, target, amount, options = {}) => sim.combat.hurt(target, {
  amount, type: 'blunt', source: local(sim).body, x: target.x, z: target.z, bypassGuard: true, flat: true, ...options,
});
/** In the room with three interns, with viewers and Charm set so sums are easy, and no kind of monster new. */
function inRoom({ viewers = 1000, charm = 5 } = {}) {
  const sim = officeSim();
  const id = roomNamed(sim, 'Cubicle Farm, Row A');
  enterRoom(sim, id);
  untouchable(sim);
  const me = local(sim);
  me.body.stats.charm = charm;
  Object.assign(me.audience, { viewers, kinds: monstersIn(sim, id).map(({ kind }) => kind) });
  return { sim, roomId: id, me, audience: me.audience };
}

// ---- What combat tells ------------------------------------------------------

test('a hit stopped by a dodge is told of once a dodge', () => {
  const sim = practiceSim();
  const { body } = local(sim);
  const evaded = listen(sim, 'evaded');
  const hit = () => sim.combat.hurt(body, { amount: 5, type: 'blunt', x: 1, z: 0 });
  local(sim).intent.dodgePressed = true;
  sim.game.step();
  stepFor(sim, 0.1);
  assert.ok(body.isInvulnerable());
  assert.equal(hit(), null);
  assert.equal(hit(), null);
  assert.deepEqual(evaded.map(({ id }) => id), ['c1']);
});

test('the moment of safety after being hurt is not a dodge', () => {
  const sim = practiceSim();
  const { body } = local(sim);
  const evaded = listen(sim, 'evaded');
  sim.combat.hurt(body, { amount: 5, type: 'blunt', x: 1, z: 0 });
  assert.ok(body.isInvulnerable());
  sim.combat.hurt(body, { amount: 5, type: 'blunt', x: 1, z: 0 });
  assert.equal(evaded.length, 0);
});

test('an overkill is a hit of twice the Health that was left, and never a status', () => {
  for (const [hp, amount, dot, expected] of [[10, 19, false, false], [10, 20, false, true], [10, 20, true, false]]) {
    const sim = practiceSim();
    const kills = listen(sim, 'kill');
    strike(sim, dummyAt(sim, 2, 0, hp), amount, { dot });
    assert.equal(kills[0].overkill, expected, `${amount} against ${hp}, dot ${dot}`);
  }
});

// ---- How many are watching --------------------------------------------------

test('the resting crowd grows with the root of the following', () => {
  assert.equal(restingViewers(0), 200);
  assert.equal(restingViewers(10_000), 700);
});

test('what is in front of the camera', () => {
  const room = { monsters: 0, rank: null, miniBoss: false, boss: false, health: 1, idle: 0 };
  assert.equal(stageOf(null), 0);
  assert.equal(stageOf(room), 0.5);
  assert.equal(stageOf({ ...room, monsters: 4 }), 1.5);
  assert.equal(stageOf({ ...room, monsters: 30 }), 2.5, 'eight at most');
  assert.equal(stageOf({ ...room, rank: 2 }), 2.5);
  assert.equal(stageOf({ ...room, miniBoss: true }), 3.5);
  assert.equal(stageOf({ ...room, boss: true }), 6.5);
  assert.equal(stageOf({ ...room, health: 0.29 }), 2);
  assert.equal(stageOf({ ...room, health: 0.3 }), 0.5);
  assert.equal(stageOf({ ...room, boss: true, idle: 8.1 }), 3.25, 'bored');
});

test('a new contestant has the resting crowd and no following', () => {
  const { audience } = local(floorSim());
  assert.deepEqual(audience, createAudience());
  assert.equal(audience.viewers, 200);
  assert.equal(audience.subscribers, 0);
});

test('viewers climb fast in a live room and drift off after it', () => {
  const sim = officeSim();
  const id = roomNamed(sim, 'Cubicle Farm, Row B');
  enterRoom(sim, id);
  untouchable(sim);
  const { audience } = local(sim);
  stepFor(sim, 6);
  near(audience.viewers, 200 * (1.5 + 0.25 * 4), 15, 'four monsters');
  const high = audience.viewers;
  killMonsters(sim, id);
  stepFor(sim, 0.1);
  assert.equal(sim.rooms.byId(id).state, 'cleared');
  stepFor(sim, 3);
  assert.ok(audience.viewers < high && audience.viewers > 250, 'slowly');
  stepFor(sim, 40);
  near(audience.viewers, 200, 2, 'back to resting');
  assert.ok(audience.peak >= high);
});

test('the mini-boss draws more than a room, and the boss more again', () => {
  const crowd = (name) => {
    const sim = officeSim();
    enterRoom(sim, roomNamed(sim, name));
    untouchable(sim);
    stepFor(sim, 6);
    return local(sim).audience.viewers;
  };
  const [room, mini, boss] = ['Cubicle Farm, Row A', 'The Performance Review', 'The Corner Office'].map(crowd);
  assert.ok(mini > room * 1.5, `${mini} against ${room}`);
  assert.ok(boss > mini * 1.4, `${boss} against ${mini}`);
});

test('damage excites them, less at a higher level, and it wears off', () => {
  const { sim, roomId, audience, me } = inRoom();
  const [monster] = monstersIn(sim, roomId);
  Object.assign(monster, { hp: 900, maxHp: 900 });
  audience.excitement = 0;
  strike(sim, monster, 30);
  near(audience.excitement, 0.5, 1e-9);
  stepFor(sim, 5);
  near(audience.excitement, 0.25, 0.01, 'half in five seconds');
  audience.excitement = 0;
  me.body.level = 6;
  strike(sim, monster, 55);
  near(audience.excitement, 0.5, 1e-9);
});

test('a dodge through an attack and a combo excite them', () => {
  const { sim, audience } = inRoom();
  audience.excitement = 0;
  sim.game.events.emit('evaded', { id: 'c1' });
  assert.equal(audience.excitement, 0.5);
});

test('eight seconds with nothing given or taken bores them', () => {
  const { sim, audience, roomId } = inRoom();
  stepFor(sim, 7);
  const watching = audience.viewers;
  stepFor(sim, 20);
  assert.ok(audience.viewers < watching * 0.8, `${audience.viewers} against ${watching}`);
  strike(sim, monstersIn(sim, roomId)[0], 1);
  assert.equal(audience.idle, 0);
});

// ---- Subscribers ------------------------------------------------------------

test('Charm turns more of them, and never less than half', () => {
  assert.equal(charmFactor(5), 1);
  near(charmFactor(8), 1.24, 1e-9);
  assert.equal(charmFactor(-20), 0.5);
});

test('a kill pays by how many are watching, once the room is cleared', () => {
  const { sim, roomId, audience } = inRoom({ viewers: 2000 });
  const paid = listen(sim, 'subscribersGained');
  const [first, ...rest] = monstersIn(sim, roomId);
  strike(sim, first, first.hp);
  near(audience.pending, 10, 1e-9);
  assert.equal(audience.subscribers, 0, 'not yet');
  for (const monster of rest) strike(sim, monster, monster.hp);
  const waiting = audience.pending;
  sim.game.step();
  assert.equal(sim.rooms.byId(roomId).state, 'cleared');
  assert.equal(audience.subscribers, Math.round(waiting));
  assert.equal(audience.pending, 0);
  assert.deepEqual(paid, [{ id: 'c1', roomId, gained: Math.round(waiting), total: Math.round(waiting) }]);
});

test('Charm counts in what a kill pays', () => {
  const { sim, roomId, audience } = inRoom({ charm: 10 });
  const [monster] = monstersIn(sim, roomId);
  strike(sim, monster, monster.hp);
  near(audience.pending, 5 * 1.4, 1e-9);
});

test('the first of a kind pays once, an overkill each time', () => {
  const { sim, roomId, audience } = inRoom();
  const shown = listen(sim, 'highlight');
  const [a, b] = monstersIn(sim, roomId);
  audience.kinds = [];
  b.kind = a.kind;
  strike(sim, a, a.hp * 2);
  strike(sim, b, b.hp * 2);
  near(audience.pending, 5 + 25 + 10 + 5 + 10, 1e-9);
  assert.deepEqual(shown.map(({ kind }) => kind), ['kill', 'first', 'overkill', 'kill', 'overkill']);
  assert.deepEqual(audience.kinds, [a.kind]);
});

test('a combo pays once on each monster', () => {
  const { sim, roomId, audience } = inRoom();
  const [a, b] = monstersIn(sim, roomId);
  const combo = (target, id) => sim.game.events.emit('combo', { id, name: id, targetId: target.id, sourceId: 'c1', x: 0, z: 0 });
  combo(a, 'steamed');
  combo(a, 'steamed');
  near(audience.pending, 15, 1e-9);
  combo(a, 'conducted');
  combo(b, 'steamed');
  near(audience.pending, 45, 1e-9);
});

test('a monster that was sent in pays nothing', () => {
  const { sim, roomId, audience } = inRoom();
  const [monster] = monstersIn(sim, roomId);
  audience.kinds = [];
  monster.unpaid = true;
  strike(sim, monster, monster.hp * 3);
  assert.equal(audience.pending, 0);
  assert.deepEqual(audience.kinds, [], 'a real one is still a first');
});

test('a monster someone else killed pays nothing', () => {
  const { sim, roomId, audience } = inRoom();
  const [monster] = monstersIn(sim, roomId);
  strike(sim, monster, monster.hp, { source: null });
  assert.equal(audience.pending, 0);
});

test('clearing a room nearly dead pays extra', () => {
  const total = (health) => {
    const { sim, roomId, me, audience } = inRoom();
    me.body.hp = me.body.maxHp * health;
    for (const monster of monstersIn(sim, roomId)) strike(sim, monster, monster.hp);
    sim.game.step();
    assert.equal(sim.rooms.byId(roomId).state, 'cleared');
    return audience.subscribers;
  };
  near(total(0.2) - total(1), 20, 1);
});

test('dying loses what the room was holding, and pays its own once a room', () => {
  const { sim, roomId, me, audience } = inRoom();
  const [monster] = monstersIn(sim, roomId);
  strike(sim, monster, monster.hp);
  assert.ok(audience.pending > 0);
  sim.game.events.emit('contestantDied', { id: 'c1', x: me.body.x, z: me.body.z });
  assert.equal(audience.pending, 0);
  assert.equal(audience.subscribers, 30);
  sim.game.events.emit('contestantDied', { id: 'c1', x: me.body.x, z: me.body.z });
  assert.equal(audience.subscribers, 30, 'they have seen that one');
});

test('waiting around earns no more', () => {
  const earned = (wait) => {
    const sim = officeSim();
    const id = roomNamed(sim, 'Cubicle Farm, Row A');
    enterRoom(sim, id);
    untouchable(sim);
    stepFor(sim, 7);
    stepFor(sim, wait);
    for (const monster of monstersIn(sim, id)) strike(sim, monster, monster.hp);
    sim.game.step();
    return local(sim).audience.subscribers;
  };
  const atOnce = earned(0);
  assert.ok(atOnce > 0);
  assert.ok(earned(60) < atOnce, 'a minute more');
});

test('two contestants in a room keep their own counts', () => {
  const { sim, roomId, audience } = inRoom();
  const { x, z } = local(sim).body;
  const other = joinAt(sim, 'c2', x, z);
  other.body.hurtInvuln = 1e6;
  const [monster] = monstersIn(sim, roomId);
  sim.game.step();
  strike(sim, monster, monster.hp, { source: other.body });
  assert.equal(audience.pending, 0);
  assert.ok(other.audience.pending > 0);
  stepFor(sim, 3);
  assert.ok(other.audience.viewers > 250, 'both are on camera');
});

test('a restart starts the audience over', () => {
  const { sim, me } = inRoom();
  Object.assign(me.audience, { subscribers: 90, peak: 4000 });
  sim.restartFloor();
  assert.deepEqual(local(sim).audience, createAudience());
});

test('nobody watches the practice room', () => {
  const sim = practiceSim();
  strike(sim, dummyAt(sim, 2, 0, 5), 50);
  stepFor(sim, 1);
  assert.equal(local(sim).audience.pending, 0);
  assert.equal(local(sim).audience.subscribers, 0);
});

test('the state the screen reads has the count, and the snapshot has all of it', () => {
  const { sim, audience } = inRoom();
  const [entry] = sim.game.state().contestants;
  assert.deepEqual(entry.audience, {
    viewers: audience.viewers, resting: 200, subscribers: 0, pending: 0, peak: audience.peak,
  });
  assert.deepEqual(sim.game.snapshot().contestants[0].audience, audience);
});
