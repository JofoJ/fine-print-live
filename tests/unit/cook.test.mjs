// The Cook looks in: cook.js. The floor is Low Orbit with things to be under in it (cookHelpers.mjs).

import test from 'node:test';
import assert from 'node:assert/strict';
import { coverWorth } from '../../src/game/botCook.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import {
  FIRST_LOOK, LOOK_EVERY, PUT_BACK, SOFTER, STEPS, STEPS_FOR, boardOf, comingIn, cookOf, coversOf, isCovered, newCook, stepsBy,
} from '../../src/game/cook.js';
import { createSim } from '../../src/game/sim.js';
import { snapshotSim } from '../../src/game/stateHash.js';
import { hasStatus } from '../../src/game/statuses.js';
import { saveOf } from '../../src/game/worldSave.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { killMonsters, openRoom, practiceSim, press, settle, stepFor, withLoadout } from './helpers.mjs';
import { openGrid } from './monsterHelpers.mjs';
import { BAY, BOARD, GYM, LIFE_SUPPORT, TOMATO, fightIn, heard, kitchen, local, relay, roomNamed, setClock } from './cookHelpers.mjs';

const TICK = 1 / 60;
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const stateOf = (sim) => cookOf(sim.game);
/** Let her look in on the next step. */
const lookNow = (sim) => { setClock(sim, TICK / 2); settle(sim); };
const stunOf = (body) => body.statuses.stunned?.time ?? 0;
/** The first spot of a room that is in the open, free, and well clear of the board. */
function inTheOpen(sim, room, from = 3) {
  for (let x = room.x + 1; x < room.x + room.width - 1; x += 0.5) {
    for (let z = room.z + 1; z < room.z + room.depth - 1; z += 0.5) {
      if (!isCovered(stateOf(sim), room.id, x, z) && gap(room, { x, z }) > 0 && gap(boardOf(stateOf(sim), room.id), { x, z }) > from && sim.collision.isFree(x, z, 0.7)) return { x, z };
    }
  }
  throw new Error('nowhere');
}
/** Bring whoever has their post under something out into the open, a little apart. */
function bringOut(sim, room, monsters) {
  const { x, z } = inTheOpen(sim, room);
  monsters.filter((each) => isCovered(stateOf(sim), room.id, each.x, each.z)).forEach((each, i) => Object.assign(each, { x: x + i * 0.05, z }));
}
/** Everybody is on free ground of the room, and nobody on anybody else. */
function allStandWell(sim, room, bodies) {
  bodies.forEach((body, i) => {
    assert.equal(sim.rooms.roomAt(body)?.id, room.id, `${body.id} is out of the room`);
    assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 0.01, { as: body.isEnemy ? 'monster' : 'contestant' }), `${body.id} is in something`);
    for (const other of bodies.slice(i + 1)) assert.ok(gap(body, other) >= body.radius + other.radius - 0.01, `${body.id} is on ${other.id}`);
  });
}

test('a floor with nothing to be under has no Cook, and nothing in its state says so', () => {
  assert.equal(newCook(null), null);
  for (const number of Object.keys(FLOORS).map(Number).filter((each) => each <= 13)) {
    assert.equal(FLOORS[number].build({ seed: '7' }).covers, undefined, `Floor ${number}`);
  }
  const sim = createSim({ seed: '7', floor: 11 });
  assert.equal(sim.game.cook, null);
  const { game, ai } = snapshotSim(sim);
  assert.ok(!('cook' in game) && !('cookWay' in ai));
  assert.ok('cook' in snapshotSim(kitchen()).game);
});

