// Rooms: unseen, on hold behind the Curtain, live and cleared; and the doors that go with each.

import test from 'node:test';
import assert from 'node:assert/strict';

import { foesOf } from '../../src/game/attacks.js';
import { BOSS_CONFIGS } from '../../src/game/enemies.js';
import { hasStatus } from '../../src/game/statuses.js';
import { SKILLS } from '../../src/game/skills.js';
import { hashSim, snapshotSim } from '../../src/game/stateHash.js';
import { circleVsBox } from '../../src/world/collision.js';
import {
  clearRoom, dummyAt, enterRoom, floorSim, inwardOf, joinAt, killMonsters, local, monstersIn, openDoorOf, openRoom,
  practiceSim, press, stepFor, withLoadout,
} from './helpers.mjs';

const doorsOf = (sim, roomId) => sim.floor.interactables.doors.filter((door) => door.roomId === roomId);
const curtainsOf = (sim) => sim.collision.colliders.filter(({ tag }) => tag === 'curtain');
const stateOf = (sim, roomId) => sim.rooms.byId(roomId).state;
/** A sealed room that is not the exit: the key room, unless told how many doors it must have. */
function sealedRoom(sim, doors = 1) {
  const { dungeon } = sim.floor;
  return dungeon.rooms.find(({ id, kind }) => (
    kind === 'sealed' && id !== dungeon.exitRoomId && doorsOf(sim, id).length >= doors)).id;
}
function record(sim, ...types) {
  const seen = [];
  for (const type of types) sim.game.events.on(type, (payload) => seen.push({ type, ...payload }));
  return seen;
}
/** A floor with its traps off. */
function quietSim(options) {
  const sim = floorSim(options);
  sim.floor.traps.enabled = false;
  return sim;
}

/** For each side a door can be on: a floor of its own, and such a door of a sealed room that needs no key. */
function doorOnEachSide() {
  const found = {};
  for (let i = 0; Object.keys(found).length < 4; i += 1) {
    assert.ok(i < 40, 'no floor has a door on every side');
    const { dungeon, interactables } = floorSim({ seed: `sides-${i}` }).floor;
    for (const door of interactables.doors) {
      if (dungeon.rooms[door.roomId].kind !== 'sealed' || door.locked || found[door.side]) continue;
      const sim = quietSim({ seed: `sides-${i}` });
      found[door.side] = { sim, door: sim.floor.interactables.doors[door.id] };
    }
  }
  return Object.entries(found);
}

function overlapsDoor(sim, { x, z, radius }) {
  return sim.collision.colliders.some((collider) => (
    collider.tag === 'door' && (circleVsBox(x, z, radius, collider)?.depth ?? 0) > 1e-6));
}

// ---- Loading -------------------------------------------------------------------

test('a floor loads with its safe rooms safe, the rest unseen, and only the start room seen and open', () => {
  const sim = floorSim();
  const { dungeon, interactables } = sim.floor;
  assert.equal(sim.rooms.rooms.length, 6);
  for (const { id, kind } of dungeon.rooms) {
    assert.deepEqual(sim.rooms.byId(id), {
      id,
      kind,
      state: kind === 'safe' ? 'safe' : 'unseen',
      seen: id === dungeon.startRoomId,
      noEscape: id === dungeon.exitRoomId,
      entryDoorId: null,
      barred: false,
      gathering: null,
      pay: { xp: 0, gold: [], items: [], key: null },
      revived: [],
    });
  }
  for (const door of interactables.doors) {
    const open = door.roomId === dungeon.startRoomId;
    assert.deepEqual([door.state === 'open', Boolean(door.collider), door.barred], [open, !open, false]);
  }
  assert.equal(sim.rooms.byId(99), null);
  assert.deepEqual(sim.game.state().rooms, sim.rooms.rooms.map(({ id, kind, state, seen }) => ({ id, kind, state, seen })));
  assert.equal(local(sim).body.ctx.rooms, sim.rooms);
});

test('a restart puts every room back as it was', () => {
  const sim = quietSim();
  const before = structuredClone(sim.rooms.rooms);
  clearRoom(sim, sealedRoom(sim));
  openDoorOf(sim, sealedRoom(sim, 2));
  sim.restartFloor();
  assert.deepEqual(sim.rooms.rooms, before);
  assert.equal(curtainsOf(sim).length, 0);
  assert.deepEqual(sim.rooms.snapshot().curtains, []);
});

// ---- Interact ------------------------------------------------------------------

test('a door opens to Interact, and not to someone standing at it', () => {
  const sim = floorSim();
  const roomId = sealedRoom(sim);
  const [door] = doorsOf(sim, roomId);
  const inward = inwardOf(sim, door);
  local(sim).body.setPosition(door.x - inward.x * 0.5, door.z - inward.z * 0.5);
  stepFor(sim, 2);
  assert.deepEqual([door.state, stateOf(sim, roomId), sim.rooms.byId(roomId).seen], ['closed', 'unseen', false]);

  const seen = record(sim, 'roomOnHold', 'doorOpened');
  openDoorOf(sim, roomId);
  assert.deepEqual([door.state, stateOf(sim, roomId), sim.rooms.byId(roomId).seen], ['opening', 'hold', true]);
  assert.deepEqual(seen.filter(({ type }) => type === 'roomOnHold'), [{ type: 'roomOnHold', roomId, doorId: door.id }]);
  assert.equal(seen.length, 2);
});

test('a press does one thing, to whatever is nearest', () => {
  const sim = quietSim();
  const { interactables } = sim.floor;
  const { body } = local(sim);
  const roomId = sim.floor.dungeon.safeRoomId;
  const [door] = doorsOf(sim, roomId);
  const inward = inwardOf(sim, door);
  const seen = record(sim, 'stationUsed', 'doorOpened');
  /** This far into the safe room from its shut door, with a station nearer. */
  const pressAt = (depth) => {
    interactables.shutRoom(roomId);
    body.setPosition(door.x + inward.x * depth, door.z + inward.z * depth);
    interactables.stations = [{ kind: 'station', station: 'bank', roomId, x: body.x + inward.x * 0.3, z: body.z + inward.z * 0.3 }];
    press(sim, 'interactPressed');
    sim.game.step();
    return seen.splice(0).map(({ type }) => type);
  };
  assert.deepEqual(pressAt(1.5), ['doorOpened'], 'a shut door in reach has the press');
  assert.deepEqual(pressAt(2.4), ['stationUsed']);
  body.setPosition(door.x - inward.x * 2.3, door.z - inward.z * 2.3);
  Object.assign(interactables.stations[0], { x: body.x, z: body.z });
  press(sim, 'interactPressed');
  sim.game.step();
  assert.deepEqual(seen, [], 'a station of a room the contestant is not in');

  const crateSim = quietSim();
  const [crate] = crateSim.floor.interactables.chests;
  crate.sealed = false;
  const beside = crateSim.floor.interactables.doors.find((entry) => entry.collider);
  local(crateSim).body.setPosition(crate.x + 0.9, crate.z);
  const at = local(crateSim).body;
  Object.assign(beside, { x: at.x + 1.2, z: at.z });
  press(crateSim, 'interactPressed');
  crateSim.game.step();
  assert.deepEqual([crate.opened, beside.state], [true, beside.locked ? 'locked' : 'closed']);
  press(crateSim, 'interactPressed');
  crateSim.game.step();
  assert.notEqual(beside.state, 'closed', 'an open crate leaves the next press for the door');
});

