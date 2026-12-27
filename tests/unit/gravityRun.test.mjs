// The gravity switch in the sim: a press that goes in as an Intent, in a room that is live; what a real blow,
// a real pull and a real lob do there; and the same run twice. The rule by itself is gravity.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { betterWay, switchWorth } from '../../src/game/botSwitch.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { applyEffects } from '../../src/game/effects.js';
import { CHANGE_SECONDS, HANG, LOCK_SECONDS, SOFTER } from '../../src/game/gravity.js';
import { hashSim } from '../../src/game/stateHash.js';
import { hasStatus } from '../../src/game/statuses.js';
import { newWorld, readSave, saveOf } from '../../src/game/worldSave.js';
import { MEMBERS, clearRoom, dummyAt, enterRoom, floorSim, local, monstersIn, openRoom, practiceSim, press, pressTogether, reloaded, stepFor, worldSim } from './helpers.mjs';
import { STEP, duel, finish, lighten, only, windUp } from './monsterHelpers.mjs';

const orbit = (count = 1, more = {}) => worldSim({ world: { ...newWorld('orbit'), floor: 11, ...more }, members: MEMBERS.slice(0, count) });
const switchIn = (sim, name) => sim.floor.interactables.switches.find(({ id }) => id === name);
const isLight = (sim, name) => sim.gravity.isLightRoom(switchIn(sim, name).roomId);
const BAY = 'The Reheating Bay';
const json = (value) => JSON.parse(JSON.stringify(value));
const heard = (sim, ...names) => {
  const list = [];
  for (const name of names) sim.game.events.on(name, (event) => list.push({ name, ...event }));
  return list;
};

/** Into the Bay, whose monsters are kept from doing anything, and everybody up to its switch. */
function atSwitch(count = 1) {
  const sim = orbit(count);
  const { roomId, x, z } = switchIn(sim, BAY);
  enterRoom(sim, roomId);
  for (const { body } of sim.game.contestants) Object.assign(body, { maxHp: 1e6, hp: 1e6 });
  for (const monster of monstersIn(sim, roomId)) Object.assign(monster, { hushed: 999, x: x - 5, z: z - 5 });
  sim.game.contestants.forEach(({ body }, i) => body.setPosition(x + 1.2, z + (i ? 0.7 : -0.7), 0));
  return { sim, roomId };
}

test('Interact throws the switch of the room one is in, in the middle of a fight, and moves nothing else', () => {
  const { sim, roomId } = atSwitch();
  assert.equal(sim.rooms.byId(roomId).state, 'live');
  const news = heard(sim, 'switchThrown', 'gravitySet', 'switchHeld');
  assert.equal(sim.floor.interactables.thingInReach(local(sim).body).id, BAY);
  press(sim, 'interactPressed');
  stepFor(sim, CHANGE_SECONDS + 0.1);
  assert.equal(isLight(sim, BAY), true);
  assert.deepEqual(news.map(({ name, by, light }) => [name, by, light]), [['switchThrown', local(sim).id, true], ['gravitySet', local(sim).id, true]]);
  press(sim, 'interactPressed');
  stepFor(sim, STEP);
  assert.equal(news.at(-1).name, 'switchHeld');
  stepFor(sim, LOCK_SECONDS);
  press(sim, 'interactPressed');
  stepFor(sim, CHANGE_SECONDS + 0.1);
  assert.equal(isLight(sim, BAY), false);
});

test('of two who press at once it goes over once, for the first; whoever is stunned or too far off throws nothing', () => {
  const { sim } = atSwitch(2);
  const news = heard(sim, 'switchThrown', 'switchHeld');
  pressTogether(sim);
  stepFor(sim, STEP);
  const [one, two] = sim.game.contestants;
  assert.deepEqual(news.map(({ name, by, id }) => [name, by, id]), [['switchThrown', one.id, undefined], ['switchHeld', one.id, two.id]]);

  for (const stop of [({ combat }, { body }) => combat.applyStatus(body, 'stunned', 2), (_, { body }) => body.setPosition(body.x + 1.2, body.z, 0)]) {
    const other = atSwitch().sim;
    stop(other, local(other));
    const none = heard(other, 'switchThrown');
    press(other, 'interactPressed');
    stepFor(other, STEP);
    assert.deepEqual(none, []);
  }
});

