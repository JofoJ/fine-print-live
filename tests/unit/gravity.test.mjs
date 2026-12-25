// The gravity switches of Low Orbit, by themselves: src/game/gravity.js is not joined to the sim yet, so
// these do by hand what the design says combat.js, sim.js and interactables.js will. Above all, that nobody
// who is thrown, at any speed and from anywhere, ends up out of their room or in what is solid.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { CombatSystem } from '../../src/game/combat.js';
import { ORBIT_KINDS, ORBIT_RECORDS } from '../../src/game/content/live/orbitMonsters.js';
import {
  AFLOAT_GRIP, CHANGE_SECONDS, DODGE_FURTHER, GRIP, GravitySystem, HANG, LIGHT_GRIP, LOCK_SECONDS, SLAM, isDown, newGravity, stepCount, thrownBy,
} from '../../src/game/gravity.js';
import { doorBox } from '../../src/game/interactables.js';
import { hasStatus } from '../../src/game/statuses.js';
import { installExactMath } from '../../src/net/exactMath.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { roomAtWorld, summarizeDungeon } from '../../src/world/dungeon.js';
import { layoutFloor } from '../../src/world/floorLayout.js';
import { buildLowOrbit } from '../../src/world/floors/lowOrbit.js';
import { local, openRoom, practiceSim } from './helpers.mjs';

const STEP = 1 / 60;
const CONTESTANT = 0.26;

const dungeon = buildLowOrbit({ seed: 'gravity' });
const layout = layoutFloor(dungeon);
const roomIdOf = (name) => dungeon.rooms.find((room) => room.name === name).id;
const BAY = roomIdOf('The Reheating Bay'); // up when it is come upon
const GARDEN = roomIdOf('The Tomato Module'); // down

/** The floor with every door shut, as each room is while it is fought in. */
function shutFloor() {
  const collision = new CollisionWorld();
  collision.setBounds(layout.bounds);
  collision.addMany(layout.colliders);
  collision.addMany(dungeon.doors.map((door) => ({ ...doorBox(door), tag: 'door' })));
  collision.setGround(dungeon.floorMap);
  return collision;
}

/** The gravity of the floor and as much of a sim as it asks for. `state` is that of every room. */
function onFloor({ state = 'live', drawing = dungeon } = {}) {
  const seen = [];
  const events = { emit: (name, payload) => seen.push({ name, ...payload }) };
  const collision = shutFloor();
  const rooms = { state, byId: (id) => ({ id, state: rooms.state }), roomAt: (point) => roomAtWorld(dungeon, point.x, point.z) };
  const game = { contestants: [], triggerHitPause() {} };
  const combat = new CombatSystem({ events, game, collision });
  const gravity = new GravitySystem({ game, combat, collision, events, rooms }, { kinds: ORBIT_KINDS });
  gravity.load(drawing);
  const stand = (kind, roomId, spot, more = {}) => {
    const target = combat.byId(combat.spawnDummy({ ...spot, hp: 1000, radius: ORBIT_KINDS[kind]?.radius ?? 0.42 }).id);
    return Object.assign(target, { kind, roomId, boss: Boolean(ORBIT_KINDS[kind]?.boss) }, more);
  };
  return { gravity, game, combat, collision, rooms, seen, stand };
}

const wait = (gravity, seconds) => { for (let i = 0; i < Math.round(seconds * 60); i += 1) gravity.update(STEP); };
const named = (seen, name) => seen.filter((event) => event.name === name);

// ---- The floor -------------------------------------------------------------------

test('the floor is sound, and each room that is fought in has one switch, well clear of its doors and its crate', () => {
  assert.deepEqual(summarizeDungeon(dungeon).validation.errors, []);
  const fights = dungeon.rooms.filter(({ kind }) => kind === 'sealed');
  assert.deepEqual(dungeon.switches.map(({ roomId }) => roomId), fights.map(({ id }) => id));
  assert.equal(dungeon.switches.filter(({ starts }) => starts).length, 3);
  for (const { id, roomId, x, z } of dungeon.switches) {
    const near = (things, least, what) => things.forEach((thing) => assert.ok(Math.hypot(thing.x - x, thing.z - z) > least, `${what} by the switch of ${id}`));
    // A press goes to whatever is nearest, and a door that is barred is as good a thing as any.
    near(dungeon.doors.filter((door) => door.roomId === roomId), 4.5, 'a door');
    near(dungeon.plans.get(roomId).chestSlots, 4.5, 'a crate');
    near(dungeon.speakers.filter((speaker) => speaker.roomId === roomId), 4.5, 'somebody');
  }
});

