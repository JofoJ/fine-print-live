import test from 'node:test';
import assert from 'node:assert/strict';

import { COIN_DROPS, COINS_PER_KILL } from '../../src/game/loot.js';
import { createSim } from '../../src/game/sim.js';
import { snapshotSim } from '../../src/game/stateHash.js';
import {
  STATUS_IDS, applyStatus, clearStatuses, dealtFactor, hasStatus, tickStatuses, typeFactor,
} from '../../src/game/statuses.js';
import { enterRoom, local, practiceSim, press, stepFor } from './helpers.mjs';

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

test('Burning deals 4 fire each second and ends when Soaked', () => {
  const { sim, me, dummy } = setup();
  applyStatus(dummy, 'burning', 4, { sourceId: me.id });
  stepFor(sim, 2.05);
  assert.equal(dummy.hp, 52);
  applyStatus(dummy, 'soaked', 3);
  assert.equal(hasStatus(dummy, 'burning'), false);
  assert.equal(applyStatus(dummy, 'burning', 4), false);
});

test('a damage status ticks once for each full second, the last included', () => {
  const { sim, me, dummy } = setup();
  dummy.weak = ['toxic'];
  applyStatus(dummy, 'burning', 4, { sourceId: me.id });
  applyStatus(dummy, 'poisoned', 2.5);
  stepFor(sim, 0.95);
  assert.equal(dummy.hp, 60);
  stepFor(sim, 5);
  // 4 x 4 fire, and 2 x 3 toxic raised to 5 by the weakness.
  assert.equal(dummy.hp, 60 - 16 - 10);
  assert.deepEqual(dummy.statuses, {});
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

test('Shielded soaks up its amount, then ends', () => {
  const { sim, me } = setup();
  applyStatus(me, 'shielded', 10, { amount: 20 });
  const first = sim.combat.hurt(me, { amount: 12, type: 'blunt', x: 0, z: 0 });
  assert.deepEqual([first.damage, first.absorbed, me.hp], [0, 12, 64]);
  stepFor(sim, 1);
  const second = sim.combat.hurt(me, { amount: 12, type: 'blunt', x: 0, z: 0 });
  assert.deepEqual([second.damage, second.absorbed, me.hp, hasStatus(me, 'shielded')], [4, 8, 60, false]);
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
  rat.hp = 3;
  applyStatus(rat, 'burning', 4, { sourceId: 'c1' });
  applyStatus(rat, 'bleeding', 4, { sourceId: 'c1' });
  stepFor(sim, 1.1);
  assert.equal(kills.length, 1);
  assert.deepEqual([kills[0].by, kills[0].sourceId, kills[0].side], ['c1', 'c1', 'contestant']);
  assert.equal(sim.game.slain, 1);
  assert.equal(sim.pickups.coinCount, COIN_DROPS.rat ?? COINS_PER_KILL);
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
  assert.deepEqual([sim.game.hitPause, sim.combat.shake], [0, 0]);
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
  assert.deepEqual(tickStatuses(dummy, 0.5), [{ id: 'bleeding', type: 'sharp', amount: 3, sourceId: null }]);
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

test('a contestant can die of a status', () => {
  const { sim, me } = setup();
  const died = record(sim, 'contestantDied');
  me.hp = 3;
  applyStatus(me, 'poisoned', 5);
  stepFor(sim, 1.1);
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
  slime.hp = 4;
  applyStatus(slime, 'burning', 4, { sourceId: 'c1' });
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
    absorbed: 0, blocked: false, guardBroken: false, killed: true, combo: null,
  });
  sim.combat.hurt(me, { amount: 5, type: 'blunt', x: 0, z: 1 });
  assert.deepEqual(seen.map(({ event, sourceId, side }) => [event, sourceId, side]), [
    ['hit', 'c1', 'contestant'], ['kill', 'c1', 'contestant'], ['contestantHit', null, null],
  ]);
  assert.ok(seen.every((payload) => !('source' in payload)));
});

test('the acts of a contestant carry its id', () => {
  const { sim, me } = setup();
  const seen = record(sim, 'dodge', 'footstep', 'potionDrunk', 'potionHealed');
  me.potions = 1;
  me.hp = 10;
  press(sim, 'restorativePressed');
  stepFor(sim, 0.6);
  local(sim).intent.moveX = 1;
  stepFor(sim, 1);
  press(sim, 'dodgePressed');
  sim.game.step();
  assert.deepEqual([...new Set(seen.map(({ event }) => event))].sort(), ['dodge', 'footstep', 'potionDrunk', 'potionHealed']);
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
  sim.combat.applyStatus(dummy, 'shielded', 9, { amount: 5 });
  sim.combat.hurt(dummy, { amount: 5, type: 'blunt', x: 0, z: 0 });
  sim.combat.applyStatus(dummy, 'hyped', 9);
  sim.combat.hurt(dummy, { amount: 99, type: 'blunt', x: 0, z: 0 });
  assert.deepEqual(seen, [
    { event: 'statusApplied', targetId, id: 'burning', seconds: 4 },
    { event: 'statusApplied', targetId, id: 'soaked', seconds: 0.5 },
    { event: 'statusEnded', targetId, id: 'burning' },
    { event: 'statusEnded', targetId, id: 'soaked' },
    { event: 'statusApplied', targetId, id: 'shielded', seconds: 9 },
    { event: 'statusEnded', targetId, id: 'shielded' },
    { event: 'statusApplied', targetId, id: 'hyped', seconds: 9 },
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

test('a shield that holds the whole hit keeps a big slime from popping', () => {
  const { sim, me } = setup();
  const { id } = sim.floor.enemies.spawnEnemy('slime', { x: 0, z: 1 });
  const slime = sim.combat.byId(id);
  applyStatus(slime, 'shielded', 9, { amount: 200 });
  const held = sim.combat.hurt(slime, { amount: 10, type: 'sharp', source: me, x: 0, z: 0 });
  assert.deepEqual([held.absorbed, held.damage, held.killed, slime.alive], [10, 0, false, true]);
  assert.equal(sim.floor.enemies.pendingSpawns.length, 0);
});

test('statusApplied reports the time the status now has', () => {
  const { sim, dummy } = setup();
  const seen = record(sim, 'statusApplied');
  sim.combat.applyStatus(dummy, 'shielded', 10, { amount: 5 });
  stepFor(sim, 0.5);
  sim.combat.applyStatus(dummy, 'shielded', 2, { amount: 9 });
  assert.equal(seen[1].seconds, dummy.statuses.shielded.time);
  assert.ok(Math.abs(seen[1].seconds - 9.5) < 0.1, `seconds is ${seen[1].seconds}`);
});
