// The segments that are a play of their own: a box to carry, strips to keep off, a strongbox
// to catch and an order to remember. Each is won by playing it, lost by not, and ends by its clock.

import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG, deriveSeed } from '../../src/core/rng.js';
import { SEGMENT_TUNING as TUNING, byFloor } from '../../src/game/content/live/segments.js';
import { PLAYS } from '../../src/game/plays/index.js';
import { openFloor } from '../../src/game/plays/stage.js';
import { inLine } from '../../src/game/shapes.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { floorAtWorld } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';

const STEP = 1 / 60;
const BUILT = Object.keys(FLOORS).map(Number);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const roomsOf = (floor) => FLOORS[floor].build({ seed: 'plays' }).rooms.filter(({ role, rank }) => role === 'combat' && !rank);

/** A play as its clock starts, in a room cleared by hand, with one or two in it. Nobody can go down. */
function onStage(id, { floor = 2, two = false, roomId = roomsOf(floor)[0].id, seed = 'plays' } = {}) {
  const sim = createSim({ seed, floor, ...(two && { contestants: [null, null] }) });
  const heard = [];
  for (const type of ['segmentOver', 'boxTaken', 'boxDropped', 'boxDelivered', 'rowsLit', 'rowsLanded', 'runnerCaught', 'plateLit', 'plateRight', 'plateWrong', 'parcelGranted']) {
    sim.game.events.on(type, (event) => heard.push({ type, ...event }));
  }
  const { cx, cz } = sim.floor.dungeon.rooms[roomId];
  for (const { body } of sim.game.contestants) body.setPosition(cx, cz);
  sim.floor.enemies.removeRoom(roomId);
  Object.assign(sim.rooms.byId(roomId), { state: 'cleared' });
  sim.rooms.interactables.openRoom(roomId);
  sim.segments.open(roomId, id);
  const { sign } = sim.floor.interactables;
  for (const { body, intent } of sim.game.contestants) { body.setPosition(sign.x, sign.z); intent.interactPressed = true; }
  sim.game.step();
  assert.equal(sim.game.segment?.id, id);
  for (let i = 0; i < 9 / STEP && sim.game.segment.phase !== 'on'; i += 1) { up(sim); sim.game.step(); }
  assert.equal(sim.game.segment.phase, 'on');
  return { sim, heard, roomId, at: (n, spot) => sim.game.contestants[n].body.setPosition(spot.x, spot.z) };
}
/** Every ordinary room of the floors there are, each with the stage of a play in it, and two in the middle of it. */
function* everyRoom() {
  for (const floor of BUILT) {
    const sim = createSim({ seed: 'plays', floor, contestants: [null, null] });
    const ctx = { game: sim.game, combat: sim.combat, rooms: sim.rooms, collision: sim.collision, events: sim.game.events };
    for (const room of sim.floor.dungeon.rooms.filter(({ role, rank }) => role === 'combat' && !rank)) {
      const stageOf = (id) => {
        sim.segments.open(room.id, id);
        const { x, z } = sim.floor.interactables.sign;
        for (const { body } of sim.game.contestants) body.setPosition(x, z);
        const stage = { ctx, tuning: TUNING[id], floor, rng: (...parts) => new RNG(deriveSeed('plays', room.id, id, ...parts)), send: () => {}, now: { id, roomId: room.id, x, z } };
        stage.now = Object.assign(stage.now, PLAYS[id].setUp(stage));
        return stage;
      };
      yield { floor, room, sim, stageOf };
    }
  }
}
const up = (sim) => { sim.game.hitPause = 0; for (const { body } of sim.game.contestants) body.hp = body.maxHp; };
/** Step until the play is over or the seconds are, doing `each` first. */
function play(sim, seconds, each = () => {}) {
  for (let i = 0; i < Math.round(seconds / STEP) && sim.game.segment; i += 1) {
    up(sim);
    each(sim.game.segment, i);
    sim.game.step();
  }
}
const over = (heard) => heard.find(({ type }) => type === 'segmentOver');
const count = (heard, type) => heard.filter((event) => event.type === type).length;
const noMonsters = (sim, roomId) => sim.floor.enemies.removeRoom(roomId);

