// Segments: what the show puts on in a room that was just cleared, and how each ends.

import test from 'node:test';
import assert from 'node:assert/strict';

import { SEGMENTS, SEGMENT_IDS, SEGMENT_TUNING as TUNING, byFloor, segmentWords } from '../../src/game/content/live/segments.js';
import { changeSheet } from '../../src/game/contestants.js';
import { castOf, segmentsOf } from '../../src/game/segments.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { createSim } from '../../src/game/sim.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { hashSim } from '../../src/game/stateHash.js';
import { showFloors, stepFor } from './helpers.mjs';

const SEEDS = Array.from({ length: 60 }, (_, i) => `segment-${i}`);
const seedWith = (id, floor) => SEEDS.find((seed) => segmentsOf(seed)[floor].id === id);
const STEP = 1 / 60;
const BUILT = showFloors();

const ctxOf = (sim) => ({ game: sim.game, combat: sim.combat, events: sim.game.events, rooms: sim.rooms });
const living = (sim, roomId) => [...sim.floor.enemies.enemies.values()].filter((enemy) => enemy.alive && enemy.roomId === roomId);
const killAll = (sim, roomId) => {
  for (const enemy of living(sim, roomId)) sim.combat.hurt(enemy, { amount: 1e6, type: 'blunt', x: enemy.x + 1, z: enemy.z });
  sim.game.hitPause = 0;
};
const free = (sim) => { sim.game.hitPause = 0; for (const { body } of sim.game.contestants) Object.assign(body, { hurtInvuln: 1e6, hp: body.maxHp }); };
const run = (sim, seconds, each = () => {}) => {
  for (let i = 0; i < Math.round(seconds / STEP); i += 1) {
    free(sim);
    each(i);
    sim.game.step();
    if (sim.game.segment === null) return;
  }
};

/** A sim at the sign of this segment, its room cleared by hand. */
function atSign(id, { floor = 2, two = false, gold = 200 } = {}) {
  const seed = seedWith(id, floor);
  const sim = createSim({ seed, floor, ...(two && { contestants: [null, null] }) });
  const heard = [];
  for (const type of ['segmentOffered', 'segmentStarted', 'segmentAgreed', 'segmentWithdrawn', 'segmentOver', 'ridersAttached', 'markHit', 'markMissed', 'roomCleared', 'gearGained', 'parcelGranted']) {
    sim.game.events.on(type, (event) => heard.push({ type, ...event }));
  }
  const rooms = sim.floor.dungeon.rooms.filter(({ role, rank }) => role === 'combat' && !rank);
  const { after } = segmentsOf(seed)[floor];
  for (const { id: roomId, cx, cz } of rooms.slice(0, after)) {
    for (const contestant of sim.game.contestants) contestant.body.setPosition(cx, cz);
    const door = sim.floor.interactables.doors.find((entry) => entry.roomId === roomId);
    if (sim.rooms.byId(roomId).state === 'unseen') sim.game.events.emit('doorOpened', { doorId: door.id, roomId, x: door.x, z: door.z });
    // Some of Floor 6 get up again once.
    for (let i = 0; i < 60 && sim.rooms.byId(roomId).state !== 'cleared'; i += 1) {
      stepFor(sim, 0.05);
      killAll(sim, roomId);
    }
    assert.equal(sim.rooms.byId(roomId).state, 'cleared');
  }
  const { sign } = sim.floor.interactables;
  assert.equal(sign?.segment, id);
  for (const contestant of sim.game.contestants) {
    changeSheet(ctxOf(sim), contestant, { ...contestant.sheet, gold });
    contestant.body.setPosition(sign.x, sign.z);
  }
  sim.pickups.clear();
  return { sim, sign, heard, room: sim.rooms.byId(sign.roomId) };
}
function press(sim, index = 0) {
  sim.game.hitPause = 0; // Something may still be burning where it was fought.
  sim.game.contestants[index].intent.interactPressed = true;
  sim.game.step();
}
/** Everybody at the sign says yes on the same tick. */
function agree(sim) {
  for (const { intent } of sim.game.contestants) intent.interactPressed = true;
  sim.game.step();
}
const over = (heard) => heard.find(({ type }) => type === 'segmentOver');