test('the monsters are those of the floor, with names that fit', () => {
  assert.deepEqual(Object.keys(ORBIT_RECORDS), Object.keys(ORBIT_KINDS));
  const placed = new Set(dungeon.rooms.flatMap(({ monsters }) => monsters));
  assert.deepEqual([...placed].sort(), Object.keys(ORBIT_KINDS).sort());
  for (const [id, { moves, counts, signature, opens }] of Object.entries(ORBIT_KINDS)) {
    for (const { name } of [ORBIT_RECORDS[id], ...Object.values(moves)]) assert.ok(name.length <= 26, name);
    for (const moveId of [counts?.light, counts?.heavy, signature, opens, ...Object.values(moves).map(({ then }) => then?.move)].filter(Boolean)) assert.ok(moves[moveId], `${id}: ${moveId}`);
    // Whichever way the switch stands, there is always something it can do by itself.
    for (const when of ['light', 'heavy']) assert.ok(Object.values(moves).some((move) => (move.when ?? when) === when && move.to > 0 && !move.needs && !move.phase), `${id}, ${when}`);
  }
});

// ---- The switch ------------------------------------------------------------------

test('a press throws it: the room changes a moment later, and it stays so for the lock', () => {
  const { gravity, game, seen } = onFloor();
  const each = gravity.switchOf(BAY);
  assert.equal(gravity.press('ana', each.id), true);
  assert.equal(gravity.isLightRoom(BAY), false);
  assert.equal(isDown(each), true);
  wait(gravity, CHANGE_SECONDS + 0.02);
  assert.equal(gravity.isLightRoom(BAY), true);
  assert.equal(gravity.press('dov', each.id), false, 'it is held for whoever threw it');
  assert.equal(each.by, 'ana');
  wait(gravity, LOCK_SECONDS - CHANGE_SECONDS);
  assert.equal(gravity.press('dov', each.id), true);
  wait(gravity, CHANGE_SECONDS + 0.02);
  assert.equal(gravity.isLightRoom(BAY), false);
  assert.deepEqual(seen.map(({ name }) => name), ['switchThrown', 'gravitySet', 'switchHeld', 'switchThrown', 'gravitySet']);
  assert.deepEqual(named(seen, 'switchHeld').map(({ id, by }) => [id, by]), [['dov', 'ana']]);
  assert.equal(game.gravity.switches.filter(({ lock }) => lock > 0).length, 1, 'and no other room has heard of it');
});

test('of two who press on one step the first has it, and it goes over once', () => {
  const { gravity, seen } = onFloor();
  const { id } = gravity.switchOf(BAY);
  assert.deepEqual(['ana', 'dov'].map((who) => gravity.press(who, id)), [true, false]);
  wait(gravity, 1);
  assert.equal(gravity.isLightRoom(BAY), true);
  assert.equal(named(seen, 'switchThrown').length, 1);
});

test('a monster throws it as anybody does, and has to wait for the lock', () => {
  const { gravity } = onFloor();
  assert.equal(gravity.mayCue(BAY, 'start'), false, 'nobody has touched it');
  assert.equal(gravity.mayCue(BAY, 'heavy'), false);
  assert.equal(gravity.mayCue(roomIdOf('The Bunk Room'), 'other'), false, 'there is none');
  gravity.press('ana', gravity.switchOf(BAY).id);
  assert.equal(gravity.mayCue(BAY, 'start'), false);
  gravity.cue(BAY, 'start', 'enemy-1');
  wait(gravity, LOCK_SECONDS + 0.02);
  assert.equal(gravity.isLightRoom(BAY), true);
  assert.equal(gravity.mayCue(BAY, 'start'), true);
  gravity.cue(BAY, 'start', 'enemy-1');
  wait(gravity, 1);
  assert.equal(gravity.isLightRoom(BAY), false);
  assert.equal(gravity.switchOf(BAY).by, 'enemy-1');
});

