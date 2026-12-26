// Growth and light: growth.js, in a sim whose floor has been given lamps (growthHelpers.mjs). That a whole floor can
// be played with it, by one and by two, is growthRun.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installExactMath } from '../../src/net/exactMath.js';
import { lampWorth } from '../../src/game/botLamp.js';
import { SLOW_PACE } from '../../src/game/content/convert.js';
import { CREEP_SECONDS, CUT, DAZZLE, GROWN_PACE, HALL_SECONDS, LAMP_REACH, LEAF_COVER, MEND, growthOf, isGrown, lampsOf, newGrowth } from '../../src/game/growth.js';
import { paceOf, slow } from '../../src/game/pace.js';
import { hashSim, snapshotSim } from '../../src/game/stateHash.js';
import { readSave, saveOf } from '../../src/game/worldSave.js';
import { resolveAttack } from '../../src/game/attacks.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { MEMBERS, clearRoom, dummyAt, enterRoom, killMonsters, local, monstersIn, openRoom, practiceSim, press, pressTogether, settle, stepFor, worldSim } from './helpers.mjs';
import { STEP } from './monsterHelpers.mjs';
import { BAY, BOARD, DARK_HALL, HALL_LAMP, LIT_HALL, TOMATO, WINDOW, garden, hallOf, heard, isLit, lampOf, replant, roomIdOf } from './growthHelpers.mjs';

const json = (value) => JSON.parse(JSON.stringify(value));
const fireAura = { id: 'x', hits: 'foes', effects: [{ kind: 'damage', type: 'fire', amount: 1 }], shape: { kind: 'circle', radius: 1, duration: 3, tick: 0.5 } };

/** In the Bay, with its monsters kept from doing anything and everybody well. */
function inBay(count = 1) {
  const sim = garden(count);
  const roomId = roomIdOf(sim, BAY);
  enterRoom(sim, roomId);
  for (const { body } of sim.game.contestants) Object.assign(body, { maxHp: 1e6, hp: 1e6 });
  const room = sim.floor.dungeon.rooms[roomId];
  if (count > 1) sim.game.contestants[1].body.setPosition(room.cx, room.cz, 0);
  settle(sim);
  for (const monster of monstersIn(sim, roomId)) Object.assign(monster, { hushed: 1e6, x: room.x + 1.5, z: room.z + 1.5 });
  const at = (x, z) => isGrown(growthOf(sim.game), roomId, x, z);
  return { sim, roomId, room, at };
}

test('there is none of it on the floors that are built with no lamps, and nothing there goes by it', () => {
  for (const number of Object.keys(FLOORS).map(Number).filter((each) => each <= 12)) {
    const dungeon = FLOORS[number].build({ seed: 'none', record: [] });
    assert.equal(dungeon.lamps, undefined, `Floor ${number}`);
    assert.equal(newGrowth(dungeon), null);
  }
  const sim = worldSim();
  assert.equal(growthOf(sim.game), null);
  assert.equal(sim.growth.paceAt(local(sim).body), 1);
  assert.equal(isGrown(null, 1, 0, 0), false);
  assert.deepEqual([lampsOf(null, 1), sim.growth.within(null), sim.growth.record()], [[], [], []]);
  assert.deepEqual([sim.growth.light('a'), sim.growth.putOut('a')], [false, false]);
  const events = heard(sim, 'lampLit', 'lampOut', 'growthCut', 'hallGrown');
  clearRoom(sim, 1);
  sim.growth.underField({ ...fireAura, x: 0, z: 0 });
  sim.growth.underCone(fireAura, { x: 0, z: 0 }, 0);
  sim.combat.applyStatus(local(sim).body, 'burning', 1);
  stepFor(sim, 1);
  assert.deepEqual(events, []);
  assert.equal(sim.game.growth, null);
});