test('each ends by its own clock when nobody does anything, and the room is open again', () => {
  for (const id of Object.keys(PLAYS)) {
    const { sim, heard, roomId } = onStage(id);
    play(sim, TUNING[id].seconds + 2, () => sim.floor.enemies.removeRoom(roomId));
    assert.ok(over(heard), id);
    if (id !== 'rows') assert.equal(over(heard).won, false, id);
    assert.equal(sim.rooms.byId(roomId).state, 'cleared', id);
  }
});

test('each can be set up in every room it may come up in, on every floor, on floor one can walk to', () => {
  for (const { floor, room: { id: roomId, name }, sim, stageOf } of everyRoom()) {
    for (const id of Object.keys(PLAYS)) {
      const { ctx, now } = stageOf(id);
      const spots = id === 'delivery' ? [now.from, now.pad] : id === 'recital' ? now.plates : id === 'runner' ? [now.runner] : [];
      for (const spot of spots) {
        assert.equal(ctx.rooms.roomAt(spot)?.id, roomId, `${id} on floor ${floor} in ${name}`);
        assert.ok(!sim.floor.navGrid.isHazardAt(spot.x, spot.z), `${id} in ${name}: on a trap`);
        assert.ok(ctx.collision.isFree(spot.x, spot.z, 0.42, { as: 'contestant' }), `${id} on floor ${floor} in ${name}`);
      }
      if (id === 'delivery') assert.ok(gap(now.from, now.pad) > 5, name);
      if (id === 'recital') now.plates.forEach((plate, i) => now.plates.slice(i + 1).forEach((other) => assert.ok(gap(plate, other) > TUNING.recital.radius * 2, name)));
    }
  }
});

// ---- Handle With Care -------------------------------------------------------------------

test('a box is taken up by walking to it, goes along, and is delivered; the last one wins', () => {
  const { sim, heard, roomId, at } = onStage('delivery');
  const { count: need, each } = TUNING.delivery;
  play(sim, 20, ({ box, pad }) => { noMonsters(sim, roomId); at(0, box.by ? pad : box); });
  assert.equal(count(heard, 'boxDelivered'), need);
  assert.deepEqual([over(heard).won, over(heard).gold, over(heard).parcel], [true, need * byFloor(each, 2), true]);
});

test('a hit, a swing, a skill or a roll drops the box where one stands, and it can be taken up again', () => {
  for (const how of ['hit', 'swing', 'roll', 'skill']) {
    const { sim, heard, roomId, at } = onStage('delivery');
    const { body, intent, id } = sim.game.contestants[0];
    play(sim, 0.1, ({ box }) => { noMonsters(sim, roomId); at(0, box); });
    assert.equal(sim.game.segment.box.by, id);
    if (how === 'hit') sim.combat.hurt(body, { amount: 5, type: 'blunt', x: body.x + 1, z: body.z });
    if (how === 'swing') intent.attackPressed = true;
    if (how === 'roll') Object.assign(intent, { dodgePressed: true, moveX: 1 });
    if (how === 'skill') sim.game.events.emit('skillCast', { id });
    sim.game.step();
    assert.equal(count(heard, 'boxDropped'), 1, how);
    assert.equal(sim.game.segment.box.by, null, how);
    play(sim, 2, ({ box }) => { noMonsters(sim, roomId); intent.attackPressed = false; intent.dodgePressed = false; at(0, box); });
    assert.equal(sim.game.segment.box.by, id, `${how}: up again`);
  }
});