test('she comes on the clock of a fight, is heard for four seconds, and comes again', () => {
  const sim = kitchen();
  const told = heard(sim, 'cookComes', 'cookSteps', 'cookLooks');
  stepFor(sim, 20);
  assert.equal(stateOf(sim).fight, null, 'nobody is fighting');
  const { room } = fightIn(sim, BAY);
  const { fight } = stateOf(sim);
  assert.equal(fight.roomId, room.id);
  assert.ok(fight.left > FIRST_LOOK - 1);
  stepFor(sim, fight.left - STEPS_FOR - 0.05);
  assert.deepEqual([told.length, comingIn(stateOf(sim), room.id)], [0, null]);
  stepFor(sim, 0.1);
  assert.deepEqual(told.map(({ name, step }) => step ?? name), ['cookComes', 1]);
  assert.ok(Math.abs(told[0].seconds - STEPS_FOR) < 0.02);
  assert.ok(comingIn(stateOf(sim), room.id) > 3.9);
  stepFor(sim, 4);
  assert.deepEqual(told.slice(1).map(({ step, name }) => step ?? name), [1, 2, 3, 4, 5, 6, 'cookLooks']);
  assert.ok(stateOf(sim).open && stateOf(sim).fight.looks === 1);
  assert.ok(Math.abs(stateOf(sim).fight.left - LOOK_EVERY) < 0.2);
  assert.deepEqual([stepsBy(4.5), stepsBy(4), stepsBy(0)], [0, 1, STEPS.length]);
  stepFor(sim, 1);
  assert.equal(stateOf(sim).open, null);
  killMonsters(sim, room.id);
  stepFor(sim, 0.5);
  assert.equal(stateOf(sim).fight, null, 'a room that is won is left alone');
});

test('whoever is in the open is on the board and stunned, monsters for longer, and nobody is hurt', () => {
  for (const name of [BAY, TOMATO, GYM]) {
    const sim = kitchen();
    const { room, monsters } = fightIn(sim, name);
    const { body } = local(sim);
    bringOut(sim, room, monsters);
    Object.assign(body, inTheOpen(sim, room, 4));
    const looks = heard(sim, 'cookLooks');
    const hurt = heard(sim, 'hit', 'contestantHit');
    lookNow(sim);
    const caught = [body, ...monsters];
    assert.deepEqual(looks[0].caught.toSorted(), caught.map(({ id }) => id).toSorted());
    assert.equal(looks[0].roomId, room.id);
    const board = boardOf(stateOf(sim), room.id);
    for (const each of caught) assert.ok(gap(each, board) < board.radius + 3, `${each.id} is ${gap(each, board)} off`);
    allStandWell(sim, room, caught);
    assert.ok(Math.abs(stunOf(body) - PUT_BACK.contestant) < 0.05);
    for (const monster of monsters) assert.ok(Math.abs(stunOf(monster) - PUT_BACK.monster) < 0.05);
    assert.equal(hurt.length, 0);
    assert.deepEqual(stateOf(sim).fight.served, []);
    stepFor(sim, PUT_BACK.contestant + 0.1);
    assert.ok(!hasStatus(body, 'stunned') && monsters.every((monster) => hasStatus(monster, 'stunned')), 'they are awake first');
  }
});

test('whoever is under something is not seen, and is not where anybody else is put', () => {
  const sim = kitchen();
  const { room, monsters: [hidden, ...rest] } = fightIn(sim, BAY);
  const [mine, its] = coversOf(stateOf(sim), room.id);
  const { body } = local(sim);
  Object.assign(body, { x: mine.x, z: mine.z });
  Object.assign(hidden, { x: its.x, z: its.z, attackCooldown: 999, weak: [], resist: [] });
  Object.assign(rest[0], { weak: [], resist: [] });
  assert.ok(isCovered(stateOf(sim), room.id, mine.x + mine.radius - 0.01, mine.z) && !isCovered(stateOf(sim), room.id, mine.x + mine.radius + 0.01, mine.z));
  assert.ok(!isCovered(stateOf(sim), room.id + 1, mine.x, mine.z));
  const looks = heard(sim, 'cookLooks');
  lookNow(sim);
  assert.deepEqual(looks[0].caught.toSorted(), rest.map(({ id }) => id).toSorted());
  assert.ok(Math.abs(stunOf(rest[0]) - PUT_BACK.served) < 0.05, 'nobody is there to wake them');
  assert.deepEqual(stateOf(sim).fight.served.toSorted(), looks[0].caught.toSorted());
  const blow = (target) => { const { hp } = target; sim.combat.hurt(target, { amount: 1000, type: 'blunt', source: body, x: target.x, z: target.z, bypassGuard: true }); return hp - target.hp; };
  // Blunt does half as much again to whoever is stunned, as anywhere: Kicked While Down.
  const [served, spared] = [blow(rest[0]), blow(hidden)];
  assert.ok(Math.abs(served / spared - SOFTER * 1.5) < 0.01, `${served} against ${spared}`);
  assert.ok(gap(body, mine) < 0.1 && !hasStatus(body, 'stunned') && !hasStatus(hidden, 'stunned'));
});

