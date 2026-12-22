import * as THREE from 'three';
import { createAccumulator } from './core/loop.js';
import { randomSeed } from './core/rng.js';
import { Game } from './game/game.js';
import { CameraFollow } from './render/cameraFollow.js';
import { HeroRig } from './render/heroRig.js';
import { LightingRig } from './render/lighting.js';
import { createMaterialLibrary } from './render/materials.js';
import { RenderPipeline } from './render/pipeline.js';
import { createTestRoom } from './render/testRoom.js';
import { createTextureLibrary } from './render/textures.js';
import { installTestApi } from './test/api.js';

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

const cameraFollow = new CameraFollow(pipeline.isoCamera, {
  smoothTime: 0.22,
  lookAheadSmoothTime: 0.16,
  maxLookAhead: 0.85,
  targetHeight: 0.8,
});
cameraFollow.setBounds(room.userData.cameraBounds);
cameraFollow.snapTo(heroRig.group.position.x, heroRig.group.position.z);

const heroDemo = {
  action: 'idle',
  speed: 0,
  facing: heroRig.facing,
  startTime: 0,
  moveX: 0,
  moveZ: 0,
};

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
  return {
    x,
    z,
    bodyHeight: heroRig.height,
    projectedHeightFraction: heroScreenInfo().heightFraction,
    screen: heroScreenInfo(),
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
}));

// Test helpers for presentation. They never touch combat state.
game.registerAction('testMoveTorch', ({ x, z } = {}) => {
  const tx = Number(x);
  const tz = Number(z);
  if (!Number.isFinite(tx) || !Number.isFinite(tz)) {
    throw new TypeError('testMoveTorch requires finite x and z');
  }
  const current = lighting.getTorchPosition();
  heroRig.group.position.x += tx - current.x;
  heroRig.group.position.z += tz - current.z;
  return lighting.getTorchPosition();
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
  const allowed = ['idle', 'walk', 'roll', 'flinch'];
  if (!allowed.includes(action)) throw new RangeError(`unknown hero animation: ${action}`);
  if (Number.isFinite(Number(facing))) heroDemo.facing = Number(facing);
  if (Number.isFinite(Number(x))) heroRig.group.position.x = Number(x);
  if (Number.isFinite(Number(z))) heroRig.group.position.z = Number(z);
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

  cameraFollow.update(
    dt,
    heroRig.group.position.x,
    heroRig.group.position.z,
    heroDemo.moveX,
    heroDemo.moveZ,
  );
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
