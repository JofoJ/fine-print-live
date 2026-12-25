// The water of Undertow, as far as it can be drawn without a browser. The rules of the tide have
// tests of their own: here `waterOf` is a stand-in for theirs.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../../src/core/events.js';
import { comfort } from '../../src/render/comfort.js';
import { FLOOR_MARK_ORDER, TideView } from '../../src/render/tideView.js';

const PHASES = { low: 24, rising: 4, high: 18, falling: 2 };
const waterOf = ({ phase, clock }) => ({ low: 0, rising: 1 - clock / 4, high: 1, falling: clock / 2 })[phase];
const causeway = { id: 'market_to_belfry', roomId: null, x: 20, z: 6, width: 3, depth: 10, flow: { x: 0, z: -11 } };
const pool = { id: 'sea_door', roomId: 1, x: 6, z: 6, width: 6, depth: 4, flow: null, spring: { x: 6, z: 6, width: 10, depth: 9 } };
const dungeon = {
  tidal: [causeway, pool],
  rooms: [{ id: 0, style: 'market', x: 14, z: 0, width: 4, depth: 6 }, { id: 1, style: 'seaDoor', x: 0, z: 0, width: 12, depth: 12 }, { id: 2, style: 'cistern', x: 0, z: 14, width: 8, depth: 8 }],
};
const viewOf = (more = {}) => {
  const scene = new THREE.Scene();
  return { scene, view: new TideView({ scene, dungeon, waterOf, isHidden: () => false, ...more }) };
};
const none = new Map();
/** How wide and deep each sheet of a mesh lies, and where. */
function laid(mesh) {
  const [at, matrix] = [new THREE.Vector3(), new THREE.Matrix4()];
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    at.setFromMatrixPosition(matrix);
    const { elements } = matrix;
    return { x: at.x, y: Number(at.y.toFixed(3)), z: at.z, width: elements[0], depth: elements[10] };
  });
}