test('a run has a different segment on each floor until all have been on, and two runs differ', () => {
  for (const seed of SEEDS) {
    const drawn = segmentsOf(seed);
    const ids = Object.entries(drawn).filter(([floor]) => floor <= 10).map(([, { id }]) => id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(ids.length, SEGMENT_IDS.length);
    for (const floor of BUILT) assert.ok(SEGMENTS[drawn[floor].id], `floor ${floor}`);
    assert.ok(!SEGMENTS[drawn[1].id].deal);
    assert.ok(Object.entries(drawn).filter(([floor, { id }]) => floor < 10 && SEGMENTS[id].deal).length <= 1);
    for (const { after } of Object.values(drawn)) assert.ok(after >= 2 && after <= 3);
    assert.deepEqual(segmentsOf(seed), drawn);
  }
  for (const id of SEGMENT_IDS) assert.ok(SEEDS.some((seed) => Object.values(segmentsOf(seed)).some((each) => each.id === id)), id);
});

test('Floor 10 has the one that is left, and no floor before it is dealt another for that', () => {
  const { 10: _, 11: __, 12: _____, 13: ______, 14: ________, 15: fifteen, ...asItWas } = TUNING.after;
  for (const seed of SEEDS) {
    const { 10: last, 11: ___, 12: ____, 13: _______, 14: _________, 15: fifteenth, ...before } = segmentsOf(seed);
    assert.deepEqual(before, segmentsOf(seed, asItWas));
    assert.deepEqual([...Object.values(before).map(({ id }) => id), last.id].sort(), [...SEGMENT_IDS].sort());
    assert.ok(SEGMENTS[last.id].deal, seed);
  }
});

test('Floor 11 plays one again that was on at least six floors before, and changes none for it', () => {
  const { 11: _, 12: __, 13: ____, 14: ______, 15: fifteen, ...asItWas } = TUNING.after;
  const again = new Set();
  for (const seed of SEEDS) {
    const { 11: rerun, 12: ___, 13: _____, 14: _______, 15: fifteenth, ...before } = segmentsOf(seed);
    assert.deepEqual(before, segmentsOf(seed, asItWas));
    const on = Object.entries(before).filter(([, { id }]) => id === rerun.id).map(([floor]) => Number(floor));
    assert.ok(on.length === 1 && on[0] <= 5, `${seed}: ${rerun.id} was on Floor ${on}`);
    assert.ok(!SEGMENTS[rerun.id].deal, seed);
    again.add(rerun.id);
  }
  assert.ok(again.size > 1, 'and not the same for every run');
});

test('its words have every number filled in, and every monster of it exists', () => {
  for (const id of SEGMENT_IDS) {
    for (const floor of (SEGMENTS[id].deal ? [...TUNING.deals, 7, 8, 9, 10, 11, 12, 13, 14, 15] : [...BUILT, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])) {
      const words = Object.values(segmentWords(id, floor));
      for (const text of words) assert.ok(!/[{}]|undefined|NaN|\[object/.test(text), text);
      assert.ok(words[0].length <= 22);
    }
  }
  for (const floor of BUILT) for (const kind of TUNING.cast[floor]) assert.ok(LIVE_MONSTERS[kind], kind);
});

test('a floor nobody has written numbers for still has some, and a cast', () => {
  assert.deepEqual([0, 1, 2, 4, 9].map((floor) => byFloor({ 1: 'a', 2: 'b', 5: 'c' }, floor)), ['a', 'a', 'b', 'b', 'c']);
  const rooms = FLOORS[2].build({ seed: 'cast' }).rooms;
  assert.deepEqual(castOf(2, rooms), TUNING.cast[2]);
  const own = castOf(99, rooms);
  assert.equal(own.length, 3);
  for (const kind of own) assert.ok(LIVE_MONSTERS[kind] && !LIVE_MONSTERS[kind].boss, kind);
  assert.equal(segmentsOf('any')[99], undefined);
});

test('nobody has to play: the room is clear, its doors are open, and the sign stays', () => {
  const { sim, room } = atSign('wager');
  stepFor(sim, 5);
  assert.equal(room.state, 'cleared');
  assert.ok(sim.floor.interactables.doors.filter(({ roomId }) => roomId === room.id).every(({ collider }) => !collider));
  assert.ok(sim.floor.interactables.sign);
  assert.equal(sim.game.segment, null);
});

test('Double or Nothing: beaten in time it pays three times the stake, and the room opens again', () => {
  const { sim, room, heard } = atSign('wager');
  const { sheet: { gold } } = sim.game.contestants[0];
  press(sim);
  assert.equal(room.state, 'live');
  assert.equal(sim.game.contestants[0].sheet.gold, gold - TUNING.wager.stake[2]);
  let most = 0;
  run(sim, 20, () => {
    most = Math.max(most, living(sim, room.id).length);
    if (sim.game.segment.phase === 'on') killAll(sim, room.id);
  });
  assert.equal(most, TUNING.wager.count[2]);
  assert.equal(over(heard).won, true);
  assert.equal(room.state, 'cleared');
  assert.equal(sim.pickups.coins.reduce((sum, { value }) => sum + value, 0) + sim.game.contestants[0].sheet.gold, gold + TUNING.wager.stake[2] * 2);
  assert.equal(heard.filter(({ type, roomId }) => type === 'roomCleared' && roomId === room.id).length, 1, 'a room pays once');
});

test('Double or Nothing: out of time the stake is gone, and so are the monsters', () => {
  const { sim, room, heard } = atSign('wager');
  press(sim);
  run(sim, 60);
  assert.equal(over(heard).won, false);
  assert.equal(room.state, 'cleared');
  assert.equal(living(sim, room.id).length, 0);
  assert.equal(sim.game.contestants[0].sheet.gold, 200 - TUNING.wager.stake[2]);
  stepFor(sim, 0.5);
  assert.ok(sim.floor.interactables.doors.filter(({ roomId }) => roomId === room.id).every(({ collider }) => !collider));
});

test('it costs nobody more than they carry', () => {
  const { sim } = atSign('wager', { gold: 7 });
  press(sim);
  assert.equal(sim.game.contestants[0].sheet.gold, 0);
});

test('Hit Your Marks: each mark can be reached in its time, pays, and goes off behind whoever took it', () => {
  // Floor 10 has what is left after the floors before it, and that is never one that is played.
  for (const floor of BUILT.filter((each) => each !== 10)) {
    const { sim, heard } = atSign('marks', { floor });
    const { body } = sim.game.contestants[0];
    press(sim);
    let last = null;
    let zones = 0;
    run(sim, 60, () => {
      const { mark } = sim.game.segment;
      zones = Math.max(zones, sim.fields.zones.length);
      if (!mark || mark === last) return;
      assert.ok(Math.hypot(mark.x - body.x, mark.z - body.z) < 7.6 * mark.total * 0.6, 'a short run');
      assert.ok(sim.collision.isFree(mark.x, mark.z, body.radius, { as: 'contestant' }));
      last = mark;
      body.setPosition(mark.x, mark.z);
    });
    assert.equal(heard.filter(({ type }) => type === 'markHit').length, 8);
    assert.ok(zones > 0);
    assert.deepEqual([over(heard).won, over(heard).gold, over(heard).parcel], [true, 8 * TUNING.marks.each[floor], true]);
  }
  assert.ok(TUNING.marks.blast.delay >= 0.4);
});

test('Hit Your Marks: one who stands still misses them all, and it ends', () => {
  const { sim, heard, room } = atSign('marks');
  press(sim);
  sim.game.contestants[0].body.setPosition(room.id && sim.floor.dungeon.rooms[room.id].x + 1, sim.floor.dungeon.rooms[room.id].z + 1);
  run(sim, 60);
  assert.equal(over(heard).won, false);
  assert.equal(room.state, 'cleared');
});

test('the blast of a mark hurts who stands in it, and nobody who has left', () => {
  const { sim } = atSign('marks');
  const [{ body }] = sim.game.contestants;
  press(sim);
  while (!sim.game.segment.mark) { sim.game.hitPause = 0; sim.game.step(); }
  const { x, z } = sim.game.segment.mark;
  body.setPosition(x, z);
  body.hurtInvuln = 0;
  const before = body.hp;
  stepFor(sim, 1.2);
  assert.ok(before - body.hp >= 5, `${before} to ${body.hp}`);
});

test('Hold the Shot: the clock of the light runs only with somebody in it', () => {
  const { sim, room, heard } = atSign('hold');
  const [{ body }] = sim.game.contestants;
  press(sim);
  const { spot } = sim.game.segment;
  const { x, z } = sim.floor.dungeon.rooms[room.id];
  run(sim, 6, () => { body.setPosition(x + 1, z + 1); });
  assert.equal(sim.game.segment.held, 0);
  run(sim, TUNING.hold.need + 1, () => { body.setPosition(spot.x, spot.z); });
  assert.deepEqual([over(heard).won, over(heard).parcel], [true, true]);
  assert.equal(living(sim, room.id).length, 0);
});

test('Hold the Shot: with nobody in the light it ends by itself', () => {
  const { sim, room, heard } = atSign('hold');
  press(sim);
  const { x, z } = sim.floor.dungeon.rooms[room.id];
  run(sim, 80, () => { sim.game.contestants[0].body.setPosition(x + 1, z + 1); });
  assert.equal(over(heard).won, false);
  assert.equal(room.state, 'cleared');
});

test('Unclaimed Property: a rare piece now, and riders in the next room until it is cleared', () => {
  const { sim, heard } = atSign('property');
  press(sim);
  assert.equal(sim.game.segment, null, 'there is nothing to play');
  assert.equal(heard.filter(({ type, from }) => type === 'gearGained' && from === 'property').length, 1);
  const next = sim.floor.dungeon.rooms.find(({ role, id, monsters }) => role === 'combat' && monsters.length > 2 && sim.rooms.byId(id).state !== 'cleared');
  const enter = () => {
    const door = sim.floor.interactables.doors.find((entry) => entry.roomId === next.id);
    sim.game.events.emit('doorOpened', { doorId: door.id, roomId: next.id, x: door.x, z: door.z });
    sim.game.contestants[0].body.setPosition(next.cx, next.cz);
    sim.game.step();
    return living(sim, next.id).filter(({ rider }) => rider);
  };
  const first = enter();
  assert.ok(first.length >= 2, `${first.length}`);
  for (const { maxHp, kind } of first) assert.ok(maxHp > LIVE_MONSTERS[kind].hp);
  const said = (list) => list.map(({ kind, rider }) => `${kind} ${rider}`).sort();
  sim.rooms.reset(next.id);
  assert.deepEqual(said(enter()), said(first), 'the same ones, if it has to be fought again');
  stepFor(sim, 0.1);
  for (let i = 0; i < 40 && sim.rooms.byId(next.id).state !== 'cleared'; i += 1) { killAll(sim, next.id); stepFor(sim, 0.05); }
  assert.equal(sim.segments.lien, null);
});

test('Mutual Liability: hits land harder both ways, for whoever signed, until the stairs', () => {
  const { sim } = atSign('liability', { two: true });
  const [a, b] = sim.game.contestants;
  const dealt = (source, target) => {
    target.hurtInvuln = 0;
    target.hp = target.maxHp;
    const { damage } = sim.combat.hurt(target, { amount: 20, type: 'blunt', source, x: target.x + 1, z: target.z, flat: true });
    sim.game.hitPause = 0;
    return damage;
  };
  const monster = { id: 'someone', side: 'monster' };
  const before = [dealt(monster, a.body), dealt(monster, b.body)];
  press(sim, 0);
  assert.deepEqual(sim.segments.signed, [a.id]);
  assert.ok(sim.floor.interactables.sign, 'the other may still sign');
  assert.ok(Math.abs(dealt(monster, a.body) / before[0] - 1.35) < 0.06);
  assert.equal(dealt(monster, b.body), before[1]);
  press(sim, 0);
  assert.deepEqual(sim.segments.signed, [a.id], 'once each');
  press(sim, 1);
  assert.equal(sim.floor.interactables.sign, null);
  sim.goToFloor(3);
  assert.deepEqual(sim.segments.signed, []);
});

test('everybody down during one: the room is clear when they wake, and pays nothing', () => {
  const { sim, room, heard } = atSign('hold');
  const [{ body }] = sim.game.contestants;
  press(sim);
  stepFor(sim, 5);
  body.hurtInvuln = 0;
  sim.combat.hurt(body, { amount: 1e6, type: 'blunt', x: body.x + 1, z: body.z });
  assert.equal(sim.game.gameState, 'deathCard');
  for (let i = 0; i < 1200 && sim.game.gameState !== 'playing'; i += 1) { sim.game.hitPause = 0; sim.game.step(); }
  sim.game.step();
  assert.equal(sim.game.segment, null);
  assert.equal(room.state, 'cleared');
  assert.equal(living(sim, room.id).length, 0);
  assert.deepEqual([over(heard).won, over(heard).gold], [false, 0]);
});

test('a way out ends one, and leaves the room clear', () => {
  const { sim, room, heard } = atSign('wager');
  press(sim);
  stepFor(sim, 4);
  sim.rooms.backOut(room.id, sim.game.contestants);
  stepFor(sim, 0.1);
  assert.equal(room.state, 'cleared');
  assert.equal(over(heard).won, false);
});

test('a partner who is elsewhere is brought in, and each is paid', () => {
  const { sim, room, heard } = atSign('hold', { two: true });
  const [, b] = sim.game.contestants;
  const start = sim.floor.dungeon.rooms[sim.floor.dungeon.startRoomId];
  agree(sim);
  b.body.setPosition(start.cx, start.cz);
  const { spot } = sim.game.segment;
  run(sim, 40, () => { sim.game.contestants[0].body.setPosition(spot.x, spot.z); });
  assert.equal(over(heard).won, true);
  assert.equal(sim.rooms.roomAt(b.body)?.id, room.id);
  assert.deepEqual(heard.filter(({ type, from }) => type === 'parcelGranted' && from === 'segment').map(({ id }) => id).sort(), sim.game.contestants.map(({ id }) => id).sort());
});

test('one is played the same twice', () => {
  for (const id of SEGMENT_IDS) {
    const hashes = [0, 1].map(() => {
      const { sim } = atSign(id);
      press(sim);
      stepFor(sim, 8);
      return hashSim(sim);
    });
    assert.equal(hashes[0], hashes[1], id);
  }
});

test('whoever plays one starts it and ends it with full Health, and a deal mends nobody', () => {
  const { sim } = atSign('marks', { two: true });
  const hurt = () => { for (const { body } of sim.game.contestants) body.hp = 10; };
  const full = () => sim.game.contestants.every(({ body }) => body.hp === body.maxHp);
  hurt();
  agree(sim);
  assert.ok(full());
  hurt();
  run(sim, 40, () => { if (sim.game.segment) hurt(); });
  assert.equal(sim.game.segment, null);
  assert.ok(full());
  const deal = atSign('liability');
  const { body } = deal.sim.game.contestants[0];
  body.hp = 10;
  press(deal.sim);
  assert.equal(body.hp, 10);
});

test('a death in one, or with its sign still up, ends in waking by the cot and nothing half done', () => {
  for (const id of ['wager', 'marks', 'hold']) {
    for (const started of [true, false]) {
      const { sim, room } = atSign(id, { two: true });
      const cot = sim.floor.interactables.stations.find(({ station }) => station === 'cot');
      for (const contestant of sim.game.contestants) contestant.cotRoomId = cot.roomId;
      if (started) agree(sim);
      stepFor(sim, 5);
      for (const { body } of sim.game.contestants) {
        for (let i = 0; i < 200 && body.alive; i += 1) {
          sim.combat.hurt(body, { amount: 1e6, type: 'blunt', x: 0, z: 0, bypassGuard: true });
          stepFor(sim, 1 / 60);
        }
      }
      assert.equal(sim.game.gameState, 'deathCard', id);
      stepFor(sim, 4.3);
      assert.equal(sim.game.gameState, 'playing');
      for (const { body } of sim.game.contestants) assert.equal(sim.rooms.roomAt(body)?.id, cot.roomId, id);
      assert.deepEqual([sim.game.segment, room.state, room.encore, room.barred], [null, 'cleared', false, false]);
      assert.equal(sim.floor.interactables.sign === null, started);
      assert.ok(![...sim.floor.enemies.enemies.values()].some(({ alive, roomId }) => alive && roomId === room.id));
    }
  }
});

test('one plays on, and is paid, when the other leaves the game in the middle of one', () => {
  for (const [id, who] of [['hold', 0], ['hold', 1], ['marks', 0], ['wager', 1]]) {
    const { sim, heard } = atSign(id, { two: true });
    agree(sim);
    stepFor(sim, 5);
    const gone = sim.game.contestants[who];
    const [stays] = sim.game.contestants.filter((contestant) => contestant !== gone);
    sim.game.localId = stays.id;
    sim.game.removeContestant(gone.id);
    run(sim, 60, () => {
      const { segment } = sim.game;
      const at = segment?.spot ?? segment?.mark;
      if (at) stays.body.setPosition(at.x, at.z);
      if (id === 'wager' && segment) killAll(sim, segment.roomId);
    });
    assert.equal(sim.game.segment, null, id);
    assert.equal(over(heard)?.won, true, id);
  }
});

// ---- With company, everybody has to agree ----------------------------------------------

const signOf = (sim) => sim.floor.interactables.sign;
const goldOf = (sim) => sim.game.contestants.map(({ sheet }) => sheet.gold);
const heardOf = (heard, type) => heard.filter((event) => event.type === type).map(({ id }) => id);

test('one press of two starts nothing and takes nothing; the second starts it and takes both stakes', () => {
  const { sim, heard } = atSign('wager', { two: true });
  const [a, b] = sim.game.contestants;
  press(sim, 1);
  stepFor(sim, 1);
  assert.deepEqual([sim.game.segment, goldOf(sim), signOf(sim).agreed], [null, [200, 200], [b.id]]);
  assert.deepEqual(heardOf(heard, 'segmentAgreed'), [b.id]);
  assert.equal(heard.find(({ type }) => type === 'segmentAgreed').room, sim.floor.dungeon.rooms[signOf(sim).roomId].name);
  press(sim, 0);
  assert.equal(sim.game.segment.id, 'wager');
  const { stake } = TUNING.wager;
  assert.deepEqual(goldOf(sim), [200 - stake[2], 200 - stake[2]]);
  assert.deepEqual(sim.game.segment.stakes, { [a.id]: stake[2], [b.id]: stake[2] });
});

test('a yes is taken back by a second press, by walking off, and by going down', () => {
  const { sim, heard } = atSign('hold', { two: true });
  const [a, b] = sim.game.contestants;
  const { x, z } = signOf(sim);
  press(sim, 0);
  press(sim, 0);
  assert.deepEqual(signOf(sim).agreed, []);
  press(sim, 1);
  assert.equal(sim.game.segment, null, 'the first has gone back on it');
  b.body.setPosition(x + TUNING.near + 0.5, z);
  stepFor(sim, 0.1);
  assert.deepEqual(signOf(sim).agreed, []);
  press(sim, 0);
  Object.assign(a.body, { hurtInvuln: 0 });
  sim.combat.hurt(a.body, { amount: 1e6, type: 'blunt', x: 0, z: 0, bypassGuard: true });
  sim.game.hitPause = 0;
  stepFor(sim, 0.1);
  assert.equal(a.body.alive, false);
  assert.deepEqual([signOf(sim).agreed, sim.game.segment], [[], null]);
  assert.deepEqual(heardOf(heard, 'segmentWithdrawn'), [a.id, b.id, a.id]);
});

test('one who is down cannot agree, and the sign waits until they are up', () => {
  const { sim } = atSign('marks', { two: true });
  const [a, b] = sim.game.contestants;
  b.body.hurtInvuln = 0;
  sim.combat.hurt(b.body, { amount: 1e6, type: 'blunt', x: 0, z: 0, bypassGuard: true });
  sim.game.hitPause = 0;
  sim.game.step();
  press(sim, 0);
  press(sim, 1);
  assert.deepEqual([signOf(sim).agreed, sim.game.segment], [[a.id], null]);
  // By the sign and by Ben, until he is up.
  a.body.setPosition(b.body.x + 0.8, b.body.z);
  for (let i = 0; i < 20 / STEP && !b.body.alive; i += 1) sim.game.step();
  assert.ok(b.body.alive);
  assert.deepEqual(signOf(sim).agreed, [a.id]);
  press(sim, 1);
  assert.equal(sim.game.segment.id, 'marks');
});

test('two presses on one tick start it once', () => {
  const { sim, heard } = atSign('marks', { two: true });
  agree(sim);
  assert.equal(sim.game.segment.id, 'marks');
  assert.equal(heardOf(heard, 'segmentStarted').length, 1);
});

test('whoever is left when the other leaves decides alone', () => {
  const asked = atSign('hold', { two: true });
  const [a, b] = asked.sim.game.contestants;
  press(asked.sim, 0);
  asked.sim.game.removeContestant(b.id);
  stepFor(asked.sim, 0.1);
  assert.equal(asked.sim.game.segment.id, 'hold', `${a.id} had said yes`);
  const { sim } = atSign('hold', { two: true });
  sim.game.removeContestant(sim.game.contestants[1].id);
  stepFor(sim, 0.1);
  assert.equal(sim.game.segment, null);
  press(sim);
  assert.equal(sim.game.segment.id, 'hold');
});

test('Unclaimed Property takes everybody too, and Mutual Liability each alone', () => {
  const { sim, heard } = atSign('property', { two: true });
  press(sim);
  assert.deepEqual([sim.segments.lien, heardOf(heard, 'gearGained').length], [null, 0]);
  press(sim, 1);
  assert.equal(sim.segments.lien, 'next');
  const deal = atSign('liability', { two: true }).sim;
  press(deal, 1);
  assert.deepEqual(deal.segments.signed, [deal.game.contestants[1].id]);
});

test('a yes is in the hash, whoever was first, and the stairs end an offer nobody took', () => {
  const said = (order) => {
    const { sim } = atSign('hold', { two: true });
    const plain = hashSim(sim);
    order.forEach((i) => press(sim, i));
    return { sim, plain };
  };
  const { sim, plain } = said([0]);
  assert.notEqual(hashSim(sim), plain);
  assert.equal(hashSim(sim), hashSim(said([0]).sim));
  assert.doesNotThrow(() => structuredClone(sim.floor.interactables.snapshot()));
  sim.goToFloor(3);
  assert.equal(signOf(sim), null);
  stepFor(sim, 0.1);
  assert.equal(sim.game.segment, null);
});

test('everybody is patched up in full, also one whom healing does less for', () => {
  for (const race of ['animatronic', 'closet_skeleton', 'human']) {
    const { sim } = atSign('marks');
    const [contestant] = sim.game.contestants;
    changeSheet(ctxOf(sim), contestant, { ...contestant.sheet, race });
    contestant.body.hp = 1;
    press(sim);
    assert.equal(contestant.body.hp, contestant.body.maxHp, race);
  }
});

test('a Changeling takes off what it wore, and goes bare no longer, as a segment ends', () => {
  const { sim, heard } = atSign('marks');
  const [contestant] = sim.game.contestants;
  changeSheet(ctxOf(sim), contestant, { ...contestant.sheet, race: 'off_brand_mascot' });
  press(sim);
  Object.assign(contestant.body, { hide: 'fire', bare: contestant.derived.bareTaken });
  assert.ok(contestant.body.bare > 1);
  run(sim, 60);
  assert.ok(over(heard));
  assert.deepEqual([contestant.body.hide, contestant.body.bare], [null, 1]);
});

test('no sign and no light stands on a trap, in any room of any floor', () => {
  for (const floor of BUILT) {
    const sim = createSim({ seed: 'traps', floor });
    for (const { id, role, rank, name } of sim.floor.dungeon.rooms) {
      if (role !== 'combat' || rank) continue;
      sim.segments.open(id, 'hold');
      const { x, z } = signOf(sim);
      assert.ok(!sim.floor.navGrid.isHazardAt(x, z), `floor ${floor}, ${name}`);
      assert.equal(sim.rooms.roomAt({ x, z })?.id, id);
    }
  }
});
