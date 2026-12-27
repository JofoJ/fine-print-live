// Draws what is on offer, a cleared room's or the rack's at the entrance. A weapon floats over a ring
// and turns slowly; the ring of the one that suits this screen's contestant is gold, and a beam stands
// on it. Those of the rack have a step under them. What is only for others is not drawn: in a saved
// world it waits for them. An Addendum is its sponsor's crest, a Joint Venture both of theirs, over a
// ring in the colour of its rarity, with a beam on a rare one, and a skill is its picture. What swaps
// them for another sponsor's is that one's crest, smaller.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GEAR } from '../game/content/index.js';
import { RARITIES, readAddendum } from '../game/content/live/addenda.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { suitsRace } from '../game/arms.js';
import { buildWeapon } from './contestantKit.js';
import { drawCrest } from './crests.js';
import { requireIsHidden } from './hidden.js';
import { RARITY_COLORS } from './hud/stationSigns.js';
import { drawSkillIcon } from './skillIcons.js';

const PLAIN = 0x9fc4d8;
const BEST = 0xffc23a;
const SKILL = 0xc79bff;
const HEIGHT = 0.75;
const STEP = 0.12;
const SIZE = 1.35;
const CREST = Object.freeze({ pixels: 64, size: 0.85, height: 0.95 });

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

/** A flat picture that always faces the camera, painted by `paint(ctx, cell)` on a grid of 16. */
export function pictureOf(paint) {
  const canvas = document.createElement('canvas');
  canvas.width = CREST.pixels;
  canvas.height = CREST.pixels;
  paint(canvas.getContext('2d'), CREST.pixels / 16);
  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = THREE.NearestFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, toneMapped: false }));
  sprite.scale.setScalar(CREST.size);
  return sprite;
}

/** The crest of whoever gives it, or of two sponsors, one over the corner of the other. */
function drawCrests(ctx, sponsors, cell) {
  if (sponsors.length === 1) {
    drawCrest(ctx, SPONSORS[sponsors[0]], cell);
    return;
  }
  sponsors.forEach((sponsor, i) => {
    ctx.save();
    ctx.translate(i * 6 * cell, i * 6 * cell);
    drawCrest(ctx, SPONSORS[sponsor], cell * 0.625);
    ctx.restore();
  });
}

export class OfferView {
  constructor({ interactables, scene, isHidden }) {
    this.interactables = interactables;
    this.isHidden = requireIsHidden(isHidden, 'OfferView');
    this.group = new THREE.Group();
    this.group.name = 'Offers';
    scene.add(this.group);
    this.drawn = new Map(); // offer id -> { root, float }
  }

  #draw({ gearId, skillId, addendum, redraw, x, z, rack = false }, race) {
    const root = new THREE.Group();
    root.name = `Offer:${gearId ?? skillId ?? addendum?.id ?? 'redraw'}`;
    root.position.set(x, 0, z);
    if (rack) {
      const step = addMesh(root, new THREE.CylinderGeometry(0.62, 0.72, STEP, 8), new THREE.MeshStandardMaterial({ color: '#3b3350', roughness: 0.8 }));
      step.position.y = STEP / 2;
      step.receiveShadow = true;
    }
    const lift = rack ? STEP : 0;
    const words = addendum && readAddendum(addendum);
    const best = addendum ? addendum.rarity >= RARITIES.length - 1 : Boolean(gearId) && suitsRace(gearId, race);
    const color = addendum ? RARITY_COLORS[words.rarity] : skillId ? SKILL : best ? BEST : PLAIN;
    addMesh(root, new THREE.RingGeometry(0.5, 0.6, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, depthWrite: false,
    })).position.y = 0.05 + lift;
    if (best) {
      addMesh(root, new THREE.CylinderGeometry(0.5, 0.5, 2.4, 24, 1, true), new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      })).position.y = 1.2;
    }
    const float = redraw ? pictureOf((ctx, cell) => drawCrest(ctx, SPONSORS[redraw.sponsor], cell * 0.7)) : addendum ? pictureOf((ctx, cell) => drawCrests(ctx, words.sponsors, cell))
      : skillId ? pictureOf((ctx, cell) => drawSkillIcon(ctx, skillId, 0, 0, cell)) : weaponOf(gearId);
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
    const offers = this.interactables.offers.filter(({ forIds }) => forIds.includes(contestantId));
    for (const id of [...this.drawn.keys()]) if (!offers.some((offer) => offer.id === id)) this.#drop(id);
    for (const offer of offers) {
      if (!this.drawn.has(offer.id)) this.drawn.set(offer.id, this.#draw(offer, race));
      const { root, float, turns } = this.drawn.get(offer.id);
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