test('it comes in from the walls over six seconds, and leaves what a lit lamp reaches', () => {
  const { sim, room, at } = inBay();
  assert.equal(at(room.cx, room.cz), false);
  assert.equal(at(room.x + 3, room.cz), false, 'nobody starts in it');
  stepFor(sim, CREEP_SECONDS / 2);
  assert.equal(at(room.x + 3, room.cz), true);
  assert.equal(at(room.cx, room.cz), false);
  stepFor(sim, CREEP_SECONDS / 2 + 0.1);
  assert.equal(at(room.cx, room.cz), true);
  const lamp = lampOf(sim, `${BAY}:west`);
  assert.equal(sim.growth.light(lamp.id, 'c1'), true);
  assert.equal(at(lamp.x, lamp.z), false);
  assert.equal(at(lamp.x, lamp.z + LAMP_REACH - 0.01), false);
  assert.equal(at(lamp.x, lamp.z + LAMP_REACH + 0.01), true);
  assert.equal(at(room.x + room.width - 1, room.cz), true);
});

test('Interact lights the lamp in reach, and with power for one the oldest goes out', () => {
  const { sim, roomId } = inBay();
  const news = heard(sim, 'lampLit', 'lampOut');
  const [west, east] = lampsOf(sim.game.growth, roomId);
  const { body, id } = local(sim);
  body.setPosition(west.x + 2.3, west.z, 0);
  press(sim, 'interactPressed');
  settle(sim);
  assert.equal(west.lit, false, 'out of reach');
  for (const lamp of [west, east]) {
    body.setPosition(lamp.x + 1, lamp.z, 0);
    settle(sim);
    assert.equal(sim.floor.interactables.thingInReach(body)?.kind, 'lamp');
    press(sim, 'interactPressed');
    settle(sim);
    assert.equal(lamp.lit, true);
  }
  assert.equal(west.lit, false);
  assert.deepEqual(news.map(({ name, lampId, by, why }) => [name, lampId, by ?? why]), [
    ['lampLit', west.id, id], ['lampOut', west.id, 'power'], ['lampLit', east.id, id],
  ]);
  assert.deepEqual(news[0], { name: 'lampLit', lampId: west.id, roomId, x: west.x, z: west.z, bed: null, by: id });
  assert.notEqual(sim.floor.interactables.thingInReach(body)?.kind, 'lamp', 'one that is lit is nothing to press');
  assert.equal(sim.growth.light(east.id), false);
  assert.equal(sim.growth.putOut(east.id, 'dimmed'), true);
  assert.deepEqual([news.at(-1).name, news.at(-1).why, east.lit], ['lampOut', 'dimmed', false]);
  assert.equal(sim.growth.putOut(east.id, 'dimmed'), false);
});

test('two have power for two, press at one lamp once, and whoever is left alone has power for one', () => {
  const { sim, roomId, room } = inBay(2);
  sim.game.growth.lamps.push({ ...lampOf(sim, `${BAY}:west`), id: 'third', x: room.cx, z: room.cz });
  const [west, east, third] = lampsOf(sim.game.growth, roomId);
  const [one, two] = sim.game.contestants;
  one.body.setPosition(west.x + 1, west.z, 0);
  two.body.setPosition(west.x, west.z + 1, 0);
  const news = heard(sim, 'lampLit');
  pressTogether(sim);
  assert.deepEqual(news.map(({ by }) => by), [one.id]);
  sim.growth.light(east.id, two.id);
  assert.deepEqual([west, east, third].map(({ lit }) => lit), [true, true, false]);
  sim.growth.light(third.id, two.id);
  assert.deepEqual([west, east, third].map(({ lit }) => lit), [false, true, true]);
  sim.game.removeContestant(two.id);
  stepFor(sim, STEP);
  assert.deepEqual([west, east, third].map(({ lit }) => lit), [false, false, true]);
});

