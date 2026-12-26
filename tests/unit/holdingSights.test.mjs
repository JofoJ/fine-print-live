// All that is seen of Holding Over, for a state of its greens that is made up here.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildingParts } from '../../src/render/countryBuildings.js';
import { fixturesOf } from '../../src/render/fixtures.js';
import { FloorLife } from '../../src/render/floorLife.js';
import { lightAt } from '../../src/render/floorLooks.js';
import { FURNITURE, furnish } from '../../src/render/furniture.js';
import { MAKESHIFT_STYLES } from '../../src/render/holdingCountry.js';
import { MACHINE_PROPS } from '../../src/render/holdingMachines.js';
import { hourOf, isNamed, roundOf } from '../../src/render/holdingState.js';
import { HoldingView } from '../../src/render/holdingView.js';
import { mapOf } from '../../src/render/hud/floorMap.js';
import { noticeCard } from '../../src/shell/noticeCard.js';
import { HOLDING_FURNITURE } from '../../src/world/floors/holdingOver.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { HOLDING_THEME } from '../../src/world/themes.js';

const dungeon = FLOORS[12].build({ seed: 'sights' });
const idOf = (name) => dungeon.rooms.find((room) => room.name === name).id;
const GREENS = [['The Lower Green', 'lower_town', 'weather'], ['Keepside Green', 'keepside', 'spot'], ['Makeshift Green', 'makeshift', 'crane']];
/** `new new new`, or such; two hands at each. */
const holdingOf = (states, notice = null) => ({
  greens: GREENS.map(([name, town, machine], i) => ({ roomId: idOf(name), town, machine, state: states.split(' ')[i], hands: 2 - i })),
  notice: notice && { greens: notice.map(idOf), left: 40 }, served: 1,
});
const [LOWER, KEEPSIDE] = GREENS.map(([name]) => name);
const STATIONS = [{ x: 160, z: 31, facing: 0 }, { x: 80, z: 34, facing: 0 }];

function boundsOf(parts) {
  const all = new THREE.Box3();
  for (const part of parts.flat().filter(Boolean)) {
    part.computeBoundingBox();
    all.union(part.boundingBox);
  }
  return all;
}

function viewOf(holding, more = {}) {
  const listeners = new Map();
  const events = { on: (type, fn) => { listeners.set(type, fn); return () => listeners.delete(type); } };
  const scene = new THREE.Scene();
  const view = new HoldingView({ scene, dungeon, holding, stations: STATIONS, materials: { getBasic: () => new THREE.MeshBasicMaterial() }, isHidden: () => false, events, ...more });
  let time = 0;
  /** Let this state stand for a while. */
  const stand = (state, seconds = 4) => { for (let i = 0; i < seconds * 30; i += 1) view.sync(state, { bodies: [{ x: 150, z: 50, alive: true }] }, time += 1 / 30, 1 / 30); return view.getInfo(); };
  return { view, scene, stand, listeners };
}

test('its furniture is drawn on the tiles it covers, and blocks no more than that', () => {
  for (const { type, width = 1, depth = 1, solid: blocks } of Object.values(HOLDING_FURNITURE)) {
    assert.ok(FURNITURE.includes(type), type);
    const { solid, glow } = furnish([{ type, width, depth, x: 0, z: 0, runs: 'x' }]);
    const { min, max } = boundsOf([solid, glow]);
    const [halfX, halfZ] = [width / 2 + 0.35, depth / 2 + 0.35];
    assert.ok(min.x >= -halfX && max.x <= halfX && min.z >= -halfZ && max.z <= halfZ, `${type} is too big: ${JSON.stringify([min, max])}`);
    assert.ok(min.y >= -0.1 && max.y < 3.4, `${type} height ${max.y}`);
    assert.ok((blocks.radius ?? blocks.halfX) <= width / 2 && (blocks.radius ?? blocks.halfZ) <= depth / 2, `${type} blocks its own tiles`);
  }
  for (const type of Object.values(MACHINE_PROPS)) assert.ok(FURNITURE.includes(type), type);
});

test('Makeshift stands on its own ground, and what is left on the Gate has a door and a way down', () => {
  for (const style of Object.keys(MAKESHIFT_STYLES)) {
    const { solid } = buildingParts({ id: style, style, x: 0, z: 0, width: 6, depth: 5, height: 2.6 }, 1);
    const { min, max } = boundsOf([solid]);
    assert.ok(min.x > -4 && max.x < 4 && min.z > -3.5 && max.z < 3.9, `${style}: ${JSON.stringify([min, max])}`);
  }
  const { door, stairs } = fixturesOf('holding');
  const [leaf, way] = [door(2), stairs()].map(({ solid, glow }) => boundsOf([solid, glow]));
  assert.ok(leaf.max.x - leaf.min.x <= 2.05 && leaf.max.y < 2.3 && leaf.max.z - leaf.min.z < 0.3, JSON.stringify(leaf));
  assert.ok(Math.max(way.max.x, -way.min.x, way.max.z, -way.min.z) <= 1.3 && way.max.y < 2.6, JSON.stringify(way));
});

