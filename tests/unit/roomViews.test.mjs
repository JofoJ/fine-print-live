// What is drawn of a room: nothing until it is seen, and nothing again if it is put back to unseen.

import test from 'node:test';
import assert from 'node:assert/strict';

import * as THREE from 'three';

import { CurtainView } from '../../src/render/curtainView.js';
import { buildDungeonWorld } from '../../src/render/dungeonRenderer.js';
import { EnemyView } from '../../src/render/enemyView.js';
import { FieldView } from '../../src/render/fieldView.js';
import { Hud } from '../../src/render/hud.js';
import { InteractableView } from '../../src/render/interactableView.js';
import { LightingRig } from '../../src/render/lighting.js';
import { StationView } from '../../src/render/stationView.js';
import { TrapView } from '../../src/render/trapView.js';
import { VfxSystem } from '../../src/render/vfx.js';
import { STATION_SIZE } from '../../src/world/templates.js';
import { floorSim, local, monstersIn, openDoorOf } from './helpers.mjs';

/** Materials with no textures behind them: Node has no canvas to paint one. */
function plainMaterials() {
  const cache = new Map();
  const make = (Material) => (name) => {
    const key = `${Material.name}:${name}`;
    if (!cache.has(key)) cache.set(key, new Material());
    return cache.get(key);
  };
  return {
    get: make(THREE.MeshStandardMaterial),
    getBasic: make(THREE.MeshBasicMaterial),
    getSprite: make(THREE.SpriteMaterial),
  };
}

/** Everything the shell draws of a floor, on a scene of its own. `draw()` is one frame. */
function drawFloor(sim) {
  const scene = new THREE.Scene();
  const materials = plainMaterials();
  const textures = { ember: new THREE.Texture(), glint: new THREE.Texture() };
  const { game, combat, fields, pickups } = sim;
  const { dungeon, layout, interactables, enemies, traps } = sim.floor;
  const isHidden = (point) => sim.rooms.inUnseenRoom(point);

  const lighting = new LightingRig({ scene, materials, textures, isHidden });
  const world = buildDungeonWorld({ dungeon, layout, materials });
  scene.add(world.group);
  for (const [roomId, lights] of world.lightsByRoom) lighting.addRoom(roomId, lights);
  lighting.setActiveRooms(dungeon.rooms.map(({ id }) => id));
  const views = {
    interactable: new InteractableView({ system: interactables, materials, scene, isHidden }),
    trap: new TrapView({ traps, materials, scene, isHidden }),
    enemy: new EnemyView({ game, enemies, combat, materials, textures, scene, isHidden }),
    field: new FieldView({ fields, game, materials, scene, isHidden }),
    vfx: new VfxSystem({ scene, materials, textures, combat, pickups, game, events: game.events, isHidden }),
    curtain: new CurtainView(scene),
    station: new StationView(scene),
  };
  let time = 0;
  const draw = () => {
    time += 1 / 60;
    for (const { id, seen } of game.rooms) {
      world.setRoomLook(id, seen ? 'seen' : null);
      lighting.setRoomSeen(id, seen);
    }
    world.cutaway.update(local(sim).body.x, local(sim).body.z, 1 / 60);
    views.vfx.update(1 / 60, time);
    views.interactable.sync();
    views.trap.sync(time);
    views.enemy.sync(time);
    views.field.sync();
    views.curtain.sync(interactables.doors, game.rooms, time);
    views.station.sync(world.stations, game.rooms, time);
    lighting.update(time, 1 / 60);
    scene.updateMatrixWorld(true);
  };
  return { scene, world, lighting, views, draw };
}

/** Whether a thing is part of a door, which a corridor shows whatever is behind it. */
function isDoor(object) {
  return object !== null && (object.name.startsWith('DoorView') || isDoor(object.parent));
}

/** Call back with the name and the world position of every point the scene draws, doors aside. */
function eachDrawnPoint(scene, visit) {
  const point = new THREE.Vector3();
  const instance = new THREE.Matrix4();
  const visitVertices = (object, matrix) => {
    const position = object.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i += 1) {
      visit(object.name || object.parent.name, point.fromBufferAttribute(position, i).applyMatrix4(matrix));
    }
  };
  scene.traverseVisible((object) => {
    if (isDoor(object)) return;
    if (object.isPoints) {
      const { position, aAlpha } = object.geometry.attributes;
      for (let i = 0; i < position.count; i += 1) {
        if (aAlpha.getX(i) > 0) visit(object.name, point.fromBufferAttribute(position, i));
      }
    } else if (object.isSprite || object.isPointLight) {
      visit(object.name || object.type, object.getWorldPosition(point));
    } else if (object.isInstancedMesh) {
      for (let i = 0; i < object.count; i += 1) {
        object.getMatrixAt(i, instance);
        if (instance.getMaxScaleOnAxis() > 0) visitVertices(object, instance.premultiply(object.matrixWorld));
      }
    } else if (object.geometry?.isInstancedBufferGeometry) {
      const { iPos } = object.geometry.attributes;
      for (let i = 0; i < object.geometry.instanceCount; i += 1) visit(object.name, point.fromBufferAttribute(iPos, i));
    } else if (object.isMesh) visitVertices(object, object.matrixWorld);
  });
}