test('a contestant in growth walks at four fifths, and with a Slow at the lower of the two and never both', () => {
  const { sim, room } = inBay();
  stepFor(sim, CREEP_SECONDS + 0.1);
  const { body, intent } = local(sim);
  const speedAt = (x, z, slowed) => {
    body.setPosition(x, z, 0);
    body.slowed = 0;
    if (slowed) slow(body, 5);
    for (let i = 0; i < 30; i += 1) {
      intent.moveZ = 1;
      sim.game.step();
    }
    intent.moveZ = 0;
    return body.vz / body.maxSpeed;
  };
  sim.growth.light(`${BAY}:west`);
  const lamp = lampOf(sim, `${BAY}:west`);
  const near = (value, wanted) => assert.ok(Math.abs(value - wanted) < 1e-3, `${value}, not ${wanted}`);
  near(speedAt(lamp.x, lamp.z, false), 1);
  near(speedAt(room.x + 14, room.z + 2, false), GROWN_PACE.room);
  near(speedAt(room.x + 14, room.z + 2, true), Math.min(SLOW_PACE, GROWN_PACE.room));
  const target = { slowed: 1, rush: 0 };
  for (const ground of [1, 0.8, 0.7, 0.3]) assert.equal(paceOf(target, ground), Math.min(SLOW_PACE, ground));
  assert.equal(paceOf({ slowed: 0, rush: 0 }), 1);
});

test('a plant mends in growth, and not in the light, nor when it was hurt just now, nor a boss, nor anything that is no plant', () => {
  const mended = ({ kind = 'freeze_dried_dinner', lit = false, hurt = false, ...more } = {}) => {
    const { sim, roomId } = inBay();
    sim.growth.kinds = { freeze_dried_dinner: { plant: true } };
    stepFor(sim, CREEP_SECONDS);
    const lamp = lampOf(sim, `${BAY}:west`);
    if (lit) sim.growth.light(lamp.id);
    const enemy = monstersIn(sim, roomId).find((each) => each.kind === kind);
    Object.assign(enemy, { maxHp: 1000, hp: 500, x: lamp.x, z: lamp.z, ...more });
    for (let i = 0; i < 305; i += 1) {
      if (hurt && i % 90 === 0) sim.combat.hurt(enemy, { amount: 1, type: 'blunt', x: enemy.x, z: enemy.z - 1, dot: true });
      Object.assign(enemy, { x: lamp.x, z: lamp.z, vx: 0, vz: 0 });
      sim.game.step();
    }
    return enemy.hp - 500;
  };
  assert.equal(mended(), 5 * 1000 * MEND.share);
  assert.equal(mended({ lit: true }), 0);
  assert.equal(mended({ hurt: true }), -4);
  assert.equal(mended({ boss: true }), 0);
  assert.equal(mended({ kind: 'lapsed_satellite' }), 0);
  assert.equal(mended({ hp: 1000 }), 500);
});

test('the leaves take some of a blow at a plant in growth, and none in the light, of what ticks, or for a boss or whoever is no plant', () => {
  const taken = ({ kind = 'freeze_dried_dinner', lit = false, dot = false, ...more } = {}) => {
    const { sim, roomId } = inBay();
    sim.growth.kinds = { freeze_dried_dinner: { plant: true } };
    stepFor(sim, CREEP_SECONDS);
    const lamp = lampOf(sim, `${BAY}:west`);
    if (lit) sim.growth.light(lamp.id);
    const enemy = monstersIn(sim, roomId).find((each) => each.kind === kind);
    Object.assign(enemy, { maxHp: 1000, hp: 1000, x: lamp.x, z: lamp.z, guarding: false, weak: [], resist: [], ...more });
    const told = heard(sim, 'leavesTook');
    sim.combat.hurt(enemy, { amount: 100, type: 'blunt', x: enemy.x, z: enemy.z, dot });
    return [1000 - enemy.hp, told.length];
  };
  assert.deepEqual(taken(), [Math.round(100 * LEAF_COVER), 1]);
  assert.deepEqual(taken({ lit: true }), [100, 0]);
  assert.deepEqual(taken({ dot: true }), [100, 0]);
  assert.deepEqual(taken({ boss: true }), [100, 0]);
  assert.deepEqual(taken({ kind: 'lapsed_satellite' }), [100, 0]);
});

