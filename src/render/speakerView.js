// Draws the people of a floor and the signs on its walls. A person turns to whoever is near,
// and some of them walk. Over the head of whoever has something to say hangs a small light:
// gold for a favour or its pay, pale for news.

import * as THREE from 'three';
import { requireIsHidden } from './hidden.js';
import { buildPerson } from './floorPeople.js';
import { box, glowMaterial, solidMaterial } from './paint.js';

const NOTICE_RANGE = 3.2;
const NEWS_RANGE = 14; // no light is worked out for somebody further off
const NEWS_SECONDS = 0.25; // between two looks at who has something
const LIGHTS = Object.freeze({ pay: 0xffc23a, favour: 0xffc23a, news: 0xbfe6ff });

export class SpeakerView {
  /** `newsOf(speaker)` is what somebody has for the contestant of this screen: PeopleSystem.has. */
  constructor({ scene, speakers, isHidden, newsOf = () => null }) {
    this.newsOf = newsOf;
    this.looked = -Infinity;
    this.isHidden = requireIsHidden(isHidden, 'SpeakerView');
    this.group = new THREE.Group();
    this.group.name = 'Speakers';
    scene.add(this.group);
    this.solidMaterial = solidMaterial();
    this.glowMaterial = glowMaterial();
    this.views = speakers.map((speaker) => this.#build(speaker));
  }

  #build(speaker) {
    const figure = buildPerson(speaker.kind === 'sign' ? 'sign' : speaker.figure ?? speaker.id);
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
    let light = null;
    if (speaker.kind === 'person') {
      figure.solid.computeBoundingBox();
      const top = Math.min(2.6, figure.solid.boundingBox.max.y + 0.42);
      light = new THREE.Mesh(new THREE.OctahedronGeometry(0.13).scale(0.8, 1.25, 0.8), new THREE.MeshBasicMaterial({ toneMapped: false }));
      light.position.y = top;
      light.visible = false;
      root.add(light);
    }
    // Things that are bolted down do not turn.
    return { speaker, root, arm, light, turns: speaker.kind === 'person' && !speaker.fixed };
  }

  sync(body, time, dt) {
    const look = Math.abs(time - this.looked) >= NEWS_SECONDS;
    if (look) this.looked = time;
    for (const { speaker, root, arm, light, turns } of this.views) {
      root.visible = !this.isHidden(speaker);
      root.position.set(speaker.x, speaker.walk ? 0.05 * Math.abs(Math.sin(time * 9)) : 0, speaker.z);
      if (light && look) {
        const news = Math.hypot(body.x - speaker.x, body.z - speaker.z) < NEWS_RANGE ? this.newsOf(speaker) : null;
        light.visible = news !== null;
        if (news) light.material.color.set(LIGHTS[news]);
      }
      if (light) light.rotation.y = time * 1.6;
      if (arm) arm.rotation.x = -0.3 + 0.06 * Math.sin(time * 1.7 + speaker.x);
      if (!turns) continue;
      const near = !speaker.walk && Math.hypot(body.x - speaker.x, body.z - speaker.z) < NOTICE_RANGE;
      const wish = near ? Math.atan2(body.x - speaker.x, body.z - speaker.z) : speaker.facing;
      const off = Math.atan2(Math.sin(wish - root.rotation.y), Math.cos(wish - root.rotation.y));
      root.rotation.y += off * (1 - Math.exp(-6 * dt));
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const { light } of this.views) light?.material.dispose();
    this.group.traverse((object) => object.geometry?.dispose());
    this.solidMaterial.dispose();
    this.glowMaterial.dispose();
  }
}