test('the door the hint is for is the one a press would act on', () => {
  const sim = quietSim();
  const { interactables, dungeon } = sim.floor;
  const { body } = local(sim);
  const standAt = (door, back) => {
    const inward = inwardOf(sim, door);
    body.setPosition(door.x - inward.x * back, door.z - inward.z * back);
    return inward;
  };
  const roomId = sealedRoom(sim);
  const [door] = doorsOf(sim, roomId);
  standAt(door, 2.3);
  assert.notEqual(interactables.doorInReach(body), door, 'out of reach');
  standAt(door, 1);
  assert.equal(interactables.doorInReach(body), door);
  sim.combat.applyStatus(body, 'stunned', 1);
  assert.equal(interactables.doorInReach(body), null, 'a press does nothing while stunned');
  sim.combat.clearStatuses(body);
  body.dead = true;
  assert.equal(interactables.doorInReach(body), null);
  body.dead = false;

  // A crate that is nearer has the press, and a station has not.
  const [crate] = interactables.chests;
  const crateWas = { x: crate.x, z: crate.z };
  Object.assign(crate, { x: body.x, z: body.z });
  assert.equal(interactables.doorInReach(body), null, 'the crate is nearer');
  Object.assign(crate, crateWas);
  const [station] = interactables.stations;
  const stationWas = { x: station.x, z: station.z };
  Object.assign(station, { x: body.x, z: body.z });
  assert.equal(interactables.doorInReach(body), door, 'a door comes before a station');
  Object.assign(station, stationWas);

  const [locked] = doorsOf(sim, dungeon.exitRoomId);
  standAt(locked, 1);
  assert.equal(interactables.doorInReach(body), locked, 'a press at a locked door says that it is locked');

  openDoorOf(sim, roomId, door);
  assert.equal(interactables.doorInReach(body), null, 'it is open');
  enterRoom(sim, roomId, door);
  assert.ok(Math.hypot(body.x - door.x, body.z - door.z) < 2.2 && door.collider);
  assert.equal(interactables.doorInReach(body), null, 'it is barred');
});

test('every station of a floor can take a press', () => {
  const { interactables, dungeon } = floorSim().floor;
  assert.deepEqual(
    interactables.stations.map(({ roomId, station }) => [roomId, station]).sort(),
    [dungeon.startRoomId, dungeon.safeRoomId]
      .flatMap((id) => ['cot', 'bank', 'shop', 'locker'].map((kind) => [id, kind])).sort(),
  );
});

test("the exit room's door needs the key", () => {
  const sim = floorSim();
  const roomId = sim.floor.dungeon.exitRoomId;
  const [door] = doorsOf(sim, roomId);
  const inward = inwardOf(sim, door);
  const seen = record(sim, 'doorLocked', 'doorUnlocked', 'roomOnHold');
  local(sim).body.setPosition(door.x - inward.x * 0.8, door.z - inward.z * 0.8);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.deepEqual([door.state, stateOf(sim, roomId)], ['locked', 'unseen']);
  openDoorOf(sim, roomId);
  assert.deepEqual([door.locked, stateOf(sim, roomId)], [false, 'hold']);
  assert.deepEqual(seen.map(({ type }) => type).sort(), ['doorLocked', 'doorUnlocked', 'roomOnHold']);
});

test('opening a safe room shows it, and hangs no Curtain', () => {
  const sim = floorSim();
  const seen = record(sim, 'roomOnHold', 'roomLive', 'roomCleared');
  const roomId = sim.floor.dungeon.safeRoomId;
  enterRoom(sim, roomId);
  assert.deepEqual([stateOf(sim, roomId), sim.rooms.byId(roomId).seen], ['safe', true]);
  assert.equal(curtainsOf(sim).length, 0);
  assert.deepEqual(seen, []);
});

// ---- On hold -------------------------------------------------------------------

test('the Curtain fills the open doorway, and a second door gets one too', () => {
  const sim = floorSim();
  const roomId = sealedRoom(sim, 2);
  const seen = record(sim, 'roomOnHold');
  const [first, second] = doorsOf(sim, roomId);
  const box = ({ x, z, halfX, halfZ }) => ({ x, z, halfX, halfZ });
  const boxes = [first, second].map(({ collider }) => box(collider));
  openDoorOf(sim, roomId, first);
  assert.deepEqual(curtainsOf(sim).map(box), [boxes[0]]);
  assert.deepEqual(curtainsOf(sim)[0].stops, ['effect', 'monster']);
  openDoorOf(sim, roomId, second);
  assert.deepEqual(curtainsOf(sim).map(box), boxes);
  assert.equal(seen.length, 1);

  enterRoom(sim, roomId, second);
  assert.equal(curtainsOf(sim).length, 0);
  assert.equal(sim.rooms.byId(roomId).entryDoorId, second.id);
});

test('a door shut and opened again on hold still has one Curtain', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim);
  const door = openDoorOf(sim, roomId);
  sim.floor.interactables.shutRoom(roomId);
  openDoorOf(sim, roomId, door);
  assert.equal(curtainsOf(sim).length, 1);
  enterRoom(sim, roomId, door);
  assert.equal(curtainsOf(sim).length, 0);
});

test('the monsters of a room not yet live do nothing', () => {
  const sim = floorSim();
  const roomId = sealedRoom(sim);
  const seen = record(sim, 'enemyAggro', 'enemyWindup', 'enemySwing');
  const monsters = () => sim.floor.enemies.snapshot().enemies;
  // Not even make room for each other.
  const [one, other] = monstersIn(sim, roomId);
  Object.assign(other, { x: one.x + 0.1, z: one.z });
  const before = monsters();
  assert.ok(before.every(({ held }) => held));
  openDoorOf(sim, roomId);
  stepFor(sim, 10);
  assert.equal(stateOf(sim, roomId), 'hold');
  assert.deepEqual(monsters(), before);
  assert.deepEqual(seen, []);
});

