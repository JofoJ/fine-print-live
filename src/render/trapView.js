import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { requireIsHidden } from './hidden.js';

function mesh(geometry, material, position = [0, 0, 0], { rotation = [0, 0, 0], castShadow = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(position[0], position[1], position[2]);
  m.rotation.set(rotation[0], rotation[1], rotation[2]);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function mergedBoxes(specs) {
  const geometries = specs.map(({ size, position, rotation = [0, 0, 0] }) => {
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(position[0], position[1], position[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rotation[0], rotation[1], rotation[2])),
      new THREE.Vector3(1, 1, 1),
    );
    geometry.applyMatrix4(matrix);
    return geometry;
  });
  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) geometry.dispose();
  return merged;
}

function buildSpikeClusterGeometry() {
  const geometries = [];
  for (const x of [-0.36, 0, 0.36]) {
    for (const z of [-0.36, 0, 0.36]) {
      const geometry = new THREE.ConeGeometry(0.075, 0.46, 5);
      geometry.translate(x, 0.23, z);
      geometries.push(geometry);
    }
  }
  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) geometry.dispose();
  return merged;
}

/**
 * Renders spike plates (with a pulsing warning ring and rising spikes) and
 * swinging pendulum blades from TrapSystem state.
 */
export class TrapView {
  /** `isHidden` tells whether a point { x, z } is in a room nobody has seen. */
  constructor({ traps, materials, scene, isHidden }) {
    this.traps = traps;
    this.isHidden = requireIsHidden(isHidden, 'TrapView');
    this.views = [];
    this.group = new THREE.Group();
    this.group.name = 'TrapViews';
    if (scene) scene.add(this.group);

    const mat = {
      stoneDark: materials.get('stoneDark'),
      stoneLight: materials.get('stoneLight'),
      iron: materials.get('iron'),
      blade: materials.get('blade'),
      wood: materials.get('wood'),
    };

    this.spikeClusterGeometry = buildSpikeClusterGeometry();
    for (const trap of traps?.traps ?? []) {
      if (trap.kind === 'spikes') this.views.push(this.#buildSpikes(trap, mat));
      else this.views.push(this.#buildBlade(trap, mat));
    }
    this.sync(0);
  }

  #buildSpikes(trap, mat) {
    const root = new THREE.Group();
    root.name = `SpikeTrap:${trap.id}`;
    root.position.set(trap.x, 0, trap.z);
    root.rotation.y = trap.rotation ?? 0;

    root.add(mesh(new THREE.BoxGeometry(1.32, 0.07, 1.32), mat.stoneDark, [0, 0.035, 0], { castShadow: false }));
    root.add(mesh(new THREE.BoxGeometry(1.1, 0.03, 1.1), mat.stoneLight, [0, 0.075, 0], { castShadow: false }));

    const spikes = new THREE.Mesh(this.spikeClusterGeometry, mat.blade);
    spikes.position.y = 0.07;
    spikes.castShadow = true;
    spikes.receiveShadow = true;
    root.add(spikes);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xff7a2a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.84, 22), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    ring.renderOrder = 7;
    ring.visible = false;
    root.add(ring);

    this.group.add(root);
    return { trap, kind: 'spikes', root, spikes, ring, ringMaterial };
  }

  #buildBlade(trap, mat) {
    const root = new THREE.Group();
    root.name = `BladeTrap:${trap.id}`;
    root.position.set(trap.x, 0, trap.z);

    root.add(mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 10), mat.stoneLight, [0, 0.06, 0]));
    root.add(mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.38, 8), mat.iron, [0, 0.27, 0]));

    const arm = new THREE.Group();
    arm.position.y = 0.42;
    arm.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 1.28), mat.wood, [0, 0, 0.62]));
    arm.add(mesh(mergedBoxes([
      { size: [0.18, 0.12, 0.26], position: [0, 0, -0.2] },
      { size: [0.16, 0.14, 0.2], position: [0, 0.02, 1.02] },
    ]), mat.iron, [0, 0, 0]));
    arm.add(mesh(new THREE.BoxGeometry(0.08, 0.5, 0.72), mat.blade, [0, 0.2, 1.25]));
    root.add(arm);

    this.group.add(root);
    return { trap, kind: 'blade', root, arm };
  }

  dispose() {
    if (this.group.parent) this.group.parent.remove(this.group);
    this.group.traverse((object) => object.geometry?.dispose());
    for (const view of this.views) view.ringMaterial?.dispose();
    this.views = [];
  }

  sync(time = 0) {
    for (const view of this.views) {
      const trap = view.trap;
      view.root.visible = !this.isHidden(trap);
      if (view.kind === 'spikes') {
        const extend = Math.max(0.001, trap.extend);
        view.spikes.scale.y = extend;
        view.spikes.visible = trap.extend > 0.02;
        const warning = trap.state === 'warning' || trap.state === 'retract';
        view.ring.visible = warning;
        if (warning) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 22 + trap.phase);
          view.ringMaterial.opacity = trap.state === 'warning'
            ? 0.35 + 0.5 * pulse * Math.min(1, (trap.extend + 0.1) * 2.5)
            : 0.25 + 0.25 * pulse;
          const scale = 1 + 0.06 * pulse;
          view.ring.scale.set(scale, scale, 1);
        }
      } else {
        view.arm.rotation.y = trap.angle;
      }
    }
  }
}
