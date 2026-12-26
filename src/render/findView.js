// Draws what somebody asked this screen's contestant to bring, where it lies: the thing, over
// a ring on the floor. A partner who was not asked sees nothing there, and could not take it.

import * as THREE from 'three';
import { GLASSHOUSE_THINGS } from './glasshousePeople.js';
import { HAVEN_THINGS } from './havenFigures.js';
import { requireIsHidden } from './hidden.js';
import { KITCHEN_THINGS } from './kitchenPeople.js';
import { glowMaterial, merged, solidMaterial } from './paint.js';
import { ORBIT_THINGS } from './orbitPeople.js';
import { FOUND_THINGS } from './peopleFigures.js';

const RING = 0x7fd4ff;
export const THINGS = Object.freeze({ ...FOUND_THINGS, ...HAVEN_THINGS, ...ORBIT_THINGS, ...GLASSHOUSE_THINGS, ...KITCHEN_THINGS });

export class FindView {
  constructor({ interactables, scene, isHidden }) {
    this.interactables = interactables;
    this.isHidden = requireIsHidden(isHidden, 'FindView');
    this.group = new THREE.Group();
    this.group.name = 'Finds';
    scene.add(this.group);
    this.solidMaterial = solidMaterial();
    this.glowMaterial = glowMaterial();
    this.ringMaterial = new THREE.MeshBasicMaterial({ color: RING, transparent: true, opacity: 0.9, depthWrite: false });
    this.drawn = new Map(); // find id -> { root, thing }
  }

  #draw({ look, x, z }) {
    const { solid, glow } = THINGS[look]();
    const root = new THREE.Group();
    root.name = `Find:${look}`;
    root.position.set(x, 0, z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.53, 32).rotateX(-Math.PI / 2), this.ringMaterial);
    ring.position.y = 0.05;
    const thing = new THREE.Group();
    thing.scale.setScalar(1.25);
    const body = new THREE.Mesh(merged(solid), this.solidMaterial);
    body.castShadow = true;
    thing.add(body);
    if (glow.length > 0) thing.add(new THREE.Mesh(merged(glow), this.glowMaterial));
    root.add(ring, thing);
    this.group.add(root);
    return { root, thing };
  }

  #drop(id) {
    const { root } = this.drawn.get(id);
    root.removeFromParent();
    root.traverse((part) => part.geometry?.dispose());
    this.drawn.delete(id);
  }

  sync(contestantId, time) {
    const mine = this.interactables.finds.filter(({ forIds }) => forIds.includes(contestantId));
    for (const id of [...this.drawn.keys()]) if (!mine.some((find) => find.id === id)) this.#drop(id);
    for (const find of mine) {
      if (!this.drawn.has(find.id)) this.drawn.set(find.id, this.#draw(find));
      const { root, thing } = this.drawn.get(find.id);
      root.visible = !this.isHidden(find);
      thing.position.y = 0.32 + 0.06 * Math.sin(time * 2);
      thing.rotation.y = time * 0.8;
    }
  }

  dispose() {
    for (const id of [...this.drawn.keys()]) this.#drop(id);
    for (const material of [this.solidMaterial, this.glowMaterial, this.ringMaterial]) material.dispose();
    this.group.removeFromParent();
  }
}