test('it gets later as greens are won, and a loss does not bring the afternoon back', () => {
  assert.deepEqual(['new new new', 'held new new', 'lost held new', 'lost lost held'].map((states) => hourOf(holdingOf(states))), [0, 1 / 3, 2 / 3, 1]);
  assert.equal(hourOf(null), 0);
  const [day, dusk] = [0, 1].map((hour) => lightAt(HOLDING_THEME, hour));
  assert.ok(day.power > dusk.power && day.key !== dusk.key && day.tint !== dusk.tint);
  // A floor that has no evening has the light it always had.
  assert.deepEqual(lightAt({ look: 'office', ambientTint: 5, ambientScale: 1 }, 1), lightAt({ look: 'office', ambientTint: 5, ambientScale: 1 }, 0));
});

test('held, lost and yet to be won differ in shape: lamps up, a ribbon round, or neither', () => {
  const { view, stand } = viewOf(holdingOf('new new new'));
  const shapes = () => view.greens.map(({ hoisted, ribbon }) => [hoisted.visible, ribbon.visible]);
  assert.deepEqual(stand(holdingOf('new new new'), 0.2).greens.map(({ lit, lost }) => [lit, lost]), [[0, 0], [0, 0], [0, 0]]);
  assert.deepEqual(shapes(), [[false, false], [false, false], [false, false]]);
  const info = stand(holdingOf('held lost new'));
  assert.deepEqual(info.greens.map(({ lit, lost }) => [lit, lost]), [[1, 0], [0, 1], [0, 0]]);
  assert.deepEqual(shapes(), [[true, false], [false, true], [false, false]]);
  assert.equal(info.shut, 1, 'the stations of the lost town are done up, and no others');
  assert.deepEqual(info.greens.map(({ machine }) => machine), ['weather', 'spot', 'crane']);
  assert.equal(stand(holdingOf('held held new')).shut, 0);
  assert.deepEqual(shapes()[1], [true, false], 'taken back');
  view.dispose();
});

test('a floor that is come back to is drawn as it stands, at once', () => {
  const { view } = viewOf(holdingOf('held lost new'));
  assert.deepEqual(view.greens.map(({ lit, lost }) => [lit, lost]), [[1, 0], [0, 1], [0, 0]]);
  assert.equal(view.hour, 2 / 3);
  view.dispose();
});

test('a notice is up over the greens that it names; a green nobody has seen shows nothing', () => {
  const { view, stand } = viewOf(holdingOf('held held new'), { isHidden: ({ x, z }) => dungeon.floorMap.get(`${Math.floor(x)},${Math.floor(z)}`)?.id === idOf('Makeshift Green') });
  const named = holdingOf('held held new', [LOWER, KEEPSIDE]);
  stand(named, 0.1);
  assert.deepEqual(view.notices.map(({ visible }) => visible), [true, true, false]);
  assert.deepEqual(view.greens.map(({ group }) => group.visible), [true, true, false]);
  assert.ok(isNamed(named, idOf(LOWER)) && !isNamed(named, idOf('Makeshift Green')));
  stand(holdingOf('held held new'), 0.1);
  assert.ok(view.notices.every(({ visible }) => !visible));
  view.dispose();
});

test('it is few meshes, throws no light of its own, changes no state and leaves nothing behind', () => {
  const state = holdingOf('held lost new', [LOWER, KEEPSIDE]);
  const before = JSON.stringify(state);
  const { view, scene, stand, listeners } = viewOf(state);
  stand(state);
  assert.equal(JSON.stringify(state), before);
  let [meshes, lights] = [0, 0];
  scene.traverse((each) => { meshes += Number(Boolean(each.isMesh || each.isPoints)); lights += Number(Boolean(each.isLight)); });
  assert.ok(meshes < 75, `${meshes} meshes on the whole map`);
  assert.equal(lights, 0);
  assert.deepEqual([...listeners.keys()], ['machineStarted']);
  view.dispose();
  assert.deepEqual([scene.children.length, listeners.size], [0, 0]);
  // Every other floor.
  const none = viewOf(null);
  assert.deepEqual(none.stand(null, 0.1).greens, []);
  none.view.dispose();
});

