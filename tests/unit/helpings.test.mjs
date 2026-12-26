// The Second Helping comes to pieces, is cleared up, or is not, and gets up once: helpings.js. It has its own
// room of Floor 14 here, or the practice room with something to be under in a corner of it.

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAttack } from '../../src/game/attacks.js';
import { pieceWorth } from '../../src/game/botPlate.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { PIECE_RADIUS } from '../../src/game/helpings.js';
import { hashSim } from '../../src/game/stateHash.js';
import { newWorld } from '../../src/game/worldSave.js';
import { MEMBERS, enterRoom, local, monstersIn, reloaded, worldSim } from './helpers.mjs';
import { coverWith, lookIn } from './kitchenHelpers.mjs';
import { STEP, duel, only } from './monsterHelpers.mjs';

const KIND = 'second_helping';
const { pieces: PIECES, back: BACK, second: SECOND, each: EACH, after: AFTER } = LIVE_MONSTERS[KIND].helpings;
const TOLD = ['pieceOff', 'pieceCleared', 'piecesBack', 'pieFell', 'secondHelping', 'kill', 'roomCleared', 'bossPhase'];
const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Seconds of the game, with nobody hurt meanwhile. */
function pass(sim, seconds) {
  for (let t = 0; t < seconds - 1e-9; t += STEP) {
    for (const { body } of sim.game.contestants) if (body.alive) body.hurtInvuln = 1;
    while (sim.game.hitPause > 0) sim.game.step(); // A hard blow holds the clock.
    sim.game.step();
  }
}

/** What is told of it from here on, as { name, … }, and a way to ask for one name. */
function listen(sim) {
  const told = [];
  for (const name of TOLD) sim.game.events.on(name, (event) => { if (name !== 'kill' || event.kind === KIND) told.push({ ...event, name }); });
  return { told, names: (name) => told.filter((event) => event.name === name) };
}

/** The last fight, begun, with so many contestants. */
function lastFight({ count = 1, sim = worldSim({ world: { ...newWorld('pie'), floor: 14 }, members: MEMBERS.slice(0, count) }) } = {}) {
  sim.game.hasKey = true;
  const { dungeon } = sim.floor;
  const room = dungeon.rooms[dungeon.exitRoomId];
  const heard = listen(sim);
  enterRoom(sim, room.id);
  const { body } = local(sim);
  sim.game.contestants.slice(1).forEach((other, i) => other.body.setPosition(body.x + 0.8 * (i + 1), body.z, 0));
  pass(sim, 0.2);
  const [boss] = monstersIn(sim, room.id);
  assert.equal(boss.held, false);
  only(boss);
  return { sim, roomId: room.id, boss, body, ...heard };
}

/** One in the practice room, that does nothing, with a contestant so far in front of it. */
function pie(gap = 9) {
  const { sim, body, enemy: boss } = duel(KIND, { gap });
  coverWith(sim, [{ x: -13, z: -13 }]);
  only(boss);
  pass(sim, STEP);
  return { sim, body, boss, ...listen(sim) };
}

/** Take this share of its Health off it. */
function take(sim, boss, share, { body, id } = local(sim)) {
  sim.combat.hurt(boss, { amount: boss.maxHp * share, type: 'emotional', x: body.x, z: body.z, source: sim.combat.byId(id), bypassGuard: true, flat: true });
  pass(sim, STEP);
}
const beat = (sim, boss, who) => take(sim, boss, 9, who);
const swing = (more = {}) => ({
  id: 'swing', hits: 'foes', heavy: false, hitPause: 0, shake: 0, shape: { kind: 'arc', range: 2, arcHalf: 0.8 }, effects: [{ kind: 'damage', type: 'sharp', amount: 10 }], ...more,
});
/** Attack along a facing from where the contestant stands. */
const attack = (sim, body, facing, more) => resolveAttack(sim.floor.enemies.ctx, { source: body, record: swing(more), origin: { x: body.x, z: body.z }, facing });
/** Stand this far short of a piece with the pie out of reach behind it. The way to face. */
function standBy(body, boss, piece, gap) {
  const away = Math.atan2(piece.x - boss.x, piece.z - boss.z);
  body.setPosition(piece.x + Math.sin(away) * gap, piece.z + Math.cos(away) * gap, 0);
  return away + Math.PI;
}

/** Beat whatever is left of it whenever it is up, until its room is won. */
function finishIt({ sim, roomId, boss, names }) {
  for (let t = 0; t < 40 && sim.rooms.byId(roomId).state !== 'cleared'; t += 0.25) {
    if (boss.alive && !boss.ebbed) beat(sim, boss);
    only(boss);
    pass(sim, 0.25);
  }
  assert.equal(sim.rooms.byId(roomId).state, 'cleared');
  assert.deepEqual([boss.alive, names('kill').length, names('roomCleared').length, names('secondHelping').length], [false, 1, 1, 1]);
}

