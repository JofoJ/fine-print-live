import * as THREE from 'three';
import { createAccumulator } from './core/loop.js';
import { normalizeMove } from './core/intent.js';
import { randomSeed } from './core/rng.js';
import { Game } from './game/game.js';
import { HeroController } from './game/heroController.js';
import { CameraFollow } from './render/cameraFollow.js';
import { HeroRig } from './render/heroRig.js';
import { LightingRig } from './render/lighting.js';
import { createMaterialLibrary } from './render/materials.js';
import { RenderPipeline } from './render/pipeline.js';
import { createTestRoom } from './render/testRoom.js';
import { createTextureLibrary } from './render/textures.js';
import { installTestApi } from './test/api.js';
import { CollisionWorld } from './world/collision.js';
import { NavGrid } from './world/navigation.js';

function initialSeed() {
  const params = new URLSearchParams(window.location.search);
  const seed = params.get('seed');
  return seed === null || seed === '' ? randomSeed() : seed;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const game = new Game({ seed: initialSeed() });
installTestApi(game);

const canvas = document.getElementById('game');
const hudCanvas = document.getElementById('hud');
const pipeline = new RenderPipeline({ canvas, hudCanvas });
const textureLibrary = createTextureLibrary();
const materials = createMaterialLibrary(textureLibrary);
const room = createTestRoom(materials);
pipeline.scene.add(room);

const lighting = new LightingRig({
  scene: pipeline.scene,
  materials,
  textures: textureLibrary.textures,
});
lighting.addRoom('test-room', {
  flameSlots: room.userData.flameSlots,
  coldAccents: room.userData.coldAccents,
});
lighting.setActiveRoom('test-room');
lighting.setPointScale(pipeline.targetHeight / pipeline.isoCamera.viewHeight);

const heroRig = new HeroRig(materials);
pipeline.scene.add(heroRig.group);
lighting.attachTorchTo(heroRig.getTorchAnchor());

const collision = new CollisionWorld({ bounds: room.userData.walkable });
collision.addMany(room.userData.colliders);
const navGrid = new NavGrid({ bounds: room.userData.walkable, cellSize: 0.5, collision, clearance: 0.32 });
navGrid.buildFromCollision();

const heroController = new HeroController({
  rig: heroRig,
  collision,
  events: game.events,
  x: 0,
  z: 0,
  facing: heroRig.facing,
});

const cameraFollow = new CameraFollow(pipeline.isoCamera, {
  smoothTime: 0.22,
  lookAheadSmoothTime: 0.16,
  maxLookAhead: 0.85,
  targetHeight: 0.8,
});
cameraFollow.setBounds(room.userData.cameraBounds);
cameraFollow.snapTo(heroController.x, heroController.z);

const heroDemo = {
  override: false,
  action: 'idle',
  speed: 0,
  facing: heroRig.facing,
  startTime: 0,
  moveX: 0,
  moveZ: 0,
};

function syncGameHero() {
  game.hero.x = heroController.x;
  game.hero.z = heroController.z;
  game.hero.vx = heroController.vx;
  game.hero.vz = heroController.vz;
  game.hero.facing = heroController.facing;
  game.hero.action = heroController.action;
}

syncGameHero();

game.addSystem((dt, time) => {
  if (heroDemo.override) return;
  heroController.update(dt, time, game.intent);
  syncGameHero();
});

function projectPoint(x, y, z) {
  pipeline.camera.updateMatrixWorld();
  const projected = new THREE.Vector3(x, y, z).project(pipeline.camera);
  return { x: projected.x * 0.5 + 0.5, y: projected.y * 0.5 + 0.5 };
}

function heroScreenInfo() {
  const { x, z } = heroRig.group.position;
  const base = projectPoint(x, 0, z);
  const top = projectPoint(x, heroRig.height, z);
  const center = projectPoint(x, heroRig.height * 0.5, z);
  return {
    x: center.x,
    y: center.y,
    baseY: base.y,
    topY: top.y,
    heightFraction: Math.abs(top.y - base.y),
  };
}

function roomScreenInfo() {
  const bounds = room.userData.bounds;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const x of [bounds.minX, bounds.maxX]) {
    for (const y of [bounds.floorY, bounds.wallTop]) {
      for (const z of [bounds.minZ, bounds.maxZ]) {
        const p = projectPoint(x, y, z);
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
    }
  }
  const width = maxX - minX;
  const height = maxY - minY;
  return {
    x0: minX,
    y0: minY,
    x1: maxX,
    y1: maxY,
    width,
    height,
    coverageWidth: Math.min(1, width),
    coverageHeight: Math.min(1, height),
  };
}

function heroTelemetry() {
  const { x, z } = heroRig.group.position;
  const torch = lighting.getTorchPosition();
  const screen = heroScreenInfo();
  return {
    x,
    z,
    bodyHeight: heroRig.height,
    projectedHeightFraction: screen.heightFraction,
    screen,
    torch: {
      x: Number(torch.x.toFixed(4)),
      y: Number(torch.y.toFixed(4)),
      z: Number(torch.z.toFixed(4)),
    },
    anim: heroRig.getInfo(),
  };
}

function cameraTelemetry() {
  const heroScreen = heroScreenInfo();
  return {
    viewHeight: pipeline.isoCamera.viewHeight,
    projection: pipeline.isoCamera.info().projection,
    target: pipeline.isoCamera.target.toArray(),
    follow: cameraFollow.getInfo(),
    heroHeightFraction: heroScreen.heightFraction,
    heroScreen: { x: heroScreen.x, y: heroScreen.y },
    roomScreen: roomScreenInfo(),
  };
}

game.setTelemetryProvider(() => ({
  render: pipeline.getInfo(),
  assets: {
    textures: Object.keys(textureLibrary.textures).length,
    materials: materials.size,
  },
  room: {
    staticMeshes: room.userData.staticMeshes,
    staticTriangles: room.userData.staticTriangles,
    propCount: room.userData.propCount,
    colliders: room.userData.colliders.length,
  },
  lighting: lighting.getInfo(),
  hero: heroTelemetry(),
  camera: cameraTelemetry(),
  movement: heroController.getInfo(),
  intent: { ...game.intent },
  navigation: navGrid.getInfo(),
}));

function clearIntentMovement() {
  game.intent.moveX = 0;
  game.intent.moveZ = 0;
}

// Test helpers for movement and presentation. Combat state is untouched.
game.registerAction('move', ({ x = 0, z = 0 } = {}) => {
  const mx = Number(x);
  const mz = Number(z);
  if (!Number.isFinite(mx) || !Number.isFinite(mz)) throw new TypeError('move requires finite x and z');
  const move = normalizeMove(mx, mz);
  heroDemo.override = false;
  game.intent.moveX = move.x;
  game.intent.moveZ = move.z;
  return { moveX: move.x, moveZ: move.z };
});
game.registerAction('releaseMove', () => {
  clearIntentMovement();
  return { moveX: 0, moveZ: 0 };
});
game.registerAction('testPlaceHero', ({ x, z, facing } = {}) => {
  const px = Number(x);
  const pz = Number(z);
  if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('testPlaceHero requires finite x and z');
  heroDemo.override = false;
  heroDemo.action = 'idle';
  clearIntentMovement();
  const nextFacing = Number.isFinite(Number(facing)) ? Number(facing) : heroController.facing;
  const info = heroController.setPosition(px, pz, nextFacing);
  cameraFollow.snapTo(heroController.x, heroController.z);
  syncGameHero();
  return info;
});
game.registerAction('testMoveTorch', ({ x, z } = {}) => {
  const tx = Number(x);
  const tz = Number(z);
  if (!Number.isFinite(tx) || !Number.isFinite(tz)) {
    throw new TypeError('testMoveTorch requires finite x and z');
  }
  const current = lighting.getTorchPosition();
  const nextX = heroController.x + (tx - current.x);
  const nextZ = heroController.z + (tz - current.z);
  heroDemo.override = false;
  heroDemo.action = 'idle';
  clearIntentMovement();
  heroController.setPosition(nextX, nextZ, heroController.facing);
  cameraFollow.snapTo(heroController.x, heroController.z);
  syncGameHero();
  return lighting.getTorchPosition();
});
game.registerAction('testFindPath', ({ from, to, allowPartial = false, smooth = true } = {}) => {
  if (!from || !to || !Number.isFinite(from.x) || !Number.isFinite(from.z) || !Number.isFinite(to.x) || !Number.isFinite(to.z)) {
    throw new TypeError('testFindPath requires finite from {x,z} and to {x,z}');
  }
  return navGrid.findPath(from, to, { allowPartial: Boolean(allowPartial), smooth: Boolean(smooth) });
});
game.registerAction('testCheckPath', ({ points, clearance = 0.3 } = {}) => {
  if (!Array.isArray(points) || points.length < 2) throw new TypeError('testCheckPath requires at least two points');
  const free = points.map((point) => collision.isFree(Number(point.x), Number(point.z), clearance));
  const segments = [];
  for (let i = 1; i < points.length; i += 1) {
    segments.push(navGrid.lineOfSight(points[i - 1], points[i], { allowHazards: true, clearance }));
  }
  return {
    free,
    segments,
    allFree: free.every(Boolean),
    allSegments: segments.every(Boolean),
  };
});
game.registerAction('testSetActiveRoom', ({ roomId = null } = {}) => lighting.setActiveRoom(roomId));
game.registerAction('testSetPost', (options = {}) => pipeline.setPostTuning(options));
game.registerAction('testSetHeroAnim', ({
  action = 'idle',
  speed = 1,
  facing,
  x,
  z,
  moveX,
  moveZ,
} = {}) => {
  const allowed = ['idle', 'walk', 'roll', 'flinch', 'auto'];
  if (!allowed.includes(action)) throw new RangeError(`unknown hero animation: ${action}`);
  if (Number.isFinite(Number(facing))) heroDemo.facing = Number(facing);

  if (action === 'auto') {
    heroDemo.override = false;
    heroDemo.action = 'idle';
    heroController.setPosition(heroRig.group.position.x, heroRig.group.position.z, heroDemo.facing);
    cameraFollow.snapTo(heroController.x, heroController.z);
    syncGameHero();
    return { action: 'auto', speed: 0, facing: heroDemo.facing, moveX: 0, moveZ: 0 };
  }

  if (Number.isFinite(Number(x))) heroRig.group.position.x = Number(x);
  if (Number.isFinite(Number(z))) heroRig.group.position.z = Number(z);
  heroController.setPosition(heroRig.group.position.x, heroRig.group.position.z, heroDemo.facing);
  heroDemo.override = true;
  heroDemo.action = action;
  heroDemo.speed = action === 'walk' ? clamp(Number(speed) || 0, 0, 1) : 0;
  heroDemo.moveX = Number.isFinite(Number(moveX)) ? clamp(Number(moveX), -1, 1) : 0;
  heroDemo.moveZ = Number.isFinite(Number(moveZ)) ? clamp(Number(moveZ), -1, 1) : 0;
  heroDemo.startTime = performance.now() / 1000;
  return {
    action: heroDemo.action,
    speed: heroDemo.speed,
    facing: heroDemo.facing,
    moveX: heroDemo.moveX,
    moveZ: heroDemo.moveZ,
  };
});

function handleResize() {
  pipeline.resize();
  lighting.setPointScale(pipeline.targetHeight / pipeline.isoCamera.viewHeight);
}

window.addEventListener('resize', handleResize);

const accumulator = createAccumulator();
let lastTime = performance.now();

function frame(now) {
  const deltaSeconds = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
  const seconds = now / 1000;

  accumulator.advance(deltaSeconds, () => game.step());

  // Test/demo pose override for model screenshots. Normal movement and pose
  // are driven by the fixed-step HeroController system above.
  if (heroDemo.override) {
    let heroAnim;
    const elapsed = Math.max(0, seconds - heroDemo.startTime);
    if (heroDemo.action === 'walk') {
      heroAnim = { speed: heroDemo.speed, action: 'walk', facing: heroDemo.facing };
    } else if (heroDemo.action === 'roll') {
      heroAnim = {
        speed: 0,
        action: 'roll',
        actionTime: elapsed % 0.42,
        rollDuration: 0.42,
        facing: heroDemo.facing,
      };
    } else if (heroDemo.action === 'flinch') {
      heroAnim = {
        speed: 0,
        action: 'flinch',
        actionTime: elapsed % 0.3,
        flinchDuration: 0.3,
        facing: heroDemo.facing,
      };
    } else {
      heroAnim = { speed: 0, action: 'idle', facing: heroDemo.facing };
    }
    heroRig.update(dt, seconds, heroAnim);
  }

  const lookX = heroDemo.override ? heroDemo.moveX : game.intent.moveX;
  const lookZ = heroDemo.override ? heroDemo.moveZ : game.intent.moveZ;
  cameraFollow.update(dt, heroRig.group.position.x, heroRig.group.position.z, lookX, lookZ);
  pipeline.setFocusScreenY(heroScreenInfo().y);

  lighting.update(seconds, dt);
  pipeline.render(seconds);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  // Do not simulate a hidden tab's wall time when it becomes visible again.
  accumulator.reset();
  lastTime = performance.now();
});

requestAnimationFrame(frame);