test('a room that is as nobody had opened it has its switch as drawn, and a cleared one keeps it as it was left', () => {
  const { gravity, rooms } = onFloor();
  for (const id of [BAY, GARDEN]) gravity.press('ana', gravity.switchOf(id).id);
  wait(gravity, 5);
  assert.deepEqual([BAY, GARDEN].map((id) => gravity.isLightRoom(id)), [true, false]);
  rooms.state = 'cleared';
  wait(gravity, 5);
  assert.deepEqual([BAY, GARDEN].map((id) => gravity.isLightRoom(id)), [true, false]);
  for (const state of ['hold', 'unseen']) {
    rooms.state = state;
    wait(gravity, 0.05);
    assert.deepEqual([BAY, GARDEN].map((id) => gravity.isLightRoom(id)), [false, true]);
  }
});

test('a save has which way each was left, even one on its way over, and passes over what it cannot be', () => {
  const { gravity, game } = onFloor({ state: 'cleared' });
  gravity.press('ana', gravity.switchOf(BAY).id);
  const saved = JSON.parse(JSON.stringify(gravity.record()));
  const other = onFloor({ state: 'cleared' });
  other.gravity.restore([...saved, { id: 'The Galley', light: true }, { id: 'The Tomato Module', light: 'no' }]);
  assert.equal(other.gravity.isLightRoom(BAY), true);
  assert.equal(other.gravity.isLightRoom(GARDEN), true);
  assert.deepEqual(other.gravity.record(), saved);
  assert.deepEqual(other.seen, []);
  assert.deepEqual(structuredClone(game.gravity), game.gravity);
});

test('a floor with no switches has nothing of this', () => {
  const { gravity, game, combat } = onFloor({ drawing: { switches: undefined } });
  assert.deepEqual(game.gravity, { switches: [], adrift: {}, slammed: {} });
  const target = Object.assign(combat.byId(combat.spawnDummy({ x: 1, z: 1 }).id), { vx: 5 });
  assert.equal(gravity.carryThrown(target, STEP), false);
  assert.equal(gravity.hangOf({ lobbed: true }, target), 1);
  gravity.throwOff({ id: 'ana', alive: true }, { dirX: 1, dirZ: 0 }, 9);
  gravity.update(STEP);
  assert.deepEqual(game.gravity, newGravity(null));
});

// ---- How far ---------------------------------------------------------------------

/** Push a monster along the open middle of a room until it lies still. How far it went. */
function pushed(kind, roomId, speed) {
  const { gravity, combat, stand } = onFloor();
  const from = { x: dungeon.rooms[roomId].x + 1.5, z: roomId === BAY ? 58.5 : 35.5 };
  const target = stand(kind, roomId, from, { vx: speed });
  for (let i = 0; i < 600 && target.vx !== 0; i += 1) if (!gravity.carryThrown(target, STEP)) combat.update(STEP, 0);
  return target.x - from.x;
}

test('a push goes two and a half times as far in a light room, further for what floats, and no further for what grips', () => {
  const near = (value, wanted) => assert.ok(Math.abs(value / wanted - 1) < 0.07, `${value} for ${wanted}`);
  near(pushed('unoccupied_suit', BAY, 9), thrownBy(9, GRIP));
  near(pushed('unoccupied_suit', GARDEN, 9), thrownBy(9, LIGHT_GRIP));
  near(pushed('the_ballast', GARDEN, 9), thrownBy(9, AFLOAT_GRIP));
  near(pushed('the_ballast', BAY, 9), thrownBy(9, GRIP));
  assert.equal(GRIP / LIGHT_GRIP, 2.5);
  const { gravity, stand } = onFloor();
  gravity.kinds = { ...ORBIT_KINDS, anchor: { grips: true } };
  assert.equal(gravity.carryThrown(stand('anchor', GARDEN, { x: 12.5, z: 35.5 }, { vx: 9 }), STEP), false);
  // A pull is of so many metres, and `furtherBy` is what it is to be divided by to end there all the same.
  assert.equal(gravity.furtherBy(stand('unoccupied_suit', GARDEN, { x: 12.5, z: 35.5 })), 2.5);
  assert.equal(gravity.furtherBy(stand('unoccupied_suit', BAY, { x: 14.5, z: 58.5 })), 1);
});

