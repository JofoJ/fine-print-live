// Where the Perennial is to come up next, as it is seen while it is under: a ring round the bed that closes on
// it in time, and a bud in it that grows. Light that bed's lamp and it goes on to another: perennial.js. It
// lies under every warning, reads `nextBed` and `under` off the monster, and changes nothing.

import * as THREE from 'three';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { requireIsHidden } from './hidden.js';
import { ball, cone, glowMaterial, merged, paint, solidMaterial } from './paint.js';
import { FLOOR_MARK_ORDER } from './tideView.js';

const LYING = 0.035;
const RING = 1.5; // Metres round the bed as it is chosen: it closes to a third of that.
const PINK = 0xff7ab8;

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
    this.ring = new THREE.Mesh(paint(new THREE.TorusGeometry(1, 0.05, 6, 48), PINK, [0, 0, 0], [Math.PI / 2, 0, 0]), this.glow);
    this.ring.position.y = LYING;
    this.ring.renderOrder = FLOOR_MARK_ORDER;
    this.group.add(this.bud, this.ring);
    scene.add(this.group);
  }

  /** `time` is any clock in seconds. */
  sync({ growth, enemies }, time = 0) {
    const under = [...enemies.values()].find(({ alive, ebbed, nextBed }) => alive && ebbed && nextBed);
    const bed = under && growth?.lamps.find(({ id }) => id === under.nextBed);
    this.group.visible = Boolean(bed) && !this.isHidden(bed);
    if (!this.group.visible) return;
    const { after } = LIVE_MONSTERS[under.kind].perennial;
    const grown = Math.max(0, Math.min(1, 1 - under.under / after));
    this.group.position.set(bed.x, 0, bed.z);
    this.bud.scale.setScalar(0.25 + 1.15 * grown);
    this.bud.rotation.z = 0.09 * grown * Math.sin(time * 26);
    const wide = RING * (1 - 0.66 * grown);
    this.ring.scale.set(wide, 1, wide);
  }

  dispose() {
    this.group.removeFromParent();
    for (const mesh of [this.bud, this.ring]) mesh.geometry.dispose();
    this.solid.dispose();
    this.glow.dispose();
  }
}
