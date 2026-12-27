// The Perennial is beaten once for each bed that is dark: it goes under, and comes up in another, until there
// is none for it or it has done so three times. It has the last room of Floor 12 here, with five beds of a
// stand-in for growth.js in it. Whatever is lit, and whoever beats it with whatever, its room can be cleared.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { hashSim } from '../../src/game/stateHash.js';
import { newWorld } from '../../src/game/worldSave.js';
import { growWith } from './glasshouseHelpers.mjs';
import { MEMBERS, enterRoom, local, monstersIn, reloaded, worldSim } from './helpers.mjs';
import { STEP, duel, only } from './monsterHelpers.mjs';

const KIND = 'the_perennial';
const { share: SHARE, times: TIMES, after: AFTER } = LIVE_MONSTERS[KIND].perennial;
const TOLD = ['bossWilted', 'bossStirs', 'bossRegrown', 'kill', 'roomCleared', 'bossPhase', 'goldDropped', 'xpGained'];
/** Seconds of the game, with nobody hurt meanwhile. */
function pass(sim, seconds) {
  for (let t = 0; t < seconds - 1e-9; t += STEP) {
    for (const { body } of sim.game.contestants) if (body.alive) body.hurtInvuln = 1;
    do sim.game.step(); while (sim.game.hitPause > 0);
  }
}

/** Put the Perennial in the last room of a floor that has another boss there, with five beds, those of `lit` lit. */
function plant(sim, lit) {
  const { dungeon } = sim.floor;
  const room = dungeon.rooms[dungeon.exitRoomId];
  room.monsters = [KIND];
  sim.rooms.refill(room.id);
  const beds = Array.from({ length: 5 }, (_, i) => {
    const turn = (i / 5) * Math.PI * 2;
    return { x: room.cx + Math.sin(turn) * 5, z: room.cz + Math.cos(turn) * 4, bed: `bed-${i}`, lit: i < lit };
  });
  return { roomId: room.id, ...growWith(sim, room.id, beds) };
}

/** The last fight, begun: with so many beds lit and so many contestants. `told` is what happens in it. */
function lastFight({ lit = 0, count = 1, sim = worldSim({ world: { ...newWorld('glass'), floor: 12 }, members: MEMBERS.slice(0, count) }) } = {}) {
  sim.game.hasKey = true;
  const { roomId, lamps, out, growth } = plant(sim, lit);
  const told = [];
  for (const name of TOLD) sim.game.events.on(name, (event) => { if (name !== 'kill' || event.kind === KIND) told.push({ ...event, name }); });
  enterRoom(sim, roomId);
  const { body } = local(sim);
  sim.game.contestants.slice(1).forEach((other, i) => other.body.setPosition(body.x + 0.8 * (i + 1), body.z, 0));
  pass(sim, 0.2);
  const [boss] = monstersIn(sim, roomId);
  assert.equal(boss.held, false);
  const names = (name) => told.filter((event) => event.name === name);
  return { sim, roomId, lamps, out, growth, boss, body, told, names };
}

/** One blow that would be the end of anybody. */
const beat = (sim, boss, { body, id } = local(sim), more = {}) => sim.combat.hurt(boss, { amount: 1e6, type: 'sharp', x: body.x, z: body.z, source: sim.combat.byId(id), bypassGuard: true, ...more });
const lampAt = (lamps, { bed }) => lamps.find(({ id }) => id === bed);

/** Beat it whenever it is up, until its room is won. How often it came up. */
function finishIt({ sim, roomId, boss, lamps, names }, { how = beat, meanwhile = () => {} } = {}) {
  for (let t = 0; t < 90 && sim.rooms.byId(roomId).state !== 'cleared'; t += 0.25) {
    if (boss.alive && !boss.ebbed) {
      only(boss);
      how(sim, boss);
    }
    meanwhile();
    pass(sim, 0.25);
    for (const other of monstersIn(sim, roomId)) if (other !== boss) beat(sim, other);
  }
  assert.equal(sim.rooms.byId(roomId).state, 'cleared', `lit: ${lamps.filter(({ lit }) => lit).length}`);
  assert.deepEqual([boss.alive, names('kill').length, names('roomCleared').length], [false, 1, 1]);
  return names('bossRegrown').length;
}

