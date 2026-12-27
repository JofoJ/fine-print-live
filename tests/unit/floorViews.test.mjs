// The drawing of the show's floors, as far as it can be checked without a browser.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FAVOURS } from '../../src/game/content/live/people/index.js';
import { HAVEN_PEOPLE } from '../../src/game/content/live/people/lesserHaven.js';
import { fixturesOf } from '../../src/render/fixtures.js';
import { FIGURE_NAMES } from '../../src/render/monsterFigures.js';
import { lookOf, styleOf } from '../../src/render/floorLooks.js';
import { FindView, THINGS } from '../../src/render/findView.js';
import { buildPerson } from '../../src/render/floorPeople.js';
import { FURNITURE, furnish } from '../../src/render/furniture.js';
import { BASIC_DEFINITIONS, MESH_DEFINITIONS } from '../../src/render/materials.js';
import { FOUND_THINGS } from '../../src/render/peopleFigures.js';
import { RevolveView, lampLevel } from '../../src/render/revolveView.js';
import { SpeakerView } from '../../src/render/speakerView.js';
import { WalkwayView } from '../../src/render/walkwayView.js';
import { FLOORS } from '../../src/world/floors/index.js';

const built = Object.values(FLOORS).map((floor) => ({ ...floor, dungeon: floor.build({ seed: 'views' }) }));

const boundsOf = (geometries) => geometries.filter(Boolean).reduce((all, geometry) => {
  geometry.computeBoundingBox();
  return all ? all.union(geometry.boundingBox) : geometry.boundingBox.clone();
}, null);

test('every piece of furniture is drawn, on the tiles it covers', () => {
  for (const { dungeon } of built) {
    const seen = new Set();
    for (const { props } of dungeon.plans.values()) {
      for (const prop of props) {
        if (seen.has(prop.type) || prop.carries) continue;
        seen.add(prop.type);
        assert.ok(FURNITURE.includes(prop.type), prop.type);
        const { solid, glow } = furnish([{ ...prop, x: 0, z: 0, runs: 'x' }]);
        const { min, max } = boundsOf([solid, glow]);
        const [halfX, halfZ] = [(prop.width ?? 1) / 2 + 0.35, (prop.depth ?? 1) / 2 + 0.35]; // Leaves and lids may hang over.
        // A sideways tree leans over the floor beside it, higher than anybody's head.
        if (prop.type !== 'sidewaysTree') assert.ok(min.x >= -halfX && max.x <= halfX && min.z >= -halfZ && max.z <= halfZ, `${prop.type} is too big`);
        // Two things on the Dinner Table are a giant's. Where they may stand, kitchenFloor.test.mjs says.
        const tallest = ['tableCandle', 'waterGlass'].includes(prop.type) ? 5.4 : 3.4;
        assert.ok(min.y >= -0.1 && max.y < tallest, `${prop.type} height`);
      }
    }
  }
});

