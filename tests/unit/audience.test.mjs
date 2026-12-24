import test from 'node:test';
import assert from 'node:assert/strict';
import {
  charmFactor, createAudience, restingViewers, stageOf,
} from '../../src/game/audience.js';
import { changeSheet } from '../../src/game/contestants.js';
import { DODGE } from '../../src/game/contestantBody.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { hasStatus } from '../../src/game/statuses.js';
import {
  enterRoom, floorSim, joinAt, killMonsters, local, monstersIn, openRoom, practiceSim, dummyAt, press, stepFor,
  withLoadout,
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
/** One step of the rules. A kill holds the clock for a moment first. */
const settle = (sim) => { while (sim.game.hitPause > 0) sim.game.step(); sim.game.step(); };
/**
 * In the room with three interns, with viewers and Charm set so sums are easy, and no kind of monster new.
 * A `charm` of null leaves the contestant's own.
 */
function inRoom({ viewers = 1000, charm = 5, sim = officeSim() } = {}) {
  const id = roomNamed(sim, 'Cubicle Farm, Row A');
  enterRoom(sim, id);
  untouchable(sim);
  const me = local(sim);
  if (charm !== null) changeSheet(me.body.ctx, me, { ...me.sheet, stats: { ...me.sheet.stats, charm } });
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

test('an overkill is judged by what the blow was worth, after all that changes damage', () => {
  // 40 Health left in each: a blow has to be worth 80.
  for (const [what, options, amount, expected] of [
    ['a weakness makes one', { weak: ['blunt'] }, 54, true],
    ['a resistance unmakes one', { resist: ['blunt'] }, 100, false],
    ['and does not when there is enough', { resist: ['blunt'] }, 160, true],
    ['Shielded unmakes one', { shielded: true }, 100, false],
    ['a worth that rounds up to it counts', {}, 79.5, true],
    ['and one that rounds down does not', {}, 79.4, false],
  ]) {
    const sim = practiceSim();
    const kills = listen(sim, 'kill');
    const { shielded = false, ...dummy } = options;
    const target = sim.combat.byId(sim.combat.spawnDummy({ x: 2, z: 0, hp: 40, ...dummy }).id);
    if (shielded) sim.combat.applyStatus(target, 'shielded', 5);
    strike(sim, target, amount);
    assert.equal(kills.length, 1, what);
    assert.equal(kills[0].overkill, expected, what);
  }
});

test('Grit counts against an overkill by a skill', () => {
  /** Staple a dummy with this much Grit and Health. */
  const staple = (grit, hp) => {
    const sim = practiceSim();
    openRoom(sim);
    withLoadout(sim, ['stapler', null, null, null]);
    const kills = listen(sim, 'kill');
    const target = sim.combat.byId(sim.combat.spawnDummy({ x: 0, z: 1, hp, grit }).id);
    press(sim, 'skillPressed', 0);
    stepFor(sim, 1);
    return { dealt: hp - target.hp, overkill: kills[0]?.overkill };
  };
  const [soft, hard] = [0, 8].map((grit) => staple(grit, 600).dealt);
  const hp = Math.floor(soft / 2);
  assert.ok(hard >= hp && hard < hp * 2, `${soft} and ${hard}`);
  assert.deepEqual([staple(0, hp).overkill, staple(8, hp).overkill], [true, false]);
});

test('a leap is not a dodge: what hits it lands, and what safety from an earlier hit stops tells nothing', () => {
  for (const safe of [0, 5]) {
    const sim = practiceSim();
    openRoom(sim);
    withLoadout(sim, ['gravity_assist', null, null, null]);
    const { body } = local(sim);
    Object.assign(body, { mp: 200, stamina: 200 });
    const evaded = listen(sim, 'evaded');
    press(sim, 'skillPressed', 0);
    for (let i = 0; i < 60 && !local(sim).cast?.leap; i += 1) sim.game.step();
    assert.ok(local(sim).cast?.leap, 'it never left the ground');
    body.hurtInvuln = safe;
    const hit = sim.combat.hurt(body, { amount: 5, type: 'blunt', x: 1, z: 0 });
    assert.equal(hit === null, safe > 0);
    assert.equal(evaded.length, 0);
  }
});

test('a hit in a roll outside its window lands, and each roll is told of once', () => {
  const sim = practiceSim();
  openRoom(sim);
  const { body } = local(sim);
  const evaded = listen(sim, 'evaded');
  const hit = () => sim.combat.hurt(body, { amount: 1, type: 'blunt', x: 1, z: 0 });
  for (let roll = 1; roll <= 2; roll += 1) {
    press(sim, 'dodgePressed');
    stepFor(sim, 0.1);
    hit();
    hit();
    assert.equal(evaded.length, roll);
    stepFor(sim, 2);
  }
  press(sim, 'dodgePressed');
  stepFor(sim, (DODGE.iframeEnd + DODGE.duration) / 2);
  assert.ok(body.dodge);
  assert.ok(hit());
  assert.equal(evaded.length, 2);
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
  assert.equal(local(sim).sheet.subscribers, 0, 'not yet');
  for (const monster of rest) strike(sim, monster, monster.hp);
  const waiting = audience.pending;
  settle(sim);
  assert.equal(sim.rooms.byId(roomId).state, 'cleared');
  assert.equal(local(sim).sheet.subscribers, Math.round(waiting));
  assert.equal(audience.pending, 0);
  assert.deepEqual(paid, [{ id: 'c1', roomId, gained: Math.round(waiting), total: Math.round(waiting) }]);
});

test('Charm counts in what a kill pays', () => {
  const { sim, roomId, audience } = inRoom({ charm: 10 });
  const [monster] = monstersIn(sim, roomId);
  strike(sim, monster, monster.hp);
  near(audience.pending, 5 * 1.4, 1e-9);
});

test('Charm from points and from gear counts, as soon as it changes and until it goes', () => {
  const { sim, roomId, audience, me } = inRoom({
    charm: null,
    sim: createSim({
      seed: 'audience',
      map: 'office',
      contestant: { name: 'Applause', race: null, look: { body: 1, color: 2 }, level: 5, gear: ['sceptre_of_applause'] },
    }),
  });
  const monsters = monstersIn(sim, roomId);
  const worn = me.sheet;
  const bare = { ...worn, equipped: {} };
  const pointed = { ...bare, stats: { ...bare.stats, charm: bare.stats.charm + 4 } };
  const paid = [worn, bare, pointed].map((sheet, i) => {
    changeSheet(me.body.ctx, me, sheet);
    assert.equal(me.body.stats.charm, me.derived.stats.charm);
    Object.assign(audience, { viewers: 1000, pending: 0 });
    strike(sim, monsters[i], monsters[i].hp);
    near(audience.pending, 5 * charmFactor(me.derived.stats.charm), 1e-9);
    return audience.pending;
  });
  assert.ok(paid[0] > paid[1], `gear: ${paid}`);
  near(paid[2], paid[1] + 5 * 0.08 * 4, 1e-9, 'points');
});

/**
 * In the room with a skill at hand: the first intern 2 m ahead, and the rest far off
 * unless moved. Nothing moves the interns, and none dies unless a test makes it frail.
 */
function skillInRoom(skillId) {
  const all = inRoom();
  const { sim, roomId, me } = all;
  withLoadout(sim, [skillId, null, null, null]);
  Object.assign(me.body, { mp: 200, maxMp: 200, stamina: 200, maxStamina: 200 });
  const { cx, cz } = sim.floor.dungeon.rooms[roomId];
  sim.collision.clear();
  me.body.setPosition(cx, cz, 0);
  untouchable(sim);
  const monsters = monstersIn(sim, roomId);
  const stand = (monster, x, z) => Object.assign(monster, { x: cx + x, z: cz + z, vx: 0, vz: 0 });
  monsters.forEach((monster, i) => {
    Object.assign(monster, { hp: 9000, maxHp: 9000 });
    sim.combat.applyStatus(monster, 'stunned', 600);
    stand(monster, i === 0 ? 0 : 40, i === 0 ? 2 : 0);
  });
  const kills = listen(sim, 'kill');
  const shown = listen(sim, 'highlight');
  const cast = () => press(sim, 'skillPressed', 0);
  const until = (done, what) => {
    for (let i = 0; i < 600; i += 1) {
      if (done()) return;
      sim.game.step();
    }
    assert.fail(`never ${what}`);
  };
  return { ...all, monsters, stand, kills, shown, cast, until };
}
/** The one kill is the contestant's, and pays. */
function assertPaid({ kills, shown, audience }, target) {
  assert.deepEqual(kills.map(({ targetId, sourceId }) => [targetId, sourceId]), [[target.id, 'c1']]);
  assert.equal(shown.filter(({ kind, id }) => kind === 'kill' && id === 'c1').length, 1);
  assert.ok(audience.pending > 0);
}

test('a kill by a zone is the caster\'s, after the cast is over', () => {
  const room = skillInRoom('sudden_floor');
  const { sim, me, monsters: [target], cast, until } = room;
  cast();
  until(() => sim.fields.zones.length > 0, 'a zone');
  until(() => me.cast === null, 'done casting');
  assert.equal(room.kills.length, 0);
  target.hp = 1;
  until(() => !target.alive, 'killed');
  assertPaid(room, target);
});

test('a kill by Burning is the one who lit it\'s, and never an overkill', () => {
  const room = skillInRoom('hot_coffee');
  const { sim, monsters: [target], cast, until } = room;
  cast();
  until(() => hasStatus(target, 'burning'), 'Burning');
  until(() => sim.game.local().cast === null, 'done casting');
  assert.equal(sim.fields.projectiles.length, 0);
  target.hp = 1;
  until(() => !target.alive, 'killed');
  assertPaid(room, target);
  assert.equal(room.kills[0].overkill, false);
  assert.equal(sim.combat.lastHit.dot, true);
});

test('a kill at the end of a chain is the caster\'s', () => {
  const room = skillInRoom('extension_cord');
  const { monsters: [first, second], stand, cast, until } = room;
  stand(second, 0, 4.5);
  second.hp = 1;
  cast();
  until(() => !second.alive, 'killed');
  assert.ok(first.alive && first.hp < first.maxHp, 'by way of the first');
  assertPaid(room, second);
});

test('a kill by a Conducted jump, and the combo, are the caster\'s', () => {
  const room = skillInRoom('extension_cord');
  const { sim, monsters: [first, second], stand, audience, shown } = room;
  stand(second, 0, 4);
  second.hp = 1;
  for (const monster of [first, second]) sim.combat.applyStatus(monster, 'soaked', 9);
  audience.excitement = 0;
  strike(sim, first, 20, { type: 'shock' });
  assert.equal(second.alive, false);
  assertPaid(room, second);
  assert.equal(shown.filter(({ kind }) => kind === 'combo').length, 1);
  assert.ok(audience.excitement >= 0.75 + 0.5);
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
    settle(sim);
    assert.equal(sim.rooms.byId(roomId).state, 'cleared');
    return me.sheet.subscribers;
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
  assert.equal(local(sim).sheet.subscribers, 30);
  sim.game.events.emit('contestantDied', { id: 'c1', x: me.body.x, z: me.body.z });
  assert.equal(local(sim).sheet.subscribers, 30, 'they have seen that one');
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
    settle(sim);
    return local(sim).sheet.subscribers;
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
  Object.assign(me.audience, { peak: 4000 });
  sim.restartFloor();
  assert.deepEqual(local(sim).audience, createAudience());
});

test('nobody watches the practice room', () => {
  for (const sandbox of [false, true]) {
    const sim = practiceSim({ sandbox });
    const shown = listen(sim, 'highlight');
    strike(sim, dummyAt(sim, 2, 0, 5), 50);
    stepFor(sim, 1);
    assert.equal(local(sim).audience.pending, 0);
    assert.equal(local(sim).sheet.subscribers, 0);
    assert.deepEqual([local(sim).audience, shown], [createAudience(), []], `sandbox ${sandbox}`);
  }
});

test('a restart keeps the sheet, and the following on it', () => {
  const { sim, me } = inRoom();
  changeSheet(me.body.ctx, me, { ...me.sheet, subscribers: 90, stats: { ...me.sheet.stats, charm: 9 } });
  const { sheet } = me;
  sim.restartFloor();
  assert.deepEqual(local(sim).sheet, sheet);
  assert.equal(local(sim).body.stats.charm, me.derived.stats.charm);
  assert.equal(local(sim).sheet.subscribers, 90);
});

test('the same fight draws the same crowd twice, and the hash notices each part of it', () => {
  const play = () => {
    const { sim, roomId, audience } = inRoom();
    const hashes = [];
    for (const monster of monstersIn(sim, roomId)) {
      strike(sim, monster, monster.hp * 2);
      stepFor(sim, 0.5);
      hashes.push(hashSim(sim));
    }
    return { sim, hashes, audience };
  };
  const first = play();
  const again = play();
  assert.deepEqual(again.hashes, first.hashes);
  assert.ok(local(first.sim).sheet.subscribers > 0);
  assert.deepEqual(again.audience, first.audience);
  assert.deepEqual(structuredClone(first.audience), first.audience);
  let before = hashSim(first.sim);
  for (const [field, value] of Object.entries(first.audience)) {
    first.audience[field] = Array.isArray(value) ? [...value, 'more'] : (value ?? 0) + 1;
    const after = hashSim(first.sim);
    assert.notEqual(after, before, field);
    before = after;
  }
});

test('the state the screen reads has the count, and the snapshot has all of it', () => {
  const { sim, audience } = inRoom();
  const [entry] = sim.game.state().contestants;
  assert.deepEqual(entry.audience, {
    viewers: audience.viewers, resting: 200, subscribers: 0, pending: 0, peak: audience.peak,
  });
  assert.deepEqual(sim.game.snapshot().contestants[0].audience, audience);
});