/** The names of what is drawn inside each room, as room id -> Set of names. A wall's cap overhangs by 2.5 cm. */
function drawnInRooms(scene, { rooms }) {
  const drawn = new Map(rooms.map(({ id }) => [id, new Set()]));
  const edge = 0.05;
  eachDrawnPoint(scene, (name, { x, z }) => {
    for (const room of rooms) {
      if (x > room.x + edge && x < room.x + room.width - edge && z > room.z + edge && z < room.z + room.depth - edge) {
        drawn.get(room.id).add(name);
      }
    }
  });
  return drawn;
}

test('nothing is drawn of an unseen room, whatever is in it, and all of it from the frame it is seen', () => {
  const sim = floorSim();
  const { dungeon } = sim.floor;
  const { scene, views, draw } = drawFloor(sim);
  // Things a room put back to unseen could have been left with.
  for (const { id, cx, cz } of dungeon.rooms) {
    if (id === dungeon.startRoomId) continue;
    sim.pickups.spawnCoins(cx, cz, 2);
    sim.pickups.spawnItem(cx, cz, 'panacea');
    views.vfx.spawnDebris('bone', cx, cz, 4);
    views.vfx.spawnSparks(cx, 1, cz, { count: 4 });
  }
  sim.fields.zones.push(...dungeon.rooms.map(({ id, cx, cz }) => ({
    id: `test-${id}`, skillId: 'localized_weather', x: cx, z: cz, radius: 1, delay: 0, time: 0,
  })));

  draw();
  const before = drawnInRooms(scene, dungeon);
  for (const [roomId, names] of before) {
    if (roomId === dungeon.startRoomId) assert.ok(names.size > 5, `the start room shows only ${[...names]}`);
    else assert.deepEqual([...names], [], `room ${roomId}`);
  }

  for (const room of sim.game.rooms) room.seen = true;
  draw();
  const seen = drawnInRooms(scene, dungeon);
  const everywhere = new Set([...seen.values()].flatMap((names) => [...names]));
  for (const { id } of dungeon.rooms) assert.ok(seen.get(id).size > 5, `room ${id} shows only ${[...seen.get(id)]}`);
  for (const name of ['CoinInstances', 'ItemCases', 'ItemGlows', 'Debris:bone', 'ImpactSprites', 'EmberCloud', 'StairsView', 'ColdAccent:']) {
    assert.ok([...everywhere].some((drawn) => drawn.startsWith(name)), `${name} is never drawn, so nothing shows it hides`);
  }

  for (const room of sim.game.rooms) room.seen = room.id === dungeon.startRoomId;
  draw();
  for (const [roomId, names] of drawnInRooms(scene, dungeon)) {
    if (roomId !== dungeon.startRoomId) assert.deepEqual([...names], [], `room ${roomId}, unseen again`);
  }
});

test('what a room has built in stands in that room or its walls', () => {
  const sim = floorSim();
  const { dungeon } = sim.floor;
  const { world } = drawFloor(sim);
  const wall = 1.05; // a tile and the overhang of its cap
  const at = new THREE.Vector3();
  for (const { id, x, z, width, depth } of dungeon.rooms) {
    const built = world.group.children.find(({ name }) => name === `DungeonStatic:${id}`);
    for (const { name, geometry } of built.children) {
      const position = geometry.getAttribute('position');
      for (let i = 0; i < position.count; i += 1) {
        at.fromBufferAttribute(position, i);
        assert.ok(at.x >= x - wall && at.x <= x + width + wall && at.z >= z - wall && at.z <= z + depth + wall,
          `${name} has a point at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`);
      }
    }
  }
});

test('the monsters drawn are those of the rooms seen', () => {
  const sim = floorSim();
  const { views, draw } = drawFloor(sim);
  draw();
  assert.equal(views.enemy.drawn, 0);
  const { keyRoomId } = sim.floor.dungeon;
  openDoorOf(sim, keyRoomId);
  draw();
  assert.equal(views.enemy.drawn, monstersIn(sim, keyRoomId).length);
  assert.ok(views.enemy.drawn > 0);
});

