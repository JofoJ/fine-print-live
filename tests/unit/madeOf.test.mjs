import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MADE_OF_SOUNDS } from '../../src/audio/madeOfSounds.js';
import { EventBus } from '../../src/core/events.js';
import { RNG } from '../../src/core/rng.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { GLYPHS } from '../../src/render/glyphs.js';
import { ImpactFx } from '../../src/render/impactFx.js';
import { MADE_OF, MATERIALS, madeOf } from '../../src/render/madeOf.js';
import { SHAPES } from '../../src/render/spriteBatch.js';

function stage() {
  const events = new EventBus();
  const impacts = new ImpactFx({ scene: new THREE.Scene(), game: {}, events, isHidden: () => false, rng: new RNG('test') });
  const run = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) impacts.update(1 / 60); };
  return { events, impacts, run };
}

test('every monster there is has a line, of materials that can be drawn and heard', () => {
  for (const kind of Object.keys(LIVE_MONSTERS)) assert.ok(madeOf(kind).length > 0, `${kind} has no line in MADE_OF`);
  for (const [kind, materials] of Object.entries(MADE_OF)) {
    assert.ok(materials.length <= 2, kind);
    for (const name of materials) assert.ok(MATERIALS[name] && MADE_OF_SOUNDS[name], `${kind}: ${name}`);
  }
  for (const { pieces } of Object.values(MATERIALS)) for (const [picture] of pieces) assert.ok(picture in GLYPHS || picture in SHAPES, picture);
});

test('each one comes apart, and the floor is clear of it after a while', () => {
  for (const kind of Object.keys(MADE_OF)) {
    const { events, impacts, run } = stage();
    events.emit('kill', { kind, x: 0, z: 0, overkill: true, dirX: 1, dirZ: 0 });
    const { active } = impacts.getInfo();
    assert.ok(active > 15 && active < 75, `${kind} throws ${active}`);
    run(4.5);
    assert.deepEqual([impacts.getInfo().active, impacts.getInfo().marks], [0, 0], kind);
  }
});

test('one with no line breaks into plain bits', () => {
  assert.deepEqual(madeOf('nobody_wrote_this'), []);
  const { events, impacts, run } = stage();
  events.emit('kill', { kind: 'nobody_wrote_this', x: 0, z: 0 });
  assert.ok(impacts.getInfo().active > 15);
  run(2);
  assert.equal(impacts.getInfo().active, 0);
});

test('a roomful that dies at once stays inside the pool', () => {
  const { events, impacts, run } = stage();
  for (let i = 0; i < 20; i += 1) events.emit('kill', { kind: 'reply_all', x: i, z: 0, overkill: true });
  assert.ok(impacts.getInfo().active <= impacts.getInfo().capacity);
  run(3);
  assert.equal(impacts.getInfo().active, 0);
});