test('no skill cast from the doorway does anything to a room on hold', () => {
  const untouched = (sim, roomId) => monstersIn(sim, roomId).map(({ id, x, z, hp, maxHp, statuses, vx, vz, state }) => {
    assert.deepEqual([hp, Object.keys(statuses), vx, vz, state], [maxHp, [], 0, 0, 'idle']);
    return { id, x, z };
  });
  for (const id of Object.keys(SKILLS)) {
    // From just outside the Curtain, and from as far into it as leaves the room on hold.
    for (const back of [0.5, 0.01]) {
      const sim = quietSim();
      const roomId = sealedRoom(sim);
      const door = openDoorOf(sim, roomId);
      const inward = inwardOf(sim, door);
      const { body } = local(sim);
      // Right behind the Curtain, where every skill would reach it.
      const [near] = monstersIn(sim, roomId);
      Object.assign(near, { x: door.x + inward.x * 0.9, z: door.z + inward.z * 0.9 });
      const before = untouched(sim, roomId);
      withLoadout(sim, [id, null, null, null]);
      body.setPosition(door.x - inward.x * back, door.z - inward.z * back, Math.atan2(inward.x, inward.z));
      press(sim, 'skillPressed', 0);
      stepFor(sim, 2.5);
      assert.equal(stateOf(sim, roomId), 'hold', `${id} from ${back}`);
      assert.deepEqual(untouched(sim, roomId), before, `${id} from ${back}`);
    }
  }
});

/** Stand this far out from a door on hold, facing in. At 0.1 m the centre is inside the Curtain. */
function standAtCurtain(sim, back = 0.1) {
  const door = openDoorOf(sim, sealedRoom(sim));
  const inward = inwardOf(sim, door);
  local(sim).body.setPosition(door.x - inward.x * back, door.z - inward.z * back, Math.atan2(inward.x, inward.z));
  return { door, inward };
}

test('what a skill does to its own caster, it does from inside the Curtain too', () => {
  /** The caster's Health and statuses at each step after a cast this far out, and how often one landed. */
  const castFrom = (back, id) => {
    const sim = quietSim();
    const { door } = standAtCurtain(sim, back);
    const { body } = local(sim);
    withLoadout(sim, [id, null, null, null]);
    body.hp = 10;
    let landed = 0;
    sim.game.events.on('effectsLanded', () => { landed += 1; });
    press(sim, 'skillPressed', 0);
    const steps = [];
    for (let i = 0; i < 180; i += 1) {
      sim.game.step();
      steps.push(structuredClone({ hp: body.hp, statuses: body.statuses, landed }));
    }
    assert.equal(stateOf(sim, door.roomId), 'hold');
    return steps;
  };
  const onCaster = [];
  for (const id of Object.keys(SKILLS)) {
    // Clear of the Curtain, but near enough that a zone stopped by it covers the caster.
    const expected = castFrom(1, id);
    if (expected.every(({ hp, statuses, landed }) => hp === 10 && Object.keys(statuses).length === 0 && landed === 0)) continue;
    onCaster.push(id);
    assert.deepEqual(castFrom(0.1, id), expected, id);
  }
  // Second Wind is refused where no room is live.
  for (const id of Object.keys(SKILLS).filter((key) => ['self', 'allies'].includes(SKILLS[key].hits) && !SKILLS[key].needs)) {
    assert.ok(onCaster.includes(id), `${id} did nothing from 1 m`);
  }
  assert.ok(onCaster.some((id) => SKILLS[id].shape.kind === 'circle'), 'no circle landed on its caster');
});

test('a field that hits its own caster lands on a caster who stands in a Curtain', () => {
  const sim = quietSim();
  const { door, inward } = standAtCurtain(sim);
  const { body } = local(sim);
  body.hp = 10;
  // Its centre is out in the corridor, so the Curtain is between it and the caster's centre.
  const record = {
    id: 'own-zone', hits: 'self', shape: { kind: 'circle', range: 0, radius: 2 },
    effects: [{ kind: 'heal', amount: 5 }],
  };
  sim.fields.spawnZone({ source: body, record, x: door.x - inward.x, z: door.z - inward.z });
  sim.game.step();
  assert.equal(body.hp, 15);
});

/** How far into the room, past its door, the contestant is: under 0 is outside. */
const depthIn = (sim, door) => {
  const inward = inwardOf(sim, door);
  const { body } = local(sim);
  return (body.x - door.x) * inward.x + (body.z - door.z) * inward.z;
};

/** Hit the contestant hard from one side of them, toward `way` times the way into the room, and let it play out. */
function push(sim, inward, way) {
  const { body } = local(sim);
  const hit = sim.combat.hurt(body, {
    amount: 1, type: 'blunt', knockback: 5, x: body.x - inward.x * way, z: body.z - inward.z * way,
  });
  assert.ok(hit, 'the push never landed');
  stepFor(sim, 1);
}

test('a push takes nobody into a Curtain, and leaves the room on hold', () => {
  for (const [side, { sim, door }] of doorOnEachSide()) {
    openDoorOf(sim, door.roomId, door);
    const inward = inwardOf(sim, door);
    local(sim).body.setPosition(door.x - inward.x * 0.5, door.z - inward.z * 0.5);
    push(sim, inward, 1);
    assert.ok(depthIn(sim, door) < 0, `${side}: ${depthIn(sim, door)}`);
    assert.equal(stateOf(sim, door.roomId), 'hold', side);
  }
});

test('a push gets one who stands in a Curtain out of it', () => {
  const sim = quietSim();
  const { door, inward } = standAtCurtain(sim);
  push(sim, inward, -1);
  assert.ok(depthIn(sim, door) < -0.5, `${depthIn(sim, door)}`);
  assert.equal(stateOf(sim, door.roomId), 'hold');
});

test('a push in an open room moves a contestant', () => {
  const sim = practiceSim();
  openRoom(sim);
  push(sim, { x: 0, z: 1 }, 1);
  assert.ok(local(sim).body.z > 0.5, `${local(sim).body.z}`);
});

test('from inside the Curtain no skill reaches into the room, held monsters or not', () => {
  /** Whether a skill does anything to a monster just inside, with the Curtain there or taken away. */
  const reachesIn = (id, curtain) => {
    const sim = quietSim();
    const { door, inward } = standAtCurtain(sim);
    const near = monstersIn(sim, door.roomId).find(({ kind }) => kind === 'rat'); // It has no guard.
    // Not held, so that the Curtain alone is between them.
    Object.assign(near, { x: door.x + inward.x * 0.9, z: door.z + inward.z * 0.9, held: false });
    if (!curtain) sim.collision.remove(curtainsOf(sim)[0]);
    withLoadout(sim, [id, null, null, null]);
    let reached = false;
    press(sim, 'skillPressed', 0);
    for (let i = 0; i < 150; i += 1) {
      sim.game.step();
      reached ||= near.hp < near.maxHp || Object.keys(near.statuses).length > 0;
    }
    return reached;
  };
  for (const [id, { hits }] of Object.entries(SKILLS)) {
    if (hits !== 'foes') continue;
    assert.equal(reachesIn(id, false), true, `${id} misses even without the Curtain`);
    assert.equal(reachesIn(id, true), false, `${id} went through`);
  }
});