test('one carries for two, and the other may take the box up when it is dropped', () => {
  const { sim, roomId, at } = onStage('delivery', { two: true });
  const [ana, ben] = sim.game.contestants;
  play(sim, 0.1, ({ box, from }) => { noMonsters(sim, roomId); at(0, box); at(1, { x: from.x + 3, z: from.z }); });
  assert.equal(sim.game.segment.box.by, ana.id);
  const { x, z } = sim.game.segment.box;
  sim.combat.hurt(ana.body, { amount: 1e6, type: 'blunt', x, z });
  sim.game.hitPause = 0;
  for (let i = 0; i < 1.2 / STEP; i += 1) { noMonsters(sim, roomId); at(1, { x, z }); sim.game.hitPause = 0; sim.game.step(); }
  assert.equal(sim.game.segment.box.by, ben.id);
});

// ---- Clear the Set ----------------------------------------------------------------------

test('every strip is lit well before it goes off, and there is always somewhere near to stand', () => {
  for (const { floor, room: { name }, sim, stageOf } of everyRoom()) {
    const stage = stageOf('rows');
    const { now } = stage;
    let won = null;
    let furthest = 0;
    for (let i = 0; i < 60 / STEP && won === null; i += 1) {
      won = PLAYS.rows.step(stage, STEP);
      if (!now.warn || now.warn.left < now.warn.total) continue;
      assert.ok(now.warn.total >= 0.8, name);
      for (const { id, body } of sim.game.contestants) {
        const spot = PLAYS.rows.aim(now, { id, body }, { collision: sim.collision });
        if (spot) furthest = Math.max(furthest, gap(spot, body));
        if (spot) body.setPosition(spot.x, spot.z);
      }
    }
    assert.deepEqual([won, now.caught], [true, 0], `floor ${floor}, ${name}`);
    assert.ok(furthest <= 2.7, `${name}: ${furthest}`);
  }
});

test('wherever two stand, in every room and at every beat, each can walk straight to safe floor before the strips go off', () => {
  const [SEES, WALKS, APART] = [0.6, 3.8, 1.1];
  for (const { floor, room, sim, stageOf } of everyRoom()) {
    const free = (spot) => sim.rooms.roomAt(spot)?.id === room.id && sim.collision.isFree(spot.x, spot.z, 0.42, { as: 'contestant' });
    const open = [];
    for (let x = room.x + 0.45; x < room.x + room.width; x += APART) {
      for (let z = room.z + 0.45; z < room.z + room.depth; z += APART) if (free({ x, z })) open.push({ x, z });
    }
    assert.ok(open.length > 20, room.name);
    const people = sim.game.contestants;
    const stage = stageOf('rows');
    let lit = 0;
    for (let beat = 0; beat < TUNING.rows.beats; beat += 1) {
      open.forEach((spot, i) => {
        const spots = [spot, open[(i + Math.floor(open.length / 2)) % open.length]];
        people.forEach(({ body }, n) => body.setPosition(spots[n].x, spots[n].z));
        Object.assign(stage.now, { beat, warn: null, pause: 0, lanes: [] });
        PLAYS.rows.step(stage, STEP);
        const { lanes, warn } = stage.now;
        if (lanes.length > 0) lit += 1;
        people.forEach((contestant, n) => {
          const from = spots[n];
          const where = `floor ${floor}, ${room.name}, beat ${beat}, at ${from.x.toFixed(1)}, ${from.z.toFixed(1)}`;
          if (!lanes.some((lane) => inLine(lane, contestant.body))) return;
          const to = PLAYS.rows.aim(stage.now, contestant, { collision: sim.collision });
          const far = gap(to, from);
          assert.ok(far > 0 && far <= (warn.total - SEES) * WALKS, `${where}: ${far.toFixed(2)} m`);
          assert.ok(!lanes.some((lane) => inLine(lane, { ...to, radius: contestant.body.radius })), `${where}: that is lit too`);
          for (let gone = 0.2; gone < far; gone += 0.2) {
            const step = { x: from.x + ((to.x - from.x) * gone) / far, z: from.z + ((to.z - from.z) * gone) / far };
            assert.ok(sim.collision.isFree(step.x, step.z, 0.3, { as: 'contestant' }), `${where}: something is in the way`);
          }
        });
      });
    }
    assert.ok(lit > open.length * TUNING.rows.beats * 0.95, `${room.name}: ${lit}, and there is still something to keep off`);
  }
});

