import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BOSS_SOUNDS } from '../../src/audio/bossSounds.js';
import { EventBus } from '../../src/core/events.js';
import { RNG } from '../../src/core/rng.js';
import { BURST_AT, BossShow, ENTRANCE_SECONDS } from '../../src/render/bossShow.js';
import { Recipes } from '../../src/render/fxFamilies.js';
import { GLYPHS } from '../../src/render/glyphs.js';
import { SHAPES, SpriteBatch } from '../../src/render/spriteBatch.js';

function stage() {
  const scene = new THREE.Scene();
  const [air, floor] = [640, 96].map((max) => new SpriteBatch({ scene, max }));
  const events = new EventBus();
  const boss = { id: 'b1', kind: 'regional_manager', boss: true, bossName: 'The Regional Manager', roomId: 'office', alive: true, enraged: false, x: 1, z: 2 };
  const enemies = new Map([['m1', { id: 'm1', kind: 'intern', roomId: 'office', alive: true, x: 0, z: 0 }], [boss.id, boss]]);
  const told = [];
  const show = new BossShow({ events, recipes: new Recipes({ air, floor, rng: new RNG('pictures') }), enemies: () => enemies, moment: (kind, { name }) => told.push([kind, name]) });
  const tick = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) { show.update(1 / 60); air.update(1 / 60); floor.update(1 / 60); } };
  return { air, floor, events, boss, enemies, told, show, tick };
}

test('a boss is lit as its room goes live, the light stays on it, and goes out in time', () => {
  const { floor, events, boss, told, tick } = stage();
  events.emit('roomLive', { roomId: 'elsewhere' });
  assert.equal(floor.count, 0);
  const before = structuredClone(boss);
  events.emit('roomLive', { roomId: 'office' });
  assert.deepEqual(told, [['enters', 'The Regional Manager']]);
  assert.deepEqual(boss, before, 'the show changes nothing of the game');
  boss.x = 4;
  tick(1);
  assert.equal(floor.live.filter(({ owner, x }) => owner === 'b1' && x > 3).length, 2);
  tick(ENTRANCE_SECONDS);
  assert.equal(floor.count, 0);
});

test('a phase is seen when it comes and for as long as it lasts', () => {
  const { air, events, boss, told, tick } = stage();
  tick(1);
  assert.equal(air.count, 0);
  boss.enraged = true;
  events.emit('bossPhase', { enemyId: 'b1', kind: boss.kind, name: 'The Regional Manager', phase: 2, x: 1, z: 2 });
  assert.equal(told[0][0], 'phase');
  assert.ok(air.count > 20);
  tick(6);
  assert.ok(air.count > 0, 'it still smokes');
  boss.alive = false;
  tick(2);
  assert.equal(air.count, 0);
});

test('a defeat bursts when the boss is down, the crowd throws things, and then it is over', () => {
  const { air, floor, events, boss, told, tick } = stage();
  events.emit('kill', { targetId: 'm1' });
  assert.equal(air.count + floor.count, 0, 'not for an intern');
  boss.alive = false;
  events.emit('kill', { targetId: 'b1' });
  assert.deepEqual(told, [['defeated', 'The Regional Manager']]);
  tick(BURST_AT + 0.3);
  assert.ok(air.live.filter(({ age }) => age > 0).length > 40);
  tick(1.5);
  assert.ok(air.count > 10, 'flowers');
  assert.ok(air.count < 300);
  tick(6);
  assert.equal(air.count + floor.count, 0);
});

test('it comes apart into what it is made of, once, and not before it is down', () => {
  const { air, events, boss, tick } = stage();
  boss.alive = false;
  events.emit('kill', { targetId: 'b1', kind: boss.kind, x: 1, z: 2 });
  const buttons = () => air.live.filter(({ shape, glyph }) => shape === SHAPES.glyph && glyph === GLYPHS.button).length;
  tick(BURST_AT - 0.1);
  assert.equal(buttons(), 0);
  tick(0.2);
  const thrown = buttons();
  assert.ok(thrown > 0);
  tick(0.3);
  assert.equal(buttons(), thrown);
});

test('two bosses may fall together, and a new floor clears it all', () => {
  const { events, enemies, show, tick } = stage();
  enemies.set('b2', { ...enemies.get('b1'), id: 'b2', x: 5, alive: false });
  events.emit('kill', { targetId: 'b1' });
  events.emit('kill', { targetId: 'b2' });
  tick(0.5);
  assert.equal(show.cheering.length, 2);
  events.emit('floorChanged', {});
  assert.equal(show.cheering.length, 0);
});

test('each moment has its sound, and none of them is loud enough to drown a warning', () => {
  for (const [kind, sound] of Object.entries(BOSS_SOUNDS)) {
    const layers = sound();
    assert.ok(layers.length > 0, kind);
    for (const { gain, duration, freq, delay = 0 } of layers) {
      assert.ok(gain > 0 && gain <= 0.56 && duration > 0 && freq > 20 && delay < 4, kind);
    }
  }
});
