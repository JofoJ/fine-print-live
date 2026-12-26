// The tide of Undertow: one clock for the causeways, the pools and the last boss. Above all, that
// at no moment of it is anybody shut in, put into a wall or a fight, or parted from another for good.

import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { DODGE } from '../../src/game/contestantBody.js';
import { hashSim } from '../../src/game/stateHash.js';
import { CURRENT, TIDE, lowGroundOf, waterOf } from '../../src/game/tide.js';
import { floorAtWorld, roomAtWorld } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { enterRoom, floorSim, joinAt, killMonsters, local, monstersIn, stepFor } from './helpers.mjs';

const STEP = 1 / 60;
const PHASES = Object.keys(TIDE);
const dungeon = FLOORS[10].build({ seed: 'tide' });
const causeways = dungeon.tidal.filter(({ flow }) => flow);
const pools = dungeon.tidal.filter(({ flow }) => !flow);
const roomNamed = (name) => dungeon.rooms.find((room) => room.name === name);
const LAST = dungeon.exitRoomId;
const BOSS = 'the_high_tide';
const { ebbs } = LIVE_MONSTERS[BOSS];

const undertow = (options = {}) => floorSim({ floor: 10, seed: 'tide', ...options });
/** Put the water at a phase, with so many seconds of it left. */
const setTide = (sim, phase, clock = TIDE[phase]) => sim.tide.restore({ phase, clock });
const isIn = ({ x, z, width, depth }, point, by = 0) => Math.abs(point.x - x) < width / 2 + by && Math.abs(point.z - z) < depth / 2 + by;
const isDry = (point) => !causeways.some((causeway) => isIn(causeway, point));
const heard = (sim, ...names) => {
  const list = [];
  for (const name of names) sim.game.events.on(name, (event) => list.push({ name, ...event }));
  return list;
};
/** So many seconds, with nobody able to die of them. */
function pass(sim, seconds, each = () => {}) {
  for (let step = 0; step < Math.round(seconds * 60); step += 1) {
    for (const { body } of sim.game.contestants) Object.assign(body, { hurtInvuln: 1e6, hp: body.maxHp });
    sim.game.step();
    each(step);
  }
}
/** The middle of every tile of a stretch. */
const tilesOf = ({ x, z, width, depth }) => Array.from({ length: width * depth }, (_, i) => ({
  x: x - width / 2 + (i % width) + 0.5, z: z - depth / 2 + Math.floor(i / width) + 0.5,
}));

// ---- The clock --------------------------------------------------------------------

test('no floor but this one has a tide, and none of it runs there', () => {
  for (const floor of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const sim = floorSim({ floor });
    const said = heard(sim, 'tideTurning', 'tideTurned');
    assert.equal(sim.game.tide, null, `Floor ${floor}`);
    sim.tide.cue('high');
    stepFor(sim, 0.5);
    assert.equal(sim.game.tide, null);
    assert.equal(sim.tide.record(), null);
    assert.deepEqual(said, []);
  }
});

test('it starts at low water with all of it to come, and goes round by the clock, telling of each change', () => {
  const sim = undertow();
  assert.deepEqual(sim.game.tide, { phase: 'low', clock: TIDE.low });
  const said = heard(sim, 'tideTurning', 'tideTurned');
  const at = [];
  let last = 'low';
  for (let step = 1; step <= 2 * 48 * 60 + 2; step += 1) {
    sim.game.step();
    if (sim.game.tide.phase !== last) at.push([last = sim.game.tide.phase, Math.round(step / 6) / 10]);
  }
  assert.deepEqual(at.slice(0, 5), [['rising', 24], ['high', 28], ['falling', 46], ['low', 48], ['rising', 72]]);
  assert.deepEqual(said.slice(0, 4), [
    { name: 'tideTurning', to: 'high', seconds: 4 }, { name: 'tideTurned', to: 'high' },
    { name: 'tideTurning', to: 'low', seconds: 2 }, { name: 'tideTurned', to: 'low' },
  ]);
});

test('the water is from nothing to all of it, and never jumps', () => {
  assert.equal(waterOf(null), 0);
  const sim = undertow();
  let before = waterOf(sim.game.tide);
  for (let step = 0; step < 48 * 60; step += 1) {
    sim.game.step();
    const now = waterOf(sim.game.tide);
    assert.ok(now >= 0 && now <= 1 && Math.abs(now - before) < 0.02, `${before} to ${now}`);
    before = now;
  }
});

test('a cue starts it rising or falling at once from rest, and does nothing else', () => {
  const sim = undertow();
  for (const [phase, to, after] of [
    ['low', 'high', 'rising'], ['high', 'low', 'falling'], ['low', 'low', 'low'], ['high', 'high', 'high'],
    ['rising', 'low', 'rising'], ['rising', 'high', 'rising'], ['falling', 'high', 'falling'],
  ]) {
    setTide(sim, phase, 1);
    sim.tide.cue(to);
    assert.equal(sim.game.tide.phase, after, `${phase}, cued ${to}`);
    assert.equal(sim.game.tide.clock, after === phase ? 1 : TIDE[after]);
  }
});

// ---- The causeways ------------------------------------------------------------------