test('whoever stands on a strip is hurt, and so many times is a loss', () => {
  const { sim, heard } = onStage('rows');
  let hurt = 0;
  sim.game.events.on('contestantHit', () => { hurt += 1; });
  const { roomId } = sim.game.segment;
  const { x, z, width, depth } = sim.floor.dungeon.rooms[roomId];
  const open = Array.from({ length: 400 }, (_, i) => ({ x: x + ((i % 20) + 0.5) * (width / 20), z: z + (Math.floor(i / 20) + 0.5) * (depth / 20) }))
    .filter((spot) => sim.rooms.roomAt(spot)?.id === roomId && sim.collision.isFree(spot.x, spot.z, 0.42, { as: 'contestant' }));
  play(sim, 60, ({ lanes }) => {
    const { body } = sim.game.contestants[0];
    body.hurtInvuln = 0;
    const under = open.find((spot) => lanes.some((lane) => inLine(lane, { ...spot, radius: 0 })));
    if (under) body.setPosition(under.x, under.z);
  });
  assert.ok(hurt > TUNING.rows.misses, String(hurt));
  assert.deepEqual([over(heard).won, over(heard).parcel], [false, false]);
});

// ---- Flight Risk -----------------------------------------------------------------------

test('the strongbox runs from whoever is near, stops for breath, and pays for each catch', () => {
  const { sim, heard, at } = onStage('runner');
  const { need, each, bolt } = TUNING.runner;
  const start = { ...sim.game.segment.runner };
  play(sim, 1);
  assert.ok(gap(sim.game.segment.runner, start) > 0 || gap(start, sim.game.contestants[0].body) > 5);
  let last = -Infinity;
  play(sim, 30, ({ runner }, i) => {
    if (count(heard, 'runnerCaught') === 0 || i * STEP - last > bolt) at(0, runner);
    if (heard.at(-1)?.type === 'runnerCaught' && heard.at(-1).seen !== true) { heard.at(-1).seen = true; last = i * STEP; }
  });
  assert.equal(count(heard, 'runnerCaught'), need);
  assert.deepEqual([over(heard).won, over(heard).gold, over(heard).parcel], [true, need * byFloor(each, 2), true]);
});

test('one person after it at a walk catches it in time, wherever it is loose, and it never leaves the room', () => {
  for (const { floor, room: { name }, sim, stageOf } of everyRoom()) {
    const [{ body }, other] = sim.game.contestants;
    const stage = stageOf('runner');
    stage.ctx = { ...stage.ctx, game: { contestants: [sim.game.contestants[0]] } };
    other.body.setPosition(body.x, body.z);
    const { navGrid } = sim.floor;
    let won = null;
    let path = [];
    for (let i = 0; i < TUNING.runner.seconds / STEP && won === null; i += 1) {
      const { runner } = stage.now;
      if (i % 15 === 0) path = navGrid.findPath(body, runner, { allowHazards: true, allowPartial: true }).points;
      while (path.length > 1 && gap(path[0], body) < 0.3) path.shift();
      const to = navGrid.lineOfSight(body, runner, { allowHazards: true }) ? runner : path[0] ?? runner;
      const d = gap(to, body) || 1;
      const next = sim.collision.moveCircle(body, { x: body.x + ((to.x - body.x) / d) * 3.8 * STEP, z: body.z + ((to.z - body.z) / d) * 3.8 * STEP }, body.radius, { as: 'contestant' });
      body.setPosition(next.x, next.z);
      won = PLAYS.runner.step(stage, STEP);
      assert.equal(sim.rooms.roomAt(runner)?.id, stage.now.roomId, `${name}: it stays in`);
    }
    assert.equal(won, true, `floor ${floor}, ${name}: ${stage.now.caught}`);
  }
});

// ---- Read It Back ------------------------------------------------------------------------