test('nobody is thrown out of a room or into anything, from any post, any way, however hard', () => {
  const { gravity, collision: whole, game, stand } = onFloor();
  for (const each of game.gravity.switches) each.light = true;
  const kinds = Object.keys(ORBIT_KINDS);
  let count = 0;
  for (const { roomId, id } of dungeon.switches) {
    const { spawnSlots, chestSlots } = dungeon.plans.get(roomId);
    // The corners and the middles of the sides, besides the posts: anywhere that somebody fits.
    const { x, z, width, depth } = dungeon.rooms[roomId];
    const collision = whole.around(x + width / 2, z + depth / 2, Math.hypot(width, depth) / 2 + 2); // The room, its walls and its doors.
    gravity.ctx.collision = collision;
    const edges = [1.2, width / 2, width - 1.2].flatMap((dx) => [1.2, depth / 2, depth - 1.2].map((dz) => ({ x: x + dx, z: z + dz })));
    for (const spot of [...spawnSlots, ...chestSlots, ...edges]) {
      for (let way = 0; way < 16; way += 1) {
        const angle = (way * Math.PI) / 8 + 0.05;
        const kind = kinds[count % kinds.length];
        const speed = [6, 16, 40, 90][count % 4]; // 90 m/s is a metre and a half a step
        count += 1;
        const target = stand(kind, roomId, spot, { vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed });
        const body = {
          id: 'ana', side: 'contestant', radius: CONTESTANT, alive: true, held: true, ...spot, vx: 0, vz: 0,
        };
        const thrown = [target, body].filter(({ radius, side }) => collision.isFree(spot.x, spot.z, radius, { as: side }));
        game.contestants = thrown.includes(body) ? [{ id: 'ana', body }] : [];
        gravity.throwOff(body, { dirX: Math.sin(angle), dirZ: Math.cos(angle) }, speed);
        for (let i = 0; i < 90; i += 1) {
          if (thrown.includes(target)) gravity.carryThrown(target, STEP);
          gravity.met.length = 0;
          if (game.contestants.length) gravity.update(STEP);
          for (const each of thrown) {
            const why = `${each.kind ?? 'a contestant'} of ${id} from ${spot.x}, ${spot.z} at ${speed}, way ${way}`;
            assert.equal(roomAtWorld(dungeon, each.x, each.z)?.id, roomId, why);
            assert.ok(collision.isFree(each.x, each.z, each.radius - 0.02, { as: each.side === 'contestant' ? 'contestant' : 'monster' }), why);
          }
        }
      }
    }
  }
  assert.ok(count > 1000, `${count}`);
});

// ---- Slams -----------------------------------------------------------------------

/** Throw a monster at the west wall of a room from so far off it, and see it through. */
function atWall(kind, roomId, { speed, gap = 0.6, hp = 1000, setUp = () => {} }) {
  const it = onFloor();
  const { radius } = ORBIT_KINDS[kind];
  const target = it.stand(kind, roomId, { x: dungeon.rooms[roomId].x + radius + gap, z: roomId === BAY ? 58.5 : 35.5 }, { vx: 0 - speed, hp });
  setUp(it, target);
  for (let i = 0; i < 60; i += 1) {
    if (!it.gravity.carryThrown(target, STEP)) it.combat.update(STEP, 0);
    it.gravity.settle();
    it.gravity.update(STEP);
  }
  return { ...it, target };
}

test('a wall hurts and stuns whoever is thrown at it hard enough in a light room, and is only a wall with weight', () => {
  const hard = atWall('unoccupied_suit', GARDEN, { speed: 9 });
  assert.equal(hard.target.hp, 1000 - 1000 * SLAM.share.monster);
  assert.equal(named(hard.seen, 'slammed').length, 1);
  assert.ok(named(hard.seen, 'statusApplied').length > 0 || hasStatus(hard.target, 'stunned'));
  assert.equal(atWall('unoccupied_suit', BAY, { speed: 9 }).target.hp, 1000);
  assert.equal(atWall('unoccupied_suit', GARDEN, { speed: 3 }).target.hp, 1000, 'no harder than it is hit every day');
});

test('the same body is let off for a while after one', () => {
  const { gravity, target, seen } = atWall('unoccupied_suit', GARDEN, { speed: 9 });
  const again = () => {
    Object.assign(target, { vx: -9 });
    for (let i = 0; i < 30; i += 1) { gravity.carryThrown(target, STEP); gravity.settle(); }
    return named(seen, 'slammed').length;
  };
  assert.equal(again(), 1);
  wait(gravity, SLAM.again);
  assert.equal(again(), 2);
});