test('the lamps of a green stand round it, and off the ground anybody fights on', () => {
  for (const [name] of GREENS) {
    const room = dungeon.rooms[idOf(name)];
    const { poles, spans } = roundOf(dungeon, room.id);
    assert.ok(poles.length >= 6 && spans.length >= 4, `${name}: ${poles.length}`); // Makeshift has the drop on two sides.
    for (const { x, z } of poles) assert.ok(x <= room.x + 0.8 || x >= room.x + room.width - 0.8 || z <= room.z + 0.8 || z >= room.z + room.depth - 0.8, `${name}: ${x}, ${z}`);
  }
});

test('its hens and sheep step aside, and never go into a room that could be fought in', () => {
  const group = new THREE.Group();
  const life = new FloorLife({ scene: group, dungeon });
  const flocks = life.kinds;
  const at = (one) => dungeon.floorMap.get(`${Math.floor(one.x)},${Math.floor(one.z)}`);
  const rooms = dungeon.rooms.map(({ id }) => ({ id, state: 'cleared' }));
  for (let i = 0; i < 600; i += 1) life.sync({ bodies: [{ x: 160, z: 34, alive: true }], rooms }, i / 30, 1 / 30);
  assert.ok(flocks.length >= 2);
  for (const { each } of flocks) {
    assert.ok(each.length > 4);
    for (const one of each) assert.ok(at(one)?.type === 'corridor' || dungeon.rooms[at(one)?.id]?.kind === 'safe', JSON.stringify([one.x, one.z]));
  }
});

test('the map says who has each green and how many hands it has, by marks and not by colour alone', () => {
  const holding = holdingOf('held lost new', [LOWER]);
  const rooms = dungeon.rooms.map(({ id, kind }) => ({ id, kind, seen: true, state: kind === 'safe' ? 'safe' : 'cleared' }));
  const map = mapOf({ dungeon, rooms, doors: [], stairs: null, hasKey: false, holding });
  const marks = GREENS.map(([name]) => { const { mark, look, green } = map.rooms.find(({ id }) => id === idOf(name)); return [mark, look, green.hands]; });
  assert.deepEqual(marks, [['notice', 'held', 2], ['bow', 'lost', 1], ['tick', 'cleared', 0]]);
  const plain = mapOf({ dungeon, rooms, doors: [], stairs: null, hasKey: false });
  assert.ok(plain.rooms.every((room) => !room.green));
});

test('the notice on the screen has both greens, their hands, and what those come to', () => {
  assert.equal(noticeCard({ holding: holdingOf('held held new'), dungeon }), null);
  const holding = holdingOf('held held new', [LOWER, KEEPSIDE]);
  const card = noticeCard({ holding, dungeon });
  assert.deepEqual(card.rows.map(({ name, hands, says }) => [name, hands, says]), [[LOWER, 2, 'Holds by itself.'], [KEEPSIDE, 1, 'One hand short.']]);
  assert.deepEqual([card.clock, card.hurry, card.foot], ['40 s', false, 'Attend one. The other needs two hands.']);
  const third = noticeCard({ holding: { ...holding, served: 3 }, dungeon });
  assert.deepEqual([...third.rows.map(({ says }) => says), third.foot], ['One hand short.', 'Two hands short.', 'Attend one. The other needs three hands.']);
  const after = noticeCard({ holding, dungeon, answered: idOf(KEEPSIDE), ends: new Map([[idOf(LOWER), 'neighbours']]) });
  assert.deepEqual(after.rows.map(({ look }) => look), ['held', 'answered']);
});

test('on the map of the floor each green has its own machine on it and lamps round it, and a lost one shuts stations of its town', () => {
  const greens = dungeon.rooms.filter(({ holds }) => holds).map(({ id, holds }) => ({ roomId: id, ...holds, state: 'lost', hands: 0 }));
  const stations = [...dungeon.plans.values()].flatMap((plan) => plan.stations);
  const view = new HoldingView({ scene: new THREE.Scene(), dungeon, holding: { greens, notice: null, served: 0 }, stations, materials: { getBasic: () => new THREE.MeshBasicMaterial() }, isHidden: () => false });
  for (let i = 0; i < 90; i += 1) view.sync({ greens, notice: null, served: 0 }, { bodies: [] }, i / 30, 1 / 30);
  const info = view.getInfo();
  assert.deepEqual(info.greens.map(({ machine }) => machine), greens.map(({ machine }) => machine));
  assert.ok(info.greens.every(({ lamps }) => lamps >= 4), JSON.stringify(info));
  assert.ok(info.shut >= 3 * 3, `${info.shut} stations shut`);
  view.dispose();
});
