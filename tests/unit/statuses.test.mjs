import test from 'node:test';
import assert from 'node:assert/strict';

import { createSim } from '../../src/game/sim.js';
import { snapshotSim } from '../../src/game/stateHash.js';
import {
  DOT_SHARE, KEPT_BY_CLEANSE, STATUS_IDS, applyStatus, clearStatuses, dealtFactor, hasStatus, takenFactor,
  tickStatuses, typeFactor,
} from '../../src/game/statuses.js';
import { dummyAt, enterRoom, local, practiceSim, press, stepFor } from './helpers.mjs';

/** A practice room with the contestant at the origin and a plain dummy 2 m away. */
function setup() {
  const sim = practiceSim();
  const me = local(sim).body;
  me.setPosition(0, 0, 0);
  const dummy = sim.combat.byId(sim.combat.spawnDummy({ x: 0, z: 2, hp: 60 }).id);
  return { sim, me, dummy };
}

function record(sim, ...types) {
  const seen = [];
  for (const type of types) sim.game.events.on(type, (payload) => seen.push({ event: type, ...payload }));
  return seen;
}

/** Only `keep` is left on a generated floor, with no traps. */
function leaveOnly(sim, keep) {
  sim.floor.traps.enabled = false;
  const { enemies } = sim.floor.enemies;
  for (const id of [...enemies.keys()]) {
    if (id === keep.id) continue;
    enemies.delete(id);
    sim.combat.targets.delete(id);
  }
}

test('there are eleven statuses, three of which deal damage and three of which a cleanse leaves', () => {
  assert.deepEqual(STATUS_IDS, [
    'burning', 'soaked', 'poisoned', 'bleeding', 'stunned', 'demoralized', 'taunted', 'flagged', 'shielded', 'hyped',
    'stuffed',
  ]);
  assert.deepEqual(DOT_SHARE, { burning: 0.08, poisoned: 0.06, bleeding: 0.05 });
  assert.deepEqual(KEPT_BY_CLEANSE, ['shielded', 'hyped', 'stuffed']);
});

test('a status a combatant is immune to is never applied', () => {
  const target = { alive: true, statuses: {}, weak: [], resist: [], immune: ['bleeding'] };
  assert.equal(applyStatus(target, 'bleeding', 5), false);
  assert.equal(hasStatus(target, 'bleeding'), false);
  assert.equal(applyStatus(target, 'poisoned', 5), true);
});

test('weak takes half again, resist takes half', () => {
  const { sim, me } = setup();
  const weak = sim.combat.spawnDummy({ x: 2, z: 0, hp: 60, weak: ['fire'] });
  const tough = sim.combat.spawnDummy({ x: 4, z: 0, hp: 60, resist: ['fire'] });
  assert.equal(sim.combat.hurt(sim.combat.byId(weak.id), { amount: 10, type: 'fire', source: me, x: 0, z: 0 }).damage, 15);
  assert.equal(sim.combat.hurt(sim.combat.byId(tough.id), { amount: 10, type: 'fire', source: me, x: 0, z: 0 }).damage, 5);
  assert.equal(typeFactor(sim.combat.byId(weak.id), 'shock'), 1);
});

test('Burning deals 8% of maximum Health as fire every 3 s, and ends when Soaked', () => {
  const { sim, me } = setup();
  const dummy = dummyAt(sim, 2, 2);
  applyStatus(dummy, 'burning', 4, { source: me });
  stepFor(sim, 2.05);
  assert.equal(dummy.hp, 600 - 32);
  applyStatus(dummy, 'soaked', 3);
  assert.equal(hasStatus(dummy, 'burning'), false);
  assert.equal(applyStatus(dummy, 'burning', 4), false);
  stepFor(sim, 2);
  assert.equal(dummy.hp, 600 - 32, 'what was still owed went out with the fire');
});

test('a damage status deals what it owes each full second, and the rest as it ends', () => {
  const { sim, me } = setup();
  const dummy = dummyAt(sim, 2, 2);
  dummy.weak = ['toxic'];
  applyStatus(dummy, 'burning', 4, { source: me });
  applyStatus(dummy, 'poisoned', 2.5);
  stepFor(sim, 0.95);
  assert.equal(dummy.hp, 600);
  stepFor(sim, 5);
  // 16 a second of fire for 4 s. Poisoned owes 12, 12 and then 6, which the weakness raises to 18, 18 and 9.
  assert.equal(dummy.hp, 600 - 64 - 45);
  assert.deepEqual(dummy.statuses, {});
});