test('a causeway is all hall with nothing in it, runs south faster than anybody rolls, and lets go on dry floor well short of any door', () => {
  assert.equal(causeways.length, 3);
  assert.ok(CURRENT > DODGE.speed * 1.4);
  const { collision } = undertow();
  for (const causeway of causeways) {
    const { id, x, z, width, depth, flow } = causeway;
    assert.deepEqual([causeway.roomId, flow], [null, { x: 0, z: CURRENT }]);
    const { startRoomId } = dungeon;
    assert.ok(z < dungeon.rooms[startRoomId].z, 'the entrance is to the south');
    for (const tile of tilesOf(causeway)) {
      assert.equal(floorAtWorld(dungeon, tile.x, tile.z)?.type, 'corridor', id);
      assert.ok(collision.isFree(tile.x, tile.z, 0.45, { as: 'contestant' }), `something stands in ${id}`);
    }
    // Two metres on from where it lets go is hall still, and there is no door in reach of the step it ends on.
    for (let i = 0; i < width; i += 1) {
      const spot = { x: x - width / 2 + i + 0.5, z: z + depth / 2 + 1.5 };
      assert.equal(roomAtWorld(dungeon, spot.x, spot.z), null);
      assert.ok(floorAtWorld(dungeon, spot.x, spot.z) && isDry(spot), id);
    }
    for (const door of dungeon.doors) {
      const gap = Math.max(Math.abs(door.x - x) - width / 2, 0) + Math.max(door.z - (z + depth / 2), (z - depth / 2) - door.z, 0);
      assert.ok(gap >= 1, `${id} is ${gap} from a door of ${dungeon.rooms[door.roomId].name}`);
      if (door.z > z && Math.abs(door.x - x) < 8) assert.ok(door.z - (z + depth / 2) >= 1.5 || Math.abs(door.x - x) > width, id);
    }
  }
});

test('the bot counts a causeway as shut from the moment the water comes until it falls, and nothing else is any different', () => {
  const sim = undertow();
  const { navGrid } = sim.floor;
  const built = navGrid.blocked.slice();
  for (const [phase, isShut] of [['rising', true], ['high', true], ['falling', false], ['low', false]]) {
    setTide(sim, phase);
    navGrid.blocked.forEach((cell, i) => {
      const middle = navGrid.cellToWorld(i % navGrid.cols, Math.floor(i / navGrid.cols));
      assert.equal(cell, isShut && !isDry(middle) ? 1 : built[i], `${middle.x}, ${middle.z} at ${phase}`);
    });
  }
});

test('as a causeway opens, its cells are what they would be if every collider were asked, whatever stands in it or beside it', (t) => {
  const sim = undertow();
  const { collision, floor: { navGrid } } = sim;
  const rng = new RNG('beside');
  const inside = (cell, i) => cell === 1 && !isDry(navGrid.cellToWorld(i % navGrid.cols, Math.floor(i / navGrid.cols)));
  let shut = 0;
  for (let round = 0; round < 12; round += 1) {
    const things = causeways.flatMap(({ x, z, width, depth }) => Array.from({ length: 12 }, () => {
      // Along the edges and at the corners, some in it and some just out of reach.
      const at = { x: x + (rng.pick([-1, 1]) * width) / 2 + rng.float(-0.7, 0.7), z: z + (rng.chance(0.5) ? rng.pick([-0.5, 0.5]) : rng.float(-0.5, 0.5)) * depth + rng.float(-0.7, 0.7) };
      const stops = rng.pick([null, null, ['monster'], ['contestant']]);
      return collision.add(rng.chance(0.5) ? { ...at, stops, type: 'circle', radius: rng.float(0.05, 0.6) }
        : { ...at, stops, type: 'box', halfX: rng.float(0.05, 2), halfZ: rng.float(0.05, 0.3), rotation: rng.float(-4, 4) });
    }));
    for (const phase of ['falling', 'low']) {
      setTide(sim, phase);
      const near = navGrid.blocked.slice();
      const whole = t.mock.method(collision, 'around', () => collision);
      setTide(sim, phase);
      whole.mock.restore();
      assert.deepEqual(near, navGrid.blocked, `round ${round}, ${phase}`);
      shut += near.filter(inside).length;
    }
    for (const thing of things) collision.remove(thing);
  }
  assert.ok(shut > 500, `${shut} cells`);
});

test('with every causeway running and the Sluice shut, every room can still be walked to, by dry floor', () => {
  const sim = undertow();
  sim.floor.interactables.openAllDoors();
  setTide(sim, 'high');
  assert.ok(sim.shortcuts.shortcuts.every(({ open }) => !open));
  const { navGrid, layout } = sim.floor;
  const ends = causeways.flatMap(({ x, z, depth }) => [{ x, z: z - depth / 2 - 0.75 }, { x, z: z + depth / 2 + 0.75 }]);
  for (const from of [layout.start, ...ends]) {
    for (const { name, cx, cz } of dungeon.rooms) {
      const { reached, points } = navGrid.findPath(from, { x: cx, z: cz }, { smooth: false });
      assert.ok(reached, `${name} from ${from.x}, ${from.z}`);
      assert.ok(points.every(isDry), `the way to ${name} is wet`);
    }
  }
});