test('a walkway is drawn over all it carries, with treads that go the way it does', () => {
  const scene = new THREE.Scene();
  const walkways = [
    { x: 4, z: 9, halfX: 5, halfZ: 1, carries: { x: -1.5, z: 0 } }, { x: 20, z: 9, halfX: 1, halfZ: 2.5, carries: { x: 0, z: 1.5 } },
  ];
  const view = new WalkwayView({ scene, walkways, isHidden: ({ x }) => x > 100 });
  const treadsAt = (time) => {
    view.sync(time);
    scene.updateMatrixWorld(true);
    return view.group.children.map((root) => {
      const [strip] = root.children.filter(({ isInstancedMesh }) => isInstancedMesh);
      const at = new THREE.Matrix4();
      strip.getMatrixAt(3, at);
      return new THREE.Vector3().setFromMatrixPosition(at.premultiply(root.matrixWorld));
    });
  };
  const [before, after] = [treadsAt(0), treadsAt(0.1)];
  walkways.forEach(({ x, z, halfX, halfZ, carries }, i) => {
    const bounds = new THREE.Box3().setFromObject(view.group.children[i].children[0]);
    assert.ok(Math.abs(bounds.min.x - (x - halfX)) < 0.01 && Math.abs(bounds.max.z - (z + halfZ)) < 0.01, `walkway ${i}`);
    assert.ok(Math.abs(after[i].x - before[i].x - carries.x * 0.1) < 1e-6 && Math.abs(after[i].z - before[i].z - carries.z * 0.1) < 1e-6, `walkway ${i} moves with what it carries`);
  });
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('the scenery of a revolve is drawn over what blocks, however far round it has gone', () => {
  const backstage = built.find(({ dungeon }) => dungeon.revolves?.length);
  const scene = new THREE.Scene();
  const revolves = backstage.dungeon.revolves.map((revolve) => ({ ...revolve, phase: 'rest', clock: 5, angle: 0 }));
  const view = new RevolveView({ scene, revolves, isHidden: ({ x }) => x > 1000 });
  for (const angle of [0, 0.7, Math.PI / 2]) {
    for (const revolve of revolves) revolve.angle = angle;
    view.sync(revolves, 0);
    scene.updateMatrixWorld(true);
    revolves.forEach((revolve, i) => {
      const [, scenery] = view.group.children[i].children[0].children;
      const drawn = new THREE.Box3().setFromObject(scenery, true);
      const blocks = new THREE.Box3();
      for (const flat of revolve.flats) {
        for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
          const [dx, dz] = [flat.x + flat.halfX * sx, flat.z + flat.halfZ * sz];
          blocks.expandByPoint(new THREE.Vector3(revolve.x + dx * Math.cos(angle) + dz * Math.sin(angle), 0, revolve.z - dx * Math.sin(angle) + dz * Math.cos(angle)));
        }
      }
      for (const side of ['x', 'z']) {
        assert.ok(Math.abs(drawn.min[side] - blocks.min[side]) < 0.45 && Math.abs(drawn.max[side] - blocks.max[side]) < 0.45, `${revolve.id} at ${angle}, ${side}`);
      }
      assert.ok(drawn.max.y < 2.2, `${revolve.id} hides whoever is behind it`);
    });
  }
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('the lights in the rim of a revolve are low while it rests, and flash and run when it is about to go', () => {
  const levels = (state) => Array.from({ length: 40 }, (_, i) => lampLevel(state, i / 40, 0.2, 40));
  assert.ok(levels({ phase: 'rest', clock: 3 }).every((level) => level === 0));
  const warned = Array.from({ length: 48 }, (_, i) => lampLevel({ phase: 'warned', clock: 2.4 - i * 0.05 }, 0, 0, 40));
  assert.ok(warned.includes(1) && warned.some((level) => level < 0.5));
  assert.ok(new Set(levels({ phase: 'turning', clock: 2 })).size > 1);
});

test('every person has a figure of their own', () => {
  for (const { dungeon } of built) {
    for (const { kind, id } of dungeon.speakers) {
      if (kind !== 'person') continue;
      const { solid } = buildPerson(id);
      assert.ok(solid.getAttribute('position').count > 0, id);
      if (dungeon.depth > 1) assert.ok(!FIGURE_NAMES.includes(id), id);
    }
  }
});

test('whoever walks is drawn where they are, and a light hangs over whoever has something', () => {
  const scene = new THREE.Scene();
  const speaker = { kind: 'person', id: 'gerald', x: 4, z: 9, facing: 0, walk: null };
  let news = 'favour';
  const view = new SpeakerView({ scene, speakers: [speaker], isHidden: () => false, newsOf: () => news });
  const [{ root, light }] = view.views;
  view.sync({ x: 5, z: 9 }, 1, 0.1);
  assert.equal(light.visible, true);
  news = null;
  Object.assign(speaker, { x: 7, z: 8, walk: {} });
  view.sync({ x: 5, z: 9 }, 2, 0.1);
  assert.deepEqual([root.position.x, root.position.z, light.visible], [7, 8, false]);
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('what somebody asked for is drawn for whoever was asked, until it is taken', () => {
  for (const { look } of Object.values(FAVOURS).filter(({ kind }) => kind === 'bring')) assert.ok(THINGS[look], look);
  const scene = new THREE.Scene();
  const interactables = { finds: [{ id: 'find-a', look: 'papers', x: 3, z: 4, forIds: ['c1'] }] };
  const view = new FindView({ interactables, scene, isHidden: () => false });
  view.sync('c2', 0);
  assert.equal(view.group.children.length, 0);
  view.sync('c1', 0);
  assert.deepEqual(view.group.children.map(({ position }) => [position.x, position.z]), [[3, 4]]);
  interactables.finds = [];
  view.sync('c1', 1);
  assert.equal(view.group.children.length, 0);
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('every resident of Lesser Haven has a figure, whichever map they are on', () => {
  for (const { id } of HAVEN_PEOPLE) {
    const { solid, arm } = buildPerson(id);
    solid.computeBoundingBox();
    const { min, max } = solid.boundingBox;
    assert.ok(arm && min.y > -0.05 && max.y > 0.9 && max.y < 2.2, `${id} stands on the floor, ${max.y.toFixed(2)} m tall`);
  }
});

test('every look and every style of room is made of materials that there are', () => {
  const known = (name) => assert.ok(MESH_DEFINITIONS[name] ?? BASIC_DEFINITIONS[name], name);
  for (const { theme, dungeon } of built) {
    const look = lookOf(theme);
    for (const room of [null, ...dungeon.rooms]) {
      if (room?.style) assert.ok(look.styles[room.style], room.style);
      const { wall, upper, cap, floor, edge, every } = styleOf(look, room);
      [wall, upper, cap, floor].forEach(known);
      assert.ok(['wall', 'rail', 'fence', 'glassRail', 'hedgeRow', 'battlement', 'parapet', 'cocktailSticks', 'clothHem'].includes(edge) && every >= 1);
    }
    known(look.corridor);
    if (look.around) known(look.around.material);
    Object.values(look.around?.towers ?? look.around?.ship ?? {}).forEach(known);
    for (const { rug } of Object.values(look.styles ?? {})) if (rug) known(rug.material);
    for (const { props } of dungeon.plans.values()) for (const { halo } of props) if (halo?.glow) known(halo.glow);
  }
});

test('each floor has doors, crates and stairs of its own, within what blocks', () => {
  assert.equal(fixturesOf('dungeon'), null);
  for (const { theme } of built) {
    const { door, crate, lid, stairs } = fixturesOf(theme.look);
    const leaf = boundsOf(Object.values(door(2)));
    assert.ok(leaf.min.x >= -0.1 && leaf.max.x <= 2 && leaf.max.y <= 2.2 && leaf.max.z <= 0.2, theme.look);
    const box = boundsOf([...Object.values(crate()), ...Object.values(lid())]);
    assert.ok(box.max.x <= 0.5 && box.max.y < 1);
    const steps = boundsOf(Object.values(stairs()));
    assert.ok(steps.max.x <= 1.3 && steps.max.z <= 1.3);
  }
});