/** The Health a dummy of 600 loses to one status run to its end. */
function lostTo(id, seconds, { boss = false, maxHp = 600, source = null } = {}) {
  const { sim } = setup();
  const dummy = dummyAt(sim, 2, 2, maxHp);
  Object.assign(dummy, { boss });
  sim.combat.applyStatus(dummy, id, seconds, { source });
  stepFor(sim, seconds + 0.5);
  assert.equal(hasStatus(dummy, id), false);
  return maxHp - dummy.hp;
}

test('the last part of a second is paid in whole points as the status ends', () => {
  const { sim } = setup();
  const dummy = dummyAt(sim, 2, 2);
  applyStatus(dummy, 'burning', 1.8);
  stepFor(sim, 1);
  assert.equal(dummy.hp, 600 - 16);
  stepFor(sim, 1);
  assert.equal(dummy.hp, 600 - 28);
  assert.equal(lostTo('poisoned', 6.3), 75);
  assert.equal(lostTo('bleeding', 3, { maxHp: 36 }), 1);
});

test('a boss takes a third, and the applier\'s dotMult raises it', () => {
  assert.equal(lostTo('burning', 1.8, { boss: true }), 9);
  assert.equal(lostTo('burning', 1.8, { source: { id: 'x', side: 'contestant', mods: { dotMult: 1.5 } } }), 43);
});

test('a tick feels weakness and resistance, and nothing else', () => {
  for (const [status, onSource] of [
    ['demoralized', true], ['hyped', true], ['shielded', false], ['flagged', false],
  ]) {
    const { sim, me } = setup();
    const dummy = dummyAt(sim, 2, 2);
    me.mods = { comboMult: 2 };
    applyStatus(onSource ? me : dummy, status, 9);
    applyStatus(dummy, 'burning', 9, { source: me });
    stepFor(sim, 1.05);
    assert.equal(dummy.hp, 600 - 16, status);
  }
  const { sim } = setup();
  const dummy = dummyAt(sim, 2, 2);
  dummy.resist = ['fire'];
  applyStatus(dummy, 'burning', 9);
  stepFor(sim, 1.05);
  assert.equal(dummy.hp, 600 - 8);
});

test('applying a status again keeps the longer time, and takes the newer source and mult', () => {
  const { sim, me, dummy } = setup();
  const seen = record(sim, 'statusApplied');
  const other = { id: 'x', side: 'contestant', mods: { dotMult: 1.5 } };
  assert.equal(sim.combat.applyStatus(dummy, 'bleeding', 5, { source: me }), true);
  assert.deepEqual(dummy.statuses.bleeding, { time: 5, sourceId: 'c1', tick: 0, owed: 0, mult: 1 });
  stepFor(sim, 0.5);
  const { time, tick, owed } = dummy.statuses.bleeding;
  assert.equal(sim.combat.applyStatus(dummy, 'bleeding', 2, { source: other }), false);
  assert.deepEqual(dummy.statuses.bleeding, { time, sourceId: 'x', tick, owed, mult: 1.5 });
  assert.equal(seen.length, 1);
  assert.equal(sim.combat.applyStatus(dummy, 'bleeding', 8, { source: me }), true);
  assert.deepEqual(dummy.statuses.bleeding, { time: 8, sourceId: 'c1', tick, owed, mult: 1 });
  assert.deepEqual(seen.map(({ seconds }) => seconds), [5, 8]);
});