test('what gets round the Curtain still does nothing to a held monster', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim);
  openDoorOf(sim, roomId);
  const rat = monstersIn(sim, roomId).find(({ kind }) => kind === 'rat');
  const before = sim.floor.enemies.snapshot();
  const seen = record(sim, 'hit', 'blocked', 'kill', 'statusApplied', 'torchRecoil');
  const { body } = local(sim);
  assert.deepEqual(foesOf(sim.combat, 'contestant'), []);
  assert.equal(sim.combat.hurt(rat, { amount: 50, type: 'fire', source: body, x: 0, z: 0, knockback: 5 }), null);
  assert.equal(sim.combat.applyStatus(rat, 'soaked', 5, { source: body }), false);
  assert.equal(hasStatus(rat, 'soaked'), false);
  assert.equal(sim.floor.enemies.applyTorchRecoil({ x: rat.x, z: rat.z + 0.1, radius: 1 }), 0);
  assert.deepEqual(sim.floor.enemies.snapshot(), before);
  assert.deepEqual(seen, []);
});

// What each of these would do to a monster that is not held, besides damage.
const TELLING = {
  static_cling: (monster) => monster.slowed > 0,
  make_a_scene: (monster) => hasStatus(monster, 'taunted') && monster.state !== 'windup',
  handheld_emp: (monster) => !hasStatus(monster, 'shielded') && hasStatus(monster, 'stunned'),
  extension_cord: (monster) => hasStatus(monster, 'stunned'),
  gravity_assist: (monster) => monster.hp < 600,
};

test('with no Curtain between them, no skill does anything to a held monster, or counts it as struck', () => {
  /** Cast at a monster 1.5 m off that is Shielded and winding up, and look at it on the first step it changes. */
  const castAt = (id, held) => {
    const sim = practiceSim({ sandbox: true });
    openRoom(sim);
    for (const target of [...sim.combat.targets.values()]) sim.combat.removeTarget(target.id);
    const monster = sim.combat.byId(sim.floor.enemies.spawnEnemy('intern', { x: 0, z: 1.5, hp: 600, attackCooldown: 99 }).id);
    monster.aggro = true;
    sim.combat.applyStatus(monster, 'shielded', 30);
    Object.assign(monster, { state: 'windup', move: 'paper_cut', stateTime: -30, held });
    const look = () => structuredClone({
      hp: monster.hp, x: monster.x, z: monster.z, vx: monster.vx, vz: monster.vz, stagger: monster.stagger,
      state: monster.state, slowed: monster.slowed, statuses: Object.keys(monster.statuses),
    });
    const before = look();
    const struck = record(sim, 'effectsLanded', 'hit', 'blocked', 'statusApplied', 'statusEnded', 'slowed', 'torchRecoil');
    withLoadout(sim, [id, null, null, null]);
    local(sim).body.mp = local(sim).body.maxMp;
    press(sim, 'skillPressed', 0);
    let told = false;
    for (let i = 0; i < 150; i += 1) {
      sim.game.step();
      told ||= Boolean(TELLING[id]?.(monster));
    }
    return { before, after: look(), told, struck: struck.filter(({ targetId }) => targetId === undefined || targetId === monster.id) };
  };
  for (const [id, { hits }] of Object.entries(SKILLS)) {
    if (hits !== 'foes') continue;
    const { before, after, struck } = castAt(id, true);
    assert.deepEqual(after, before, id);
    assert.deepEqual(struck, [], id);
  }
  for (const id of Object.keys(TELLING)) assert.equal(castAt(id, false).told, true, `${id} does nothing to one that is not held`);
});

test('neither a chain nor a Conducted jump goes on to a held monster', () => {
  const sim = practiceSim();
  openRoom(sim);
  const dummy = dummyAt(sim, 0, 2);
  const held = sim.combat.byId(sim.floor.enemies.spawnEnemy('intern', { x: 0.9, z: 2.4, attackCooldown: 99 }).id);
  held.held = true;
  sim.combat.applyStatus(dummy, 'soaked', 20);
  const seen = record(sim, 'chain', 'combo');
  withLoadout(sim, ['forked_lightning', null, null, null]);
  press(sim, 'skillPressed', 0);
  stepFor(sim, 1);
  assert.deepEqual(seen.map(({ type, id }) => id ?? type).sort(), ['chain', 'conducted']);
  assert.equal(seen.find(({ type }) => type === 'chain').points.length, 2, 'from the caster to the dummy');
  assert.equal(held.hp, held.maxHp);
});

test('a trap neither hurts a held monster nor goes off for one', () => {
  const sim = floorSim();
  const { traps } = sim.floor;
  const blade = traps.traps.find(({ kind }) => kind === 'blade');
  const [monster] = monstersIn(sim, blade.roomId);
  Object.assign(monster, { x: blade.x, z: blade.z + 1.25 });
  const seen = record(sim, 'trapTriggered');
  stepFor(sim, 5);
  assert.equal(monster.hp, monster.maxHp);
  assert.equal(seen.filter(({ trapId }) => trapId === blade.id).length, 0);
});

test('a doorway of a room on hold is found from within 3 m', () => {
  const sim = floorSim();
  const roomId = sealedRoom(sim, 2);
  const [door, other] = doorsOf(sim, roomId);
  const inward = inwardOf(sim, door);
  const at = (gap) => ({ x: door.x - inward.x * gap, z: door.z - inward.z * gap });
  assert.equal(sim.rooms.onHoldNear(at(1)), null);
  openDoorOf(sim, roomId, door);
  assert.deepEqual(sim.rooms.onHoldNear(at(2.95)), { room: sim.rooms.byId(roomId), door });
  assert.equal(sim.rooms.onHoldNear(at(3.05)), null);
  assert.equal(sim.rooms.onHoldNear(other), null, 'its other door is shut');
  enterRoom(sim, roomId, door);
  assert.equal(sim.rooms.onHoldNear(at(1)), null);
});