test('a piece comes off for each tenth it loses, and lies clear of it and of the others', () => {
  const { sim, boss } = lastFight();
  for (let i = 1; i < PIECES; i += 1) {
    take(sim, boss, 0.0995);
    assert.equal(boss.cloth.length, i - 1);
    take(sim, boss, 0.0005);
    assert.equal(boss.cloth.length, i);
  }
  for (const [i, piece] of boss.cloth.entries()) {
    assert.ok(gapBetween(piece, boss) > 1.9 && gapBetween(piece, boss) < 5.4);
    assert.ok(sim.collision.isFree(piece.x, piece.z, PIECE_RADIUS));
    for (const other of boss.cloth.slice(i + 1)) assert.ok(gapBetween(piece, other) >= PIECE_RADIUS * 2);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(boss.cloth)), boss.cloth);
});

test('one big blow has as many off as it was worth', () => {
  const { sim, boss, names } = pie();
  take(sim, boss, 0.47);
  assert.deepEqual([boss.cloth.length, boss.off, names('pieceOff').length], [4, 4, 4]);
});

test('a swing, a shot in passing, a line, a dash, a beam and a circle clear a piece, and are worth nothing by it', () => {
  const ways = {
    swing: [1.4, {}],
    line: [3, { shape: { kind: 'line', length: 4, width: 0.6 } }],
    circle: [1, { shape: { kind: 'circle', range: 0, radius: 1.4 } }],
    beam: [3, { shape: { kind: 'beam', range: 6, width: 0.4 } }],
    shot: [3, { shape: { kind: 'projectile', speed: 12, range: 8, radius: 0.15, burst: 0.2 } }],
    pot: [1, { shape: { kind: 'circle', range: 0, radius: 1.4, delay: 0.3 } }],
  };
  for (const [way, [gap, more]] of Object.entries(ways)) {
    const { sim, body, boss, names } = pie();
    take(sim, boss, 0.31);
    const counts = [];
    for (const name of ['hit', 'blocked', 'swingHit', 'effectsLanded']) sim.game.events.on(name, () => counts.push(name));
    const [piece] = boss.cloth;
    const { hp } = boss;
    const facing = standBy(body, boss, piece, gap);
    attack(sim, body, facing, more);
    pass(sim, 0.35);
    assert.ok(!boss.cloth.some(({ id }) => id === piece.id), way);
    assert.equal(names('pieceCleared')[0].by, body.id);
    if (['swing', 'line', 'circle', 'pot'].includes(way)) assert.deepEqual([boss.hp, counts], [hp, []], way);
  }
});

test('what does no harm clears nothing, nor does what the monsters do, nor a blow from behind a wall', () => {
  const { sim, body, boss } = pie();
  take(sim, boss, 0.11);
  const [piece] = boss.cloth;
  const facing = standBy(body, boss, piece, 1.2);
  attack(sim, body, facing, { effects: [{ kind: 'slow', seconds: 1 }] });
  attack(sim, body, facing, { hits: 'allies' });
  sim.fields.spawnZone({ source: boss, record: swing({ hits: 'all', shape: { kind: 'circle', range: 0, radius: 2 } }), x: piece.x, z: piece.z });
  pass(sim, 0.2);
  assert.equal(boss.cloth.length, 1);
});

test('nobody aims at a piece, and nothing it meets there stops a shot', () => {
  const { sim, body, boss } = pie();
  take(sim, boss, 0.11);
  const [piece] = boss.cloth;
  const facing = standBy(body, boss, piece, 2.5);
  const { hp } = boss;
  attack(sim, body, facing, { shape: { kind: 'projectile', speed: 14, range: 12, radius: 0.2, burst: 0.2 } });
  pass(sim, 1);
  assert.equal(boss.cloth.length, 0);
  assert.ok(boss.hp < hp, 'it went on to the pie');
});

test('as the Cook looks in, each piece that lies there goes back with a third of what it came off with', () => {
  const { sim, boss, body, names } = pie();
  take(sim, boss, 0.35);
  attack(sim, body, standBy(body, boss, boss.cloth[0], 1), {});
  assert.equal(boss.cloth.length, 2);
  const { hp } = boss;
  lookIn(sim);
  assert.deepEqual([boss.cloth.length, boss.off, names('piecesBack')[0].count], [0, 1, 2]);
  assert.ok(Math.abs(boss.hp - hp - (2 * BACK * boss.maxHp) / PIECES) < 2);
  // The next comes off as far on as it would have.
  take(sim, boss, 0.049);
  assert.equal(boss.cloth.length, 0);
  take(sim, boss, 0.003);
  assert.equal(boss.cloth.length, 1);
  sim.game.events.emit('cookLooks', { roomId: 7, caught: [], moved: [] });
  assert.equal(boss.cloth.length, 1, 'that was another room');
});