test('a cleared room is as it was left when the world is opened again, and any other is as it was drawn', () => {
  const sim = orbit();
  const { roomId, x, z } = switchIn(sim, BAY);
  clearRoom(sim, roomId);
  local(sim).body.setPosition(x + 1, z, 0);
  press(sim, 'interactPressed');
  stepFor(sim, STEP); // Still on its way over.
  const { gravity } = saveOf(sim).world;
  assert.deepEqual(gravity.filter(({ light }) => light).map(({ id }) => id).sort(), [BAY, 'The Big Window', 'The Tomato Module', 'The Unlit Module'].sort());

  const next = reloaded(sim);
  const news = heard(next, 'switchThrown', 'gravitySet');
  stepFor(next, 1);
  assert.deepEqual(saveOf(next).world.gravity, gravity);
  assert.equal(isLight(next, BAY), true);
  assert.deepEqual(news, []);

  // What it says of a room that nobody has cleared is let go, as that is as if never opened.
  const odd = orbit(1, { gravity: [{ id: 'The Mandatory Gym', light: true }, { id: 'The Galley', light: true }] });
  stepFor(odd, STEP);
  assert.equal(isLight(odd, 'The Mandatory Gym'), false);
});

test('a world from before there were switches reads as one with none, and what is no switch is refused', () => {
  const { world } = saveOf(orbit());
  const { gravity, ...before } = json(world);
  assert.equal(gravity.length, 8);
  assert.deepEqual(readSave(before), { ...json(world), gravity: [] });
  assert.deepEqual(json(orbit(1, { gravity: [] }).game.gravity), json(orbit().game.gravity));
  for (const wrong of [null, 'light', [{ id: BAY }], [{ id: 4, light: true }], [{ id: BAY, light: 1 }]]) {
    assert.equal(readSave({ ...before, gravity: wrong }), null, JSON.stringify(wrong));
  }
  assert.deepEqual(saveOf(worldSim({ world: { ...newWorld('7'), floor: 10 } })).world.gravity, []);
});

test('to throw a switch is no reason to save, and goes with whatever is', () => {
  const sim = orbit();
  const { roomId, x, z } = switchIn(sim, BAY);
  clearRoom(sim, roomId);
  local(sim).body.setPosition(x + 1, z, 0);
  stepFor(sim, 11);
  const before = sim.game.saves;
  press(sim, 'interactPressed');
  stepFor(sim, 11);
  assert.equal(isLight(sim, BAY), true);
  assert.equal(sim.game.saves, before);
});

test('after a death nobody is adrift, and the room is as nobody had opened it', () => {
  const { sim } = atSwitch();
  press(sim, 'interactPressed');
  stepFor(sim, 1);
  const { body, id } = local(sim);
  sim.combat.hurt(body, { amount: 5, type: 'blunt', x: body.x - 1, z: body.z, knockback: 9 });
  assert.ok(sim.game.gravity.adrift[id]);
  body.hp = 1;
  sim.combat.hurt(body, { amount: 9e9, type: 'blunt', x: body.x - 1, z: body.z, dot: true });
  stepFor(sim, 1);
  assert.equal(sim.game.gameState, 'deathCard');
  sim.wake();
  assert.deepEqual(sim.game.gravity.adrift, {});
  stepFor(sim, 0.1);
  assert.equal(isLight(sim, BAY), false);
});

// ---- Pulls ----------------------------------------------------------------------------

