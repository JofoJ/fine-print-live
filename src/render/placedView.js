// Draws what lies in a room, lobbed through the Curtain: faint while the room is on
// hold, solid once it is live. What reaches past its own spot has a ring for its reach.
// One that is being aimed is drawn where it would land, in a pale ring, or a red one where it cannot.

import * as THREE from 'three';
import { PLACED } from '../game/placed.js';
import { requireIsHidden } from './hidden.js';

const COLORS = {
  explosive_rune: 0xff8a2a, stasis_plate: 0xb48cff, bottled_puddle: 0x5cb8ff, decoy_hologram: 0x7dffd9,
  warding_chalk: 0xf4f0e0, washing_line: 0xf2ead8, summoning_circle: 0xff6fae, fruit_basket: 0x8fd44a, war_banner: 0xffcf5a,
};
/** A decoy's reach is left out: it goes far past the walls of a room. */
const RINGS = { explosive_rune: PLACED.explosive_rune.radius, war_banner: PLACED.war_banner.radius };
const RING_WIDTH = 0.08;
const FAINT = 0.35;
const AIMED = 'aimed'; // stands in for the id of what is not thrown yet
const MARK = Object.freeze({ free: 0xffe9b0, taken: 0xff4a38 });

/** The solid parts of an item, as [geometry name, scale, height] each. */
const PARTS = {
  explosive_rune: [['ring', [0.4, 1, 0.4], 0.04], ['slab', [0.34, 0.03, 0.08], 0.05], ['slab', [0.08, 0.03, 0.34], 0.05]],
  stasis_plate: [['disc', [0.42, 0.06, 0.42], 0.04], ['ring', [0.36, 1, 0.36], 0.09]],
  bottled_puddle: [['disc', [0.55, 0.02, 0.42], 0.03], ['disc', [0.3, 0.02, 0.5], 0.035]],
  decoy_hologram: [['disc', [0.24, 0.05, 0.24], 0.03], ['disc', [0.2, 0.75, 0.2], 0.55], ['ball', [0.19, 0.19, 0.19], 1.15]],
  summoning_circle: [['ring', [0.55, 1, 0.55], 0.04], ['ring', [0.3, 1, 0.3], 0.04]],
  fruit_basket: [['disc', [0.28, 0.2, 0.28], 0.12], ['ball', [0.12, 0.12, 0.12], 0.28], ['ball', [0.1, 0.1, 0.1], 0.33]],
  war_banner: [['disc', [0.035, 1.7, 0.035], 0.85], ['slab', [0.62, 0.72, 0.03], 1.28]],
};

/** What stands across the way, as [height, thickness, how high its middle is] each. */
const LINES = {
  warding_chalk: [[0.03, 0.12, 0.03], [0.7, 0.02, 0.38]],
  washing_line: [[0.04, 0.04, 1.95], [1.35, 0.05, 1.2]],
};

export class PlacedView {
  constructor({ placed, scene, isHidden }) {
    this.placed = placed;
    this.isHidden = requireIsHidden(isHidden, 'PlacedView');
    this.group = new THREE.Group();
    this.group.name = 'Placed';
    scene.add(this.group);
    this.geometry = {
      ring: new THREE.RingGeometry(0.86, 1, 36).rotateX(-Math.PI / 2),
      disc: new THREE.CylinderGeometry(1, 1, 1, 18),
      slab: new THREE.BoxGeometry(1, 1, 1),
      ball: new THREE.SphereGeometry(1, 10, 8),
    };
    for (const [itemId, radius] of Object.entries(RINGS)) {
      this.geometry[itemId] = new THREE.RingGeometry(radius - RING_WIDTH, radius, 56).rotateX(-Math.PI / 2);
    }
    this.drawn = new Map(); // item id -> { root, material, reach }
    this.mark = new THREE.Mesh(this.geometry.ring, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false }));
    this.mark.renderOrder = 6;
    this.mark.visible = false;
    this.group.add(this.mark);
  }

  #draw({ itemId, x, z, along }) {
    const material = new THREE.MeshLambertMaterial({
      color: COLORS[itemId], emissive: COLORS[itemId], emissiveIntensity: 0.35, transparent: true,
    });
    const root = new THREE.Group();
    root.name = `Placed:${itemId}`;
    root.position.set(x, 0, z);
    const parts = LINES[itemId]?.map(([height, thick, y]) => ['slab', along === 'x' ? [PLACED[itemId].length, height, thick] : [thick, height, PLACED[itemId].length], y])
      ?? PARTS[itemId];
    for (const [shape, scale, height] of parts) {
      const mesh = new THREE.Mesh(this.geometry[shape], material);
      mesh.scale.set(...scale);
      mesh.position.y = height;
      root.add(mesh);
    }
    let reach = null;
    if (RINGS[itemId]) {
      reach = new THREE.Mesh(this.geometry[itemId], new THREE.MeshBasicMaterial({
        color: COLORS[itemId], transparent: true, depthWrite: false, side: THREE.DoubleSide,
      }));
      reach.position.y = 0.05;
      root.add(reach);
    }
    this.group.add(root);
    return { root, material, reach };
  }

  #drop(id) {
    const { root, material, reach } = this.drawn.get(id);
    root.removeFromParent();
    material.dispose();
    reach?.material.dispose();
    this.drawn.delete(id);
  }

  /** `spot` is where a lob would land, from src/shell/lobAim.js. */
  #aim(spot, time) {
    this.mark.visible = Boolean(spot);
    const was = this.drawn.get(AIMED);
    if (was && was.itemId !== spot?.itemId) this.#drop(AIMED);
    if (!spot) return;
    if (!this.drawn.has(AIMED)) this.drawn.set(AIMED, { ...this.#draw(spot), itemId: spot.itemId });
    const { root, material, reach } = this.drawn.get(AIMED);
    root.position.set(spot.x, 0, spot.z);
    material.opacity = spot.free ? 0.8 : FAINT;
    if (reach) reach.material.opacity = 0.4;
    this.mark.position.set(spot.x, 0.07, spot.z);
    this.mark.scale.setScalar(0.75 + 0.06 * Math.sin(time * 5));
    this.mark.material.color.set(spot.free ? MARK.free : MARK.taken);
  }

  sync(rooms, time, spot = null) {
    this.#aim(spot, time);
    const live = new Set(rooms.filter(({ state }) => state === 'live').map(({ id }) => id));
    const here = new Set(this.placed.items.map(({ id }) => id));
    for (const id of [...this.drawn.keys()]) if (id !== AIMED && !here.has(id)) this.#drop(id);
    for (const item of this.placed.items) {
      if (!this.drawn.has(item.id)) this.drawn.set(item.id, this.#draw(item));
      const { root, material, reach } = this.drawn.get(item.id);
      root.visible = !this.isHidden(item);
      const atWork = live.has(item.roomId);
      // About to run out, it blinks.
      const blink = atWork && item.timeLeft !== null && item.timeLeft < 3 ? 0.65 + 0.35 * Math.sin(time * 14) : 1;
      material.opacity = (atWork ? 0.95 : FAINT) * blink;
      if (!reach) continue;
      // A rune that has been set off says so over all it will burn.
      const lit = item.fuse !== null;
      reach.material.opacity = lit ? 0.6 + 0.4 * Math.sin(time * 40) : (atWork ? 0.3 : 0.18);
    }
  }

  dispose() {
    for (const id of [...this.drawn.keys()]) this.#drop(id);
    this.group.removeFromParent();
    this.mark.material.dispose();
    for (const geometry of Object.values(this.geometry)) geometry.dispose();
  }
}