test('what a monster was doing is over: a charge, a sweep, a run of moves, a wind-up and what goes about with it', () => {
  const sim = kitchen();
  const { room, monsters } = fightIn(sim, GYM);
  bringOut(sim, room, monsters);
  const at = inTheOpen(sim, room);
  Object.assign(local(sim).body, { x: at.x, z: at.z });
  const [one, two, three] = monsters;
  const move = (enemy) => LIVE_MONSTERS[enemy.kind].moves[0].id;
  Object.assign(one, { state: 'swing', move: move(one), charge: { left: 5, whole: 5, dirX: 1, dirZ: 0, struck: [] }, vx: 4 });
  Object.assign(two, { state: 'windup', move: move(two), telegraph: 0.5, queued: { move: move(two), wait: 0, near: false } });
  Object.assign(three, { state: 'swing', move: move(three), sweep: { left: 1, dir: 1, hold: 0 }, borrowed: { kind: 'circle' } });
  const record = { id: 'cook-test', hits: 'foes', effects: [], heavy: false, hitPause: 0, shake: 0, shape: { kind: 'circle', radius: 2, duration: 9, follow: true } };
  const mine = sim.fields.spawnZone({ source: local(sim).body, record, x: at.x, z: at.z });
  const its = sim.fields.spawnZone({ source: one, record, x: one.x, z: one.z });
  const lying = sim.fields.spawnZone({ source: one, record: { ...record, shape: { ...record.shape, follow: false } }, x: one.x, z: one.z });
  sim.fields.spawnHazard({ source: two, record: { ...record, shape: { kind: 'hazard', path: 'well', radius: 1, pull: 2, life: 9, count: 1, speed: 0 } }, x: two.x, z: two.z, facing: 0 });
  lookNow(sim);
  for (const enemy of [one, two, three]) {
    assert.deepEqual([enemy.charge, enemy.sweep, enemy.queued, enemy.borrowed, enemy.attack, enemy.telegraph, enemy.vx, enemy.state], [null, null, null, null, null, 0, 0, 'stagger'], enemy.kind);
  }
  const zones = sim.fields.zones.map(({ id }) => id);
  assert.deepEqual([mine, its, lying].map(({ id }) => zones.includes(id)), [true, false, true]);
  assert.equal(sim.fields.hazards.length, 0, 'it draws nobody any more');
  const were = monsters.map(({ x, z }) => ({ x, z }));
  stepFor(sim, 1);
  monsters.forEach((enemy, i) => assert.ok(gap(enemy, were[i]) < 0.3, 'it stays where it was put'));
});