test('a pull ends beside whoever pulls, in a light room as in any, and a shove goes further', () => {
  const ends = (kind, light) => {
    const sim = practiceSim();
    openRoom(sim);
    if (light) lighten(sim);
    const target = dummyAt(sim, 0, 5, 1e6);
    const effect = { kind, reach: 9, force: 6 };
    applyEffects(local(sim).body.ctx, { source: local(sim).body, target, record: { id: 'test', effects: [effect] }, from: { x: 0, z: 0 } });
    stepFor(sim, 3);
    return target.z;
  };
  const [heavy, light] = [ends('pull', false), ends('pull', true)];
  assert.ok(Math.abs(light - heavy) < 0.35 && light > 0.9 && light < 1.6, `${light}, and ${heavy} with its weight`);
  assert.ok(ends('shove', true) - 5 > 2.2 * (ends('shove', false) - 5));
});

test('a monster of the floor pulls a contestant further in a light room, and still no further than to itself', () => {
  const pulls = Object.values(LIVE_MONSTERS).filter(({ floor }) => floor === 11)
    .flatMap(({ id, moves }) => moves.filter(({ effects }) => effects.some(({ kind, force }) => kind === 'knockback' && force < 0)).map((move) => [id, move]));
  assert.deepEqual(pulls.map(([kind]) => kind).sort(), ['life_support', 'slack_tether', 'the_vacuum']);
  const endOf = (kind, move, gap, light) => {
    const { sim, body, enemy } = duel(kind, { gap, light });
    only(enemy);
    applyEffects(body.ctx, { source: enemy, target: body, record: move, from: enemy });
    const { x, z } = enemy;
    for (let i = 0; i < 150; i += 1) {
      Object.assign(enemy, { x, z, attackCooldown: 99, queued: null });
      stepFor(sim, STEP);
    }
    return body.z;
  };
  for (const [kind, move] of pulls) {
    for (const gap of [1.2, 2, move.from, move.to]) {
      const [heavy, light] = [endOf(kind, move, gap, false), endOf(kind, move, gap, true)];
      // From close to, a pull with its weight already brings them up against it: a light one adds nothing to that.
      assert.ok(light >= Math.min(heavy, 1.05) - 0.05, `${kind} from ${gap}: ${light}, and ${heavy} with its weight`);
      if (gap === move.to) assert.ok((gap - light) / (gap - heavy) > 2 && gap - light < 4, `${kind}: ${gap - light} m, and ${gap - heavy}`);
    }
  }
});

// ---- The rest -------------------------------------------------------------------------

test('a monster is thrown by a real blow as far as its room says, and what is lobbed is as long in the air', () => {
  const thrown = (light) => {
    const { sim, body, enemy } = duel('unoccupied_suit', { gap: 1.5, light });
    only(enemy);
    enemy.hushed = 99;
    enemy.stagger = 9;
    sim.combat.hurt(enemy, { amount: 1, type: 'blunt', x: body.x, z: body.z, source: body, knockback: 9 });
    const from = enemy.z;
    // Its own walk is no part of it, so only the push is counted.
    let far = 0;
    for (let i = 0; i < 90; i += 1) { far += enemy.vz * STEP; stepFor(sim, STEP); }
    assert.ok(enemy.z !== from);
    return -far;
  };
  const ratio = thrown(true) / thrown(false);
  assert.ok(ratio > 2.2 && ratio < 2.6, `${ratio}`);

  const delay = (light, shape) => {
    const { sim, enemy } = duel('lapsed_satellite', { light });
    return sim.fields.spawnZone({ source: enemy, record: { id: 'x', effects: [], shape: { radius: 1, delay: 1, ...shape } }, x: 3, z: 3 }).delay;
  };
  assert.deepEqual([delay(false, { falls: true }), delay(true, { falls: true }), delay(true, { lobbed: true }), delay(true, {})], [1, HANG, HANG, 1]);
});