// Whoever is in one, whatever they do ---------------------------------------------------

const DOING = {
  nothing: () => {},
  'walking against it': (intent) => { intent.moveZ = -1; },
  'walking with it': (intent) => { intent.moveZ = 1; },
  'walking to its west side': (intent) => { intent.moveX = -1; },
  'walking to its east side': (intent) => { intent.moveX = 1; },
  'rolling against it': (intent) => { Object.assign(intent, { moveZ: -1, dodgePressed: true }); },
};

/** Somebody on every tile of every causeway. The first is the local contestant. */
function crowded(sim) {
  const tiles = causeways.flatMap((causeway) => tilesOf(causeway).map((tile) => ({ ...tile, causeway })));
  local(sim).body.setPosition(tiles[0].x, tiles[0].z, 0);
  return tiles.map(({ causeway }, i) => ({ causeway, contestant: i === 0 ? local(sim) : joinAt(sim, `tile${i}`, tiles[i].x, tiles[i].z) }));
}

/** Have it checked, at every tick, that the current moves nobody into anything or into another room. */
function watchCurrent(sim) {
  const { tide, collision, rooms, game } = sim;
  const update = tide.update.bind(tide);
  const count = { carried: 0 };
  tide.update = (dt) => {
    const before = game.contestants.map(({ body }) => ({ x: body.x, z: body.z, room: rooms.roomAt(body) }));
    update(dt);
    game.contestants.forEach(({ id, body }, i) => {
      const { x, z, room } = before[i];
      if (body.x === x && body.z === z) return;
      count.carried += 1;
      assert.equal(room, null, `${id} was in a room, and carried`);
      assert.equal(rooms.roomAt(body), null, `${id} was carried into a room`);
      assert.equal(floorAtWorld(dungeon, body.x, body.z)?.type, 'corridor');
      assert.ok(collision.isFree(body.x, body.z, body.radius - 1e-3, { as: 'contestant' }), `${id} is in something at ${body.x}, ${body.z}`);
      assert.ok(body.z > z - 1e-6, `${id} was carried north`);
    });
  };
  return count;
}

/** The seconds in which the longest is ridden from end to end by somebody who makes this much way against it. */
const riddenIn = (pace) => Math.max(...causeways.map(({ depth }) => depth)) / (CURRENT - pace) + 0.25;
const WALK = 3.8;

for (const [what, act] of Object.entries(DOING)) {
  // High water is what differs for each. Coming to it from the other phases is the same for all, so one is enough.
  const phases = what === 'nothing' ? PHASES : ['high'];
  const ridden = riddenIn(what.startsWith('rolling') ? DODGE.speed : WALK);
  test(`from every tile of every causeway, at ${phases.join(', ')}, somebody ${what} is put out on dry floor, and is never shut in or in anything`, () => {
    for (const phase of phases) {
      const sim = undertow();
      if (what === 'nothing') sim.floor.interactables.openAllDoors(); // The current alone is to keep them out of the rooms.
      let all = crowded(sim);
      const [{ contestant: { body: { radius, maxSpeed } } }] = all;
      assert.deepEqual([radius, maxSpeed], [0.26, WALK]);
      const count = watchCurrent(sim);
      setTide(sim, phase, phase === 'high' ? TIDE.high : 1);
      let high = 0; // Seconds of high water so far.
      let ended = false;
      for (let step = 0; step < 60 * 60 && !ended; step += 1) {
        for (const { contestant: { body, intent } } of all) {
          Object.assign(intent, { moveX: 0, moveZ: 0 });
          act(intent);
          body.stamina = body.maxStamina;
        }
        sim.game.step();
        const { tide } = sim.game;
        if (tide.phase === 'low') tide.clock = Math.min(tide.clock, 0.5); // Nothing is any different in the rest of it.
        for (const { contestant: { id, body } } of all) {
          assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 1e-3, { as: 'contestant' }), `${id} is in something`);
        }
        if (tide.phase !== 'high') {
          ended = high > 0;
          continue;
        }
        high += STEP;
        if (high < ridden) continue;
        // From here on nobody is in further than a stride, and there is a way to everywhere from where it has left each.
        for (const { contestant: { id, body }, causeway } of all) {
          assert.ok(isDry(body) || body.z > causeway.z + causeway.depth / 2 - 1.2, `${id} is still in ${causeway.id}, at ${body.z}`);
        }
        if (high - STEP >= ridden) continue;
        for (const { contestant: { id, body } } of all) {
          const from = isDry(body) ? body : { x: body.x, z: body.z + 1.3 };
          assert.ok(sim.floor.navGrid.findPath(from, sim.floor.layout.start).reached, `${id} at ${body.x}, ${body.z} is shut in`);
        }
        // What is left of the high water is the same again, so a few of them see it through.
        for (const { contestant: { id } } of all.filter((_, i) => i % 5 > 0)) sim.game.removeContestant(id);
        all = all.filter((_, i) => i % 5 === 0);
      }
      assert.ok(ended && count.carried > all.length);
    }
  });
}

