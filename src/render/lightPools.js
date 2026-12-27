// Light on the floor from what hangs over it, painted: any number of pools of it, each as
// bright as it is told to be, in one draw. A real light would cost every surface on the screen.

import * as THREE from 'three';

const GROUND = 0.016;

export class LightPools {
  /** `spots` are `{ x, z, width, depth, color }`. Every one starts dark. */
  constructor({ parent, material, spots, name = 'LightPools' }) {
    this.colors = spots.map(({ color }) => new THREE.Color(color));
    this.levels = spots.map(() => 0);
    this.tint = new THREE.Color(0);
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, Math.max(1, spots.length));
    this.mesh.count = spots.length;
    this.mesh.name = name;
    this.mesh.renderOrder = 1;
    const at = new THREE.Object3D();
    spots.forEach(({ x, z, width, depth }, i) => {
      at.position.set(x, GROUND, z);
      at.scale.set(width, 1, depth);
      at.updateMatrix();
      this.mesh.setMatrixAt(i, at.matrix);
      this.mesh.setColorAt(i, this.tint);
    });
    parent.add(this.mesh);
  }

  /** How bright one is, from 0 up. */
  set(i, level) {
    if (Math.abs(this.levels[i] - level) < 0.004) return;
    this.levels[i] = level;
    this.mesh.setColorAt(i, this.tint.copy(this.colors[i]).multiplyScalar(level));
    this.mesh.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

/** The material of them. Whoever asks for one disposes of it. */
export function poolMaterial(materials, opacity) {
  const material = materials.getBasic('lampGlow').clone();
  material.color.set(0xffffff);
  material.opacity = opacity;
  return material;
}
