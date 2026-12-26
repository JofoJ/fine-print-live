// All that is seen of Low Orbit, by the names its map and its monsters use, as undertowSights asks
// it of Undertow. What the switch does to a room is in gravityView.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RNG } from '../../src/core/rng.js';
import { FloorLife } from '../../src/render/floorLife.js';
import { styleOf, lookOf } from '../../src/render/floorLooks.js';
import { buildPerson } from '../../src/render/floorPeople.js';
import { THINGS } from '../../src/render/findView.js';
import { FURNITURE, furnish } from '../../src/render/furniture.js';
import { fixturesOf } from '../../src/render/fixtures.js';
import { MADE_OF } from '../../src/render/madeOf.js';
import { BASIC_DEFINITIONS, MESH_DEFINITIONS } from '../../src/render/materials.js';
import { FIGURE_NAMES, buildFigure } from '../../src/render/monsterFigures.js';
import { drawOrbitSurfaces } from '../../src/render/orbitTextures.js';
import { tracesOf } from '../../src/render/traces.js';
import { buildLowOrbit } from '../../src/world/floors/lowOrbit.js';

const LIT = ['stripLamp', 'growRack', 'flightConsole', 'boardScreen', 'porthole'];
const MONSTERS = ['unoccupied_suit', 'the_vacuum', 'slack_tether', 'the_ballast', 'freeze_dried_dinner', 'lapsed_satellite', 'night_shift', 'life_support', 'mission_control'];
const PEOPLE = ['f11_attendant', 'f11_relief', 'f11_ground', 'f11_gardener', 'f11_sleeper'];

const map = buildLowOrbit({ seed: 'sights' });
const look = lookOf({ look: 'orbit' });
const STYLES = [...new Set(map.rooms.map(({ style }) => style))];
const PROPS = new Map([...map.halls.props, ...[...map.plans.values()].flatMap(({ props }) => props)].map((prop) => [prop.type, prop]));

function boundsOf(parts) {
  const all = new THREE.Box3();
  for (const part of parts.flat().filter(Boolean)) {
    part.computeBoundingBox();
    all.union(part.boundingBox);
  }
  return all;
}

test('its furniture is drawn on the tiles it covers', () => {
  assert.ok(PROPS.size >= 17, `${PROPS.size} kinds`);
  for (const [type, { width = 1, depth = 1 }] of PROPS) {
    assert.ok(FURNITURE.includes(type), type);
    const { solid, glow } = furnish([{ type, width, depth, x: 0, z: 0, runs: 'x' }]);
    const { min, max } = boundsOf([solid, glow]);
    const [halfX, halfZ] = [width / 2 + 0.35, depth / 2 + 0.35];
    assert.ok(min.x >= -halfX && max.x <= halfX && min.z >= -halfZ && max.z <= halfZ, `${type} is too big`);
    assert.ok(min.y >= -0.1 && max.y < 3.4, `${type} height`);
    if (LIT.includes(type)) assert.ok(glow, `${type} is lit`);
  }
});

test('its telescope is its own, and those on the Lido and in Departures are as they were', () => {
  const count = (width) => furnish([{ type: 'telescope', width, depth: width, x: 0, z: 0 }]).solid.getAttribute('position').count;
  assert.notEqual(count(2), count(1));
});

test('its monsters have models of their own, and a line of what they come apart into', () => {
  for (const id of MONSTERS) {
    assert.ok(FIGURE_NAMES.includes(id), id);
    const { min, max } = boundsOf([buildFigure(id).solid]);
    assert.ok(min.y > -0.1 && max.y < 3 && max.x - min.x < 2.2 && max.z - min.z < 2.2, id);
    assert.ok(MADE_OF[id], id);
  }
});

test('its people have figures of their own', () => {
  const sizes = PEOPLE.map((id) => {
    const { solid, arm } = buildPerson(id);
    const { min, max } = boundsOf([solid]);
    assert.ok(arm && min.y > -0.05 && max.y > 0.9 && max.y < 2.2, id);
    return solid.getAttribute('position').count;
  });
  assert.equal(new Set(sizes).size, PEOPLE.length);
  const tomato = boundsOf([THINGS.first_tomato().solid]);
  assert.ok(tomato.min.y > -0.05 && tomato.max.y < 0.6, 'what the Gardener asks for');
});

test('its rooms, doors and stairs are drawn', () => {
  assert.notEqual(look, lookOf({ look: 'none' }));
  for (const style of STYLES) {
    assert.ok(look.styles[style], style);
    const { wall, upper, cap, floor } = styleOf(look, { style });
    for (const name of [wall, upper, cap, floor]) assert.ok(MESH_DEFINITIONS[name] ?? BASIC_DEFINITIONS[name], `${style}: ${name}`);
  }
  for (const name of [look.around.material, look.skirt, look.glow, ...look.rubble]) assert.ok(MESH_DEFINITIONS[name] ?? BASIC_DEFINITIONS[name], name);
  const { door, crate, lid, stairs } = fixturesOf('orbit');
  const leaf = boundsOf(Object.values(door(2)));
  assert.ok(leaf.min.x >= -0.1 && leaf.max.x <= 2 && leaf.max.y <= 2.2 && leaf.max.z <= 0.2);
  const box = boundsOf([...Object.values(crate()), ...Object.values(lid())]);
  assert.ok(box.max.x <= 0.5 && box.max.y < 1);
  const steps = boundsOf(Object.values(stairs()));
  assert.ok(steps.max.x <= 1.3 && steps.max.z <= 1.3);
});