test('it carries nobody at low water, as it rises or as it falls, and nobody who is down', () => {
  for (const phase of ['low', 'rising', 'falling']) {
    const sim = undertow();
    const { body } = local(sim);
    body.setPosition(causeways[0].x, causeways[0].z, 0);
    setTide(sim, phase);
    stepFor(sim, 1);
    assert.deepEqual([body.x, body.z], [causeways[0].x, causeways[0].z], phase);
  }
  const sim = undertow();
  const other = joinAt(sim, 'other', causeways[0].x, causeways[0].z);
  sim.combat.hurt(other.body, { amount: 99999, type: 'blunt', x: other.body.x, z: other.body.z });
  setTide(sim, 'high');
  sim.game.step();
  assert.ok(!other.body.alive);
  assert.equal(other.body.z, causeways[0].z);
});

test('the start of a ride is told of once, and to nobody who is not on it', () => {
  const sim = undertow();
  joinAt(sim, 'other', causeways[1].x, causeways[1].z);
  setTide(sim, 'high');
  const said = heard(sim, 'causewayRidden');
  stepFor(sim, 3);
  assert.deepEqual(said, [{ name: 'causewayRidden', id: 'other', causewayId: causeways[1].id }]);
});

// ---- The pools ------------------------------------------------------------------------

test('every place to fight has a pool but the Belfry and the Votive Hall, and none covers a door or a whole room', () => {
  const dry = dungeon.rooms.filter(({ id, kind }) => kind === 'sealed' && !pools.some(({ roomId }) => roomId === id)).map(({ name }) => name);
  assert.deepEqual(dry.sort(), ['The Sunken Belfry', 'The Votive Hall']);
  for (const { id, roomId, spring, ...area } of pools) {
    for (const ground of [area, ...(spring ? [spring] : [])]) {
      for (const tile of tilesOf(ground)) assert.equal(roomAtWorld(dungeon, tile.x, tile.z)?.id, roomId, id);
      for (const door of dungeon.doors) assert.ok(!isIn(ground, door, 2), `${id} is by a door`);
      const tiles = [...dungeon.floorMap.values()].filter((tile) => tile.type === 'room' && tile.id === roomId).length;
      assert.ok(ground.width * ground.depth <= tiles * 0.45, `${id} is ${ground.width * ground.depth} of ${tiles}`);
    }
  }
});

test('at high water a pool Soaks whoever is in it, on both sides, again each second; and nobody else, and at no other time', () => {
  const sim = undertow();
  const market = roomNamed('The Drowned Market');
  const pool = pools.find(({ roomId }) => roomId === market.id);
  enterRoom(sim, market.id);
  const { body } = local(sim);
  const [inside, outside] = monstersIn(sim, market.id);
  const outsideAt = { x: market.x + 1.5, z: market.z + 14.5 };
  const hold = () => {
    body.setPosition(pool.x, pool.z, 0);
    Object.assign(inside, { x: pool.x + 3, z: pool.z, statuses: { ...inside.statuses } });
    Object.assign(outside, outsideAt);
  };
  const soaked = ({ statuses }) => statuses.soaked?.time ?? 0;
  const unsoak = () => { for (const each of [body, inside, outside]) sim.combat.removeStatus(each, 'soaked'); };
  for (const phase of ['low', 'rising', 'falling']) {
    unsoak();
    setTide(sim, phase);
    pass(sim, 0.5, hold);
    assert.deepEqual([body, inside, outside].map(soaked).filter((time) => time > 0), [], phase);
  }
  setTide(sim, 'high');
  const said = heard(sim, 'statusApplied');
  let least = Infinity;
  hold();
  pass(sim, 4, (step) => { hold(); if (step > 1) least = Math.min(least, soaked(body), soaked(inside)); });
  assert.ok(least > 1.9, `${least}`);
  assert.equal(soaked(outside), 0);
  const times = said.filter(({ id, targetId }) => id === 'soaked' && targetId === body.id).length;
  assert.ok(times >= 4 && times <= 5, `${times} times in four seconds`);
});

test('monsters nobody has woken are not Soaked where they wait', () => {
  const sim = undertow();
  setTide(sim, 'high');
  stepFor(sim, 1);
  assert.ok([...sim.floor.enemies.enemies.values()].some((enemy) => enemy.held && pools.some((pool) => isIn(pool, enemy))));
  assert.ok([...sim.floor.enemies.enemies.values()].every(({ statuses }) => !statuses.soaked));
});

// ---- The boss that comes and goes with it -----------------------------------------------

const bossOf = (sim) => [...sim.floor.enemies.enemies.values()].find(({ kind }) => kind === BOSS);
const staffOf = (sim) => monstersIn(sim, LAST).filter(({ kind }) => kind !== BOSS);
const beatStaff = (sim) => {
  for (const each of staffOf(sim)) sim.combat.hurt(each, { amount: 99999, type: 'blunt', x: each.x, z: each.z, bypassGuard: true });
};

/** In the last room, with the water as given when it goes live. */
function lastFight(phase, clock, options) {
  const sim = undertow(options);
  // On the step that brings the contestant in, and not before.
  sim.game.events.on('roomLive', () => setTide(sim, phase, clock));
  enterRoom(sim, LAST);
  return { sim, boss: bossOf(sim), body: local(sim).body };
}