test('a cleanse leaves Shielded, Hyped and Stuffed, and a strip ends the first two', () => {
  const { sim, dummy } = setup();
  const ended = record(sim, 'statusEnded');
  // Soaked puts Burning out, so all eleven are put on by hand.
  const all = Object.fromEntries(STATUS_IDS.map((id) => [id, { time: 9, sourceId: null, tick: 0, owed: 0, mult: 1 }]));
  dummy.statuses = { ...all };
  sim.combat.cleanse(dummy);
  assert.deepEqual(Object.keys(dummy.statuses), ['shielded', 'hyped', 'stuffed']);
  assert.deepEqual(ended.map(({ id }) => id), STATUS_IDS.slice(0, 8));
  sim.combat.strip(dummy);
  assert.deepEqual(Object.keys(dummy.statuses), ['stuffed']);
  assert.deepEqual(ended.slice(8).map(({ id }) => id), ['shielded', 'hyped']);
  sim.combat.strip(dummy);
  assert.equal(ended.length, 10);
});

test('Demoralized deals a quarter less, Hyped a quarter more', () => {
  const { sim, me, dummy } = setup();
  applyStatus(me, 'demoralized', 5);
  assert.equal(sim.combat.hurt(dummy, { amount: 20, type: 'blunt', source: me, x: 0, z: 0 }).damage, 15);
  clearStatuses(me); applyStatus(me, 'hyped', 5);
  assert.equal(sim.combat.hurt(dummy, { amount: 20, type: 'blunt', source: me, x: 0, z: 0 }).damage, 25);
  applyStatus(me, 'demoralized', 5);
  assert.equal(dealtFactor(me), 0.9375);
  assert.equal(dealtFactor(null), 1);
});

test('damage is rounded and is never less than 1', () => {
  const { sim, me, dummy } = setup();
  dummy.resist = ['blunt'];
  const hit = (amount) => sim.combat.hurt(dummy, { amount, type: 'blunt', source: me, x: 0, z: 0 });
  assert.equal(hit(0.2).damage, 1);
  assert.equal(hit(15).damage, 8);
  assert.equal(hit(0), null);
  assert.throws(() => sim.combat.hurt(dummy, { amount: 5, type: 'paperwork', x: 0, z: 0 }), TypeError);
});

test('Shielded takes 30% less and Flagged 25% more, the two together too', () => {
  const { sim, me } = setup();
  const lost = (statuses, weak = []) => {
    const dummy = dummyAt(sim, 2, 2);
    dummy.weak = weak;
    for (const id of statuses) applyStatus(dummy, id, 9);
    return sim.combat.hurt(dummy, { amount: 100, type: 'sharp', source: me, x: 0, z: 0 }).damage;
  };
  assert.deepEqual(
    [lost(['shielded']), lost(['flagged']), lost(['shielded', 'flagged']), lost(['shielded'], ['sharp'])],
    [70, 125, 88, 105],
  );
  assert.equal(takenFactor({ statuses: {} }), 1);
});

test('Shielded lasts its time, however often its holder is hit', () => {
  const { sim, me } = setup();
  applyStatus(me, 'shielded', 2);
  assert.equal(sim.combat.hurt(me, { amount: 10, type: 'blunt', x: 0, z: 0 }).damage, 7);
  stepFor(sim, 1);
  assert.equal(sim.combat.hurt(me, { amount: 10, type: 'blunt', x: 0, z: 0 }).damage, 7);
  assert.equal(hasStatus(me, 'shielded'), true);
  stepFor(sim, 1.05);
  assert.equal(hasStatus(me, 'shielded'), false);
});

test('a Stunned contestant ignores its Intent', () => {
  const { sim, me } = setup();
  local(sim).intent.moveX = 1;
  stepFor(sim, 0.5);
  press(sim, 'dodgePressed');
  sim.game.step();
  assert.equal(me.action, 'dodge');

  applyStatus(me, 'stunned', 1);
  const { x, z } = me;
  press(sim, 'attackPressed');
  stepFor(sim, 1);
  assert.deepEqual([me.x, me.z, me.attack, me.dodge], [x, z, null, null]);
  stepFor(sim, 0.5);
  assert.ok(me.x > x + 0.3, 'it moves again once the stun is over');
});

test('a Stunned contestant cannot open a chest', () => {
  const sim = createSim({ seed: 's1' });
  sim.floor.enemies.clearEnemies();
  sim.floor.traps.enabled = false;
  const [chest] = sim.floor.interactables.chests;
  chest.sealed = false;
  const { body } = local(sim);
  body.setPosition(chest.x + 0.9, chest.z);
  applyStatus(body, 'stunned', 0.5);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.equal(chest.opened, false);
  stepFor(sim, 0.6);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.equal(chest.opened, true);
});

