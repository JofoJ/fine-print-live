// Draws the weapons on offer, a cleared room's or the rack's at the entrance: each floats over
// a ring and turns slowly. The ring of the one that suits this screen's contestant is gold, and
// a beam stands on it. Those of the rack have a step under them. What is only for others is
// not drawn: in a saved world it waits for them.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GEAR } from '../game/content/index.js';
import { suitsRace } from '../game/arms.js';
import { buildWeapon } from './contestantKit.js';
import { requireIsHidden } from './hidden.js';

const PLAIN = 0x9fc4d8;
const BEST = 0xffc23a;
const HEIGHT = 0.75;
const STEP = 0.12;
const SIZE = 1.35;

export class OfferView {
  constructor({ interactables, scene, isHidden }) {
    this.interactables = interactables;
    this.isHidden = requireIsHidden(isHidden, 'OfferView');
    this.group = new THREE.Group();
    this.group.name = 'Offers';
    scene.add(this.group);
    this.drawn = new Map(); // offer id -> { root, weapon }
  }

  #draw({ gearId, x, z, rack = false }, race) {
    const root = new THREE.Group();
    root.name = `Offer:${gearId}`;
    root.position.set(x, 0, z);
    const mesh = (geometry, material, parent) => {
      const made = new THREE.Mesh(geometry, material);
      parent.add(made);
      return made;
    };
    if (rack) {
      const step = mesh(new THREE.CylinderGeometry(0.62, 0.72, STEP, 8), new THREE.MeshStandardMaterial({ color: '#3b3350', roughness: 0.8 }), root);
      step.position.y = STEP / 2;
      step.receiveShadow = true;
    }
    const lift = rack ? STEP : 0;
    const best = suitsRace(gearId, race);
    const color = best ? BEST : PLAIN;
    mesh(new THREE.RingGeometry(0.5, 0.6, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, depthWrite: false,
    }), root).position.y = 0.05 + lift;
    if (best) {
      mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.4, 24, 1, true), new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      }), root).position.y = 1.2;
    }
    const weapon = new THREE.Group();
    weapon.scale.setScalar(SIZE);
    root.add(weapon);
    const { kind, type } = GEAR[gearId].attack;
    const tip = buildWeapon({ kind, type, weapon: gearId }, (limb, hex, pieces, { glow = false, castShadow = false } = {}) => {
      const flat = pieces.map((piece) => (piece.index ? piece.toNonIndexed() : piece));
      const made = mesh(mergeGeometries(flat, false), new THREE.MeshStandardMaterial({
        color: hex, roughness: 0.55, metalness: 0.1, emissive: hex, emissiveIntensity: glow ? 0.75 : 0.25,
      }), weapon);
      made.castShadow = castShadow;
      for (const piece of new Set([...pieces, ...flat])) piece.dispose();
    });
    // It turns about its middle, not its grip.
    for (const part of weapon.children) part.position.y = -tip / 2;
    this.group.add(root);
    return { root, weapon };
  }

  #drop(id) {
    const { root } = this.drawn.get(id);
    root.removeFromParent();
    root.traverse((part) => {
      part.geometry?.dispose();
      part.material?.dispose();
    });
    this.drawn.delete(id);
  }

  /** `contestant` is this screen's. What they left lying as they chose is drawn until the others have chosen too. */
  sync({ id: contestantId, sheet: { race } }, time) {
    const offers = this.interactables.offers.filter(({ forIds }) => forIds.includes(contestantId));
    for (const id of [...this.drawn.keys()]) if (!offers.some((offer) => offer.id === id)) this.#drop(id);
    for (const offer of offers) {
      if (!this.drawn.has(offer.id)) this.drawn.set(offer.id, this.#draw(offer, race));
      const { root, weapon } = this.drawn.get(offer.id);
      root.visible = !this.isHidden(offer);
      root.position.set(offer.x, 0, offer.z); // It may be on a revolve.
      weapon.position.y = HEIGHT + 0.07 * Math.sin(time * 2 + offer.x);
      weapon.rotation.set(0, time * 1.1, 0.5);
    }
  }

  dispose() {
    for (const id of [...this.drawn.keys()]) this.#drop(id);
    this.group.removeFromParent();
  }
}