test('she is there at high water, and out from the moment it falls until it is high again', () => {
  const { sim, boss } = lastFight('high', 3);
  const said = heard(sim, 'bossEbbed', 'bossReturned');
  assert.deepEqual([boss.held, boss.ebbed], [false, false]);
  let [wasOut, highs] = [false, 0];
  pass(sim, 60, () => {
    const isHigh = sim.game.tide.phase === 'high';
    assert.deepEqual([boss.held, boss.ebbed], [!isHigh, !isHigh]);
    if (isHigh && wasOut) highs += 1;
    wasOut = !isHigh;
  });
  assert.ok(highs >= 1);
  assert.deepEqual(said.slice(0, 2).map(({ name, enemyId, roomId }) => [name, enemyId, roomId]), [['bossEbbed', boss.id, LAST], ['bossReturned', boss.id, LAST]]);
});

test('her room keeps her times and the floor goes back to its own once she is beaten', () => {
  const { sim, boss } = lastFight('low', TIDE.low);
  assert.ok(sim.game.tide.clock <= ebbs.low);
  const at = [];
  let last = 'low';
  pass(sim, 2 * (ebbs.low + ebbs.high + 6), (step) => {
    if (sim.game.tide.phase !== last) at.push([last = sim.game.tide.phase, Math.round(step / 60)]);
  });
  const spans = at.slice(1).map(([, when], i) => [at[i][0], when - at[i][1]]);
  for (const [phase, seconds] of spans) assert.equal(seconds, { ...TIDE, low: ebbs.low, high: ebbs.high }[phase], phase);

  setTide(sim, 'high');
  sim.game.tide.clock = ebbs.high;
  sim.game.step();
  assert.ok(sim.game.tide.clock > TIDE.high);
  boss.hp = 1;
  sim.combat.hurt(boss, { amount: 99999, type: 'blunt', x: boss.x, z: boss.z, bypassGuard: true });
  beatStaff(sim);
  pass(sim, 0.5);
  assert.equal(sim.rooms.byId(LAST).state, 'cleared');
  assert.ok(sim.game.tide.clock <= TIDE.high, 'the floor keeps its own time again');
});

test('while she is out nothing reaches her, she does nothing, and no bar of hers is lost', () => {
  const { sim, boss, body } = lastFight('high', 6);
  sim.combat.applyStatus(boss, 'burning', 30);
  pass(sim, 3);
  sim.tide.cue('low');
  pass(sim, 0.1);
  assert.ok(boss.ebbed);
  assert.deepEqual(boss.statuses, {});
  assert.equal(sim.game.boss?.id, boss.id, 'her Health is still on the screen');
  const { hp, x, z } = boss;
  const mine = heard(sim, 'enemySwing', 'bossWindup');
  const ends = ['charge', 'sweep', 'attack'].map((field) => boss[field]);
  assert.deepEqual(ends, [null, null, null]);
  while (boss.ebbed) {
    sim.combat.hurt(boss, { amount: 500, type: 'shock', x: body.x, z: body.z, sourceId: body.id });
    sim.combat.applyStatus(boss, 'stunned', 2);
    pass(sim, 0.25);
    if (!boss.ebbed) break;
    assert.deepEqual([boss.hp, boss.x, boss.z, boss.statuses], [hp, x, z, {}]);
    assert.deepEqual(sim.fields.hazards.filter(({ sourceId }) => sourceId === boss.id), []);
    assert.deepEqual(mine.filter(({ enemyId }) => enemyId === boss.id), []);
    assert.equal(sim.rooms.byId(LAST).state, 'live');
  }
  assert.equal(boss.hp, hp);
});

test('what she was winding up for as the water left she does when she is back, and not at once', () => {
  const { sim, boss } = lastFight('high', TIDE.high);
  boss.hp = boss.maxHp / 2 - 1;
  boss.cameIn = boss.hp; // So the tide does not take her for it.
  const begun = heard(sim, 'bossWindup');
  while (!begun.some(({ attack }) => attack === LIVE_MONSTERS[BOSS].moves.find(({ id }) => id === LIVE_MONSTERS[BOSS].signature).name)) pass(sim, STEP);
  sim.tide.cue('low');
  pass(sim, 0.1);
  assert.equal(boss.queued.move, LIVE_MONSTERS[BOSS].signature);
  begun.length = 0;
  while (boss.ebbed) { beatStaff(sim); pass(sim, STEP); }
  pass(sim, 1);
  assert.deepEqual(begun, [], 'she is seen before she does anything');
  pass(sim, 1);
  assert.equal(boss.move, LIVE_MONSTERS[BOSS].signature);
});