test('a Stunned monster does nothing and loses its wind-up', () => {
  for (const kind of ['skeleton', 'bone-colossus']) {
    const { sim, me, dummy } = setup();
    sim.combat.removeTarget(dummy.id);
    const { id } = sim.floor.enemies.spawnEnemy(kind, { x: 1.1, z: 0, facing: -Math.PI / 2, attackCooldown: 0 });
    const monster = sim.combat.byId(id);
    stepFor(sim, 0.4);
    assert.equal(monster.state, 'windup', kind);

    applyStatus(monster, 'stunned', 2);
    const { x, z } = monster;
    stepFor(sim, 1.95);
    assert.deepEqual([me.hp, monster.x, monster.z, monster.telegraph], [64, x, z, 0], kind);
    stepFor(sim, 0.15);
    assert.notEqual(monster.state, 'swing', kind);
    stepFor(sim, 2);
    assert.ok(me.hp < 64, `${kind} attacks once the stun is over`);
  }
});

test('a Stunned skeleton cannot block', () => {
  const { sim, me } = setup();
  const { id } = sim.floor.enemies.spawnEnemy('skeleton', { x: 0, z: 1.2, facing: Math.PI });
  const skeleton = sim.combat.byId(id);
  const hit = { amount: 5, type: 'sharp', source: me, x: 0, z: 0 };
  assert.equal(sim.combat.hurt(skeleton, hit).blocked, true);
  applyStatus(skeleton, 'stunned', 1);
  assert.deepEqual([sim.combat.hurt(skeleton, hit).blocked, skeleton.hp], [false, 25]);
});

test('a kill by a status tick is counted once and names who set it', () => {
  const sim = createSim({ seed: 'burn' });
  const rat = [...sim.floor.enemies.enemies.values()].find(({ kind }) => kind === 'rat');
  enterRoom(sim, rat.roomId);
  leaveOnly(sim, rat);
  const kills = record(sim, 'kill');
  Object.assign(rat, { maxHp: 600, hp: 3 });
  applyStatus(rat, 'burning', 4, { source: local(sim).body });
  applyStatus(rat, 'bleeding', 4, { source: local(sim).body });
  stepFor(sim, 1.1);
  assert.equal(kills.length, 1);
  assert.deepEqual([kills[0].by, kills[0].sourceId, kills[0].side], ['c1', 'c1', 'contestant']);
  assert.equal(sim.game.slain, 1);
  assert.ok(sim.pickups.coinCount > 0);
  assert.deepEqual(rat.statuses, {});
});

test('a roll goes through a hit but not through a status tick', () => {
  const { sim, me } = setup();
  press(sim, 'dodgePressed');
  stepFor(sim, 0.1);
  assert.equal(me.isInvulnerable(), true);
  const hit = { amount: 10, type: 'fire', x: 1, z: 0, knockback: 3, hitPause: 0.1, shake: 0.2 };
  assert.equal(sim.combat.hurt(me, hit), null);
  assert.equal(me.hp, 64);
  assert.equal(sim.combat.hurt(me, { ...hit, dot: true }).damage, 10);
  assert.deepEqual([me.hp, me.flinchTime, me.hurtInvuln, me.action], [54, 0, 0, 'dodge']);
  assert.equal(sim.game.hitPause, 0);
});

test('a status tick does not stagger or push a monster', () => {
  const { sim, dummy } = setup();
  sim.combat.hurt(dummy, { amount: 5, type: 'fire', x: 0, z: 0, knockback: 3, hitPause: 0.1, dot: true });
  assert.deepEqual([dummy.hp, dummy.stagger, dummy.vx, dummy.vz, sim.game.hitPause], [55, 0, 0, 0, 0]);
});

test('a status does not stack: the longer time wins', () => {
  const { dummy } = setup();
  assert.equal(applyStatus(dummy, 'bleeding', 5), true);
  assert.equal(applyStatus(dummy, 'bleeding', 2), false);
  assert.equal(dummy.statuses.bleeding.time, 5);
  clearStatuses(dummy);
  applyStatus(dummy, 'bleeding', 2);
  applyStatus(dummy, 'bleeding', 5);
  assert.equal(dummy.statuses.bleeding.time, 5);
});

