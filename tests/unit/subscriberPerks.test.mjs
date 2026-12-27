import test from 'node:test';
import assert from 'node:assert/strict';
import { endFight, restingViewers } from '../../src/game/audience.js';
import { PERKS } from '../../src/game/content/index.js';
import { changeSheet } from '../../src/game/contestants.js';
import { derive } from '../../src/game/derive.js';
import { roomToRead } from '../../src/game/screening.js';
import { newSheet } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { MILESTONES, milestonesBetween, milestonesOf, pickPerk } from '../../src/game/subscriberPerks.js';
import {
  enterRoom, inwardOf, joinAt, local, monstersIn, openDoorOf, settle, standAtStation, stepFor,
} from './helpers.mjs';

const officeSim = (seed = 'perks') => createSim({ seed, map: 'office' });
const roomNamed = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name).id;
const give = (sim, perkIds, contestant = local(sim)) => changeSheet(
  contestant.body.ctx, contestant, { ...contestant.sheet, subscriberPerks: perkIds },
);
const listen = (sim, type) => {
  const heard = [];
  sim.game.events.on(type, (payload) => heard.push(payload));
  return heard;
};
const strike = (sim, target, amount, source = local(sim).body) => sim.combat.hurt(target, {
  amount, type: 'blunt', source, x: target.x, z: target.z, bypassGuard: true, flat: true,
});

test('the first five milestones, two perks at each, all live and short enough to show', () => {
  const early = MILESTONES.slice(0, 5);
  assert.deepEqual(early.map(({ at }) => at), [100, 400, 1000, 2500, 5000]);
  const ids = early.flatMap(({ perks }) => perks);
  assert.equal(new Set(ids).size, 10);
  for (const id of ids) {
    assert.ok(PERKS[id].live, id);
    assert.ok(PERKS[id].name.length <= 26, PERKS[id].name);
  }
});

test('a milestone gives one of its two, once, and only when it is reached', () => {
  const sheet = { ...newSheet(), subscribers: 400 };
  assert.deepEqual(milestonesOf(sheet).slice(0, 5).map(({ reached }) => reached), [true, true, false, false, false]);
  const { sheet: picked } = pickPerk(sheet, 'tip_jar');
  assert.deepEqual(picked.subscriberPerks, ['tip_jar']);
  assert.deepEqual(sheet.subscriberPerks, []);
  assert.equal(milestonesOf(picked)[0].picked, 'tip_jar');
  assert.equal(pickPerk(picked, 'tip_jar').reason, 'picked');
  assert.equal(pickPerk(picked, 'loyalty_discount').reason, 'picked');
  assert.equal(pickPerk(picked, 'front_row_seats').reason, 'not_yet');
  assert.equal(pickPerk(picked, 'lucky').reason, 'no_such');
  assert.equal(pickPerk(picked, undefined).reason, 'no_such');
});

test('every milestone passed at once is told of', () => {
  assert.deepEqual(milestonesBetween(0, 99), []);
  assert.deepEqual(milestonesBetween(99, 100), [100]);
  assert.deepEqual(milestonesBetween(100, 1200), [400, 1000]);
});

test('a room that pays past a milestone says so', () => {
  const sim = officeSim();
  const id = roomNamed(sim, 'Cubicle Farm, Row A');
  enterRoom(sim, id);
  const me = local(sim);
  me.body.hurtInvuln = 1e6;
  changeSheet(me.body.ctx, me, { ...me.sheet, subscribers: 99 });
  const reached = listen(sim, 'milestoneReached');
  for (const monster of monstersIn(sim, id)) strike(sim, monster, monster.hp);
  assert.deepEqual(reached, [], 'not before the room pays');
  settle(sim);
  assert.deepEqual(reached, [{ id: 'c1', at: 100 }]);
  assert.ok(me.sheet.subscribers >= 100);
});

test('each perk changes what derive says', () => {
  const plain = derive(newSheet());
  const withPerk = (id) => derive({ ...newSheet(), subscriberPerks: [id] });
  assert.equal(withPerk('loyalty_discount').priceMult, 0.9);
  assert.equal(withPerk('tip_jar').goldMult, 1.2);
  assert.equal(withPerk('crowdfunded_vitality').maxHp, Math.round(plain.maxHp * 1.08));
  assert.equal(withPerk('educational_programming').xpMult, 1.1);
  assert.equal(withPerk('advance_screening').previewRooms, true);
  assert.equal(withPerk('front_row_seats').viewsMult, 1.2);
  assert.equal(withPerk('walk_on_music').startGauge, 250);
  assert.equal(withPerk('bulk_mail').parcelItems, 1);
  assert.deepEqual(withPerk('renewed_for_a_season').stands, [0.3]);
  assert.equal(withPerk('superfan_supplies').itemMult, 1.2);
});

test('viewers are multiplied by what perks and gear say, at rest and in a fight', () => {
  const crowd = (perks) => {
    const sim = officeSim();
    give(sim, perks);
    stepFor(sim, 30);
    const resting = local(sim).audience.viewers;
    enterRoom(sim, roomNamed(sim, 'Open Plan'));
    local(sim).body.hurtInvuln = 1e6;
    stepFor(sim, 5);
    return { resting, live: local(sim).audience.viewers, shown: sim.game.state().contestants[0].audience.resting };
  };
  const plain = crowd([]);
  const seats = crowd(['front_row_seats']);
  assert.ok(Math.abs(plain.resting - restingViewers(0)) < 1);
  assert.ok(Math.abs(seats.resting - plain.resting * 1.2) < 1);
  assert.ok(Math.abs(seats.live / plain.live - 1.2) < 0.01, `${seats.live} against ${plain.live}`);
  assert.equal(seats.shown, 240);
  // From gear too.
  const sheet = { ...newSheet(), gear: { sponsor_plate: 1 }, equipped: { body: 'sponsor_plate' } };
  assert.equal(derive(sheet).viewsMult, 1.25);
});