test('she leaves up to three of the floor behind, worth nothing, and beating them all brings the water back at once', () => {
  const { sim, boss } = lastFight('high', 1);
  const kinds = new Set(dungeon.rooms.flatMap(({ monsters }) => monsters));
  let outs = 0;
  for (let round = 0; round < ebbs.most; round += 1) {
    while (!boss.ebbed) pass(sim, STEP);
    outs += 1;
    const staff = staffOf(sim);
    assert.ok(staff.length >= 1 && staff.length <= 3, `${staff.length} of them`);
    for (const { kind, unpaid, held, x, z, radius } of staff) {
      assert.ok(kinds.has(kind) && unpaid && !held);
      assert.ok(sim.collision.isFree(x, z, radius - 0.05, { as: 'monster' }));
    }
    const { subscribers, xp } = local(sim).sheet;
    beatStaff(sim);
    pass(sim, TIDE.falling + 0.1);
    assert.equal(sim.game.tide.phase, 'rising', 'nobody waits for her');
    assert.deepEqual([local(sim).sheet.xp, sim.rooms.byId(LAST).state], [xp, 'live']);
    assert.ok(local(sim).sheet.subscribers >= subscribers);
    pass(sim, TIDE.rising);
    assert.ok(!boss.ebbed);
    sim.game.tide.clock = 1;
  }
  assert.equal(boss.outs, outs);
});

test('whoever is still up as she comes back goes out, and pays nobody', () => {
  const { sim, boss } = lastFight('high', 1);
  const { xp } = local(sim).sheet;
  const died = heard(sim, 'enemyDied');
  for (let round = 0; round < ebbs.most; round += 1) {
    while (!boss.ebbed) pass(sim, STEP);
    pass(sim, STEP);
    const staff = staffOf(sim);
    assert.equal(staff.length, ebbs.leaves[round].length);
    sim.game.tide.clock = 0.1;
    while (boss.ebbed) { pass(sim, STEP); sim.game.tide.clock = Math.min(sim.game.tide.clock, 0.5); }
    assert.deepEqual(staffOf(sim), [], 'she is alone');
    for (const { id } of staff) assert.equal(sim.combat.byId(id), null);
    sim.game.tide.clock = 0.5;
  }
  assert.deepEqual([died.length, local(sim).sheet.xp, sim.rooms.byId(LAST).state], [0, xp, 'live']);
});

test('after so many times out the water leaves without her, and says so once', () => {
  const { sim, boss } = lastFight('high', 1);
  const said = heard(sim, 'bossEbbed', 'bossStayed');
  for (let round = 0; round < ebbs.most; round += 1) {
    while (!boss.ebbed) pass(sim, STEP);
    beatStaff(sim);
    while (boss.ebbed) pass(sim, STEP);
    sim.game.tide.clock = 0.5;
  }
  const seen = new Set();
  pass(sim, 2 * (ebbs.low + ebbs.high + 6), () => {
    seen.add(sim.game.tide.phase);
    assert.ok(!boss.ebbed && !boss.held && staffOf(sim).length === 0, sim.game.tide.phase);
  });
  assert.equal(seen.size, 4, 'the water comes and goes as it did');
  assert.deepEqual(said.map(({ name }) => name), [...Array(ebbs.most).fill('bossEbbed'), 'bossStayed']);
});

test('until she has been in once it is no news that she is out, and her first coming is no return', () => {
  for (const phase of PHASES) {
    const sim = undertow();
    const said = heard(sim, 'bossEbbed', 'bossReturned');
    sim.game.events.on('roomLive', () => setTide(sim, phase, 1));
    enterRoom(sim, LAST);
    const boss = bossOf(sim);
    while (!boss.met) pass(sim, STEP);
    while (!boss.ebbed) pass(sim, STEP);
    while (boss.ebbed) pass(sim, STEP);
    const back = [['bossEbbed', undefined], ['bossReturned', false]];
    assert.deepEqual(said.map(({ name, first }) => [name, first]), phase === 'high' ? back : [['bossReturned', true], ...back], phase);
  }
});

test('the first thing in a fight is her, whatever the water is at, and nobody is there in her place', () => {
  for (const [phase, clock] of [['low', ebbs.low], ['low', 0.5], ['falling', TIDE.falling], ['rising', TIDE.rising]]) {
    const { sim, boss } = lastFight(phase, clock);
    let waited = 0;
    while (boss.ebbed || !boss.met) {
      assert.deepEqual(staffOf(sim), [], phase);
      pass(sim, STEP);
      waited += STEP;
      assert.ok(waited < TIDE.falling + TIDE.rising + 0.2, `${phase}: ${waited} s`);
    }
    assert.deepEqual([sim.game.tide.phase, boss.outs], ['high', 0]);
    assert.ok(sim.game.tide.clock > ebbs.high - 0.1, 'and all of a high water with her');
  }
});

test('with a share of her Health gone the tide takes her early, but not once she is there to stay', () => {
  const { sim, boss } = lastFight('high', TIDE.high);
  const part = boss.maxHp * ebbs.share;
  for (let round = 0; round < ebbs.most; round += 1) {
    boss.hp = boss.cameIn - part + 2;
    pass(sim, 0.2);
    assert.equal(sim.game.tide.phase, 'high');
    boss.hp -= 3;
    pass(sim, 0.1);
    assert.deepEqual([sim.game.tide.phase, boss.ebbed, boss.outs], ['falling', true, round + 1]);
    while (boss.ebbed) { beatStaff(sim); pass(sim, STEP); }
    assert.equal(boss.cameIn, boss.hp);
    sim.game.tide.clock = ebbs.high;
  }
  boss.hp = 1;
  pass(sim, 1);
  assert.deepEqual([sim.game.tide.phase, boss.ebbed], ['high', false]);
});

