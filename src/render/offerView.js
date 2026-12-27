// Draws what is on offer, a cleared room's or the rack's at the entrance. A weapon floats over a ring
// and turns slowly; the ring of the one that suits this screen's contestant is gold, and a beam stands
// on it. Those of the rack have a step under them. What is only for others is not drawn: in a saved
// world it waits for them. The desk of a season's room is one sponsor's crest in a beam of their colour,
// or the picture of an Upgrade or of Coaching.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GEAR } from '../game/content/index.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { suitsRace } from '../game/arms.js';
import { buildWeapon } from './contestantKit.js';
import { requireIsHidden } from './hidden.js';
import { rewardSprite } from './rewardPictures.js';

const PLAIN = 0x9fc4d8;
const BEST = 0xffc23a;
const SKILL = 0xc79bff;
const UPGRADE = 0x74b6ff;
const HEIGHT = 0.75;
const STEP = 0.12;
const SIZE = 1.35;
const CREST = Object.freeze({ size: 1.3, height: 1.25 });

function addMesh(parent, geometry, material) {
  const made = new THREE.Mesh(geometry, material);
  parent.add(made);
  return made;
}

function weaponOf(gearId) {
  const weapon = new THREE.Group();
  weapon.scale.setScalar(SIZE);
  const { kind, type } = GEAR[gearId].attack;
  const tip = buildWeapon({ kind, type, weapon: gearId }, (limb, hex, pieces, { glow = false, castShadow = false } = {}) => {
    const flat = pieces.map((piece) => (piece.index ? piece.toNonIndexed() : piece));
    const made = addMesh(weapon, mergeGeometries(flat, false), new THREE.MeshStandardMaterial({
      color: hex, roughness: 0.55, metalness: 0.1, emissive: hex, emissiveIntensity: glow ? 0.75 : 0.25,
    }));
    made.castShadow = castShadow;
    for (const piece of new Set([...pieces, ...flat])) piece.dispose();
  });
  // It turns about its middle, not its grip.
  for (const part of weapon.children) part.position.y = -tip / 2;
  return weapon;
}

export class OfferView {
  constructor({ interactables, scene, isHidden }) {
    this.interactables = interactables;
    this.isHidden = requireIsHidden(isHidden, 'OfferView');
    this.group = new THREE.Group();
    this.group.name = 'Offers';
    scene.add(this.group);
    this.drawn = new Map(); // what it is drawn as -> { root, float, turns }
  }

  #draw({ gearId, skillId, desk, from, x, z, rack = false }, race) {
    const root = new THREE.Group();
    root.name = `Offer:${gearId ?? from ?? (skillId ? 'coaching' : 'upgrade')}`;
    root.position.set(x, 0, z);
    if (rack) {
      const step = addMesh(root, new THREE.CylinderGeometry(0.62, 0.72, STEP, 8), new THREE.MeshStandardMaterial({ color: '#3b3350', roughness: 0.8 }));
      step.position.y = STEP / 2;
      step.receiveShadow = true;
    }
    const lift = rack ? STEP : 0;
    const best = desk || suitsRace(gearId, race);
    const color = from ? SPONSORS[from].colors.accent : desk ? (skillId ? SKILL : UPGRADE) : best ? BEST : PLAIN;
    const wide = desk ? 1.5 : 1;
    addMesh(root, new THREE.RingGeometry(0.5 * wide, 0.6 * wide, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, depthWrite: false,
    })).position.y = 0.05 + lift;
    if (best) {
      const height = 2.4 * wide;
      addMesh(root, new THREE.CylinderGeometry(0.5 * wide, 0.5 * wide, height, 24, 1, true), new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: desk ? 0.2 : 0.14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      })).position.y = height / 2;
    }
    const float = desk ? rewardSprite(from ? { kind: 'addendum', sponsor: from } : skillId ? { kind: 'coaching', skillId } : { kind: 'upgrade' }, CREST.size) : weaponOf(gearId);
    root.add(float);
    this.group.add(root);
    return { root, float, turns: Boolean(gearId) };
  }

  #drop(id) {
    const { root } = this.drawn.get(id);
    root.removeFromParent();
    root.traverse((part) => {
      if (!part.isSprite) part.geometry?.dispose(); // Every sprite shares one.
      part.material?.map?.dispose();
      part.material?.dispose();
    });
    this.drawn.delete(id);
  }

  /** `contestant` is this screen's. What they left lying as they chose is drawn until the others have chosen too. */
  sync({ id: contestantId, sheet: { race } }, time) {
    const shown = new Map(); // what it is drawn as -> the offer, or the first of those on one desk
    for (const offer of this.interactables.offers.filter(({ forIds }) => forIds.includes(contestantId))) {
      const key = offer.desk ? `desk:${offer.roomId}:${offer.from}` : offer.id;
      if (!shown.has(key)) shown.set(key, offer);
    }
    for (const key of [...this.drawn.keys()]) if (!shown.has(key)) this.#drop(key);
    for (const [key, offer] of shown) {
      if (!this.drawn.has(key)) this.drawn.set(key, this.#draw(offer, race));
      const { root, float, turns } = this.drawn.get(key);
      root.visible = !this.isHidden(offer);
      root.position.set(offer.x, 0, offer.z); // It may be on a revolve.
      float.position.y = (turns ? HEIGHT : CREST.height) + 0.07 * Math.sin(time * 2 + offer.x);
      if (turns) float.rotation.set(0, time * 1.1, 0.5);
    }
  }

  dispose() {
    for (const id of [...this.drawn.keys()]) this.#drop(id);
    this.group.removeFromParent();
  }
}
