// Draws the people of a floor and the signs on its walls. A person turns to whoever is near.

import * as THREE from 'three';
import { requireIsHidden } from './hidden.js';
import { buildPerson } from './floorPeople.js';
import { box, glowMaterial, solidMaterial } from './paint.js';

const NOTICE_RANGE = 3.2;

export class SpeakerView {
  constructor({ scene, speakers, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'SpeakerView');
    this.group = new THREE.Group();
    this.group.name = 'Speakers';
    scene.add(this.group);
    this.solidMaterial = solidMaterial();
    this.glowMaterial = glowMaterial();
    this.views = speakers.map((speaker) => this.#build(speaker));
  }

  #build(speaker) {
    const figure = buildPerson(speaker.kind === 'sign' ? 'sign' : speaker.id);
    const root = new THREE.Group();
    root.name = `Speaker:${speaker.id}`;
    root.position.set(speaker.x, 0, speaker.z);
    root.rotation.y = speaker.facing;
    const add = (geometry, material, at = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...at);
      mesh.castShadow = material === this.solidMaterial;
      mesh.receiveShadow = mesh.castShadow;
      root.add(mesh);
      return mesh;
    };
    add(figure.solid, this.solidMaterial);
    if (figure.glow) add(figure.glow, this.glowMaterial);
    if (speaker.post) add(box(0x5e432c, [0.12, 1.5, 0.12], [0, 0.75, -0.08]), this.solidMaterial);
    const arm = figure.arm ? add(figure.arm.solid, this.solidMaterial, figure.arm.at) : null;
    this.group.add(root);
    // Things that are bolted down do not turn.
    return { speaker, root, arm, turns: speaker.kind === 'person' && !speaker.fixed };
  }

  sync(body, time, dt) {
    for (const { speaker, root, arm, turns } of this.views) {
      root.visible = !this.isHidden(speaker);
      if (arm) arm.rotation.x = -0.3 + 0.06 * Math.sin(time * 1.7 + speaker.x);
      if (!turns) continue;
      const near = Math.hypot(body.x - speaker.x, body.z - speaker.z) < NOTICE_RANGE;
      const wish = near ? Math.atan2(body.x - speaker.x, body.z - speaker.z) : speaker.facing;
      const off = Math.atan2(Math.sin(wish - root.rotation.y), Math.cos(wish - root.rotation.y));
      root.rotation.y += off * (1 - Math.exp(-6 * dt));
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((object) => object.geometry?.dispose());
    this.solidMaterial.dispose();
    this.glowMaterial.dispose();
  }
}