test('a blow does more to a kind the way up that it is softer, and only where there is a switch', () => {
  const done = (kind, set) => {
    const { sim, body, enemy } = duel(kind);
    set(sim);
    return sim.combat.hurt(enemy, { amount: 100, type: 'toxic', x: body.x, z: body.z, source: body, bypassGuard: true }).damage;
  };
  for (const { id, softer = null, softerBy = SOFTER, floor } of Object.values(LIVE_MONSTERS)) {
    if (floor !== 11) {
      assert.equal(softer, null, id);
      continue;
    }
    const [none, light, heavy] = [() => {}, (sim) => lighten(sim), (sim) => lighten(sim, false)].map((set) => done(id, set));
    assert.ok(Math.abs(light / none - (softer === 'light' ? softerBy : 1)) < 0.02, `${id}, light: ${light} and ${none}`);
    assert.ok(Math.abs(heavy / none - (softer === 'heavy' ? softerBy : 1)) < 0.02, `${id}, with its weight: ${heavy} and ${none}`);
  }
});

test('Life Support blows itself into a wall in a light room, and is stunned there', () => {
  const stunned = (light) => {
    const { sim, body, enemy } = duel('life_support', { gap: 5, light });
    Object.assign(enemy, { x: 0, z: sim.collision.bounds.minZ + 1.6 });
    body.setPosition(0, enemy.z + 5, Math.PI);
    windUp(sim, enemy, 'breathe_out');
    let was = false;
    for (let i = 0; i < 150; i += 1) { finish(sim, enemy, STEP); was ||= hasStatus(enemy, 'stunned'); }
    return was;
  };
  assert.deepEqual([stunned(true), stunned(false)], [true, false]);
});

test('the bot goes by who is left, and throws the switch of its own room only if that is plainly better, near and free', () => {
  const of = (kind, hp = 100) => ({ kind, hp, maxHp: 100 });
  assert.equal(betterWay([of('freeze_dried_dinner'), of('the_ballast'), of('the_vacuum')]), 'light');
  assert.equal(betterWay([of('slack_tether'), of('the_ballast')]), null);
  assert.equal(betterWay([of('slack_tether'), of('night_shift')]), 'heavy');
  assert.equal(betterWay([]), null);
  const each = { id: 'a', roomId: 3, x: 0, z: 0, starts: false, light: false, turning: 0, lock: 0 };
  const worth = (more, body = { x: 3, z: 0 }, way) => switchWorth({ switches: [{ ...each, ...more }] }, 3, body, [of('the_ballast')], way) !== null;
  assert.equal(worth({}), true);
  assert.equal(worth({ light: true }), false);
  assert.equal(worth({ lock: 1 }), false);
  assert.equal(worth({}, { x: 12, z: 0 }), false);
  assert.deepEqual([worth({}, undefined, 'leave'), worth({}, undefined, 'heavy'), worth({}, { x: 12, z: 0 }, 'light')], [false, false, true]);
});

test('the bot throws a switch in a fight by its own keys, and a run with all of it is the same twice', () => {
  const run = () => {
    const sim = floorSim({ seed: 'orbit-twice', floor: 11, ai: true, contestant: { name: 'Bot', race: 'human', look: { body: 1, color: 2 }, level: 48, cls: 'bouncer', gear: ['swung_shield', 'ogre_helm', 'mirror_plate', 'iron_greaves', 'ring_strength', 'borrowed_heart'] } });
    sim.game.mode = 'player';
    enterRoom(sim, switchIn(sim, BAY).roomId);
    sim.game.mode = 'attract';
    const { body } = local(sim);
    sim.onBeforeStep(() => { body.hp = body.maxHp; });
    const news = heard(sim, 'switchThrown');
    stepFor(sim, 15);
    return { hash: hashSim(sim), by: news.map(({ by }) => by), id: local(sim).id };
  };
  const [one, two] = [run(), run()];
  assert.equal(one.hash, two.hash);
  assert.ok(one.by.includes(one.id), `${one.by}`);
});