test('applying a status again does not put off its next tick', () => {
  const { dummy } = setup();
  applyStatus(dummy, 'bleeding', 3);
  assert.equal(tickStatuses(dummy, 0.6).length, 0);
  applyStatus(dummy, 'bleeding', 5);
  assert.deepEqual(tickStatuses(dummy, 0.5), [{ id: 'bleeding', type: 'sharp', amount: 1, sourceId: null }]);
});

test('death clears every status, and a corpse takes no new one', () => {
  const { sim, me, dummy } = setup();
  for (const target of [dummy, me]) {
    applyStatus(target, 'soaked', 9);
    applyStatus(target, 'hyped', 9);
    const { killed } = sim.combat.hurt(target, { amount: 999, type: 'blunt', x: 0, z: 1 });
    assert.equal(killed, true);
    assert.deepEqual(target.statuses, {});
    assert.equal(applyStatus(target, 'bleeding', 5), false);
    assert.equal(sim.combat.hurt(target, { amount: 5, type: 'blunt', x: 0, z: 1 }), null);
  }
});

test('a damage status takes half as much of its Health from a contestant as from a monster', () => {
  const { sim, me } = setup();
  me.hp = me.maxHp;
  applyStatus(me, 'burning', 9);
  stepFor(sim, 9.1);
  const lost = (me.maxHp - me.hp) / me.maxHp;
  assert.ok(Math.abs(lost - 3 * DOT_SHARE.burning / 2) < 0.02, `${lost}`);
});

test('a contestant can die of a status', () => {
  const { sim, me } = setup();
  const died = record(sim, 'contestantDied');
  me.hp = 2;
  applyStatus(me, 'poisoned', 5);
  // Half of 1.28 a second on 64 Health: a point at the second second, and one at the fourth.
  stepFor(sim, 3.1);
  assert.equal(me.hp, 1);
  stepFor(sim, 1);
  assert.deepEqual([me.hp, me.dead, died.length], [0, true, 1]);
  assert.equal(sim.game.gameState, 'deathCard');
  assert.equal(sim.game.slain, 0);
});

test('a restart clears statuses', () => {
  const { sim, me } = setup();
  applyStatus(me, 'soaked', 60);
  sim.restartFloor();
  assert.deepEqual(me.statuses, {});
});

test('a big slime always pops on the first hit, but a tick only lowers its Health', () => {
  const { sim, me } = setup();
  applyStatus(me, 'demoralized', 9);
  const { id } = sim.floor.enemies.spawnEnemy('slime', { x: 0, z: 1 });
  const slime = sim.combat.byId(id);
  sim.combat.hurt(slime, { amount: 3, type: 'fire', x: 0, z: 0, dot: true });
  assert.deepEqual([slime.alive, slime.hp, sim.floor.enemies.pendingSpawns.length], [true, 27, 0]);
  const pop = sim.combat.hurt(slime, { amount: 10, type: 'sharp', source: me, x: 0, z: 0 });
  assert.deepEqual([pop.killed, slime.hp, sim.floor.enemies.pendingSpawns.length], [true, 0, 2]);
});

test('a hit from the very spot its target stands on still pushes it', () => {
  const { sim, dummy } = setup();
  const other = sim.combat.byId(sim.combat.spawnDummy({ x: 0, z: 2 }).id);
  sim.combat.hurt(dummy, { amount: 5, type: 'blunt', source: other, x: 0, z: 2, knockback: 3 });
  assert.ok(Math.abs(Math.hypot(dummy.vx, dummy.vz) - 3) < 1e-9);
});