for (const count of [1, 2]) {
  for (const lit of [0, 1, 2, 3, 4, 5]) {
    test(`${lit} beds lit, ${count} of them: it comes up once at least and three times at most, in the dark, and is beaten once`, () => {
      const fight = lastFight({ lit, count });
      const { sim, boss, lamps, names } = fight;
      sim.game.events.on('bossRegrown', ({ lampId, x, z }) => {
        const lamp = lamps.find(({ id }) => id === lampId);
        assert.equal(lamp.lit, false, 'it came up in the light');
        assert.ok(Math.hypot(lamp.x - x, lamp.z - z) < 2);
        assert.deepEqual([boss.x, boss.z], [x, z]);
      });
      assert.equal(lampAt(lamps, boss).lit, lit === 5, 'it waits in the dark if there is any');
      const ups = finishIt(fight);
      // With four lit it has none but its own, and with five none: it puts one out for the first time.
      assert.equal(ups, lit === 5 ? 1 : TIMES);
      assert.equal(fight.out.length, lit >= 4 ? 1 : 0);
      assert.equal(names('bossWilted').length, ups);
      const [{ by, x, z }] = names('kill');
      assert.equal(by, local(sim).id);
      assert.deepEqual([x, z].map(Math.round), [boss.x, boss.z].map(Math.round));
      assert.equal(names('bossPhase').length, 1);
    });
  }
}

test('no bed is the one it was just beaten in, and it comes up after three seconds with its share of Health', () => {
  const { sim, boss, body, names } = lastFight();
  for (let i = 0; i < TIMES; i += 1) {
    const { bed } = boss;
    only(boss);
    beat(sim, boss);
    assert.deepEqual([boss.alive, boss.held, boss.ebbed, boss.hp], [true, true, true, 1]);
    assert.equal(sim.combat.hurt(boss, { amount: 50, type: 'sharp', x: body.x, z: body.z }), null, 'nothing reaches it');
    pass(sim, AFTER - 0.1);
    assert.ok(boss.ebbed);
    pass(sim, 0.2);
    assert.deepEqual([boss.ebbed, boss.held, boss.ups], [false, false, i + 1]);
    assert.ok(Math.abs(boss.hp - boss.maxHp * SHARE) < 1.01);
    assert.notEqual(boss.bed, bed);
  }
  beat(sim, boss);
  assert.equal(boss.alive, false);
  assert.deepEqual(names('bossRegrown').map(({ left }) => left), [2, 1, 0]);
});

test('its next bed is told as it goes under; light it and it takes another, and light them all and it is dead', () => {
  const fight = lastFight();
  const { sim, boss, growth, names } = fight;
  only(boss);
  beat(sim, boss);
  pass(sim, AFTER + 0.1); // Everybody has seen it once.
  only(boss);
  beat(sim, boss);
  const where = { x: boss.x, z: boss.z };
  const taken = [];
  while (boss.alive) {
    assert.ok(boss.ebbed && taken.length < 5);
    taken.push(boss.nextBed);
    growth.light(boss.nextBed);
    pass(sim, 0.5);
  }
  assert.equal(new Set(taken).size, 4, 'each of the others once');
  assert.ok(!taken.includes(boss.bed));
  assert.equal(names('bossStirs').length, 1 + 4);
  assert.equal(names('bossRegrown').length, 1);
  const [kill, ...more] = names('kill');
  assert.deepEqual([kill.by, kill.x, kill.z, more.length], [local(sim).id, where.x, where.z, 0]);
  pass(sim, 0.1);
  assert.equal(sim.rooms.byId(fight.roomId).state, 'cleared');
});

test('one bed that is chosen late is seen before anything comes up in it', () => {
  const { sim, boss, growth, lamps } = lastFight();
  only(boss);
  beat(sim, boss);
  pass(sim, AFTER - 0.1);
  const first = boss.nextBed;
  growth.light(first);
  pass(sim, 1);
  assert.ok(boss.ebbed && boss.nextBed !== first && !lamps.find(({ id }) => id === boss.nextBed).lit);
  pass(sim, 0.4);
  assert.ok(!boss.ebbed);
});

test('somebody who lights each bed as it is taken, for ever, ends the fight and does not hold it up', () => {
  const fight = lastFight({ lit: 5 });
  const { boss, growth } = fight;
  let longest = 0;
  const ups = finishIt(fight, { meanwhile: () => { longest = Math.max(longest, boss.ebbed ? boss.sunk : 0); if (boss.ebbed) growth.light(boss.nextBed); } });
  assert.equal(ups, 1, 'everybody sees it once');
  assert.ok(longest < 11, `${longest}`);
});