test('it is to the credit of whoever hit it last, and a boss hardly feels it, but for one that throws itself about', () => {
  const by = { id: 'ana', side: 'contestant', alive: true };
  const { target, seen } = atWall('unoccupied_suit', GARDEN, {
    speed: 9, hp: 10, setUp: ({ game }, each) => { game.contestants = [{ id: 'ana', body: { ...by, x: 0, z: 0 } }]; each.lastHitBy = 'ana'; },
  });
  assert.equal(target.alive, false);
  assert.equal(named(seen, 'kill')[0].by, 'ana');
  const control = atWall('mission_control', GARDEN, { speed: 9 });
  assert.equal(control.target.hp, 1000 - 1000 * SLAM.share.boss);
  assert.equal(hasStatus(control.target, 'stunned'), false);
  const support = atWall('life_support', GARDEN, {
    speed: 0, gap: 2, setUp: ({ gravity }, each) => { each.facing = Math.PI / 2; gravity.recoil(each, ORBIT_KINDS.life_support.moves.breathe_out.recoils); },
  });
  assert.equal(hasStatus(support.target, 'stunned'), true, 'its own breath');
  const stood = atWall('life_support', BAY, { speed: 0, gap: 2, setUp: ({ gravity }, each) => { each.facing = Math.PI / 2; gravity.recoil(each, 12); } });
  assert.equal(stood.target.vx, 0, 'with its weight it stands');
});

// ---- Contestants -----------------------------------------------------------------

/** A real contestant in an open room of twelve metres and more, that is light or is not. */
function inPractice(light) {
  const sim = practiceSim();
  openRoom(sim);
  const contestant = local(sim);
  Object.assign(contestant.body, { maxHp: 1000, hp: 1000 });
  contestant.body.setPosition(0, 0, 0);
  const rooms = { byId: () => ({ id: 0, state: 'live' }), roomAt: () => ({ id: 0 }) };
  const gravity = new GravitySystem({ game: sim.game, combat: sim.combat, collision: sim.collision, events: sim.game.events, rooms }, { kinds: ORBIT_KINDS });
  gravity.load({ switches: [{ id: 'practice', roomId: 0, x: 5, z: 5, starts: light }] });
  const step = (count) => { for (let i = 0; i < count; i += 1) { sim.game.step(); gravity.update(STEP); } };
  const blow = (force) => {
    sim.combat.hurt(contestant.body, { amount: 10, type: 'blunt', x: 0, z: contestant.body.z - 1, knockback: force });
    gravity.throwOff(contestant.body, { dirX: 0, dirZ: 1 }, force);
  };
  return { sim, gravity, ...contestant, step, blow };
}

test('a contestant is thrown two and a half times as far too, and has their feet back no later', () => {
  const [heavy, light] = [false, true].map((isLight) => {
    const it = inPractice(isLight);
    it.blow(6);
    it.step(15);
    const flinching = it.body.flinchTime > 0;
    it.step(1);
    assert.equal(it.body.flinchTime, 0);
    assert.ok(flinching);
    it.step(120);
    assert.deepEqual(it.sim.game.gravity.adrift, {}, 'and it comes to an end');
    return it.body.z;
  });
  assert.ok(light / heavy > 2.2 && light / heavy < 2.8, `${light} to ${heavy}`);
  assert.ok(light < 2.2, `${light}`);
});

test('a throw can be walked against, and a dodge ends it', () => {
  const walked = inPractice(true);
  walked.blow(9);
  walked.step(20);
  const from = walked.body.z;
  for (let i = 0; i < 20; i += 1) { walked.intent.moveZ = -1; walked.step(1); }
  assert.ok(walked.body.z < from - 0.5, `${walked.body.z - from}`); // In a third of a second, from a stand.
  const dodged = inPractice(true);
  dodged.blow(9);
  dodged.step(20);
  assert.ok(dodged.sim.game.gravity.adrift[dodged.id]);
  dodged.intent.moveX = 1;
  dodged.intent.dodgePressed = true;
  dodged.step(2);
  assert.deepEqual(dodged.sim.game.gravity.adrift, {});
});

test('a dodge goes a quarter further in a light room, in the same time', () => {
  const [heavy, light] = [false, true].map((isLight) => {
    const { body, intent, step } = inPractice(isLight);
    intent.dodgePressed = true;
    step(1);
    assert.ok(body.dodge);
    let steps = 1;
    while (body.dodge) { step(1); steps += 1; }
    return { far: Math.hypot(body.x, body.z), steps };
  });
  assert.equal(light.steps, heavy.steps);
  assert.ok(Math.abs(light.far / heavy.far - 1 - DODGE_FURTHER) < 0.04, `${light.far} to ${heavy.far}`);
});

