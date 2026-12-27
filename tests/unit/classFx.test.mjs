import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../src/core/events.js';
import { RNG } from '../../src/core/rng.js';
import { CLASSES, SKILLS } from '../../src/game/content/index.js';
import { classColor } from '../../src/render/classColors.js';
import { CLASS_FX, ClassFx, Signatures } from '../../src/render/classFx.js';
import { Recipes } from '../../src/render/fxFamilies.js';
import { CELL, GLYPHS, drawGlyphs } from '../../src/render/glyphs.js';
import { ours } from '../../src/render/sides.js';
import { SHAPES, SpriteBatch } from '../../src/render/spriteBatch.js';

const withSkills = Object.keys(CLASSES).filter((cls) => Object.values(SKILLS).some((skill) => skill.cls === cls && skill.live));

function stage(cls = 'notary') {
  const scene = new THREE.Scene();
  const [air, floor] = [640, 96].map((max) => new SpriteBatch({ scene, max }));
  const recipes = new Recipes({ air, floor, rng: new RNG('pictures') });
  const events = new EventBus();
  const game = { contestants: [{ id: 'one', sheet: { cls }, body: { x: 0, z: 0, facing: 0.5 } }] };
  const fields = { zones: [] };
  const fx = new ClassFx({ game, events, fields, recipes });
  const tick = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) { fx.update(1 / 60); air.update(1 / 60); floor.update(1 / 60); } };
  return { air, floor, recipes, events, game, fields, fx, tick };
}
const skillOf = (cls) => Object.values(SKILLS).find((skill) => skill.cls === cls && skill.live).id;
const HIT = { sourceId: 'one', targetId: 'm1', comboStep: null, dot: false, x: 2, z: 0, dirX: 1, dirZ: 0 };

test('every class with skills signs them, with motions and pictures there are', () => {
  assert.deepEqual(Object.keys(CLASS_FX).sort(), [...withSkills].sort());
  for (const [cls, look] of Object.entries(CLASS_FX)) {
    for (const motion of [look.casts, look.strikes]) assert.equal(typeof Signatures.prototype[motion], 'function', `${cls}: ${motion}`);
    for (const name of [...look.glyphs, look.lands, look.word].filter(Boolean)) {
      assert.ok(name in GLYPHS || name === 'bolt', `${cls}: ${name}`);
    }
  }
});

test('no two classes have the same picture and motions, and no color of theirs is a warning', () => {
  const looks = Object.values(CLASS_FX).map(({ glyphs, casts, strikes }) => `${glyphs[0]} ${casts} ${strikes}`);
  assert.equal(new Set(looks).size, looks.length);
  for (const cls of withSkills) {
    assert.equal(ours(classColor(cls)), classColor(cls), cls);
    const { second } = CLASS_FX[cls];
    if (second) assert.equal(ours(second), second, `${cls}'s second`);
  }
  // Those that were once all one amber.
  const amber = ['stunt_double', 'pyrotechnician', 'notary', 'auctioneer'].map(classColor);
  assert.equal(new Set(amber).size, 4);
  assert.equal(classColor(null), null);
});

test('a cast and a hit of every class draw something, and it is over in good time', () => {
  for (const cls of withSkills) {
    const { air, floor, events, tick } = stage(cls);
    events.emit('skillCast', { id: 'one', skillId: skillOf(cls), x: 0, z: 0 });
    assert.ok(air.count > 0, `${cls} casts`);
    tick(2);
    assert.equal(air.count + floor.count, 0, `${cls}'s cast ends`);
    events.emit('hit', HIT);
    assert.ok(air.count > 0, `${cls} hits`);
    assert.ok(air.count < 45, `${cls} hits with ${air.count}`);
    tick(2);
    assert.equal(air.count + floor.count, 0, `${cls}'s hit ends`);
  }
});

test('only a blow of a skill is signed, once for each monster in a while', () => {
  const { air, events, fx, tick } = stage();
  events.emit('hit', HIT);
  assert.equal(air.count, 0, 'nothing was cast');
  events.emit('skillCast', { id: 'one', skillId: skillOf('notary'), x: 0, z: 0 });
  const cast = fx.count;
  for (const plain of [{ comboStep: 1 }, { dot: true }, { proc: 'thorns' }, { sourceId: 'm9' }]) events.emit('hit', { ...HIT, ...plain });
  assert.equal(fx.count, cast);
  events.emit('hit', HIT);
  events.emit('hit', HIT);
  assert.equal(fx.count, cast + 1);
  for (let i = 0; i < 20; i += 1) events.emit('hit', { ...HIT, targetId: `x${i}` });
  assert.equal(fx.count, cast + 4, 'a room hit at once is not covered in them');
  tick(0.5);
  events.emit('hit', HIT);
  assert.equal(fx.count, cast + 5);
});

test('what lies on the floor shows its class, and is wiped off with it', () => {
  const { floor, fields, events, tick } = stage('notary');
  fields.zones.push({ id: 'z1' });
  events.emit('zoneSpawned', { id: 'z1', skillId: 'binding_circle', x: 1, z: 1, radius: 4.2, delay: 0, duration: 6 });
  tick(3);
  assert.equal(floor.live[0].shape, SHAPES.floorGlyph);
  assert.equal(floor.live[0].glyph, GLYPHS.seal);
  fields.zones.length = 0;
  tick(0.4);
  assert.equal(floor.count, 0);
});

test('a skill of no class, and a monster\'s, are not signed', () => {
  const { air, floor, events } = stage(null);
  events.emit('zoneSpawned', { id: 'z', skillId: 'no_such_thing', x: 0, z: 0, radius: 2, delay: 1, duration: 0 });
  events.emit('skillCast', { id: 'one', skillId: Object.values(SKILLS).find((skill) => !skill.cls && skill.live).id, x: 0, z: 0 });
  assert.equal(air.count + floor.count, 0);
});

test('every picture is in its own cell of the texture, whole', () => {
  const { data, width, height } = drawGlyphs();
  assert.equal(data.length, width * height);
  for (const [name, index] of Object.entries(GLYPHS)) {
    const columns = width / CELL;
    const [x, y] = [(index % columns) * CELL, Math.floor(index / columns) * CELL];
    let dots = 0;
    for (let j = 0; j < CELL; j += 1) for (let i = 0; i < CELL; i += 1) dots += data[(y + j) * width + x + i] > 0 ? 1 : 0;
    assert.ok(dots > 60, `${name} has ${dots}`);
  }
});