test('however often she looks in, it can be beaten: she gives it back a third of what was taken at the most', () => {
  const { sim, boss } = pie();
  let blows = 0;
  while (boss.hp > boss.maxHp * 0.1 && blows < 40) {
    take(sim, boss, 0.05);
    lookIn(sim);
    blows += 1;
  }
  assert.ok(blows < 30, `${blows}`);
});

for (const count of [1, 2]) {
  test(`${count} of them beat it, and what is left on the cloth gets up, once: with a third, and a twentieth for each piece`, () => {
    for (const left of [9, 4, 0]) {
      const fight = lastFight({ count });
      const { sim, boss, roomId, names } = fight;
      take(sim, boss, 0.95);
      boss.cloth.splice(left);
      beat(sim, boss, sim.game.contestants.at(-1));
      assert.deepEqual([boss.alive, boss.ebbed, boss.held], [true, true, true]);
      assert.equal(sim.combat.hurt(boss, { amount: 50, type: 'sharp', x: 0, z: 0 }), null, 'nothing reaches it');
      pass(sim, AFTER - 0.2);
      assert.ok(boss.ebbed && sim.rooms.byId(roomId).state === 'live' && names('kill').length === 0);
      pass(sim, 0.3);
      assert.deepEqual([boss.ebbed, boss.held, boss.again, boss.cloth], [false, false, true, []]);
      assert.ok(Math.abs(boss.hp / boss.maxHp - SECOND - EACH * left) < 0.001, `${boss.hp / boss.maxHp}`);
      take(sim, boss, 0.2);
      assert.equal(boss.cloth.length, 0, 'it has no more pieces');
      finishIt(fight);
      const [{ by }] = names('kill');
      assert.equal(by, local(sim).id);
      assert.equal(names('bossPhase').length, 1);
    }
  });
}

test('a piece that is cleared while it lies there is a piece less that gets up', () => {
  const { sim, boss, body } = pie();
  take(sim, boss, 0.55);
  beat(sim, boss);
  assert.equal(boss.cloth.length, PIECES - 1, 'the rest of it came off with the last blow');
  attack(sim, body, standBy(body, boss, boss.cloth[0], 1), {});
  const left = boss.cloth.length;
  assert.ok(left < PIECES - 1);
  pass(sim, AFTER + 0.1);
  assert.ok(Math.abs(boss.hp / boss.maxHp - SECOND - EACH * left) < 0.001);
});

test('the Cook does nothing to one that has fallen in, nor to what gets up', () => {
  const { sim, boss, names } = pie();
  beat(sim, boss);
  lookIn(sim);
  assert.ok(boss.ebbed && boss.cloth.length === PIECES - 1);
  pass(sim, AFTER + 0.1);
  lookIn(sim);
  assert.equal(names('piecesBack').length, 0);
});

test('with no Cook on the floor, with nobody near and with every piece cleared it gets up all the same, and can be beaten for good', () => {
  const { sim, body, boss, names } = pie();
  sim.cook.load(null);
  body.setPosition(12, 12, 0);
  beat(sim, boss);
  boss.cloth.length = 0;
  body.setPosition(-12, -12, 0);
  pass(sim, AFTER + 0.1);
  assert.equal(boss.ebbed, false);
  beat(sim, boss);
  assert.deepEqual([boss.alive, names('kill').length], [false, 1]);
});

test('a burn can beat it as well as a blow, both times, and nothing it had on it gets up with it', () => {
  const fight = lastFight();
  const { sim, boss, names } = fight;
  const burn = () => {
    boss.hp = 1;
    sim.combat.applyStatus(boss, 'burning', 6, { source: sim.combat.byId(local(sim).id) });
    for (let i = 0; i < 120 && boss.alive && !boss.ebbed; i += 1) pass(sim, STEP);
  };
  burn();
  assert.ok(boss.ebbed);
  pass(sim, AFTER + 0.1);
  assert.deepEqual([boss.ebbed, boss.statuses], [false, {}]);
  burn();
  pass(sim, 0.1);
  assert.deepEqual([boss.alive, names('kill').length, sim.rooms.byId(fight.roomId).state], [false, 1, 'cleared']);
});