test('she comes back at a post of the room, away from everybody', () => {
  const { sim, boss, body } = lastFight('high', 1);
  const posts = sim.floor.layout.plans.get(LAST).spawnSlots;
  for (const at of posts) {
    boss.outs = 0; // As often as there are posts.
    while (!boss.ebbed) pass(sim, STEP);
    beatStaff(sim);
    while (boss.ebbed) { body.setPosition(at.x, at.z, 0); pass(sim, STEP); sim.game.tide.clock = Math.min(sim.game.tide.clock, 0.1); }
    assert.ok(posts.some(({ x, z }) => Math.hypot(x - boss.x, z - boss.z) < 0.3), `${boss.x}, ${boss.z}`);
    assert.ok(Math.hypot(at.x - boss.x, at.z - boss.z) > 4);
    sim.game.tide.clock = 0.1;
  }
});

test('whatever the tide is as her room goes live, she is never out for longer than one low water, nor long once nobody else is left', () => {
  const longest = TIDE.falling + ebbs.low + TIDE.rising;
  for (const phase of PHASES) {
    for (const [share, beats] of [[0.01, false], [0.5, false], [1, false], [0.5, true], [1, true]]) {
      const { sim, boss } = lastFight(phase, TIDE[phase] * share);
      const name = `${phase}, ${share}${beats ? ', all beaten' : ''}`;
      let [out, most, isBack] = [0, 0, false];
      // The longest is all of a high water, and then the way back from it.
      for (let step = 0; step < 60 * 42 && !isBack; step += 1) {
        if (beats) beatStaff(sim);
        pass(sim, STEP);
        isBack = out > 0 && !boss.ebbed;
        out = boss.ebbed ? out + STEP : 0;
        most = Math.max(most, out);
        assert.equal(sim.rooms.byId(LAST).state, 'live', name);
      }
      assert.ok(isBack, `${name}: she never came back`);
      assert.ok(most <= (beats ? TIDE.falling + TIDE.rising : longest) + 0.1, `${name}: out for ${most}`);
    }
  }
});

test('beaten to the last while she is out, the room does not clear without her; beaten while she is in, it does', () => {
  const { sim, boss } = lastFight('low', 5);
  beatStaff(sim);
  pass(sim, 1);
  assert.equal(sim.rooms.byId(LAST).state, 'live');
  while (boss.ebbed) pass(sim, STEP);
  boss.hp = 1;
  sim.combat.hurt(boss, { amount: 99999, type: 'blunt', x: boss.x, z: boss.z, bypassGuard: true });
  pass(sim, 0.5);
  assert.equal(sim.rooms.byId(LAST).state, 'cleared');
});

test('at half Health the pool of her room is wider, and only then', () => {
  const { sim, boss } = lastFight('high', TIDE.high);
  const pool = pools.find(({ roomId }) => roomId === LAST);
  const now = () => lowGroundOf(pool, sim.floor.enemies.enemies.values());
  const { x, z, width, depth, spring } = pool;
  assert.deepEqual(now(), { x, z, width, depth });
  assert.ok(spring.width > width && spring.depth > depth);
  boss.hp = boss.maxHp / 2;
  boss.cameIn = boss.hp;
  pass(sim, 0.1);
  assert.deepEqual(now(), spring);
  const { body } = local(sim);
  const edge = { x: x + spring.width / 2 - 0.5, z };
  assert.ok(!isIn(pool, edge));
  body.setPosition(edge.x, edge.z, 0);
  sim.combat.removeStatus(body, 'soaked');
  sim.game.step();
  assert.ok(body.statuses.soaked);
});

test('a death puts it all back: one of her, at her post and held, with nobody left behind, and the next try is sound', () => {
  for (const [phase, clock] of [['high', 1], ['low', 6], ['rising', 2]]) {
    const { sim, body } = lastFight(phase, clock);
    pass(sim, 2);
    body.hurtInvuln = 0;
    sim.combat.hurt(body, { amount: 99999, type: 'blunt', x: body.x + 1, z: body.z });
    for (let step = 0; step < 60 * 8 && sim.game.gameState !== 'playing' | step < 5; step += 1) sim.game.step();
    assert.equal(sim.game.gameState, 'playing');
    const [boss, ...more] = monstersIn(sim, LAST);
    assert.deepEqual([boss.kind, more.length], [BOSS, 0]);
    assert.deepEqual([boss.held, boss.ebbed, boss.hp], [true, false, boss.maxHp]);
    stepFor(sim, 1);
    assert.ok(sim.game.tide.clock <= TIDE[sim.game.tide.phase], 'the floor keeps its own time');
    assert.deepEqual([boss.held, boss.ebbed], [true, false], 'nobody has opened her room');
    enterRoom(sim, LAST);
    pass(sim, 20);
    assert.equal(sim.rooms.byId(LAST).state, 'live');
    assert.equal(boss.ebbed, sim.game.tide.phase !== 'high');
  }
});