test('a lamp that a contestant lights dazzles the plants it reaches, once in a while each', () => {
  const { sim, roomId } = inBay();
  const kind = 'freeze_dried_dinner';
  sim.growth.kinds = { [kind]: { plant: true } };
  const [west, east] = ['west', 'east'].map((side) => lampOf(sim, `${BAY}:${side}`));
  const here = monstersIn(sim, roomId);
  const plant = here.find((each) => each.kind === kind);
  const other = here.find((each) => each.kind !== kind);
  const stand = (enemy, { x, z }, off = 1) => Object.assign(enemy, { x: x + off, z, vx: 0, vz: 0 });
  const told = heard(sim, 'plantsDazzled');
  const isStunned = (enemy) => Boolean(enemy.statuses.stunned);
  stand(plant, west);
  stand(other, west, -1);
  sim.growth.light(west.id);
  assert.ok(!isStunned(plant), 'one that nobody lit does nothing to them');
  sim.growth.putOut(west.id);
  sim.growth.light(west.id, 'c1');
  assert.deepEqual([isStunned(plant), isStunned(other)], [true, false]);
  assert.deepEqual(told.map(({ lampId, ids }) => [lampId, ids]), [[west.id, [plant.id]]]);
  stepFor(sim, DAZZLE.seconds + 0.1);
  assert.ok(!isStunned(plant));
  stand(plant, east);
  sim.growth.light(east.id, 'c1');
  assert.ok(!isStunned(plant), 'so soon after');
  stepFor(sim, DAZZLE.again);
  stand(plant, west, LAMP_REACH + 0.2);
  sim.growth.light(west.id, 'c1');
  assert.ok(!isStunned(plant), 'out of its reach');
  stand(plant, east);
  Object.assign(plant, { boss: true });
  sim.growth.light(east.id, 'c1');
  assert.ok(!isStunned(plant), 'a boss');
  Object.assign(plant, { boss: false });
  sim.growth.putOut(east.id);
  sim.growth.light(east.id, 'c1');
  assert.ok(isStunned(plant));
  assert.equal(told.length, 2);
});

test('a plant that was hurt mends again two seconds later', () => {
  const { sim, roomId } = inBay();
  sim.growth.kinds = { freeze_dried_dinner: { plant: true } };
  stepFor(sim, CREEP_SECONDS);
  const enemy = monstersIn(sim, roomId).find(({ kind }) => kind === 'freeze_dried_dinner');
  Object.assign(enemy, { maxHp: 1000, hp: 500 });
  sim.combat.hurt(enemy, { amount: 1, type: 'blunt', x: enemy.x, z: enemy.z, dot: true });
  const { hp } = enemy;
  stepFor(sim, MEND.after + 0.9);
  assert.equal(enemy.hp, hp);
  stepFor(sim, 0.2);
  assert.ok(enemy.hp > hp);
});

test('fire clears a circle for eight seconds: whoever is Inflamed, a field that burns, and a cone whether it meets anybody or not', () => {
  const { sim, room, at } = inBay();
  stepFor(sim, CREEP_SECONDS + 0.1);
  const news = heard(sim, 'growthCut');
  const { body } = local(sim);
  const [x, z] = [room.cx, room.cz];
  body.setPosition(x, z, 0);
  assert.equal(at(body.x, body.z), true);
  sim.combat.applyStatus(body, 'burning', 1);
  const cut = { x: body.x, z: body.z };
  assert.deepEqual(news.length, 1);
  assert.deepEqual([at(cut.x, cut.z), at(cut.x + CUT.radius - 0.01, cut.z), at(cut.x + CUT.radius + 0.01, cut.z)], [false, false, true]);
  stepFor(sim, CUT.seconds - 0.1);
  assert.equal(at(cut.x, cut.z), false);
  stepFor(sim, 0.2);
  assert.equal(at(cut.x, cut.z), true);

  // One that stands is one cut for as long as it burns, and eight seconds after.
  sim.fields.spawnZone({ source: body, record: fireAura, x, z });
  stepFor(sim, 2.9 + CUT.seconds);
  assert.equal(at(x, z), false);
  assert.equal(news.length, 2);
  stepFor(sim, 0.7);
  assert.equal(at(x, z), true);
  sim.fields.spawnZone({ source: body, record: { ...fireAura, effects: [{ kind: 'damage', type: 'shock', amount: 1 }] }, x, z });
  stepFor(sim, 1);
  assert.equal(news.length, 2, 'what does not burn clears nothing');

  const breath = { ...fireAura, shape: { kind: 'cone', range: 6, arcHalf: 0.5 } };
  resolveAttack(body.ctx, { source: body, record: breath, origin: { x: room.x + 2, z: room.z + 2 }, facing: Math.PI / 2 });
  for (const far of [0.5, 3, 5.8]) assert.equal(at(room.x + 2 + far, room.z + 2), false, `${far} m along it`);
  assert.equal(at(room.x + 11, room.z + 2), true);
});