test('a boss, the dead, whoever lies there and whoever is not in it stay where they are', () => {
  const sim = kitchen();
  const { room, monsters: [dead, lies, held, away, ...rest] } = fightIn(sim, BAY);
  sim.combat.hurt(dead, { amount: 1e9, type: 'blunt', x: dead.x, z: dead.z, bypassGuard: true });
  stepFor(sim, 1);
  bringOut(sim, room, rest);
  lies.downFor = 9;
  held.held = true;
  away.ebbed = true;
  const still = [dead, lies, held, away];
  const were = still.map(({ x, z }) => ({ x, z }));
  lookNow(sim);
  still.forEach((enemy, i) => assert.ok(gap(enemy, were[i]) < 0.1 && !hasStatus(enemy, 'stunned'), `${i}: ${gap(enemy, were[i])}`));
  assert.ok(rest.every((enemy) => hasStatus(enemy, 'stunned')));

  const last = kitchen();
  last.floor.interactables.doors.forEach((door) => { door.locked = false; });
  const { room: hers, monsters: [boss] } = fightIn(last, BOARD);
  const { body } = local(last);
  Object.assign(boss, { state: 'chase', queued: null });
  Object.assign(body, inTheOpen(last, hers));
  const looks = heard(last, 'cookLooks');
  const was = { x: boss.x, z: boss.z };
  lookNow(last);
  assert.deepEqual(looks[0].caught, [body.id]);
  assert.ok(gap(boss, was) < 0.1 && !hasStatus(boss, 'stunned'));
  assert.ok(gap(boss, body) >= boss.radius + body.radius);
});

test('a kind that is boarded is put back though it is a boss, for as long as it says', () => {
  const sim = kitchen();
  const { room, monsters: [keeper] } = fightIn(sim, LIFE_SUPPORT);
  sim.cook.kinds = { ...LIVE_MONSTERS, [keeper.kind]: { ...LIVE_MONSTERS[keeper.kind], boarded: 4, scuttles: true } };
  Object.assign(keeper, inTheOpen(sim, room));
  lookNow(sim);
  assert.ok(Math.abs(stunOf(keeper) - 4) < 0.05);
  assert.ok(gap(keeper, boardOf(stateOf(sim), room.id)) < 4);
});

test('a roll, a cast and a leap are over, and none of them is a way to stay', () => {
  const sim = kitchen();
  const { room } = fightIn(sim, BAY);
  const me = local(sim);
  const board = boardOf(stateOf(sim), room.id);
  const doing = {
    roll: () => { me.intent.moveX = 1; press(sim, 'dodgePressed'); sim.game.step(); assert.equal(me.body.action, 'dodge'); me.intent.moveX = 0; },
    leap: () => { withLoadout(sim, ['terminal_velocity', '', '', '']); me.body.mp = me.body.maxMp; press(sim, 'skillPressed', 0); stepFor(sim, 0.2); assert.ok(me.cast); },
  };
  for (const [name, start] of Object.entries(doing)) {
    stepFor(sim, 1.5);
    Object.assign(me.body, inTheOpen(sim, room));
    setClock(sim, 3);
    start();
    lookNow(sim);
    assert.ok(gap(me.body, board) < board.radius + 2, name);
    assert.deepEqual([me.cast, me.body.dodge, me.body.attack], [null, null, null], name);
    assert.ok(hasStatus(me.body, 'stunned'), name);
    allStandWell(sim, room, [me.body]);
  }
});

test('a status goes on, and one who cannot be stunned is not', () => {
  const sim = kitchen();
  const { room, monsters: [tough, burns] } = fightIn(sim, BAY);
  const { body } = local(sim);
  Object.assign(body, inTheOpen(sim, room));
  body.immune = ['stunned'];
  tough.immune = ['stunned'];
  sim.combat.applyStatus(burns, 'burning', 8);
  sim.combat.applyStatus(body, 'poisoned', 8);
  lookNow(sim);
  assert.ok(!hasStatus(body, 'stunned') && !hasStatus(tough, 'stunned'));
  assert.ok(burns.statuses.burning.time > 7.5 && body.statuses.poisoned.time > 7.5);
  assert.ok(gap(body, boardOf(stateOf(sim), room.id)) < 3, 'she does not ask');
});

test('nothing hits a contestant until they can do something about it', () => {
  const sim = kitchen();
  const { room, monsters: [one] } = fightIn(sim, BAY);
  const { body } = local(sim);
  Object.assign(body, inTheOpen(sim, room));
  lookNow(sim);
  const hit = () => sim.combat.hurt(body, { amount: 50, type: 'blunt', source: one, x: one.x, z: one.z });
  const { hp } = body;
  stepFor(sim, PUT_BACK.contestant);
  hit();
  assert.equal(body.hp, hp);
  stepFor(sim, 0.6);
  hit();
  assert.ok(body.hp < hp);
});