test('a wall hurts a contestant as it does a monster, and is never the end of one', () => {
  const { sim, gravity, body, blow, step } = inPractice(true);
  const wall = sim.collision.bounds.maxZ - body.radius;
  body.setPosition(0, wall - 0.3, 0);
  blow(9);
  step(30);
  assert.equal(body.hp, 1000 - 10 - 1000 * SLAM.share.contestant);
  const weak = inPractice(true);
  weak.body.setPosition(0, wall - 0.3, 0);
  weak.body.hp = 12;
  weak.blow(9);
  weak.step(30);
  assert.deepEqual([weak.body.hp, weak.body.alive], [1, true]);
  gravity.still();
  assert.deepEqual(sim.game.gravity.slammed, {});
});

// ---- What others ask -------------------------------------------------------------

test('what is lobbed or falls stays up longer in a light room, whoever sent it', () => {
  const { gravity } = onFloor();
  const [bay, garden] = [BAY, GARDEN].map((id) => ({ x: dungeon.rooms[id].cx, z: dungeon.rooms[id].cz }));
  assert.equal(gravity.hangOf({ lobbed: true }, garden), HANG);
  assert.equal(gravity.hangOf({ falls: true }, garden), HANG);
  assert.equal(gravity.hangOf({}, garden), 1);
  assert.equal(gravity.hangOf({ lobbed: true }, bay), 1);
  assert.equal(gravity.hangOf({ lobbed: true }, { x: 45.5, z: 45.5 }), 1, 'a hall has its weight');
});

test('a move may be only for a light room, or only for one with its weight', () => {
  const { gravity } = onFloor();
  const { small_step: step, left_glove: glove } = ORBIT_KINDS.unoccupied_suit.moves;
  const { dead_weight: weight } = ORBIT_KINDS.the_ballast.moves;
  assert.deepEqual([step, glove, weight].map((move) => gravity.allows(move, GARDEN)), [true, true, false]);
  assert.deepEqual([step, glove, weight].map((move) => gravity.allows(move, BAY)), [false, true, true]);
});

test('Mission Control counts down to what the switch says, and skips a few at half Health', () => {
  const { counts } = ORBIT_KINDS.mission_control;
  const enemy = { state: 'chase', move: null, queued: null, enraged: false };
  const count = (light) => {
    for (let i = 1; i < 60 * 30; i += 1) {
      const move = stepCount(enemy, counts, light, STEP);
      if (move) return { move, seconds: i / 60 };
    }
    return null;
  };
  const first = count(true);
  assert.equal(first.move, 'liftoff');
  assert.ok(Math.abs(first.seconds - counts.from) < 0.05);
  assert.equal(count(false).move, 'splashdown');
  Object.assign(enemy, { state: 'recover', move: 'go_no_go' });
  assert.equal(count(true), null, 'at nothing it waits until its hands are free');
  assert.equal(enemy.count, 0);
  enemy.state = 'chase';
  assert.equal(stepCount(enemy, counts, false, STEP), 'splashdown', 'and only then looks at the switch');
  Object.assign(enemy, { queued: { move: 'splashdown' } });
  const held = enemy.count;
  assert.equal(stepCount(enemy, counts, true, STEP), null);
  Object.assign(enemy, { queued: null, move: 'splashdown', state: 'windup' });
  stepCount(enemy, counts, true, STEP);
  assert.equal(enemy.count, held, 'it stands still while that is made');
  Object.assign(enemy, { state: 'chase', enraged: true });
  assert.ok(count(true).seconds <= counts.enraged + 0.05);
});

// ---- The same everywhere ---------------------------------------------------------

test('it asks nothing of Math that two engines answer differently', () => {
  const source = readFileSync(new URL('../../src/game/gravity.js', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\/|\/\/.*/g, ''); // Without its comments.
  const asked = new Set([...source.matchAll(/Math\.(\w+)/g)].map(([, name]) => name));
  const exact = {};
  installExactMath(exact); // those that a page for two has its own of
  const same = ['ceil', 'max', 'min', 'round', 'sqrt', 'abs', 'floor'];
  for (const name of asked) assert.ok(exact[name] || same.includes(name), `Math.${name}`);
  assert.doesNotMatch(source, /\*\*|random|Date|performance/);
});