test('there are twelve cuts at the most, and the oldest goes', () => {
  const { sim, room } = inBay();
  stepFor(sim, 0.1);
  for (let i = 0; i < 14; i += 1) sim.growth.cutAt({ x: room.x + 1 + (i % 7) * 2, z: room.z + 2 + 3 * Math.floor(i / 7) });
  const { cut } = sim.game.growth;
  assert.equal(cut.length, CUT.most);
  assert.equal(cut[0].x, room.x + 5);
});

test('a room that is won has all of its lamps for good, and its bed is lit in the last room', () => {
  const sim = garden();
  const news = heard(sim, 'lampLit', 'lampOut');
  const [window, board] = [WINDOW, BOARD].map((name) => roomIdOf(sim, name));
  assert.equal(isLit(sim, 'bed:border'), false);
  clearRoom(sim, window);
  assert.deepEqual(news.map(({ lampId, by }) => [lampId, by]), [[`${WINDOW}:west`, null], [`${WINDOW}:east`, null], ['bed:border', null]]);
  assert.equal(sim.growth.putOut(`${WINDOW}:west`, 'dimmed'), false);
  assert.equal(isGrown(sim.game.growth, window, lampOf(sim, `${WINDOW}:west`).x + 9, 30), false);
  stepFor(sim, 1);
  assert.deepEqual([isLit(sim, 'bed:border'), isLit(sim, 'bed:orchard')], [true, false]);

  // In the last fight a bed takes none of the power, and may be put out and lit again.
  enterRoom(sim, board);
  Object.assign(local(sim).body, { maxHp: 1e9, hp: 1e9 });
  stepFor(sim, 0.2);
  assert.equal(sim.growth.light(`${BOARD}:west`), true);
  assert.equal(sim.growth.light('bed:orchard'), true);
  assert.deepEqual(['bed:border', 'bed:orchard', `${BOARD}:west`, `${BOARD}:east`].map((id) => isLit(sim, id)), [true, true, true, false]);
  assert.equal(sim.growth.putOut('bed:border', 'dimmed'), true);
  stepFor(sim, 1);
  assert.equal(isLit(sim, 'bed:border'), false);
  assert.equal(sim.growth.light(`${BOARD}:east`), true);
  assert.deepEqual([isLit(sim, `${BOARD}:west`), isLit(sim, 'bed:orchard')], [false, true]);
});

test('a room that is given up is as nobody had fought in it, but for the beds that are won', () => {
  const { sim, roomId } = inBay();
  sim.growth.light(`${BAY}:west`);
  stepFor(sim, 3);
  sim.growth.cutAt(local(sim).body);
  sim.rooms.backOut(roomId, sim.game.contestants);
  stepFor(sim, STEP);
  const { rooms, cut } = sim.game.growth;
  assert.equal(isLit(sim, `${BAY}:west`), false);
  assert.equal(rooms.find(({ id }) => id === roomId).crept, null);
  assert.deepEqual(cut, []);
  assert.equal(sim.growth.light(`${BAY}:west`), false, 'nobody lights one in a room that is not being fought in');
});