for (const id of ['stapler', 'before_you_blink', 'gravity_assist', 'phase_step']) {
  test(`${SKILLS[id].name} leaves the Curtain when aimed away from it, and does not pass it`, () => {
    // Touching it, and with the centre of the body inside it.
    for (const back of [0.3, 0.1]) {
      for (const [side, { sim, door }] of doorOnEachSide()) {
        const inward = inwardOf(sim, door);
        const { body } = local(sim);
        openDoorOf(sim, door.roomId, door);
        withLoadout(sim, [id, null, null, null]);
        /** How far out the cast ends when it is aimed this way: 1 is into the room. */
        const castToward = (way) => {
          const facing = Math.atan2(inward.x * way, inward.z * way);
          body.setPosition(door.x - inward.x * back, door.z - inward.z * back, facing);
          local(sim).cooldowns = {};
          body.refreshBars({ fill: true });
          press(sim, 'skillPressed', 0);
          stepFor(sim, 1);
          return (door.x - body.x) * inward.x + (door.z - body.z) * inward.z;
        };
        assert.ok(Math.abs(castToward(1) - back) < 1e-6, `${side}: went through from ${back}`);
        assert.equal(stateOf(sim, door.roomId), 'hold');
        assert.ok(castToward(-1) > back + 1.5, `${side}: stuck at ${back}`);
      }
    }
  });
}

/** From this far off a door, on this side of it, how much nearer it a cast aimed at it ends, and what it left the room. */
function castAtDoor(sim, door, id, gap, side) {
  const inward = inwardOf(sim, door);
  const way = side === 'inside' ? -1 : 1;
  const { body } = local(sim);
  withLoadout(sim, [id, null, null, null]);
  local(sim).cooldowns = {};
  body.setPosition(door.x - inward.x * gap * way, door.z - inward.z * gap * way, Math.atan2(inward.x * way, inward.z * way));
  body.refreshBars({ fill: true });
  press(sim, 'skillPressed', 0);
  stepFor(sim, 1);
  // Metres from the door, on the side the cast set out from.
  return way * ((door.x - body.x) * inward.x + (door.z - body.z) * inward.z);
}

for (const id of ['stapler', 'before_you_blink', 'gravity_assist', 'phase_step']) {
  test(`${SKILLS[id].name} stops at a Curtain, and at a shut door from either side`, () => {
    for (const [side, { sim, door }] of doorOnEachSide()) {
      const { roomId } = door;
      const from = (where, gap = 1.6) => {
        const left = castAtDoor(sim, door, id, gap, where);
        assert.ok(left > 0.2 && left < gap - 0.5, `${side}, ${where}: ended ${left} m off`);
      };
      from('outside');
      assert.equal(stateOf(sim, roomId), 'unseen');
      openDoorOf(sim, roomId, door);
      from('outside');
      assert.equal(stateOf(sim, roomId), 'hold', 'nobody crossed the Curtain');

      enterRoom(sim, roomId, door);
      for (const monster of monstersIn(sim, roomId)) monster.held = true; // Out of the way: none is a foe to seek.
      stepFor(sim, 0.5);
      from('inside');
      assert.equal(sim.rooms.isLive(local(sim).body), true, `${side}: left a live room`);
      from('outside');
      assert.equal(sim.rooms.isLive(local(sim).body), false, `${side}: got into a live room`);
    }
  });
}

test('a leap from inside the room to a foe in the doorway comes down inside', () => {
  for (const [side, { sim, door }] of doorOnEachSide()) {
    enterRoom(sim, door.roomId, door);
    const inward = inwardOf(sim, door);
    const [foe] = monstersIn(sim, door.roomId);
    for (const monster of monstersIn(sim, door.roomId)) monster.held = monster !== foe;
    stepFor(sim, 0.5);
    Object.assign(foe, { x: door.x + inward.x * 0.7, z: door.z + inward.z * 0.7, attackCooldown: 99 });
    castAtDoor(sim, door, 'gravity_assist', 3, 'inside');
    assert.equal(sim.rooms.isLive(local(sim).body), true, side);
  }
});

// ---- Going live ------------------------------------------------------------------

test('walking in makes the room live in that step', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim, 2);
  const others = [...sim.floor.enemies.enemies.values()].filter((monster) => monster.roomId !== roomId);
  const seen = record(sim, 'roomLive', 'enemyAggro');
  const door = openDoorOf(sim, roomId);
  const inward = inwardOf(sim, door);
  const { body, intent } = local(sim);
  let inside = false;
  for (let i = 0; i < 120 && !inside; i += 1) {
    assert.equal(stateOf(sim, roomId), 'hold');
    Object.assign(intent, { moveX: inward.x, moveZ: inward.z });
    sim.game.step();
    inside = sim.rooms.roomAt(body)?.id === roomId;
  }
  assert.deepEqual([stateOf(sim, roomId), sim.rooms.byId(roomId).entryDoorId], ['live', door.id]);
  assert.equal(sim.rooms.isLive(body), true);
  assert.equal(sim.rooms.countsAsLive(body), true);
  assert.deepEqual(seen.filter(({ type }) => type === 'roomLive'), [{ type: 'roomLive', roomId, id: 'c1' }]);
  assert.ok(monstersIn(sim, roomId).length >= 3);
  for (const monster of monstersIn(sim, roomId)) {
    assert.deepEqual([monster.held, monster.aggro], [false, true]);
    assert.notEqual(monster.state, 'idle');
  }
  assert.equal(seen.filter(({ type }) => type === 'enemyAggro').length, monstersIn(sim, roomId).length);
  assert.ok(others.every(({ held, aggro }) => held && !aggro));
  for (const entry of doorsOf(sim, roomId)) {
    assert.deepEqual([entry.barred, Boolean(entry.collider), entry.locked], [true, true, false]);
  }
  assert.equal(door.state, 'closing');
  assert.ok(door.openProgress > 0, 'it swings shut rather than jumping');
  stepFor(sim, 0.5);
  assert.deepEqual([door.state, door.openProgress], ['closed', 0]);
  stepFor(sim, 0.5);
  assert.equal(seen.filter(({ type }) => type === 'roomLive').length, 1);
});

test('a barred door opens to nobody', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim, 2);
  const door = enterRoom(sim, roomId);
  const seen = record(sim, 'doorBarred', 'doorOpened', 'doorLocked');
  const inward = inwardOf(sim, door);
  const outside = joinAt(sim, 'c2', door.x - inward.x * 0.8, door.z - inward.z * 0.8);
  outside.intent.interactPressed = true;
  sim.game.step();
  press(sim, 'interactPressed');
  sim.game.step();
  const barred = { type: 'doorBarred', doorId: door.id, roomId };
  assert.deepEqual(seen, [barred, barred]);
  assert.deepEqual([door.barred, Boolean(door.collider)], [true, true]);
});

test('two who press at one door in the same step open that door, and nothing further off', () => {
  const sim = quietSim();
  const roomId = sim.floor.dungeon.safeRoomId;
  const { interactables } = sim.floor;
  const [door] = doorsOf(sim, roomId);
  const inward = inwardOf(sim, door);
  const crate = interactables.chests[0];
  Object.assign(crate, { x: door.x - inward.x * 1.8, z: door.z - inward.z * 1.8 });
  const { intent } = joinAt(sim, 'c2', door.x - inward.x * 0.6, door.z - inward.z * 0.6);
  intent.interactPressed = true;
  openDoorOf(sim, roomId, door);
  assert.deepEqual([door.state, crate.opened, interactables.eventCounts.doorOpened], ['opening', false, 1]);
});

