// All that is seen of Undertow, by the names its map and its monsters use. floorViews and monsterFigures
// ask the same of whatever is on a floor; this asks it of the names, wherever they are.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RNG } from '../../src/core/rng.js';
import { FloorLife } from '../../src/render/floorLife.js';
import { styleOf, lookOf } from '../../src/render/floorLooks.js';
import { buildPerson } from '../../src/render/floorPeople.js';
import { FURNITURE, furnish } from '../../src/render/furniture.js';
import { fixturesOf } from '../../src/render/fixtures.js';
import { MADE_OF } from '../../src/render/madeOf.js';
import { BASIC_DEFINITIONS, MESH_DEFINITIONS } from '../../src/render/materials.js';
import { FIGURE_NAMES, buildFigure } from '../../src/render/monsterFigures.js';
import { tracesOf } from '../../src/render/traces.js';
import { drawUndertowSurfaces } from '../../src/render/undertowTextures.js';

const SIZES = {
  saltPillar: [1, 1], brokenColumn: [1, 1], pew: [3, 1], votiveRack: [2, 1], font: [1, 1], idol: [2, 2], boatHull: [3, 2], wetStall: [3, 1],
  bellFrame: [3, 3], coralHead: [1, 1], candleHeap: [1, 1], reliquaryCase: [2, 1], seaWindow: [5, 1], netRail: [3, 1],
};
const LIT = ['votiveRack', 'candleHeap', 'seaWindow'];
const STYLES = ['steps', 'market', 'cloister', 'votive', 'belfry', 'reliquary', 'cistern', 'chapel', 'pool', 'seaDoor'];
const MONSTERS = ['damp_acolyte', 'rehoused_hermit', 'votive_angler', 'live_bell_rope', 'limpet_choir', 'rose_window', 'barnacled_pew', 'diving_oracle', 'the_high_tide'];
const PEOPLE = ['f10_ferryman', 'f10_candlewright', 'f10_bell_ringer', 'f10_cartographer', 'f10_lost_property'];

function boundsOf(parts) {
  const all = new THREE.Box3();
  for (const part of parts.flat().filter(Boolean)) {
    part.computeBoundingBox();
    all.union(part.boundingBox);
  }
  return all;
}

test('its furniture is drawn on the tiles it covers', () => {
  for (const [type, [width, depth]] of Object.entries(SIZES)) {
    assert.ok(FURNITURE.includes(type), type);
    const { solid, glow } = furnish([{ type, width, depth, x: 0, z: 0, runs: 'x' }]);
    const { min, max } = boundsOf([solid, glow]);
    const [halfX, halfZ] = [width / 2 + 0.35, depth / 2 + 0.35];
    assert.ok(min.x >= -halfX && max.x <= halfX && min.z >= -halfZ && max.z <= halfZ, `${type} is too big`);
    assert.ok(min.y >= -0.1 && max.y < 3.4, `${type} height`);
    if (LIT.includes(type)) assert.ok(glow, `${type} is lit`);
  }
});

test('its bell hangs in a frame of its own, and the one in Lesser Haven is as it was', () => {
  const count = (width) => furnish([{ type: 'bellFrame', width, depth: width, x: 0, z: 0 }]).solid.getAttribute('position').count;
  assert.notEqual(count(3), count(2));
});

test('its monsters have models of their own, and a line of what they come apart into', () => {
  for (const id of MONSTERS) {
    assert.ok(FIGURE_NAMES.includes(id), id);
    const { solid, folded } = buildFigure(id);
    for (const shape of [solid, folded].filter(Boolean)) {
      const { min, max } = boundsOf([shape]);
      assert.ok(min.y > -0.1 && max.y < 3 && max.x - min.x < 2.2 && max.z - min.z < 2.2, id);
    }
    assert.equal(Boolean(folded), id === 'rehoused_hermit', id);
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
});

test('its rooms, doors and stairs are drawn', () => {
  const look = lookOf({ look: 'undertow' });
  assert.notEqual(look, lookOf({ look: 'none' }));
  for (const style of STYLES) {
    assert.ok(look.styles[style], style);
    const { wall, upper, cap, floor } = styleOf(look, { style });
    for (const name of [wall, upper, cap, floor]) assert.ok(MESH_DEFINITIONS[name] ?? BASIC_DEFINITIONS[name], `${style}: ${name}`);
  }
  const { door, crate, lid, stairs } = fixturesOf('undertow');
  const leaf = boundsOf(Object.values(door(2)));
  assert.ok(leaf.min.x >= -0.1 && leaf.max.x <= 2 && leaf.max.y <= 2.2 && leaf.max.z <= 0.2);
  const box = boundsOf([...Object.values(crate()), ...Object.values(lid())]);
  assert.ok(box.max.x <= 0.5 && box.max.y < 1);
  const steps = boundsOf(Object.values(stairs()));
  assert.ok(steps.max.x <= 1.3 && steps.max.z <= 1.3);
});

const brightnessOf = ([r, g, b]) => { const { r: R, g: G, b: B } = new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); return 0.21 * R + 0.72 * G + 0.07 * B; };