test('a hall grows over ten seconds after the last has left it, is slower to walk, and a blow opens it while somebody is there', () => {
  const sim = garden();
  const { body, intent, id } = local(sim);
  const news = heard(sim, 'hallGrown', 'growthCut');
  const hall = hallOf(sim, DARK_HALL);
  const [x, z] = [hall.x + 1, hall.z + 20];
  const away = { x: 46, z: 80 };
  const at = () => isGrown(sim.game.growth, null, x, z);
  stepFor(sim, 20);
  assert.equal(at(), false, 'nobody has been there');
  body.setPosition(x, z, 0);
  stepFor(sim, 20);
  assert.equal(at(), false, 'somebody is there');
  body.setPosition(away.x, away.z, 0);
  stepFor(sim, HALL_SECONDS - 0.1);
  assert.equal(at(), false);
  stepFor(sim, 0.2);
  assert.equal(at(), true);
  assert.deepEqual(news, [{ name: 'hallGrown', corridorId: DARK_HALL, x: hall.x + hall.width / 2, z: hall.z + hall.depth / 2 }]);

  body.setPosition(x, z, 0);
  const walk = () => { for (let i = 0; i < 40; i += 1) { intent.moveZ = 1; sim.game.step(); } intent.moveZ = 0; return body.vz / body.maxSpeed; };
  assert.ok(Math.abs(walk() - GROWN_PACE.hall) < 1e-3);
  press(sim, 'attackPressed');
  stepFor(sim, 1);
  assert.equal(news.at(-1).name, 'growthCut');
  assert.equal(at(), false);
  assert.ok(Math.abs(walk() - 1) < 1e-3);
  stepFor(sim, 30);
  assert.equal(at(), false, 'for as long as somebody is there');
  body.setPosition(away.x, away.z, 0);
  stepFor(sim, HALL_SECONDS + 0.1);
  assert.equal(at(), true);
  assert.equal(sim.game.contestants[0].id, id);

  // Fire clears it too, and in a hall that has not grown there is nothing to clear.
  sim.growth.cutAt({ x, z });
  assert.equal(at(), false);
  const { length } = news;
  sim.growth.cutAt({ x: 33, z: 57 });
  assert.equal(news.length, length);
});

test('a hall with a lit lamp never closes, and to light one opens it', () => {
  const sim = garden();
  const { body } = local(sim);
  const lamp = lampOf(sim, HALL_LAMP);
  const away = () => { body.setPosition(46, 80, 0); stepFor(sim, HALL_SECONDS + 1); };
  const grown = () => isGrown(sim.game.growth, null, 29, 57);
  body.setPosition(lamp.x + 1, lamp.z, 0);
  stepFor(sim, STEP);
  away();
  assert.equal(grown(), true);
  body.setPosition(lamp.x + 1, lamp.z, 0);
  press(sim, 'interactPressed');
  stepFor(sim, STEP);
  assert.equal(lamp.lit, true);
  assert.equal(grown(), false);
  away();
  assert.equal(grown(), false);
  assert.equal(hallOf(sim, LIT_HALL).left, null);
});

test('nothing solid comes or goes with it: whoever walks a hall that has grown gets to the other end, from anywhere in it, and either way', () => {
  const sim = garden();
  const { body, intent } = local(sim);
  const colliders = json(sim.collision.colliders);
  const { dungeon } = sim.floor;
  for (const hall of sim.game.growth.halls) {
    const { gate } = dungeon.corridors.find(({ id }) => id === hall.id);
    if (gate) continue;
    const upright = hall.depth > hall.width;
    const [long, wide] = upright ? [hall.depth, hall.width] : [hall.width, hall.depth];
    for (const way of [1, -1]) {
      for (let across = 0.5; across < wide; across += 1) {
        const [from, to] = way > 0 ? [0.3, long - 0.3] : [long - 0.3, 0.3];
        const spot = upright ? { x: hall.x + across, z: hall.z + from } : { x: hall.x + from, z: hall.z + across };
        if (!sim.collision.isFree(spot.x, spot.z, body.radius, { as: 'contestant' })) continue;
        const run = (left) => {
          for (const each of sim.game.growth.halls) each.left = left;
          body.setPosition(spot.x, spot.z, 0);
          for (let i = 0; i < (long / (body.maxSpeed * GROWN_PACE.hall) + 1) * 60; i += 1) {
            Object.assign(intent, { moveX: upright ? 0 : way, moveZ: upright ? way : 0 });
            if (left === 0) for (const each of sim.game.growth.halls) each.left = 0;
            sim.game.step();
            const along = upright ? body.z - hall.z : body.x - hall.x;
            if (way > 0 ? along >= to : along <= to) break;
          }
          Object.assign(intent, { moveX: 0, moveZ: 0 });
          return [body.x, body.z];
        };
        const [open, grown] = [run(null), run(0)];
        const apart = Math.hypot(open[0] - grown[0], open[1] - grown[1]);
        assert.ok(apart < 0.4, `hall ${hall.id}, ${across} m across, way ${way}: ${grown}, and ${open} when it is open`);
      }
    }
  }
  assert.deepEqual(json(sim.collision.colliders).length, colliders.length);
});