test('fork monsters hurt with their own type, less when Demoralized', () => {
  const { sim, me, dummy } = setup();
  sim.combat.removeTarget(dummy.id);
  const seen = record(sim, 'contestantHit');
  for (const [kind, type] of [['skeleton', 'sharp'], ['rat', 'sharp'], ['slime', 'blunt'], ['bone-colossus', 'blunt']]) {
    sim.floor.enemies.clearEnemies();
    me.setPosition(0, 0, 0);
    me.refreshBars({ fill: true });
    seen.length = 0;
    const { id } = sim.floor.enemies.spawnEnemy(kind, { x: 1, z: 0, facing: -Math.PI / 2, attackCooldown: 0 });
    applyStatus(sim.combat.byId(id), 'demoralized', 30);
    for (let i = 0; i < 100 && seen.length === 0; i += 1) stepFor(sim, 0.1);
    const [hit] = seen;
    assert.deepEqual([hit.type, hit.sourceId, hit.side, hit.damage], [type, id, 'monster', kind === 'bone-colossus' ? 18 : 9], kind);
  }
});

test('a big slime killed by a status splits, and its room waits for the halves', () => {
  const sim = createSim({ seed: 'mp-room' });
  const slime = [...sim.floor.enemies.enemies.values()].find(({ kind }) => kind === 'slime');
  const { roomId } = slime;
  enterRoom(sim, roomId);
  leaveOnly(sim, slime);
  const seen = record(sim, 'kill', 'slimeSplit', 'roomCleared');
  Object.assign(slime, { maxHp: 150, hp: 4 });
  applyStatus(slime, 'burning', 4, { source: local(sim).body });
  stepFor(sim, 1);
  assert.equal(slime.alive, false);
  assert.equal(sim.floor.enemies.pendingSpawns.length, 2);
  assert.deepEqual(seen.map(({ event }) => event), ['slimeSplit', 'kill']);
  assert.equal(seen[1].by, 'c1');
  assert.equal(sim.game.slain, 1);

  stepFor(sim, 0.1);
  const halves = sim.combat.combatants().filter(({ side }) => side === 'monster');
  assert.deepEqual(halves.map(({ size, roomId: room }) => [size, room]), [['small', roomId], ['small', roomId]]);
  const kill = (target) => sim.combat.hurt(target, { amount: 99, type: 'blunt', x: 0, z: 0 });
  kill(halves[0]);
  sim.game.step();
  assert.equal(seen.filter(({ event }) => event === 'roomCleared').length, 0);
  kill(halves[1]);
  sim.game.step();
  assert.equal(seen.filter(({ event }) => event === 'roomCleared').length, 1);
  assert.equal(seen.filter(({ event }) => event === 'slimeSplit').length, 1);
  assert.equal(sim.game.slain, 3);
});

test('combatants are the living, contestants first, and are found by id', () => {
  const { sim, me, dummy } = setup();
  const { id } = sim.floor.enemies.spawnEnemy('rat', { x: 5, z: 5 });
  assert.deepEqual(sim.combat.combatants().map((entry) => entry.id), ['c1', dummy.id, id]);
  for (const entry of sim.combat.combatants()) {
    assert.deepEqual([entry.statuses, entry.weak, entry.resist, entry.immune], [{}, [], [], []]);
  }
  assert.deepEqual([me.side, dummy.side, sim.combat.byId(id).side], ['contestant', 'monster', 'monster']);
  assert.equal(sim.combat.byId('c1'), me);
  assert.equal(sim.combat.byId('nobody'), null);
  assert.equal(sim.combat.byId(null), null);
  sim.combat.hurt(dummy, { amount: 99, type: 'blunt', x: 0, z: 0 });
  assert.deepEqual(sim.combat.combatants().map((entry) => entry.id), ['c1', id]);
});

test('a result, and the events, name the attacker and its side', () => {
  const { sim, me, dummy } = setup();
  const seen = record(sim, 'hit', 'kill', 'contestantHit');
  assert.deepEqual(sim.combat.hurt(dummy, { amount: 60, type: 'sharp', source: me, x: 0, z: 0 }), {
    targetId: dummy.id, sourceId: 'c1', side: 'contestant', type: 'sharp', damage: 60,
    blocked: false, guardBroken: false, killed: true, combo: null, crit: false,
  });
  sim.combat.hurt(me, { amount: 5, type: 'blunt', x: 0, z: 1 });
  assert.deepEqual(seen.map(({ event, sourceId, side }) => [event, sourceId, side]), [
    ['hit', 'c1', 'contestant'], ['kill', 'c1', 'contestant'], ['contestantHit', null, null],
  ]);
  assert.ok(seen.every((payload) => !('source' in payload)));
});