test('on a floor, nothing wakes a monster by standing near it', () => {
  const sim = floorSim();
  const { body } = local(sim);
  const monster = sim.combat.byId(sim.floor.enemies.spawnEnemy('skeleton', { x: body.x + 1, z: body.z }).id);
  stepFor(sim, 1);
  assert.deepEqual([monster.held, monster.aggro], [false, false]);
});

test('the loadout cannot be changed in a live room', () => {
  const sim = quietSim();
  enterRoom(sim, sealedRoom(sim));
  const seen = record(sim, 'loadoutChanged', 'commandRejected');
  local(sim).intent.command = { type: 'setLoadout', slots: ['walk_it_off', 'stapler', null, null] };
  sim.game.step();
  assert.deepEqual(seen.map(({ reason }) => reason), ['live']);
});

test('nobody is caught in a door as it shuts, whichever side it is on', () => {
  for (const [side, { sim, door }] of doorOnEachSide()) {
    const { roomId } = door;
    const inward = inwardOf(sim, door);
    const across = { x: inward.z, z: inward.x };
    const { body } = local(sim);
    openDoorOf(sim, roomId, door);
    // One lies with its centre inside the doorway, one leans on it, both on the corridor's side.
    // They are dead, as the door waits for the living: see gathering.test.mjs.
    const waiting = [[0.05, 0.6], [0.3, -0.6]].map(([back, aside], i) => joinAt(
      sim, `c${i + 2}`, door.x - inward.x * back + across.x * aside, door.z - inward.z * back + across.z * aside,
    ).body);
    for (const other of waiting) other.dead = true;
    assert.equal(stateOf(sim, roomId), 'hold');

    Object.assign(local(sim).intent, { moveX: inward.x, moveZ: inward.z });
    press(sim, 'dodgePressed');
    for (let i = 0; i < 60 && stateOf(sim, roomId) === 'hold'; i += 1) sim.game.step();
    assert.equal(body.action, 'dodge', `${side}: rolled in`);
    const depth = (body.x - door.x) * inward.x + (body.z - door.z) * inward.z;
    assert.ok(depth >= 0.7 - 1e-9, `${side}: only ${depth} m in`);
    for (const when of ['as it shuts', 'half a second on']) {
      assert.equal(stateOf(sim, roomId), 'live');
      assert.equal(sim.rooms.roomAt(body)?.id, roomId, `${side}, ${when}`);
      for (const other of waiting) assert.equal(sim.rooms.roomAt(other), null, `${side}, ${when}`);
      for (const each of [body, ...waiting]) assert.equal(overlapsDoor(sim, each), false, `${side}, ${when}`);
      stepFor(sim, 0.5);
    }
  }
});

test('two who cross in one step, by two doors, are both let in', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim, 2);
  const [first, second] = doorsOf(sim, roomId);
  openDoorOf(sim, roomId, first);
  openDoorOf(sim, roomId, second);
  const seen = record(sim, 'roomLive');
  const place = (body, door) => {
    const inward = inwardOf(sim, door);
    body.moveTo(door.x + inward.x * 0.05, door.z + inward.z * 0.05);
  };
  place(local(sim).body, first);
  const other = joinAt(sim, 'c2', second.x, second.z);
  place(other.body, second);
  sim.game.step();
  assert.deepEqual(seen, [{ type: 'roomLive', roomId, id: 'c1' }]);
  assert.equal(sim.rooms.byId(roomId).entryDoorId, first.id);
  for (const body of [local(sim).body, other.body]) {
    assert.equal(sim.rooms.roomAt(body).id, roomId);
    assert.equal(overlapsDoor(sim, body), false);
  }
});

test('a dead contestant does not set a room off', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim);
  const door = openDoorOf(sim, roomId);
  const inward = inwardOf(sim, door);
  joinAt(sim, 'c2', door.x + inward.x, door.z + inward.z).body.dead = true;
  stepFor(sim, 0.5);
  assert.equal(stateOf(sim, roomId), 'hold');
});

test('what is in flight at the doorway as the room goes live stays outside', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim);
  const door = openDoorOf(sim, roomId);
  const inward = inwardOf(sim, door);
  const { body } = local(sim);
  const at = (gap) => ({ x: door.x - inward.x * gap, z: door.z - inward.z * gap });
  const target = monstersIn(sim, roomId).find(({ kind }) => kind === 'skeleton');
  Object.assign(target, { x: door.x + inward.x * 1.3, z: door.z + inward.z * 1.3 });
  sim.fields.spawnZone({ source: body, record: SKILLS['localized_weather'], ...at(0.3) });
  sim.fields.spawnProjectile({
    source: body, record: SKILLS['hot_coffee'], ...at(0.6), dirX: inward.x, dirZ: inward.z,
  });
  const seen = record(sim, 'hit', 'statusApplied');
  body.moveTo(door.x + inward.x * 0.01, door.z + inward.z * 0.01);
  sim.game.step();
  assert.equal(stateOf(sim, roomId), 'live');
  stepFor(sim, 0.4);
  assert.equal(sim.fields.projectiles.length, 0);
  assert.deepEqual(seen.filter(({ targetId }) => targetId !== body.id), []);
});

// ---- Clearing ---------------------------------------------------------------------

test('a room is live until its last monster is dead, the halves of a slime included', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim, 2);
  enterRoom(sim, roomId);
  const { body } = local(sim);
  const seen = record(sim, 'roomCleared', 'slimeSplit');
  const slime = monstersIn(sim, roomId).find(({ kind }) => kind === 'slime');
  body.mp = 0;
  killMonsters(sim, roomId);
  sim.rooms.byId(roomId).pay.xp = 0; // A level would fill the bar.
  assert.equal(slime.alive, false);
  for (const wait of [1, 2]) {
    sim.game.step();
    assert.equal(stateOf(sim, roomId), 'live', `step ${wait}`);
  }
  const halves = monstersIn(sim, roomId);
  assert.deepEqual(halves.map(({ size, held, aggro }) => [size, held, aggro]), [['small', false, true], ['small', false, true]]);
  const kill = (target) => sim.combat.hurt(target, { amount: 99, type: 'blunt', x: 0, z: 0 });
  kill(halves[0]);
  sim.game.step();
  assert.equal(stateOf(sim, roomId), 'live');
  assert.equal(body.mp, 0);
  kill(halves[1]);
  sim.rooms.byId(roomId).pay.xp = 0;
  sim.game.step();
  assert.equal(stateOf(sim, roomId), 'cleared');
  assert.equal(sim.rooms.isLive(body), false);
  assert.equal(sim.rooms.countsAsLive(body), false);
  assert.equal(body.mp, 8);
  for (const door of doorsOf(sim, roomId)) assert.deepEqual([door.barred, door.collider], [false, null]);
  stepFor(sim, 0.5);
  for (const door of doorsOf(sim, roomId)) assert.deepEqual([door.state, door.openProgress], ['open', 1]);
  assert.equal(body.mp, 8);
  assert.deepEqual(seen.filter(({ type }) => type === 'roomCleared'), [{ type: 'roomCleared', roomId }]);
  assert.ok(sim.game.clearedRooms.includes(roomId));
});