test('a burn can beat it as well as a blow, each time, and nothing it had on it comes up with it', () => {
  const fight = lastFight({ lit: 2 });
  const burn = (sim, boss) => {
    boss.hp = 1;
    sim.combat.applyStatus(boss, 'burning', 6, { source: sim.combat.byId(local(sim).id) });
    sim.combat.applyStatus(boss, 'demoralized', 6);
    for (let i = 0; i < 90 && boss.alive && !boss.ebbed; i += 1) pass(sim, STEP);
    assert.ok(!boss.alive || boss.ebbed, 'it never burned');
  };
  fight.sim.game.events.on('bossRegrown', () => assert.deepEqual(fight.boss.statuses, {}));
  assert.equal(finishIt(fight, { how: burn }), TIMES);
  assert.equal(fight.names('kill')[0].by, local(fight.sim).id);
});

test('a blow that leaves it burning as it goes under has not left it burning as it comes up', () => {
  const { sim, boss } = lastFight();
  only(boss);
  beat(sim, boss);
  sim.combat.applyStatus(boss, 'burning', 30);
  pass(sim, AFTER + 0.2);
  assert.deepEqual([boss.ebbed, boss.statuses], [false, {}]);
});

test('beaten while the Dimmer works, it has the bed that goes dark; beaten for good, it stays so', () => {
  const fight = lastFight({ lit: 0 });
  const { sim, boss, lamps, roomId, names, growth } = fight;
  only(boss);
  beat(sim, boss);
  pass(sim, AFTER + 0.2);
  // Every bed but its own is lit, and a Dimmer is at one of them.
  for (const { id } of lamps) if (id !== boss.bed) growth.light(id);
  const { ctx } = sim.floor.enemies;
  const at = lamps.find(({ id }) => id !== boss.bed);
  const dimmer = ctx.combat.byId(sim.floor.enemies.spawnEnemy('the_dimmer', { x: at.x + 1, z: at.z, roomId, attackCooldown: 0, unpaid: true }).id);
  dimmer.aggro = true;
  only(dimmer, 'saving_electricity');
  only(boss);
  pass(sim, 0.5);
  assert.equal(dimmer.state, 'windup');
  beat(sim, boss);
  assert.equal(boss.alive, false, 'no bed was dark');
  pass(sim, 3);
  assert.equal(lamps.filter(({ lit }) => !lit).length, 2, 'one more is');
  assert.deepEqual([boss.alive, sim.rooms.byId(roomId).state], [false, 'live']);
  beat(sim, dimmer);
  pass(sim, 0.1);
  assert.equal(sim.rooms.byId(roomId).state, 'cleared');
  assert.equal(names('kill').length, 1);
});

test('the bar at the top stays through it all, and fills as it comes back', () => {
  const { sim, boss } = lastFight();
  assert.equal(sim.game.boss.id, boss.id);
  only(boss);
  beat(sim, boss);
  pass(sim, STEP * 3);
  const bars = [];
  while (boss.ebbed) {
    assert.equal(sim.game.boss.id, boss.id);
    bars.push(sim.game.boss.hp);
    pass(sim, 0.25);
  }
  assert.ok(bars.every((hp, i) => i === 0 || hp >= bars[i - 1]) && bars.at(-1) > boss.maxHp * SHARE * 0.7);
  while (boss.alive) { only(boss); if (!boss.ebbed) beat(sim, boss); pass(sim, 0.25); }
  assert.equal(sim.game.boss, null);
});

test('everybody down and in again: it is whole, in a bed, and may come up as often as before', () => {
  for (const under of [false, true]) {
    const fight = lastFight({ lit: 1, count: 2 });
    const { sim, boss, roomId } = fight;
    only(boss);
    beat(sim, boss);
    if (!under) pass(sim, AFTER + 0.5);
    for (const { body } of sim.game.contestants) {
      body.hurtInvuln = 0;
      sim.combat.hurt(body, { amount: 99999, type: 'blunt', x: body.x + 1, z: body.z });
    }
    for (let i = 0; i < 60 * 10 && (sim.game.gameState !== 'playing' || i < 5); i += 1) sim.game.step();
    assert.equal(sim.game.gameState, 'playing');
    const [fresh, ...more] = monstersIn(sim, roomId);
    assert.deepEqual([fresh.kind, more.length, fresh.hp, fresh.ups, fresh.held, fresh.ebbed], [KIND, 0, fresh.maxHp, 0, true, false]);
    assert.equal(sim.game.boss, null);
    enterRoom(sim, roomId);
    sim.game.contestants[1].body.setPosition(local(sim).body.x + 0.8, local(sim).body.z, 0);
    pass(sim, 0.2);
    fight.told.length = 0;
    assert.equal(finishIt({ ...fight, boss: fresh }), TIMES);
  }
});