/** Stand on the plates in the order shown, and off them in between. */
const answer = (sim, wrong = () => false) => ({ showing, order, step, plates, feet, round }, i) => {
  const { body, id } = sim.game.contestants[0];
  const middle = { x: (plates[0].x + plates[2].x) / 2, z: (plates[0].z + plates[2].z) / 2 };
  if (showing) { body.setPosition(middle.x, middle.z); return; }
  const next = wrong(round, step, i) ? (order[step] + 1) % 4 : order[step];
  if (feet[id]?.told && feet[id].on === next) body.setPosition(middle.x, middle.z);
  else body.setPosition(plates[next].x, plates[next].z);
};

test('read back right, each round is longer and the last wins', () => {
  const { sim, heard } = onStage('recital');
  const { rounds, each } = TUNING.recital;
  play(sim, 55, answer(sim));
  assert.equal(count(heard, 'plateWrong'), 0);
  assert.equal(count(heard, 'plateLit'), rounds.reduce((a, b) => a + b));
  assert.deepEqual([over(heard).won, over(heard).gold, over(heard).parcel], [true, rounds.length * byFloor(each, 2), true]);
});

test('a wrong plate stings and the same order is shown again', () => {
  const { sim, heard } = onStage('recital');
  let before = null;
  play(sim, 12, (segment, i) => {
    before ??= [...segment.order];
    answer(sim, () => segment.wrong === 0)(segment, i);
    if (segment.wrong === 1 && segment.round === 0) assert.deepEqual(segment.order, before);
  });
  assert.equal(count(heard, 'plateWrong'), 1);
  assert.ok(sim.game.segment === null || sim.game.segment.round > 0, 'it goes on');
});

test('two who go for the same plate together are one step, and neither is stung', () => {
  const { sim, heard, at } = onStage('recital', { two: true });
  play(sim, TUNING.recital.seconds, ({ showing, order, step, plates }) => {
    if (!showing) for (const n of [0, 1]) at(n, plates[order[step]]);
  });
  assert.equal(count(heard, 'plateWrong'), 0);
  assert.equal(over(heard).won, true);
});

test('no order asks for the same plate twice running, and one draw always gives the same', () => {
  const [{ stageOf }] = everyRoom();
  const stage = stageOf('recital');
  const shown = (seed) => PLAYS.recital.setUp({ ...stage, rng: (...parts) => new RNG(deriveSeed(seed, ...parts)) }).order;
  assert.deepEqual(shown('one'), shown('one'));
  const all = Array.from({ length: 30 }, (_, i) => shown(`order-${i}`));
  assert.ok(new Set(all.map(String)).size > 12);
  for (const order of all) order.forEach((plate, i) => assert.notEqual(plate, order[i + 1]));
});

// ---- All of them --------------------------------------------------------------------------

test('two of the same play step for step alike, and what a play keeps is plain data', () => {
  for (const id of Object.keys(PLAYS)) {
    const [a, b] = [0, 1].map(() => onStage(id, { two: true }));
    assert.equal(hashSim(a.sim), hashSim(b.sim), id);
    for (let i = 0; i < 600; i += 1) {
      for (const { sim } of [a, b]) {
        sim.game.contestants.forEach(({ intent }, n) => Object.assign(intent, { moveX: Math.sin(i / 40 + n), moveZ: Math.cos(i / 55 + n) }));
        sim.game.step();
      }
    }
    assert.equal(hashSim(a.sim), hashSim(b.sim), id);
    assert.deepEqual(structuredClone(a.sim.game.segment), JSON.parse(JSON.stringify(a.sim.game.segment)), id);
  }
});

test('nothing of a play lies in the rock of a cut corner, which is within the square of its room', () => {
  for (const { floor, room, sim, stageOf } of everyRoom()) {
    for (const { x, z } of openFloor(stageOf('runner'))) assert.ok(floorAtWorld(sim.floor.dungeon, x, z), `floor ${floor}, ${room.name}: ${x}, ${z}`);
  }
});