test('one of two down, the other can end it', () => {
  const fight = lastFight({ count: 2 });
  const { sim, boss } = fight;
  take(sim, boss, 0.5);
  const [one] = sim.game.contestants;
  sim.combat.hurt(one.body, { amount: 99999, type: 'blunt', x: one.body.x + 1, z: one.body.z });
  one.body.hurtInvuln = 0;
  finishIt(fight);
});

test('everybody down and in again: it is whole, with nothing on the cloth, and gets up once as before', () => {
  for (const under of [false, true]) {
    const fight = lastFight({ count: 2 });
    const { sim, boss, roomId } = fight;
    beat(sim, boss);
    if (!under) pass(sim, AFTER + 0.5);
    for (const { body } of sim.game.contestants) {
      body.hurtInvuln = 0;
      sim.combat.hurt(body, { amount: 99999, type: 'blunt', x: body.x + 1, z: body.z });
    }
    for (let i = 0; i < 60 * 10 && (sim.game.gameState !== 'playing' || i < 5); i += 1) sim.game.step();
    assert.equal(sim.game.gameState, 'playing');
    const [fresh, ...more] = monstersIn(sim, roomId);
    assert.deepEqual([fresh.kind, more.length, fresh.hp, fresh.again, fresh.cloth, fresh.ebbed], [KIND, 0, fresh.maxHp, false, [], false]);
    enterRoom(sim, roomId);
    sim.game.contestants[1].body.setPosition(local(sim).body.x + 0.8, local(sim).body.z, 0);
    pass(sim, 0.2);
    fight.told.length = 0;
    finishIt({ ...fight, boss: fresh });
  }
});

test('saved and loaded in the middle of it, the fight is there to be begun again; won, it stays won', () => {
  const fight = lastFight();
  take(fight.sim, fight.boss, 0.5);
  const again = lastFight({ sim: reloaded(fight.sim) });
  assert.deepEqual([again.boss.hp, again.boss.cloth], [again.boss.maxHp, []]);
  finishIt(again);
  const after = reloaded(again.sim);
  assert.deepEqual([after.rooms.byId(again.roomId).state, monstersIn(after, again.roomId)], ['cleared', []]);
});

test('the bar at the top stays through it all, and fills as it gets up', () => {
  const { sim, boss } = lastFight();
  beat(sim, boss);
  const bars = [];
  while (boss.ebbed) {
    pass(sim, 0.25);
    assert.equal(sim.game.boss.id, boss.id);
    bars.push(sim.game.boss.hp);
  }
  assert.ok(bars.every((hp, i) => i === 0 || hp >= bars[i - 1]));
});

test('it is paid for once', () => {
  const paid = (kind) => {
    const fight = lastFight();
    const { sim, boss, names } = fight;
    const got = [];
    sim.game.events.on('goldDropped', ({ gold, amount }) => got.push(gold ?? amount));
    if (kind) take(sim, boss, 0.6);
    finishIt(fight);
    return [names('kill').length, got.length];
  };
  assert.deepEqual(paid(true), paid(false));
});

test('it is in the hash, and the same fight twice is the same fight', () => {
  const run = (left) => {
    const { sim, boss } = lastFight({ count: 2 });
    take(sim, boss, 0.65);
    if (left) boss.cloth.pop();
    const early = hashSim(sim);
    for (const { id } of LIVE_MONSTERS[KIND].moves) boss.cooldowns[id] = 0;
    pass(sim, 6);
    beat(sim, boss);
    pass(sim, 8);
    return [early, hashSim(sim)];
  };
  const [one, two, other] = [run(false), run(false), run(true)];
  assert.deepEqual(one, two);
  assert.notEqual(one[0], other[0]);
});

test('the bot clears up what is near it, and more of it with the Cook on her way or the pie down', () => {
  const pieces = [{ id: 1, x: 0, z: 2.5 }, { id: 2, x: 0, z: -5 }];
  const at = (more, cook = null, way) => pieceWorth(cook, 4, { x: 0, z: 0 }, [{ id: 'pie', alive: true, roomId: 4, ebbed: false, cloth: pieces, ...more }], way)?.id ?? null;
  const steps = { covers: [], fight: { roomId: 4, left: 3 } };
  assert.equal(at({}), 'pie:1');
  assert.equal(at({ cloth: [pieces[1]] }), null);
  assert.equal(at({ cloth: [pieces[1]] }, steps), 'pie:2');
  assert.equal(at({ cloth: [pieces[1]], ebbed: true }), 'pie:2');
  assert.deepEqual([at({}, null, 'never'), at({ alive: false }), at({ roomId: 5 })], [null, null, null]);
});