test('the acts of a contestant carry its id', () => {
  const { sim, me } = setup();
  const seen = record(sim, 'dodge', 'footstep', 'itemStarted', 'itemUsed');
  me.hp = 10;
  press(sim, 'restorativePressed');
  stepFor(sim, 0.8);
  local(sim).intent.moveX = 1;
  stepFor(sim, 1);
  press(sim, 'dodgePressed');
  sim.game.step();
  assert.deepEqual([...new Set(seen.map(({ event }) => event))].sort(), ['dodge', 'footstep', 'itemStarted', 'itemUsed']);
  assert.ok(seen.every(({ id }) => id === 'c1'));
});

test('combat announces statuses as they start and end', () => {
  const { sim, dummy } = setup();
  const seen = record(sim, 'statusApplied', 'statusEnded');
  const targetId = dummy.id;
  sim.combat.applyStatus(dummy, 'burning', 4);
  sim.combat.applyStatus(dummy, 'burning', 1);
  sim.combat.applyStatus(dummy, 'soaked', 0.5);
  stepFor(sim, 0.6);
  sim.combat.applyStatus(dummy, 'shielded', 9);
  sim.combat.hurt(dummy, { amount: 5, type: 'blunt', x: 0, z: 0 });
  sim.combat.applyStatus(dummy, 'hyped', 9);
  sim.combat.hurt(dummy, { amount: 99, type: 'blunt', x: 0, z: 0 });
  assert.deepEqual(seen, [
    { event: 'statusApplied', targetId, id: 'burning', seconds: 4 },
    { event: 'statusApplied', targetId, id: 'soaked', seconds: 0.5 },
    { event: 'statusEnded', targetId, id: 'burning' },
    { event: 'statusEnded', targetId, id: 'soaked' },
    { event: 'statusApplied', targetId, id: 'shielded', seconds: 9 },
    { event: 'statusApplied', targetId, id: 'hyped', seconds: 9 },
    { event: 'statusEnded', targetId, id: 'shielded' },
    { event: 'statusEnded', targetId, id: 'hyped' },
  ]);
});

test('a snapshot holds the statuses of every combatant', () => {
  const { sim, me, dummy } = setup();
  const { id } = sim.floor.enemies.spawnEnemy('rat', { x: 5, z: 5 });
  for (const target of [me, dummy, sim.combat.byId(id)]) {
    for (const status of STATUS_IDS) applyStatus(target, status, 3);
  }
  const snap = snapshotSim(sim);
  assert.deepEqual(snap.game.contestants[0].body.statuses, me.statuses);
  assert.deepEqual(snap.combat.targets[0].statuses, dummy.statuses);
  assert.deepEqual(snap.floor.enemies.enemies[0].statuses, sim.combat.byId(id).statuses);
  assert.equal(Object.keys(me.statuses).length, STATUS_IDS.length - 1, 'Soaked put Burning out');
});

test('a hit reports only the Health it took off', () => {
  const { sim, me } = setup();
  const frail = sim.combat.byId(sim.combat.spawnDummy({ x: 2, z: 0, hp: 5 }).id);
  const seen = record(sim, 'hit', 'contestantHit');
  assert.equal(sim.combat.hurt(frail, { amount: 99, type: 'blunt', source: me, x: 0, z: 0 }).damage, 5);
  me.hp = 3;
  assert.equal(sim.combat.hurt(me, { amount: 99, type: 'blunt', x: 0, z: 1 }).damage, 3);
  assert.deepEqual(seen.map(({ damage }) => damage), [5, 3]);
});

test('a Shielded big slime still pops, for a lethal guard takes all its Health', () => {
  const { sim, me } = setup();
  const { id } = sim.floor.enemies.spawnEnemy('slime', { x: 0, z: 1 });
  const slime = sim.combat.byId(id);
  const { hp } = slime;
  applyStatus(slime, 'shielded', 9);
  const pop = sim.combat.hurt(slime, { amount: 1, type: 'sharp', source: me, x: 0, z: 0 });
  assert.deepEqual([pop.damage, pop.killed, slime.alive], [hp, true, false]);
});