test('saved and loaded in the middle of it, the fight is there to be begun again; won, it stays won', () => {
  const fight = lastFight({ lit: 2 });
  only(fight.boss);
  beat(fight.sim, fight.boss);
  pass(fight.sim, 1);
  const again = lastFight({ lit: 2, sim: reloaded(fight.sim) });
  assert.deepEqual([again.boss.ups, again.boss.hp], [0, again.boss.maxHp]);
  assert.equal(finishIt(again), TIMES);
  const after = reloaded(again.sim);
  assert.equal(after.rooms.byId(again.roomId).state, 'cleared');
  assert.deepEqual(monstersIn(after, again.roomId), []);
});

test('with no growth it is a boss like another, and so it is in the practice room', () => {
  const { sim, boss, names, roomId } = lastFight();
  sim.game.growth = null;
  beat(sim, boss);
  pass(sim, 0.1);
  assert.deepEqual([boss.alive, names('bossWilted').length, sim.rooms.byId(roomId).state], [false, 0, 'cleared']);
  const alone = duel(KIND, { gap: 5 });
  beat(alone.sim, alone.enemy);
  assert.equal(alone.enemy.alive, false);
});

test('it is paid for once', () => {
  const paid = (lit) => {
    const fight = lastFight({ lit });
    const { sim } = fight;
    const before = local(sim).sheet;
    const from = { level: before.level, xp: before.xp };
    finishIt(fight);
    const { level, xp } = local(sim).sheet;
    let sum = xp - from.xp;
    for (let at = from.level; at < level; at += 1) sum += 30 * at;
    return sum;
  };
  assert.equal(paid(0), paid(5));
});

test('the same fight twice is the same fight', () => {
  const run = () => {
    const fight = lastFight({ lit: 1 });
    pass(fight.sim, 6);
    finishIt(fight);
    return hashSim(fight.sim);
  };
  assert.equal(run(), run());
});

test('the bed it waits in is the same whatever order the others were lit in, and in the world that was saved half way', () => {
  const start = () => worldSim({ world: { ...newWorld('glass'), floor: 13 }, members: MEMBERS.slice(0, 1) });
  const waitsAt = (sim) => {
    const [{ x, z, homeX, homeZ }] = monstersIn(sim, sim.floor.dungeon.exitRoomId);
    return { x, z, homeX, homeZ };
  };
  const lightOf = (sim, room) => {
    sim.rooms.settle(room);
    pass(sim, 0.1);
  };
  const rooms = start().floor.dungeon.rooms.filter(({ bed }) => bed).map(({ id }) => id);
  assert.equal(rooms.length, 5);
  const turns = rooms.map((_, i) => [...rooms.slice(i), ...rooms.slice(0, i)]);
  for (let lit = 1; lit <= rooms.length; lit += 1) {
    const chosen = rooms.slice(0, lit);
    const orders = turns.map((turn) => turn.filter((room) => chosen.includes(room))).flatMap((order) => [order, order.toReversed()]);
    const spots = orders.flatMap((order) => {
      const played = start();
      let halved = start();
      order.forEach((room, i) => {
        lightOf(played, room);
        if (i === Math.floor(lit / 2)) halved = reloaded(halved);
        lightOf(halved, room);
      });
      const loaded = reloaded(played);
      pass(loaded, 0.1);
      return [played, halved, loaded].map(waitsAt);
    });
    for (const spot of spots) assert.deepEqual(spot, spots[0], `${lit} lit`);
  }
});

test('in the Night Garden it waits, and comes up, in the middle of a bed, and not at the lamp beside it', () => {
  const sim = worldSim({ world: { ...newWorld('glass'), floor: 13 }, members: MEMBERS.slice(0, 1) });
  sim.game.hasKey = true;
  const { exitRoomId, beds } = sim.floor.dungeon;
  const told = [];
  sim.game.events.on('bossStirs', ({ x, z }) => told.push({ x, z }));
  enterRoom(sim, exitRoomId);
  pass(sim, 0.2);
  const [boss] = monstersIn(sim, exitRoomId);
  const isInOne = () => beds.some(({ x, z }) => x === boss.x && z === boss.z);
  assert.ok(isInOne());
  for (let i = 1; i <= TIMES; i += 1) {
    only(boss);
    beat(sim, boss);
    pass(sim, AFTER + 0.1);
    assert.deepEqual([boss.ups, isInOne(), told.at(-1)], [i, true, { x: boss.x, z: boss.z }]);
  }
  beat(sim, boss);
  pass(sim, 0.1);
  assert.equal(sim.rooms.byId(exitRoomId).state, 'cleared');
});