test('with a great many in the room everybody still has a place of their own', () => {
  const sim = kitchen();
  const { room } = fightIn(sim, BAY);
  const { x, z } = inTheOpen(sim, room);
  for (let i = 0; i < 24; i += 1) sim.floor.enemies.spawnEnemy('lapsed_satellite', { x: x + (i % 5) * 0.1, z, roomId: room.id, attackCooldown: 999, hp: 1e6 });
  sim.game.step();
  Object.assign(local(sim).body, { x, z });
  lookNow(sim);
  allStandWell(sim, room, [local(sim).body, ...[...sim.floor.enemies.enemies.values()].filter(({ alive, roomId }) => alive && roomId === room.id)]);
});

test('two are put back side by side, but not one who is down, or has gone', () => {
  const sim = kitchen(2);
  const { room, monsters } = fightIn(sim, BAY);
  const [one, two] = sim.game.contestants.map(({ body }) => body);
  const at = inTheOpen(sim, room);
  for (const body of [one, two]) { Object.assign(body, { ...at, maxHp: 1e6, hp: 1e6 }); }
  sim.game.step();
  const looks = heard(sim, 'cookLooks');
  lookNow(sim);
  allStandWell(sim, room, [one, two, ...monsters]);
  assert.ok(looks[0].caught.includes(one.id) && looks[0].caught.includes(two.id));
  stepFor(sim, 1.5);
  Object.assign(two, at);
  sim.combat.hurt(two, { amount: 1e9, type: 'blunt', x: two.x + 1, z: two.z });
  assert.ok(two.dead);
  lookNow(sim);
  assert.ok(!looks[1].caught.includes(two.id) && gap(two, at) < 0.1);
  sim.game.removeContestant(two.id);
  setClock(sim, 2);
  stepFor(sim, 1.9);
  lookNow(sim);
  assert.equal(sim.game.contestants.length, 1);
  assert.ok(looks.length === 3 && looks[2].caught.includes(one.id));
});

// ---- Who runs for cover -------------------------------------------------------

/** One monster that knows what the steps mean, so far from a cover, and a contestant a long way off. */
function vermin({ cover: which = 0, away = 3.5 } = {}) {
  const sim = kitchen();
  const { room, monsters: [one, ...rest] } = fightIn(sim, BAY);
  for (const other of rest) sim.floor.enemies.remove(other.id);
  sim.cook.kinds = { ...LIVE_MONSTERS, [one.kind]: { ...LIVE_MONSTERS[one.kind], scuttles: true, speed: 2.6 } };
  const covers = coversOf(stateOf(sim), room.id);
  const cover = covers[which];
  const towards = { x: cover.x + away * Math.sign(room.cx - cover.x), z: cover.z };
  Object.assign(one, towards, { queued: null, state: 'chase', attackCooldown: 999 });
  Object.assign(local(sim).body, { x: covers[3 - which].x, z: covers[3 - which].z });
  return { sim, room, one, cover, covers, body: local(sim).body };
}

test('vermin run for cover as the steps begin, keep still under it, and are not seen', () => {
  const { sim, room, one, cover } = vermin();
  setClock(sim, STEPS_FOR + 0.01);
  sim.game.step();
  assert.equal(stateOf(sim).fight.runs[one.id], cover.id);
  stepFor(sim, 3.5);
  assert.ok(isCovered(stateOf(sim), room.id, one.x, one.z), `it is ${gap(one, cover)} off`);
  const looks = heard(sim, 'cookLooks');
  lookNow(sim);
  assert.deepEqual(looks[0].caught, []);
  assert.deepEqual(stateOf(sim).fight.runs, {});
});