test('Walk-On Music: faster feet and faster cooldowns, for 5 seconds after a room goes live', () => {
  const run = (perks) => {
    const sim = officeSim();
    give(sim, perks);
    enterRoom(sim, roomNamed(sim, 'Cubicle Farm, Row A'));
    const me = local(sim);
    me.body.hurtInvuln = 1e6;
    me.cooldowns.stapler = 60;
    stepFor(sim, 4);
    const early = 60 - me.cooldowns.stapler;
    stepFor(sim, 1.5);
    return { early, rush: me.body.rush };
  };
  const [plain, music] = [run([]), run(['walk_on_music'])];
  assert.ok(Math.abs(music.early - 2 * plain.early) < 0.1, `${music.early} against ${plain.early}`);
  assert.deepEqual([plain.rush, music.rush], [0, 0]);
});

test('Renewed for a Season: up at 30% once a floor, and then down', () => {
  const sim = officeSim();
  give(sim, ['renewed_for_a_season']);
  const { body } = local(sim);
  const stood = listen(sim, 'stoodUp');
  const died = listen(sim, 'contestantDied');
  const kill = () => {
    body.hurtInvuln = 0;
    sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x + 1, z: body.z });
  };
  kill();
  assert.equal(body.hp, Math.round(body.maxHp * 0.3));
  assert.deepEqual([stood.length, died.length], [1, 0]);
  kill();
  assert.equal(body.alive, false);
  assert.deepEqual([stood.length, died.length], [1, 1]);
});

test('a status tick that would down one stands them up too, and each contestant has their own', () => {
  const sim = officeSim();
  const other = joinAt(sim, 'c2', local(sim).body.x + 1, local(sim).body.z);
  for (const contestant of [local(sim), other]) give(sim, ['renewed_for_a_season'], contestant);
  for (const { body } of [local(sim), other]) {
    sim.combat.hurt(body, { amount: 9999, type: 'toxic', x: body.x, z: body.z, dot: true });
    assert.ok(body.alive && body.hp > 1);
  }
});

test('Advance Screening reads a room through its shut door, and nobody else does', () => {
  const sim = officeSim();
  const me = local(sim);
  const id = roomNamed(sim, 'Cubicle Farm, Row A');
  const door = sim.floor.interactables.doors.find((entry) => entry.roomId === id);
  const inward = inwardOf(sim, door);
  me.body.setPosition(door.x - inward.x * 1.5, door.z - inward.z * 1.5);
  assert.equal(roomToRead(sim.rooms, me), null);
  give(sim, ['advance_screening']);
  assert.equal(roomToRead(sim.rooms, me).room.id, id);
  assert.equal(sim.rooms.byId(id).state, 'unseen', 'reading opens nothing');
  me.body.setPosition(door.x - inward.x * 3.4, door.z - inward.z * 3.4);
  assert.equal(roomToRead(sim.rooms, me), null, 'too far');
  give(sim, []);
  openDoorOf(sim, id, door);
  assert.equal(roomToRead(sim.rooms, me).room.id, id, 'on hold, anybody can');
});

test('who has stood up, and whose pocket was picked, are in the hash', () => {
  const sim = officeSim();
  const before = hashSim(sim);
  sim.perks.stood.push('c1');
  const stood = hashSim(sim);
  assert.notEqual(stood, before);
  sim.perks.picked.push('c1 intern-1');
  assert.notEqual(hashSim(sim), stood);
});

test('a new floor and a death leave the fight behind, and keep the following', () => {
  const sim = officeSim();
  const me = local(sim);
  Object.assign(me.audience, { roomId: 4, pending: 30, combos: ['a b'], idle: 3, diedIn: [4], peak: 900 });
  changeSheet(me.body.ctx, me, { ...me.sheet, subscribers: 120 });
  endFight(me.audience);
  assert.deepEqual([me.audience.roomId, me.audience.pending, me.audience.combos, me.audience.idle], [null, 0, [], 0]);
  assert.deepEqual(me.audience.diedIn, [4], 'the same floor remembers');
  sim.game.events.emit('floorChanged', {});
  assert.deepEqual(me.audience.diedIn, []);
  assert.deepEqual([me.audience.peak, me.sheet.subscribers], [900, 120]);
});

test('a perk is picked at a cot, and nowhere else', () => {
  const sim = officeSim();
  const me = local(sim);
  changeSheet(me.body.ctx, me, { ...me.sheet, subscribers: 400 });
  const rejected = listen(sim, 'commandRejected');
  const done = listen(sim, 'commandDone');
  const ask = (perkId) => {
    me.intent.command = { type: 'pickPerk', perkId };
    sim.game.step();
  };
  standAtStation(sim, 'cot', 3);
  ask('crowdfunded_vitality');
  assert.deepEqual(rejected.at(-1), { id: 'c1', type: 'pickPerk', reason: 'away' });
  standAtStation(sim, 'cot');
  const { maxHp } = me.body;
  ask('crowdfunded_vitality');
  assert.deepEqual(done, [{ id: 'c1', type: 'pickPerk' }]);
  assert.equal(me.body.maxHp, Math.round(maxHp * 1.08));
  for (const [perkId, reason] of [['educational_programming', 'picked'], ['bulk_mail', 'not_yet'], [{}, 'no_such']]) {
    ask(perkId);
    assert.equal(rejected.at(-1).reason, reason);
  }
});