test('a slime killed against the wall beside a door leaves both halves in the room, and it can clear', () => {
  for (const [side, { sim, door }] of doorOnEachSide()) {
    const { roomId } = door;
    const inward = inwardOf(sim, door);
    enterRoom(sim, roomId, door);
    const { body } = local(sim);
    const [slime] = monstersIn(sim, roomId).filter(({ size }) => size === 'big');
    for (const end of [-1, 1]) {
      const aside = end * (door.width / 2 + 0.35);
      const spot = { x: door.x + inward.x * 0.4 + inward.z * aside, z: door.z + inward.z * 0.4 + inward.x * aside };
      const victim = end < 0 ? slime
        : sim.combat.byId(sim.floor.enemies.spawnEnemy('slime', { ...spot, size: 'big', roomId }).id);
      Object.assign(victim, spot);
      sim.combat.hurt(victim, { amount: 20, type: 'sharp', source: body, x: body.x, z: body.z });
      sim.game.step();
      const halves = monstersIn(sim, roomId).filter(({ size }) => size === 'small');
      assert.equal(halves.length, 2, side);
      for (const half of halves) assert.equal(sim.rooms.roomAt(half)?.id, roomId, `${side}, past end ${end}`);
      for (const half of halves) sim.combat.hurt(half, { amount: 99, type: 'blunt', x: half.x, z: half.z });
    }
    assert.equal(stateOf(sim, roomId), 'live');
    killMonsters(sim, roomId);
    sim.game.step();
    assert.equal(stateOf(sim, roomId), 'cleared', side);
  }
});

test('where nothing is in the way, the halves of a slime appear 0.44 m each way from it', () => {
  const sim = practiceSim();
  const { enemies } = sim.floor;
  sim.collision.clear();
  const slime = sim.combat.byId(enemies.spawnEnemy('slime', { x: 2, z: 1, size: 'big' }).id);
  sim.combat.hurt(slime, { amount: 20, type: 'sharp', x: 0, z: 0 });
  assert.deepEqual(enemies.pendingSpawns.map(({ opts: { x, z } }) => ({ x, z })), [
    { x: 2 - 0.44, z: 1 - 0.44 }, { x: 2 + 0.44, z: 1 + 0.44 },
  ]);
});

test('what a boss summons beside a wall or a barred door appears on its side of it', () => {
  for (const [side, { sim, door }] of doorOnEachSide()) {
    const { roomId } = door;
    const inward = inwardOf(sim, door);
    const { cx, cz } = sim.floor.dungeon.rooms[roomId];
    /** Along the wall, toward the middle of the room. */
    const along = inward.x === 0 ? { x: Math.sign(cx - door.x) || 1, z: 0 } : { x: 0, z: Math.sign(cz - door.z) || 1 };
    enterRoom(sim, roomId, door);
    sim.floor.enemies.removeRoom(roomId);
    const { body } = local(sim);
    // In front of the door, and just past the edge of the doorway.
    for (const aside of [0, door.width / 2 + 0.3]) {
      const spot = {
        x: door.x + inward.x * 0.72 + along.x * aside, z: door.z + inward.z * 0.72 + along.z * aside,
      };
      const boss = sim.combat.byId(sim.floor.enemies.spawnEnemy('flood-warden', { ...spot, roomId }).id);
      body.setPosition(spot.x + along.x * 1.7, spot.z + along.z * 1.7);
      // About to summon, side on to the wall.
      Object.assign(boss, {
        ...spot,
        aggro: true,
        state: 'windup',
        stateTime: 10,
        attack: { ...BOSS_CONFIGS['flood-warden'].attacks.find(({ summon }) => summon) },
        facing: Math.atan2(along.x, along.z),
      });
      for (let i = 0; i < 2; i += 1) {
        sim.game.hitPause = 0;
        sim.game.step();
      }
      const summoned = monstersIn(sim, roomId).filter(({ kind }) => kind === 'slime');
      assert.equal(summoned.length, 2, side);
      for (const slime of summoned) assert.equal(sim.rooms.roomAt(slime)?.id, roomId, `${side}, ${aside} m aside`);
      sim.floor.enemies.removeRoom(roomId);
      body.refreshBars({ fill: true });
    }
  }
});

test('a room with nobody in it to fight clears as it goes live', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim);
  sim.floor.enemies.removeRoom(roomId);
  const seen = record(sim, 'roomLive', 'roomCleared');
  enterRoom(sim, roomId);
  assert.deepEqual(seen.map(({ type }) => type), ['roomLive', 'roomCleared']);
  assert.equal(stateOf(sim, roomId), 'cleared');
});

test('a room is not cleared by a monster and the only contestant dying together', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim);
  enterRoom(sim, roomId);
  const { body } = local(sim);
  const [last, ...rest] = monstersIn(sim, roomId).filter(({ kind }) => kind !== 'slime');
  sim.floor.enemies.removeRoom(roomId);
  assert.ok(rest.length > 0);
  sim.floor.enemies.enemies.set(last.id, last);
  sim.combat.targets.set(last.id, last);
  const seen = record(sim, 'roomCleared', 'kill', 'contestantDied');
  // Both die of a status, after the monsters' turn: the monster last.
  Object.assign(last, { hp: 1 });
  Object.assign(body, { hp: 1 });
  for (const target of [body, last]) {
    sim.combat.applyStatus(target, 'bleeding', 5);
    Object.assign(target.statuses.bleeding, { tick: 1, owed: 1 });
  }
  stepFor(sim, 1);
  assert.deepEqual(seen.map(({ type }) => type), ['contestantDied', 'kill']);
  assert.equal(stateOf(sim, roomId), 'live');
});

