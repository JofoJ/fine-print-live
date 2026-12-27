// What a fight throws up: every blow, shot, zone and death puts something in the batch, it
// all runs out, it never outgrows its pool, and none of it is drawn in an unseen room.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../../src/core/events.js';
import { RNG } from '../../src/core/rng.js';
import { ITEMS, SKILLS } from '../../src/game/content/index.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { FAMILIES, familyOf } from '../../src/render/fxFamilies.js';
import { ImpactFx, lookOfShot, powerOf } from '../../src/render/impactFx.js';
import { recoilOf } from '../../src/render/monsterView.js';

const STEP = 1 / 60;

function stage({ hidden = false } = {}) {
  const events = new EventBus();
  const fields = { zones: [], projectiles: [] };
  const impacts = new ImpactFx({ scene: new THREE.Scene(), game: {}, events, fields, isHidden: () => hidden, rng: new RNG('test') });
  const run = (seconds) => { for (let t = 0; t < seconds; t += STEP) impacts.update(STEP); };
  return { events, fields, impacts, run, drawn: () => impacts.air.mesh.geometry.instanceCount };
}

const HIT = { targetId: 'm1', kind: 'intern', x: 1, z: 1, dirX: 1, dirZ: 0, type: 'sharp', damage: 5, dot: false };

test('each kind of damage bursts in its own way, and all of it is over in two seconds', () => {
  for (const type of ['blunt', 'sharp', 'fire', 'shock', 'toxic', 'emotional']) {
    const { events, impacts, run, drawn } = stage();
    events.emit('hit', { ...HIT, type });
    impacts.update(STEP);
    assert.ok(drawn() >= 5, `${type} draws ${drawn()}`);
    run(2);
    assert.equal(impacts.getInfo().active, 0, type);
  }
});

test('a harder blow throws up more, and the tick of a burn next to nothing', () => {
  const thrown = (hit) => {
    const { events, impacts } = stage();
    events.emit('hit', { ...HIT, ...hit });
    return impacts.getInfo().active;
  };
  assert.ok(thrown({ heavy: true, crit: true }) > thrown({}));
  assert.ok(thrown({ dot: true }) <= 2);
  assert.ok(powerOf({ proc: 'splash', heavy: true }) < powerOf({}));
  assert.equal(powerOf({ heavy: true, crit: true, killed: true, overkill: true, combo: 'steamed' }), 1.4);
});

test('a room full of blows in one tick stays inside the pool, and the oldest give way', () => {
  const { events, impacts, run } = stage();
  for (let tick = 0; tick < 60; tick += 1) {
    for (let i = 0; i < 40; i += 1) events.emit('hit', { ...HIT, type: 'fire', heavy: true, crit: true });
    events.emit('kill', { ...HIT, kind: 'intern', overkill: true });
    impacts.update(STEP);
  }
  const { active, capacity } = impacts.getInfo();
  assert.ok(active <= capacity);
  run(3);
  assert.equal(impacts.getInfo().active, 0);
  assert.equal(impacts.air.free.length, capacity);
});

test('a shot is lit as it leaves, sheds a trail, and bursts where it ends', () => {
  const { events, fields, impacts, run } = stage();
  const shot = { id: 'p1', volley: 'p1', skillId: 'attack', x: 0, z: 0, dirX: 1, dirZ: 0, effects: [{ kind: 'damage', type: 'fire' }] };
  fields.projectiles.push(shot);
  events.emit('projectileSpawned', { id: 'p1', x: 0, z: 0, skillId: 'attack' });
  const released = impacts.getInfo().active;
  assert.ok(released > 0);
  run(0.1);
  assert.ok(impacts.getInfo().active > released);
  fields.projectiles.length = 0;
  run(2);
  assert.equal(impacts.getInfo().active, 0);
  events.emit('projectileBurst', { id: 'p1', x: 3, z: 0, radius: 0 });
  assert.ok(impacts.getInfo().active > 0);
});

test('a zone goes off when it lands and simmers until it ends, but not if its room is cleared first, nor if it is harmless', () => {
  const zone = { id: 'z1', skillId: null, effects: [{ kind: 'damage', type: 'fire' }], x: 0, z: 0, radius: 2, delay: 0.5, duration: 0, time: 0 };
  const fall = ({ until, harmless = false }) => {
    const { fields, impacts } = stage();
    const falling = { ...zone, harmless };
    fields.zones.push(falling);
    for (let t = 0; t < until; t += STEP) { falling.time += STEP; impacts.update(STEP); }
    fields.zones.length = 0;
    impacts.update(STEP);
    return impacts.getInfo().active;
  };
  assert.ok(fall({ until: 0.48 }) > 5);
  assert.equal(fall({ until: 0.2 }), 0);
  assert.equal(fall({ until: 0.48, harmless: true }), 0);
  const { fields, impacts, run } = stage();
  fields.zones.push({ ...zone, delay: 0, duration: 5, time: 1 });
  run(1);
  assert.ok(impacts.getInfo().active > 3);
});

test('nothing is drawn of what goes on in a room nobody has seen', () => {
  const { events, impacts, drawn } = stage({ hidden: true });
  events.emit('hit', HIT);
  events.emit('kill', HIT);
  impacts.update(STEP);
  assert.equal(drawn(), 0);
});

test('every skill, item and monster move has a family that can be drawn', () => {
  const ids = [...Object.keys(SKILLS), ...Object.keys(ITEMS), ...Object.values(LIVE_MONSTERS).flatMap(({ moves }) => moves.map(({ id }) => id))];
  const used = new Set(ids.map(familyOf));
  for (const family of used) assert.ok(FAMILIES.includes(family), family);
  assert.equal(used.size, FAMILIES.length);
  assert.equal(lookOfShot({ skillId: 'attack', effects: [{ kind: 'damage', type: 'shock' }] }).family, 'shock');
});

test('one that is struck goes the way the blow went, whichever way it faces, and comes to rest', () => {
  const blow = { dirX: 0, dirZ: 1, power: 0.5 };
  assert.ok(recoilOf(blow, 0, 0).lean > 0.49); // from behind: forward
  assert.ok(recoilOf(blow, Math.PI, 0).lean < -0.49); // from ahead: back
  const side = recoilOf(blow, Math.PI / 2, 0); // it faces +x, so its own right is -z
  assert.ok(Math.abs(side.lean) < 1e-9 && side.tilt > 0.49);
  assert.deepEqual(recoilOf(blow, 0, 1), { lean: 0, tilt: 0 });
});
