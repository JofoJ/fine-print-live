// Marks the foe that the local contestant's next shot is meant for, with four pale corners
// round its feet. Who that is, src/game/aiming.js says; this only draws it.

import * as THREE from 'three';
import { requireIsHidden } from './hidden.js';

const COLOR = '#a9f4ff';
const HEIGHT = 0.06;
const CORNERS = 4;
const CORNER_ARC = 0.62; // radians of the circle that one corner covers
const GAP = 0.2; // metres between the foe and the mark
const LAND_SECONDS = 0.12; // how long the mark takes to close in on a new foe

function corners() {
  const positions = [];
  for (let i = 0; i < CORNERS; i += 1) {
    const arc = new THREE.RingGeometry(0.86, 1, 7, 1, (i * Math.PI * 2) / CORNERS - CORNER_ARC / 2, CORNER_ARC).toNonIndexed();
    positions.push(...arc.attributes.position.array);
    arc.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry.rotateX(-Math.PI / 2);
}

export class AimView {
  constructor({ scene, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'AimView');
    this.mark = new THREE.Mesh(corners(), new THREE.MeshBasicMaterial({
      color: COLOR, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    }));
    this.mark.name = 'AimMark';
    this.mark.renderOrder = 6;
    this.mark.visible = false;
    this.foeId = null;
    this.since = 0;
    scene.add(this.mark);
  }

  sync(foe, seconds) {
    const { mark } = this;
    mark.visible = Boolean(foe) && !this.isHidden(foe);
    if (!mark.visible) {
      this.foeId = null;
      return;
    }
    if (foe.id !== this.foeId) Object.assign(this, { foeId: foe.id, since: seconds });
    const landed = Math.min(1, (seconds - this.since) / LAND_SECONDS);
    mark.position.set(foe.x, HEIGHT, foe.z);
    mark.rotation.y = Math.PI / 4;
    mark.scale.setScalar((foe.radius + GAP) * (1.5 - 0.5 * landed));
    mark.material.opacity = 0.85 * landed;
  }

  getInfo() {
    return { foeId: this.foeId };
  }
}