test('it does not go where a contestant is or past one, gives up what is taken, and does not run too far', () => {
  const taken = vermin();
  setClock(taken.sim, STEPS_FOR - 0.1);
  taken.sim.game.step();
  const first = stateOf(taken.sim).fight.runs[taken.one.id];
  Object.assign(taken.body, { x: taken.cover.x, z: taken.cover.z });
  taken.sim.game.step();
  assert.notEqual(stateOf(taken.sim).fight.runs[taken.one.id], first);

  const between = vermin();
  Object.assign(between.body, { x: (between.one.x + between.cover.x) / 2, z: between.cover.z });
  setClock(between.sim, STEPS_FOR - 0.1);
  between.sim.game.step();
  assert.notEqual(stateOf(between.sim).fight.runs[between.one.id], between.cover.id);

  const late = vermin();
  setClock(late.sim, 0.3);
  late.sim.game.step();
  assert.equal(stateOf(late.sim).fight.runs[late.one.id], null);
  stepFor(late.sim, 0.5);
  assert.ok(hasStatus(late.one, 'stunned'));
});

test('no two of them are under one thing', () => {
  const { sim, room, one } = vermin();
  for (let i = 0; i < 5; i += 1) sim.floor.enemies.spawnEnemy(one.kind, { x: one.x, z: one.z + i * 0.3, roomId: room.id, attackCooldown: 999, hp: 1e6 });
  setClock(sim, STEPS_FOR - 0.1);
  sim.game.step();
  const runs = Object.values(stateOf(sim).fight.runs);
  const under = runs.filter((id) => id !== null);
  assert.equal(new Set(under).size, under.length);
  assert.ok(under.length > 1 && runs.length === 6);
});

// ---- The rest ----------------------------------------------------------------------

test('the practice room can have her in it', () => {
  const sim = practiceSim();
  openRoom(sim);
  openGrid(sim);
  sim.cook.load({ covers: [{ id: 'cup', x: 5, z: 5, radius: 1.2 }] });
  const { id } = sim.floor.enemies.spawnEnemy('lapsed_satellite', { x: -5, z: -5, attackCooldown: 999 });
  local(sim).body.setPosition(5, 5);
  sim.game.step();
  assert.equal(stateOf(sim).fight.roomId, null);
  const looks = heard(sim, 'cookLooks');
  lookNow(sim);
  assert.deepEqual(looks.map(({ roomId, caught }) => ({ roomId, caught })), [{ roomId: null, caught: [id] }]);
  sim.cook.load(null);
  assert.equal(sim.game.cook, null);
});

test('a save holds nothing of it, and after a fall it begins anew', () => {
  const sim = kitchen();
  const { room } = fightIn(sim, BAY);
  setClock(sim, 2);
  assert.ok(!JSON.stringify(saveOf(sim)).includes('cook'));
  sim.rooms.reset(room.id);
  sim.game.step();
  assert.notEqual(stateOf(sim).fight?.left, 2 - TICK);
  relay(sim);
  assert.equal(stateOf(sim).fight, null);
  assert.ok(roomNamed(sim, BAY));
});

test('the bot leaves for cover just in time, and not when it is too late', () => {
  const cook = { ...newCook({ covers: [{ id: 'cup', roomId: 1, x: 0, z: 0, radius: 1.2 }, { id: 'far', roomId: 1, x: 30, z: 0, radius: 1.2 }] }), fight: { roomId: 1, left: 3, looks: 0, runs: {} } };
  const at = (x, left, more) => { cook.fight.left = left; return coverWorth(cook, 1, { x, z: 0 }, more)?.id ?? null; };
  assert.deepEqual([at(6, 10), at(6, 4), at(6, 2), at(6, 0.5), at(0, 0.4), at(0, 2), at(6, 2, { way: 'never' }), at(6, 0.5, { isOff: true })], [null, null, 'cup', null, 'cup', null, null, 'cup']);
  assert.equal(coverWorth(cook, 2, { x: 0, z: 0 }), null);
});
