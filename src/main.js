import * as THREE from 'three';

// T01 placeholder shell: proves the bundled Three.js runtime renders inside the
// single-file build. The real render pipeline arrives in T04.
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
  renderer.render(scene, camera);
}

window.addEventListener('resize', resize);
resize();