test('an edge is not taken for a step: green stone has tops far darker than any of its floors', () => {
  const look = lookOf({ look: 'undertow' });
  const of = (name) => { const { r, g, b } = new THREE.Color(MESH_DEFINITIONS[name].color); return 0.21 * r + 0.72 * g + 0.07 * b; };
  const STONE = 0.4; // of the light that falls on it is what the paint of a flag sends back, at the least
  for (const style of ['steps', 'market', 'belfry', 'cistern', 'pool', 'seaDoor', null]) {
    const { cap, floor } = styleOf(look, style && { style });
    assert.ok(of(cap) * 2 < of(floor) * STONE, `${style}: ${cap} by ${floor}`);
  }
});

test('the mosaic is dark enough to be warned on: a few tiles catch the light, and none is bright', () => {
  const painted = new Map(); // the first thing drawn on each tile of each surface
  const canvasOf = (size) => {
    const tiles = [];
    const own = { fillRect(x, y, width, height) { if (width === 16 && height === 16) tiles.push(own.fillStyle); }, createRadialGradient: () => ({ addColorStop() {} }) };
    const canvas = { size, tiles };
    return [canvas, new Proxy(own, { get: (target, key) => target[key] ?? (() => {}), set: (target, key, value) => { target[key] = value; return true; } })];
  };
  const none = () => {};
  const { goldLeafFloor } = drawUndertowSurfaces({ canvasOf, css: (color) => color, shade: (color, by) => color.map((part) => part + by), speckle: none, lit: none, twice: none, RNG });
  goldLeafFloor().tiles.forEach((color, i) => painted.set(i, brightnessOf(color)));
  const all = [...painted.values()];
  assert.equal(all.length, 256);
  const catching = all.filter((bright) => bright > 0.11).length;
  assert.ok(catching > 0 && catching < all.length * 0.06, `${catching} catch the light`);
  assert.ok(all.reduce((sum, bright) => sum + bright, 0) / all.length < 0.07 && Math.max(...all) < 0.32);
});

test('each of its rooms is left in a mess, and wins its lights back', () => {
  const plan = { props: [{ type: 'candleHeap', x: 4, z: 4, width: 1, depth: 1 }], paths: [], spawnSlots: [] };
  for (const style of STYLES.filter((name) => !['steps', 'chapel'].includes(name))) {
    const traces = tracesOf({ id: 1, kind: 'sealed', style, x: 0, z: 0, width: 12, depth: 10, cx: 6, cz: 5 }, plan, 'sights');
    assert.ok(traces.after.glow.length > 0 && traces.lights.length > 0, style);
    assert.ok(traces.before.solid.length > 0, style);
  }
});

test('its crabs keep to the dry of the halls, and lie flat while somebody is by', () => {
  const floorMap = new Map();
  for (let x = 0; x < 30; x += 1) for (let z = 0; z < 2; z += 1) floorMap.set(`${x},${z}`, { type: 'corridor' });
  const dungeon = { theme: { look: 'undertow' }, seed: 'crabs', floorMap, tidal: [{ x: 20, z: 1, width: 10, depth: 2, flow: { x: -11, z: 0 } }], rooms: [], walls: [], props: [] };
  const scene = new THREE.Scene();
  const life = new FloorLife({ scene, dungeon, onDeck: () => false });
  const [crabs, drips] = ['Crabs', 'Drips'].map((name) => scene.getObjectByName(name));
  const matrix = new THREE.Matrix4();
  const all = (mesh) => Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, matrix); return matrix.elements.slice(); });
  const now = (bodies) => ({ rooms: [], shortcuts: [], doors: [], bodies });
  for (let i = 0; i < 60; i += 1) life.sync(now([]), i / 60, 1 / 60);
  assert.ok(crabs.count > 8 && drips.count > 8);
  for (const [,,,,,,,,,,,, x] of all(crabs)) assert.ok(x < 15.5 || x > 24.5, `a crab at ${x} in the tide`);
  const [first] = all(crabs);
  const tall = first[5];
  for (let i = 60; i < 120; i += 1) life.sync(now([{ x: first[12], z: first[14] }]), i / 60, 1 / 60);
  assert.ok(all(crabs)[0][5] < tall * 0.5);
  life.dispose();
  assert.equal(scene.children.length, 0);
});