test('a Curtain hangs in each open doorway of a room on hold, and in no other', () => {
  const sim = floorSim();
  const { interactables, dungeon } = sim.floor;
  const scene = new THREE.Scene();
  const view = new CurtainView(scene);
  /** The doors with a sheet in them, by where each sheet hangs. */
  const hung = () => {
    view.sync(interactables.doors, sim.game.rooms, 1);
    const found = [];
    scene.traverseVisible((object) => {
      if (!object.isMesh) return;
      const door = interactables.doors.find(({ x, z }) => x === object.position.x && z === object.position.z);
      const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
      const across = door.orientation === 'vertical' ? size.z : size.x;
      assert.ok(Math.abs(across - door.width) < 1e-6, 'it fills the doorway');
      assert.ok(size.y >= 2, 'it is upright');
      found.push(door.id);
    });
    return found.sort();
  };
  assert.deepEqual(hung(), [], 'the start room is open, and safe');

  const { id: roomId } = dungeon.rooms.find(({ id, kind }) => (
    kind === 'sealed' && interactables.doors.filter((door) => door.roomId === id).length > 1));
  const [first, second] = interactables.doors.filter((door) => door.roomId === roomId);
  openDoorOf(sim, roomId, first);
  assert.deepEqual(hung(), [first.id]);
  openDoorOf(sim, roomId, second);
  assert.deepEqual(hung(), [first.id, second.id].sort());
  openDoorOf(sim, dungeon.safeRoomId);
  assert.deepEqual(hung(), [first.id, second.id].sort(), 'a safe room has none');

  sim.rooms.byId(roomId).state = 'live';
  assert.deepEqual(hung(), [first.id, second.id].sort(), 'a live room still waits for whoever is outside');
  sim.rooms.byId(roomId).barred = true;
  assert.deepEqual(hung(), []);
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('each station is drawn where it stands, inside the box that blocks, and hides with its room', () => {
  const kinds = ['cot', 'bank', 'shop', 'locker', 'mail', 'careers', 'coach'];
  const scene = new THREE.Scene();
  const view = new StationView(scene);
  const stations = kinds.map((kind, i) => ({ kind, roomId: i % 2, x: i * 4, z: 1, facing: Math.PI / 2 }));
  const drawn = (rooms) => {
    view.sync(stations, rooms, 1);
    scene.updateMatrixWorld(true);
    const boxes = new Map();
    eachDrawnPoint(scene, (_, point) => {
      const { kind } = stations[Math.round(point.x / 4)];
      if (!boxes.has(kind)) boxes.set(kind, new THREE.Box3());
      boxes.get(kind).expandByPoint(point);
    });
    return boxes;
  };
  const boxes = drawn([{ id: 0, seen: true }, { id: 1, seen: true }]);
  assert.deepEqual([...boxes.keys()], kinds);
  for (const { kind, x, z } of stations) {
    const { min, max } = boxes.get(kind);
    const slack = 1e-6;
    // Turned a quarter, so its width runs along z.
    assert.ok(min.x >= x - STATION_SIZE.depth / 2 - slack && max.x <= x + STATION_SIZE.depth / 2 + slack, `${kind} depth`);
    assert.ok(min.z >= z - STATION_SIZE.width / 2 - slack && max.z <= z + STATION_SIZE.width / 2 + slack, `${kind} width`);
  }
  assert.deepEqual([...drawn([{ id: 0, seen: true }, { id: 1, seen: false }]).keys()], ['cot', 'shop', 'mail', 'coach']);
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('a floor taken down frees every geometry it made', () => {
  const sim = floorSim();
  const { world, views, draw, scene } = drawFloor(sim);
  openDoorOf(sim, sim.floor.dungeon.keyRoomId);
  draw();
  const alive = new Set();
  const made = new Set();
  const roots = [world.group, views.interactable.group, views.trap.group, views.curtain.group, views.station.group];
  for (const root of roots) {
    root.traverse((object) => {
      for (const resource of [object.geometry, object.isInstancedMesh ? object : null]) {
        if (!resource || made.has(resource)) continue;
        made.add(resource);
        alive.add(resource);
        resource.addEventListener('dispose', () => alive.delete(resource));
      }
    });
  }
  assert.ok(made.size > 50, `only ${made.size} found`);
  scene.remove(world.group);
  world.dispose();
  views.interactable.dispose();
  views.trap.dispose();
  views.curtain.dispose();
  views.station.dispose();
  assert.deepEqual([...alive].map(({ name, type }) => name || type), []);
});

test('a view that is not told which rooms are hidden refuses to be made', () => {
  const given = { canvas: { getContext: () => null }, game: {} };
  for (const View of [EnemyView, FieldView, Hud, InteractableView, LightingRig, TrapView, VfxSystem]) {
    assert.throws(() => new View(given), { name: 'TypeError', message: `${View.name} requires isHidden` });
  }
});