test('a save keeps the lamps of the halls by name, and the rest comes back from the rooms that are won', () => {
  const sim = garden(2);
  clearRoom(sim, roomIdOf(sim, WINDOW));
  assert.equal(sim.growth.light(HALL_LAMP), true);
  const { world } = json(saveOf(sim));
  assert.deepEqual(world.growth, [HALL_LAMP]);
  const back = replant(worldSim({ world: readSave(world), members: MEMBERS.slice(0, 2) }), readSave(world));
  const news = heard(back, 'lampLit', 'lampOut');
  const litIn = ({ game }) => game.growth.lamps.filter(({ lit }) => lit).map(({ id }) => id);
  assert.deepEqual(litIn(back), litIn(sim));
  assert.ok(litIn(back).includes('bed:border') && litIn(back).includes(`${WINDOW}:west`));
  stepFor(back, 1);
  assert.deepEqual(litIn(back), litIn(sim));
  assert.deepEqual(news, []);
  assert.deepEqual(json(saveOf(back)).world.growth, [HALL_LAMP]);

  const { growth, ...before } = world;
  assert.deepEqual(readSave(before).growth, []);
  assert.deepEqual(litIn(replant(worldSim({ world: readSave(before) }), readSave(before))).includes(HALL_LAMP), false);
  for (const wrong of [null, 'a', [1], [null], {}]) assert.equal(readSave({ ...before, growth: wrong }), null, JSON.stringify(wrong));
  // A lamp of a room is not for a save to light, nor is one that is not there.
  const odd = readSave({ ...before, growth: ['nowhere', `${BAY}:west`] });
  assert.equal(isLit(replant(worldSim({ world: odd }), odd), `${BAY}:west`), false);
});

test('the same Intents from the same seed give the same state, and the hash notices each part of it', () => {
  const run = () => {
    const { sim, room } = inBay(2);
    sim.growth.kinds = { freeze_dried_dinner: { plant: true } };
    sim.growth.light(`${BAY}:west`);
    for (let i = 0; i < 400; i += 1) {
      sim.game.contestants.forEach(({ intent }, seat) => Object.assign(intent, { moveX: Math.sin(i / 30 + seat), moveZ: Math.cos(i / 40), attackPressed: i % 50 === seat, interactPressed: i % 70 === 0 }));
      if (i === 200) sim.growth.cutAt({ x: room.cx, z: room.cz });
      sim.game.step();
    }
    return sim;
  };
  const [one, two] = [run(), run()];
  assert.equal(hashSim(one), hashSim(two));
  assert.deepEqual(json(snapshotSim(one).game.growth), snapshotSim(one).game.growth, 'it is plain data');
  const { growth } = one.game;
  for (const change of [() => { growth.lamps[0].lit = !growth.lamps[0].lit; }, () => { growth.rooms[0].crept = 1.5; }, () => { growth.halls[0].left = 3; }, () => { growth.cut.push({}); }, () => { growth.hurt.a = 1; }]) {
    const was = hashSim(one);
    change();
    assert.notEqual(hashSim(one), was);
  }
});