test('all the low ground is one draw, and the light from above another', () => {
  const { view, scene } = viewOf();
  view.sync({ phase: 'low', clock: 20 }, none, 1);
  assert.deepEqual(view.group.children.map(({ name, count }) => [name, count]), [['Water', 2], ['Caustics', 2]], 'none in the cistern');
  assert.deepEqual(laid(view.water).map(({ x, z, width, depth }) => [x, z, width, depth]), [[20, 6, 3, 10], [6, 6, 6, 4]]);
  assert.deepEqual([...view.ground.array], [1.5, 5, 0, -11, 3, 2, 0, 0], 'the causeway runs, and the pool does not');
  assert.equal(scene.getObjectByProperty('isLight', true), undefined);
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('it lies over the floor and under every warning', () => {
  const { view } = viewOf();
  view.sync({ phase: 'high', clock: 9 }, none, 1);
  for (const mesh of view.group.children) {
    assert.ok(mesh.renderOrder <= FLOOR_MARK_ORDER && mesh.material.depthWrite === false && mesh.material.transparent, mesh.name);
    for (const { y } of laid(mesh)) assert.ok(y > 0.008 && y < 0.045, `${mesh.name} at ${y}`);
  }
  view.dispose();
});

test('the rim lights the moment the tide turns, and the water comes in after it', () => {
  const { view } = viewOf();
  const at = (phase, clock, seconds = 0) => { view.sync({ phase, clock }, none, seconds); return view.getInfo(); };
  const low = at('low', 0.1);
  const turned = at('rising', PHASES.rising);
  assert.deepEqual([low.level, turned.level], [0, 0]);
  assert.ok(turned.rim > low.rim * 3, `${turned.rim} after ${low.rim}`);
  const levels = [3, 2, 1, 0].map((clock) => at('rising', clock).level);
  assert.deepEqual(levels, [0.25, 0.5, 0.75, 1]);
  assert.equal(at('high', 10).level, 1);
  view.dispose();
});

test('with fewer flashes the rim still says so, and hardly beats', (t) => {
  t.after(() => { comfort.flash = 1; });
  const { view } = viewOf();
  const rims = () => Array.from({ length: 60 }, (_, i) => { view.sync({ phase: 'rising', clock: 2 }, none, i / 60); return view.getInfo().rim; });
  const beat = (all) => Math.max(...all) - Math.min(...all);
  const full = rims();
  const bright = view.light.material.uniforms.uBright.value;
  comfort.flash = 0.4;
  const fewer = rims();
  assert.ok(beat(full) > 0.3 && beat(fewer) < 0.1, `${beat(full)} and ${beat(fewer)}`);
  view.sync({ phase: 'low', clock: 9 }, none, 0);
  assert.ok(Math.min(...full, ...fewer) > view.getInfo().rim * 2, 'and it is never as dark as at low water');
  assert.ok(view.light.material.uniforms.uBright.value < bright);
  view.dispose();
});

test('a room nobody has seen has no water in it until it is', () => {
  let isSeen = false;
  const { view } = viewOf({ isHidden: ({ x }) => !isSeen && x < 13 });
  view.sync({ phase: 'high', clock: 9 }, none, 1);
  assert.deepEqual(laid(view.water).map(({ width }) => width), [3, 0]);
  assert.deepEqual(laid(view.light).map(({ width }) => width), [4, 0]);
  const drawn = view.water.instanceMatrix.version;
  view.sync({ phase: 'high', clock: 8 }, none, 1.1);
  assert.equal(view.water.instanceMatrix.version, drawn, 'nothing is sent again that has not changed');
  isSeen = true;
  view.sync({ phase: 'high', clock: 7 }, none, 1.2);
  assert.deepEqual(laid(view.water).map(({ width }) => width), [3, 6]);
  view.dispose();
});

test('the pool of a boss is as wide as the rules say it is', () => {
  const boss = { enraged: false };
  const groundOf = (area, monsters) => ([...monsters].some(({ enraged }) => enraged) ? area.spring : area);
  const { view } = viewOf({ groundOf });
  const monsters = new Map([['b', boss]]);
  view.sync({ phase: 'high', clock: 9 }, monsters, 1);
  assert.equal(laid(view.water)[1].width, 6);
  boss.enraged = true;
  view.sync({ phase: 'high', clock: 8 }, monsters, 2);
  assert.deepEqual([laid(view.water)[1].width, laid(view.water)[1].depth, view.ground.array[4]], [10, 9, 5]);
  view.dispose();
});

test('she goes out and comes back with a splash, unless nobody can see it', () => {
  const events = new EventBus();
  const made = [];
  const note = (name) => (...args) => made.push([name, args]);
  const recipes = { floor: { add: note('ring') }, pool: note('pool'), drops: note('drops'), puffs: note('puffs') };
  let hidden = false;
  const { view } = viewOf({ events, recipes, isHidden: () => hidden });
  events.emit('bossEbbed', { enemyId: 'b', kind: 'the_high_tide', x: 6, z: 6 });
  const went = made.length;
  assert.ok(went > 3);
  events.emit('bossReturned', { enemyId: 'b', kind: 'the_high_tide', x: 6, z: 6 });
  const drops = made.filter(([name]) => name === 'drops').map(([, args]) => args[3]);
  assert.ok(drops[1] > drops[0], 'more of one as she comes back');
  hidden = true;
  events.emit('bossEbbed', { enemyId: 'b', kind: 'the_high_tide', x: 6, z: 6 });
  view.dispose();
  hidden = false;
  events.emit('bossEbbed', { enemyId: 'b', kind: 'the_high_tide', x: 6, z: 6 });
  assert.equal(made.length, went * 2);
});

test('a floor with no tide has none of it', () => {
  const scene = new THREE.Scene();
  const view = new TideView({ scene, dungeon: { rooms: dungeon.rooms }, waterOf, isHidden: () => false, events: new EventBus() });
  view.sync(null, none, 1);
  assert.equal(view.group.children.length, 0);
  assert.throws(() => new TideView({ scene, dungeon, waterOf }), /TideView/);
  view.dispose();
});
