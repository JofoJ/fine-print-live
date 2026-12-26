// Where the Perennial is to come up next, as it is seen while it is under. A root runs there from the bed it
// went down in, a line of lights on the floor that move the way it goes, as the next bed may be off the
// screen. Round that bed is a ring that closes on it in time, and in it a bud that grows. Light that bed's
// lamp and it goes on to another: perennial.js. It lies under every warning, reads `nextAt` and `under` off
// the monster, and changes nothing.

import * as THREE from 'three';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { requireIsHidden } from './hidden.js';
import { ball, cone, glowMaterial, merged, paint, solidMaterial } from './paint.js';
import { FLOOR_MARK_ORDER } from './tideView.js';

const LYING = 0.05;
const RING = 1.9; // Metres round the bed as it is chosen: it closes to a third of that.
const PINK = 0xff7ab8;
const STEP = 0.62; // Metres from one light to the next.
const MOST = 48;
const RUNS = 7; // Metres a second that the brightest of them goes at.
const WAVE = 4.5; // Metres from one bright one to the next.

const bud = () => merged([
  cone(0x4a8438, 0.13, 0.7, [0, 0.35, 0]), ball(0xe85aa0, 0.27, [0, 0.86, 0], [0.9, 1.35, 0.9]), cone(0xff9acc, 0.13, 0.3, [0, 1.3, 0]),
  ...[0, 1, 2, 3].map((i) => paint(new THREE.SphereGeometry(0.5, 8, 6).scale(0.24, 0.05, 0.62).translate(0, 0, 0.3).rotateX(-0.6).rotateY(i * 1.571 + 0.4), i % 2 ? 0x5fa83e : 0x35702f, [0, 0.08, 0])),
]);

export class PerennialView {
  constructor({ scene, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'PerennialView');
    this.group = new THREE.Group();
    this.group.name = 'Next bed';
    this.group.visible = false;
    this.solid = solidMaterial();
    this.glow = glowMaterial();
    this.bud = new THREE.Mesh(bud(), this.solid);
    this.bud.castShadow = true;
    this.ring = new THREE.Mesh(paint(new THREE.TorusGeometry(1, 0.06, 6, 48), PINK, [0, 0, 0], [Math.PI / 2, 0, 0]), this.glow);
    this.ring.position.y = LYING;
    this.root = new THREE.InstancedMesh(ball(PINK, 0.17, [0, 0, 0], [0.8, 0.3, 1.5]), this.glow, MOST);
    Object.assign(this.root, { count: 0, frustumCulled: false });
    for (const mark of [this.ring, this.root]) mark.renderOrder = FLOOR_MARK_ORDER;
    this.group.add(this.bud, this.ring, this.root);
    this.spot = new THREE.Object3D();
    scene.add(this.group);
  }

  /** The lights from where it went down to where it will come up, measured from the bed. */
  #run({ x, z }, bed, time) {
    const [dx, dz] = [bed.x - x, bed.z - z];
    const length = Math.hypot(dx, dz);
    this.root.count = Math.min(MOST, Math.floor(length / STEP));
    for (let i = 0; i < this.root.count; i += 1) {
      const far = (i + 0.5) * STEP;
      const bright = (((far - time * RUNS) % WAVE) + WAVE) % WAVE / WAVE; // The one in front of the wave is the largest.
      this.spot.position.set((dx * far) / length - dx, LYING, (dz * far) / length - dz);
      this.spot.rotation.y = Math.atan2(dx, dz);
      this.spot.scale.setScalar(0.45 + 0.85 * bright);
      this.spot.updateMatrix();
      this.root.setMatrixAt(i, this.spot.matrix);
    }
    this.root.instanceMatrix.needsUpdate = true;
  }

  /** `time` is any clock in seconds. */
  sync({ enemies }, time = 0) {
    const under = [...enemies.values()].find(({ alive, ebbed, nextAt }) => alive && ebbed && nextAt);
    const bed = under?.nextAt;
    this.group.visible = Boolean(bed) && !this.isHidden(bed);
    if (!this.group.visible) return;
    const { after } = LIVE_MONSTERS[under.kind].perennial;
    const grown = Math.max(0, Math.min(1, 1 - under.under / after));
    this.group.position.set(bed.x, 0, bed.z);
    this.bud.scale.setScalar(0.4 + 1.3 * grown);
    this.bud.rotation.z = 0.09 * grown * Math.sin(time * 26);
    const wide = RING * (1 - 0.66 * grown);
    this.ring.scale.set(wide, 1, wide);
    this.#run(under, bed, time);
  }

  dispose() {
    this.group.removeFromParent();
    for (const mesh of [this.bud, this.ring, this.root]) mesh.geometry.dispose();
    this.root.dispose();
    this.solid.dispose();
    this.glow.dispose();
  }
}
