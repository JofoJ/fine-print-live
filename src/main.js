import * as THREE from 'three';
import { createAccumulator } from './core/loop.js';
import { randomSeed } from './core/rng.js';
import { Game } from './game/game.js';
import { installTestApi } from './test/api.js';

function initialSeed() {
  const params = new URLSearchParams(window.location.search);
  const seed = params.get('seed');
  return seed === null || seed === '' ? randomSeed() : seed;
}

const game = new Game({ seed: initialSeed() });
installTestApi(game);

// T01/T03 placeholder scene: proves Three.js renders from the single-file
// bundle. The real isometric render pipeline arrives in T04.
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
});
renderer.setClearColor(0x090b10, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(4.5, 4.5, 5.5);
camera.lookAt(0, 0.25, 0);

const placeholder = new THREE.Mesh(
  new THREE.BoxGeometry(2.2, 0.8, 2.2),
  new THREE.MeshBasicMaterial({ color: 0x7a5a36, wireframe: true }),
);
placeholder.position.y = 0.2;
scene.add(placeholder);

function resize() {
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize);
resize();

const accumulator = createAccumulator();
let lastTime = performance.now();

function frame(now) {
  const deltaSeconds = (now - lastTime) / 1000;
  lastTime = now;

  accumulator.advance(deltaSeconds, () => game.step());
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  // Do not simulate a hidden tab's wall time when it becomes visible again.
  accumulator.reset();
  lastTime = performance.now();
});

requestAnimationFrame(frame);
