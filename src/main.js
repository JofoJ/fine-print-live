import { createAccumulator } from './core/loop.js';
import { randomSeed } from './core/rng.js';
import { Game } from './game/game.js';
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
}));

// Test helpers for lighting behavior. They only affect presentation objects.
game.registerAction('testMoveTorch', ({ x, z } = {}) => {
  const tx = Number(x);
  const tz = Number(z);
  if (!Number.isFinite(tx) || !Number.isFinite(tz)) {
    throw new TypeError('testMoveTorch requires finite x and z');
  }
  return lighting.setTorchPosition(tx, tz);
});
game.registerAction('testSetActiveRoom', ({ roomId = null } = {}) => lighting.setActiveRoom(roomId));
game.registerAction('testSetPost', (options = {}) => pipeline.setPostTuning(options));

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
  const seconds = now / 1000;

  accumulator.advance(deltaSeconds, () => game.step());
  lighting.update(seconds, Math.min(Math.max(deltaSeconds, 0), 0.1));
  pipeline.render(seconds);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  // Do not simulate a hidden tab's wall time when it becomes visible again.
  accumulator.reset();
  lastTime = performance.now();
});

requestAnimationFrame(frame);