test('the practice room can have lamps of its own, which is what a duel with a monster needs', () => {
  const sim = practiceSim();
  openRoom(sim);
  sim.growth.load({ lamps: [{ id: 'a', x: 0, z: 0 }, { id: 'b', x: 6, z: 0 }] });
  assert.equal(sim.growth.light('a'), true);
  stepFor(sim, CREEP_SECONDS + 0.1);
  assert.deepEqual([isGrown(sim.game.growth, null, 0, 0), isGrown(sim.game.growth, null, 8, 8)], [false, true]);
  assert.equal(sim.growth.light('b'), true);
  assert.deepEqual(lampsOf(sim.game.growth, null).map(({ lit }) => lit), [false, true]);
  const plantOf = dummyAt(sim, 0, 8, 1000);
  plantOf.hp = 500;
  sim.growth.kinds = { dummy: { plant: true } };
  stepFor(sim, 2.1);
  assert.equal(plantOf.hp, 500 + 2 * 1000 * MEND.share);
});

test('the bot goes to a lamp if nothing lights the fight, one that is near does, and there is a fight left to light', () => {
  const lamp = (id, x, more = {}) => ({ id, roomId: 3, x, z: 0, reach: 4.5, lit: false, bed: null, turn: 0, ...more });
  const growthWith = (...lamps) => ({ lamps, rooms: [{ id: 3, x: -10, z: -10, width: 30, depth: 20, crept: 2 }], halls: [], cut: [], dazed: { tired: 3 } });
  const foe = (x, more = {}) => ({ id: 'one', kind: 'plant', x, z: 0, hp: 100, maxHp: 100, ...more });
  const pick = (growth, { at = 0, foes = [foe(2)], way } = {}) => lampWorth(growth, 3, { x: at, z: 0 }, foes, way, ['plant'])?.id ?? null;
  assert.equal(pick(growthWith(lamp('a', -4), lamp('b', 5))), 'b');
  assert.equal(pick(growthWith(lamp('a', -4), lamp('b', 5)), { way: 'never' }), null);
  assert.equal(pick(growthWith(lamp('a', -1), lamp('b', 5)), { foes: [foe(2), foe(6), foe(7)] }), 'b', 'the one that dazzles most');
  assert.equal(pick(growthWith(lamp('b', 7)), { foes: [foe(6)] }), null, 'it crosses no room');
  assert.equal(pick(growthWith(lamp('b', 5)), { foes: [foe(0.6)] }), null, 'out of its reach');
  for (const more of [{ hp: 30 }, { kind: 'robot' }, { id: 'tired' }, { boss: true }]) assert.equal(pick(growthWith(lamp('b', 5)), { foes: [foe(2, more)] }), null, JSON.stringify(more));
  assert.equal(pick(growthWith(lamp('b', 5)), { foes: [] }), null);
  assert.equal(pick(growthWith(lamp('a', 1, { lit: true }), lamp('bed', 5, { bed: 'x' }))), 'bed');
  assert.equal(pick({ ...growthWith(lamp('b', 5)), rooms: [] }), null);
  assert.equal(pick(null), null);
});

test('it asks nothing of Math that two engines answer differently', () => {
  const exact = {};
  installExactMath(exact); // those that a page for two has its own of
  for (const file of ['growth.js', 'botLamp.js']) {
    const source = readFileSync(new URL(`../../src/game/${file}`, import.meta.url), 'utf8').replace(/\/\*[^]*?\*\/|\/\/.*/g, '');
    for (const [, name] of source.matchAll(/Math\.(\w+)/g)) assert.ok(exact[name] || ['ceil', 'max', 'min', 'abs', 'floor'].includes(name), `${file}: Math.${name}`);
    assert.doesNotMatch(source, /\*\*|random|Date|performance/);
  }
});

test('a room is won with no lamp touched', () => {
  const { sim, roomId } = inBay();
  stepFor(sim, CREEP_SECONDS + 1);
  killMonsters(sim, roomId);
  settle(sim);
  settle(sim);
  assert.equal(sim.rooms.byId(roomId).state, 'cleared');
  assert.ok(lampsOf(sim.game.growth, roomId).every(({ lit }) => lit));
  assert.equal(roomIdOf(sim, TOMATO) >= 0, true);
});
