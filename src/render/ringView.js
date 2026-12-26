// The rings of the Hob, lit: the coil goes from red to orange as it glows, is brightest while it burns, and
// takes a while to go dark again when it is the next one's turn. The warning itself is the game's own, and is
// drawn by fieldView.js as every other is. It reads `game.rings` and changes nothing.

import * as THREE from 'three';
import { merged, paint } from './paint.js';

const COILS = [0.4, 0.85, 1.3, 1.72]; // as hobRing of kitchenFurniture.js has them
const COOLING = 0.9; // seconds
const COLD = new THREE.Color(0x5a0c04);
const GLOWING = new THREE.Color(0xf04a12);
const HOT = new THREE.Color(0xff9a24);

export class RingView {
  constructor({ scene, dungeon, glowSeconds }) {
    this.rings = dungeon?.rings ?? [];
    this.glowSeconds = glowSeconds;
    this.heat = this.rings.map(() => 0);
    this.group = new THREE.Group();
    this.group.name = 'HobRings';
    scene.add(this.group);
    if (this.rings.length === 0) return;
    this.geometry = merged(COILS.map((r) => paint(new THREE.RingGeometry(r - 0.17, r + 0.03, 32), 0xffffff, [0, 0.022, 0], [-Math.PI / 2, 0, 0])).concat(paint(new THREE.CircleGeometry(1.86, 32), 0xb84030, [0, 0.02, 0], [-Math.PI / 2, 0, 0])));
    this.meshes = this.rings.map(({ x, z }) => {
      const mesh = new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, vertexColors: true }));
      mesh.position.set(x, 0, z);
      mesh.renderOrder = 1; // under every warning
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    });
  }

  sync(rings, seconds, dt) {
    this.rings.forEach(({ id }, i) => {
      const its = rings?.id === id;
      const target = !its ? 0 : rings.phase === 'hot' ? 1 : 0.18 + 0.5 * Math.min(1, rings.clock / this.glowSeconds);
      this.heat[i] = its ? target : Math.max(0, this.heat[i] - dt / COOLING);
      const heat = this.heat[i];
      const { material } = this.meshes[i];
      this.meshes[i].visible = heat > 0.01;
      if (!this.meshes[i].visible) return;
      if (heat < 0.6) material.color.lerpColors(COLD, GLOWING, heat / 0.6);
      else material.color.lerpColors(GLOWING, HOT, (heat - 0.6) / 0.4);
      material.opacity = Math.min(0.94, 0.2 + heat) * (1 + 0.06 * Math.sin(seconds * 17));
    });
  }

  dispose() {
    this.group.removeFromParent();
    this.geometry?.dispose();
    for (const { material } of this.meshes ?? []) material.dispose();
  }
}