test('a monster a trap kills clears the room in that step', () => {
  const sim = quietSim();
  const roomId = sim.floor.traps.traps.find((trap) => trap.kind === 'spikes').roomId;
  enterRoom(sim, roomId);
  const trap = sim.floor.traps.traps.find((entry) => entry.kind === 'spikes' && entry.roomId === roomId);
  const rat = monstersIn(sim, roomId).find(({ kind }) => kind === 'rat');
  sim.floor.enemies.removeRoom(roomId);
  sim.floor.enemies.enemies.set(rat.id, rat);
  sim.combat.targets.set(rat.id, rat);
  const kills = record(sim, 'kill');
  let clearedOnKill = null;
  sim.floor.traps.enabled = true;
  for (let i = 0; i < 180 && kills.length === 0; i += 1) {
    Object.assign(rat, { x: trap.x, z: trap.z, hp: 1, stagger: 1 });
    sim.game.step();
    if (kills.length > 0) clearedOnKill = stateOf(sim, roomId);
  }
  assert.equal(clearedOnKill, 'cleared');
});

test('the practice room counts as live and is not', () => {
  const sim = practiceSim();
  const { body } = local(sim);
  assert.deepEqual(sim.rooms.rooms, []);
  assert.equal(sim.rooms.roomAt(body), null);
  assert.equal(sim.rooms.isLive(body), false);
  assert.equal(sim.rooms.countsAsLive(body), true);
  assert.equal(sim.rooms.onHoldNear(body), null);
  const floor = floorSim();
  assert.equal(floor.rooms.countsAsLive(local(floor).body), false, 'a safe room does not');
});

test('the stairs wait for their room to be cleared', () => {
  const sim = quietSim();
  const roomId = sim.floor.dungeon.exitRoomId;
  const seen = record(sim, 'stairsReached', 'floorCleared');
  enterRoom(sim, roomId);
  const { body } = local(sim);
  const { x, z } = sim.floor.interactables.stairs;
  for (let i = 0; i < 120; i += 1) {
    body.setPosition(x, z);
    body.refreshBars({ fill: true });
    sim.game.step();
  }
  assert.deepEqual([sim.game.gameState, stateOf(sim, roomId)], ['playing', 'live']);
  assert.deepEqual(seen, []);
  // The last monster dies with the contestant on them. That does not end the floor.
  sim.floor.enemies.removeRoom(roomId);
  stepFor(sim, 1);
  assert.deepEqual([sim.game.gameState, stateOf(sim, roomId)], ['playing', 'cleared']);
  assert.deepEqual(seen, []);
  body.setPosition(x + 1.2, z);
  sim.game.step();
  body.setPosition(x, z);
  stepFor(sim, 1);
  assert.equal(sim.game.gameState, 'results');
  assert.deepEqual(seen.map(({ type }) => type), ['stairsReached', 'floorCleared']);
});

test('after the clear, the stairs wait for every living contestant to be off them, and then on them', () => {
  const sim = quietSim();
  const { interactables } = sim.floor;
  enterRoom(sim, sim.floor.dungeon.exitRoomId);
  const { body } = local(sim);
  const { x, z } = interactables.stairs;
  const other = joinAt(sim, 'c2', x + 0.3, z).body;
  const corpse = joinAt(sim, 'c3', x - 0.3, z).body;
  corpse.dead = true;
  sim.floor.enemies.removeRoom(sim.floor.dungeon.exitRoomId);
  body.setPosition(x + 1.3, z);
  sim.game.step();
  body.setPosition(x, z);
  sim.game.step();
  assert.equal(interactables.stairs.inside, false, 'the other has not left them yet');
  body.setPosition(x + 1.3, z);
  other.setPosition(x + 1.6, z);
  sim.game.step();
  body.setPosition(x, z);
  sim.game.step();
  assert.equal(interactables.stairs.inside, false, 'the stairs take both');
  other.setPosition(x + 0.3, z);
  corpse.setPosition(x - 3, z);
  sim.game.step();
  assert.equal(interactables.stairs.inside, true, 'the dead do not count');
});

// ---- The pieces others use -----------------------------------------------------------

test('shutting a room bars nothing, and its doors open again', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim, 2);
  clearRoom(sim, roomId);
  const { interactables } = sim.floor;
  interactables.shutRoom(roomId);
  for (const door of doorsOf(sim, roomId)) assert.deepEqual([door.barred, Boolean(door.collider)], [false, true]);
  const colliders = sim.collision.colliders.length;
  interactables.shutRoom(roomId);
  assert.equal(sim.collision.colliders.length, colliders, 'a shut door is not shut twice');
  const [door] = doorsOf(sim, roomId);
  openDoorOf(sim, roomId, door);
  assert.equal(door.collider, null);
});

test('removing a room takes its monsters and those about to appear, and no others', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim);
  const { enemies } = sim.floor;
  const total = enemies.enemies.size;
  const here = monstersIn(sim, roomId).length;
  enterRoom(sim, roomId);
  const slime = monstersIn(sim, roomId).find(({ kind }) => kind === 'slime');
  sim.combat.hurt(slime, { amount: 99, type: 'blunt', x: 0, z: 0 });
  assert.equal(enemies.pendingSpawns.length, 2);
  enemies.removeRoom(roomId);
  assert.equal(enemies.pendingSpawns.length, 0);
  assert.equal(enemies.enemies.size, total - here);
  assert.equal(sim.combat.targets.size, total - here);
});

test('opening every door leaves each room as Interact would', () => {
  const sim = floorSim();
  sim.floor.interactables.openAllDoors();
  for (const { id, kind, state, seen } of sim.rooms.rooms) {
    assert.deepEqual([state, seen], [kind === 'safe' ? 'safe' : 'hold', true]);
    for (const door of doorsOf(sim, id)) assert.deepEqual([door.state, door.collider, door.locked], ['open', null, false]);
  }
  const sealed = sim.floor.interactables.doors.filter(({ roomId }) => sim.rooms.byId(roomId).kind === 'sealed');
  assert.equal(curtainsOf(sim).length, sealed.length);

  // A barred door stays shut to it, as it would to Interact.
  const live = quietSim();
  const roomId = sealedRoom(live);
  enterRoom(live, roomId);
  live.floor.interactables.openAllDoors();
  assert.equal(stateOf(live, roomId), 'live');
  assert.ok(doorsOf(live, roomId).every(({ barred, collider }) => barred && collider));
});

test('the rooms are plain data in the hash, with what is barred and held', () => {
  const sim = quietSim();
  const roomId = sealedRoom(sim);
  openDoorOf(sim, roomId);
  const snap = snapshotSim(sim);
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
  assert.equal(snap.rooms.rooms[roomId].state, 'hold');
  assert.equal(snap.rooms.curtains.length, 1);
  let last = hashSim(sim);
  for (const change of [
    () => { sim.rooms.byId(roomId).seen = false; },
    () => { doorsOf(sim, roomId)[0].barred = true; },
    () => { monstersIn(sim, roomId)[0].held = false; },
  ]) {
    change();
    assert.notEqual(hashSim(sim), last);
    last = hashSim(sim);
  }
});