test('one who joins while she is out is brought in to the fight, and one who leaves leaves it sound', () => {
  const { sim, boss } = lastFight('low', ebbs.low);
  const { startRoomId } = dungeon;
  const other = joinAt(sim, 'late', dungeon.rooms[startRoomId].cx, dungeon.rooms[startRoomId].cz);
  pass(sim, 6);
  assert.equal(sim.rooms.fightOf(other.body)?.id, LAST);
  sim.game.removeContestant('late');
  pass(sim, 20);
  assert.equal(sim.rooms.byId(LAST).state, 'live');
  assert.equal(boss.ebbed, sim.game.tide.phase !== 'high');
});

// ---- Two of them -------------------------------------------------------------------------

test('whichever side of a causeway a partner is on, or in the middle of it, at whatever phase, a fight has them both', () => {
  // The rooms at either end of each, to be opened by the first while the second is parted from them by the water.
  const BESIDE = {
    north_causeway: ['The Sunken Belfry', 'The Drowned Market'],
    middle_causeway: ["The Oracle's Pool", 'The Votive Hall'],
    chapel_causeway: ['The Salt Cloister', 'The Cistern'],
  };
  for (const { id, x, z, depth } of causeways) {
    const spots = { above: z - depth / 2 - 0.8, 'in it': z, below: z + depth / 2 + 1 };
    for (const name of BESIDE[id]) {
      for (const [where, at] of Object.entries(spots)) {
        for (const phase of PHASES) {
          for (const goes of phase === 'high' ? [0, -1] : [0]) { // On dry floor it is no different.
            const sim = undertow();
            const other = joinAt(sim, 'other', x, at);
            const { id: roomId } = roomNamed(name);
            sim.game.events.on('roomLive', () => {
              setTide(sim, phase);
              other.body.setPosition(x, at, 0);
            });
            enterRoom(sim, roomId);
            other.intent.moveZ = goes;
            const what = `${name}, the other ${where} of ${id} at ${phase}${goes ? ', walking north' : ''}`;
            const room = sim.rooms.byId(roomId);
            for (let step = 0; step < 60 * 5.2 && !room.barred; step += 1) pass(sim, STEP);
            pass(sim, 0.2);
            assert.deepEqual([room.state, room.barred], ['live', true], what);
            for (const { body } of sim.game.contestants) {
              assert.equal(sim.rooms.fightOf(body)?.id, roomId, what);
              assert.ok(sim.collision.isFree(body.x, body.z, body.radius - 1e-3, { as: 'contestant' }), what);
            }
          }
        }
      }
    }
  }
});

// ---- The same twice -------------------------------------------------------------------------

test('one seed and one stream of Intents give one floor, tide and all', () => {
  const played = () => {
    const sim = undertow();
    joinAt(sim, 'other', causeways[0].x, causeways[0].z);
    const hashes = [];
    setTide(sim, 'low', 2);
    for (let step = 0; step < 60 * 30; step += 1) {
      sim.game.contestants.forEach(({ body, intent }, i) => {
        const angle = Math.floor(step / 45) * (i + 2);
        Object.assign(intent, { moveX: Math.sin(angle), moveZ: Math.cos(angle), dodgePressed: step % 97 === i });
        body.hp = body.maxHp;
      });
      sim.game.step();
      if (step === 60 * 12) sim.game.contestants.forEach(({ body }, i) => body.setPosition(causeways[i].x, causeways[i].z, 0));
      if (step % 300 === 0) hashes.push(hashSim(sim));
    }
    return [...hashes, hashSim(sim)];
  };
  assert.deepEqual(played(), played());
  const fought = () => {
    const { sim } = lastFight('high', 2);
    pass(sim, 40);
    return hashSim(sim);
  };
  assert.equal(fought(), fought());
});

// ---- The bot -------------------------------------------------------------------------------

test('the bot lets a causeway carry it out, and then goes round by the dry way', () => {
  for (const { x, z } of causeways) {
    const sim = undertow({ ai: true });
    sim.game.mode = 'attract';
    for (const room of sim.rooms.rooms) if (room.kind === 'sealed' && room.id !== LAST) room.state = 'cleared';
    const { body } = local(sim);
    body.setPosition(x, z, 0);
    setTide(sim, 'rising');
    const against = [];
    for (let step = 0; step < 60 * 10; step += 1) {
      sim.game.step();
      if (!isDry(body) && local(sim).intent.moveZ < -0.1) against.push(step);
    }
    assert.ok(isDry(body), `it is still in at ${body.z}`);
    assert.ok(against.length < 5, `it went against it for ${against.length} steps`);
  }
});

test('in the last room the bot goes for whoever is left behind, and stands and waits when nobody is', () => {
  const { sim, boss, body } = lastFight('high', 0.5, { ai: true });
  while (!boss.ebbed) pass(sim, STEP);
  sim.game.mode = 'attract';
  assert.ok(staffOf(sim).length > 0);
  for (let step = 0; step < 60 * 3; step += 1) {
    body.hp = body.maxHp;
    sim.game.step();
    if (sim.ai.target?.kind === 'enemy') assert.notEqual(sim.ai.target.enemyId, boss.id);
  }
  assert.ok(staffOf(sim).length === 0 || sim.ai.target?.kind === 'enemy');
  beatStaff(sim);
  pass(sim, 1);
  assert.ok(boss.ebbed);
  assert.equal(sim.ai.goalReason, 'ebbed');
});
