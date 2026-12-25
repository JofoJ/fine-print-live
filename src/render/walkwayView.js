// Draws the moving walkways of a floor: a dark strip between two rails, with treads and
// arrows that go the way it carries. Reads the floor and its time, and changes nothing.

import * as THREE from 'three';
import { requireIsHidden } from './hidden.js';
import { box, glowMaterial, merged, solidMaterial } from './paint.js';

const TREAD_STEP = 0.5;
const ARROW_STEP = 2;

const place = new THREE.Object3D();

export class WalkwayView {
  constructor({ scene, walkways, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'WalkwayView');
    this.group = new THREE.Group();
    this.group.name = 'Walkways';
    scene.add(this.group);
    this.solid = solidMaterial();
    this.glow = glowMaterial();
    this.views = walkways.map((walkway) => this.#create(walkway));
  }

  #create({ x, z, halfX, halfZ, carries }) {
    const alongX = carries.x !== 0;
    const [long, wide] = alongX ? [halfX * 2, halfZ * 2] : [halfZ * 2, halfX * 2];
    const speed = alongX ? carries.x : carries.z;
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    // Built along x, going toward +x, and turned to the way it carries.
    root.rotation.y = alongX ? (speed > 0 ? 0 : Math.PI) : speed > 0 ? -Math.PI / 2 : Math.PI / 2;
    const add = (geometry, material, count = 0) => {
      const mesh = count ? new THREE.InstancedMesh(geometry, material, count) : new THREE.Mesh(geometry, material);
      mesh.receiveShadow = material === this.solid;
      mesh.frustumCulled = false;
      root.add(mesh);
      return mesh;
    };
    add(merged([
      box(0x232a34, [long, 0.03, wide], [0, 0.015, 0]),
      ...[-1, 1].map((side) => box(0x8492a0, [long, 0.05, 0.09], [0, 0.03, side * (wide / 2 - 0.045)])),
    ]), this.solid);
    add(merged([-1, 1].map((side) => box(0x58e8ff, [long, 0.02, 0.025], [0, 0.056, side * (wide / 2 - 0.045)]))), this.glow);
    const treads = add(box(0x39434f, [0.05, 0.012, wide - 0.2], [0, 0.034, 0]), this.solid, Math.floor(long / TREAD_STEP));
    const arrow = merged([-1, 1].map((side) => box(0xffb648, [0.42, 0.012, 0.09], [-0.12, 0.042, side * 0.13], [0, side * 0.75, 0])));
    const arrows = add(arrow, this.glow, Math.max(1, Math.floor(long / ARROW_STEP)));
    this.group.add(root);
    return { root, long, pace: Math.abs(speed), at: { x, z }, strips: [treads, arrows] };
  }

  /** Put the treads where they have got to, `time` seconds into the floor. */
  sync(time) {
    for (const { root, long, pace, at, strips } of this.views) {
      root.visible = !this.isHidden(at);
      if (!root.visible) continue;
      for (const strip of strips) {
        const step = long / strip.count;
        const gone = (time * pace) % step;
        for (let i = 0; i < strip.count; i += 1) {
          place.position.set(-long / 2 + i * step + gone, 0, 0);
          place.updateMatrix();
          strip.setMatrixAt(i, place.matrix);
        }
        strip.instanceMatrix.needsUpdate = true;
      }
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((part) => part.geometry?.dispose());
    this.solid.dispose();
    this.glow.dispose();
  }
}