const linear = ([r, g, b]) => { const { r: R, g: G, b: B } = new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); return 0.21 * R + 0.72 * G + 0.07 * B; };
const tintOf = (name) => { const { r, g, b } = new THREE.Color(MESH_DEFINITIONS[name].color ?? 0xffffff); return 0.21 * r + 0.72 * g + 0.07 * b; };

/** What the paint of each floor sends back of the light, by its texture: that of a plate, or of a tile, not of its joints. */
function plates() {
  const canvasOf = (size) => {
    const rects = [];
    const own = { fillRect(x, y, width, height) { rects.push({ width, height, color: own.fillStyle }); }, createRadialGradient: () => ({ addColorStop() {} }) };
    return [{ size, rects }, new Proxy(own, { get: (target, key) => target[key] ?? (() => {}), set: (target, key, value) => { target[key] = value; return true; } })];
  };
  const none = () => {};
  return drawOrbitSurfaces({ canvasOf, css: (color, alpha = 1) => ({ color, alpha }), shade: (color, by) => color.map((part) => part + by), speckle: none, lit: none, twice: none, RNG });
}
const deck = plates().cabinFloor().rects.filter(({ width }) => width === 64).slice(0, 48).filter(({ height }) => height === 64).map(({ color }) => linear(color.color));
/** The darker of the two shades each borrowed floor is laid in, from floorTextures.js and its neighbours. */
const LAID = { cabinFloor: Math.min(...deck), platedFloor: linear([92, 104, 118]), launderTile: linear([86, 142, 158]), capsuleFloor: linear([124, 138, 158]), greenCarpet: linear([92, 118, 92]) };
const LIGHTEST = { ...LAID, cabinFloor: Math.max(...deck), launderTile: linear([178, 200, 206]), capsuleFloor: linear([136, 150, 168]) };

test('an edge is not taken for a step: the tops of its walls are less than half as bright as any floor beside them', () => {
  assert.equal(deck.length, 16);
  for (const style of [...STYLES, null]) {
    const { cap, floor } = styleOf(look, style && { style });
    const bright = tintOf(floor) * LAID[MESH_DEFINITIONS[floor].mapKey];
    assert.ok(tintOf(cap) * 2 < bright, `${style}: ${cap} ${tintOf(cap).toFixed(3)} by ${floor} ${bright.toFixed(3)}`);
  }
});

test('its floors are cream and not white, and calm: a warning is the brightest thing on them', () => {
  for (const style of [...STYLES, null]) {
    const { floor } = styleOf(look, style && { style });
    const bright = tintOf(floor) * LIGHTEST[MESH_DEFINITIONS[floor].mapKey];
    assert.ok(bright < 0.34, `${style}: ${floor} ${bright.toFixed(3)}`);
  }
  assert.ok(Math.max(...deck) < Math.min(...deck) * 1.35, 'one plate of the deck is much like the next');
});

test('each of its rooms is left in a mess, and wins its lights back, in this look and not in another', () => {
  for (const room of map.rooms) {
    const traces = tracesOf(room, map.plans.get(room.id), 'sights', 'orbit');
    if (room.kind === 'safe') { assert.equal(traces, null); continue; }
    assert.ok(traces.after.solid.length + traces.after.glow.length > 0 && traces.lights.length > 0 && traces.before.solid.length > 0, room.name);
  }
  const galley = map.rooms.find(({ style }) => style === 'galley');
  const [ours, theirs] = ['orbit', 'lido'].map((name) => tracesOf(galley, map.plans.get(galley.id), 'sights', name));
  assert.notDeepEqual(ours.lights, theirs.lights);
});

test('its helpers turn to whoever comes by, and a sock that is seen keeps still', () => {
  const scene = new THREE.Scene();
  const life = new FloorLife({ scene, dungeon: map, onDeck: () => false });
  const [helpers, socks] = ['Helpers', 'Socks'].map((name) => scene.getObjectByName(name));
  assert.ok(helpers.count > 5 && socks.count > 8);
  const matrix = new THREE.Matrix4();
  const of = (mesh, i) => { mesh.getMatrixAt(i, matrix); return matrix.elements.slice(); };
  const now = (bodies) => ({ rooms: map.rooms, shortcuts: [], doors: [], bodies });
  life.sync(now([]), 0, 1 / 60);
  const [hx, hy, hz] = of(helpers, 0).slice(12);
  assert.ok(hy > 1.5, 'out of the way of a fight');
  for (let i = 0; i < 90; i += 1) life.sync(now([{ x: hx + 2, z: hz }]), i / 60, 1 / 60);
  assert.ok(of(helpers, 0)[8] > 0.8, 'it faces +x');
  const [sx, , sz] = of(socks, 0).slice(12);
  const by = [{ x: sx + 0.5, z: sz }];
  life.sync(now(by), 2, 1 / 60);
  const still = of(socks, 0);
  for (let i = 0; i < 90; i += 1) life.sync(now(by), 2 + i / 60, 1 / 60);
  assert.deepEqual(of(socks, 0), still);
  for (let i = 0; i < 90; i += 1) life.sync(now([]), 4 + i / 60, 1 / 60);
  assert.notDeepEqual(of(socks, 0), still);
  life.dispose();
  assert.equal(scene.children.length, 0);
});
