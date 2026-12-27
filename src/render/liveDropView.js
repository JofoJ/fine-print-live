// The live drop: a crate in its sponsor's colours that falls out of the dark onto a mark
// on the floor, and waits there in a shaft of light until it is picked up. It reads
// `sim.sponsors.drops` and changes nothing.

import * as THREE from 'three';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { ball, box, cone, glowMaterial, merged, paint, rod, solidMaterial } from './paint.js';

const FALL_FROM = 9;
const LID = 0.58;
const SHAFT = 4.2;
const BLAST_SECONDS = 0.4;
const BLAST_RADIUS = 3.2;

/** The mark each sponsor paints on its crates, small, standing up on the lid. */
const CRESTS = {
  flask: (c) => [ball(c, 0.13, [0, 0.13, 0]), rod(c, 0.045, 0.16, [0, 0.31, 0])],
  skull: (c) => [ball(c, 0.14, [0, 0.21, 0]), box(c, [0.15, 0.1, 0.12], [0, 0.08, 0.02])],
  ring: (c) => [paint(new THREE.TorusGeometry(0.14, 0.035, 6, 18), c, [0, 0.19, 0])],
  blade: (c) => [cone(c, 0.055, 0.34, [0, 0.27, 0]), box(c, [0.2, 0.035, 0.05], [0, 0.1, 0])],
  cannon: (c) => [rod(c, 0.07, 0.34, [0, 0.19, 0], [0, 0, 1.1]), ball(c, 0.07, [-0.1, 0.09, 0.08])],
  bolt: (c) => [box(c, [0.06, 0.2, 0.05], [0.03, 0.29, 0], [0, 0, -0.4]), box(c, [0.06, 0.2, 0.05], [-0.03, 0.13, 0], [0, 0, -0.4])],
  crate: (c) => [box(c, [0.18, 0.12, 0.12], [0, 0.07, 0]), box(c, [0.12, 0.12, 0.12], [0, 0.21, 0])],
  coin: (c) => [paint(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 16), c, [0, 0.17, 0], [Math.PI / 2, 0, 0])],
};

function crateParts({ main, trim }) {
  const edge = 0.28;
  return [
    box(main, [0.6, 0.5, 0.6], [0, 0.27, 0]),
    ...[-edge, edge].flatMap((x) => [-edge, edge].map((z) => box(trim, [0.07, 0.54, 0.07], [x, 0.27, z]))),
    ...[0.03, 0.52].flatMap((y) => [-edge, edge].flatMap((at) => [
      box(trim, [0.63, 0.06, 0.07], [0, y, at]), box(trim, [0.07, 0.06, 0.63], [at, y, 0]),
    ])),
  ];
}

/** A shaft of light from the lid up, which fades out as it climbs: it is added, so black is nothing. */
function shaftGeometry() {
  const geometry = new THREE.CylinderGeometry(0.4, 0.3, SHAFT, 16, 1, true).translate(0, 0.55 + SHAFT / 2, 0);
  const at = geometry.getAttribute('position');
  const colors = Array.from({ length: at.count }, (_, i) => (at.getY(i) > 1 ? 0 : 1)).flatMap((c) => [c, c, c]);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

export class LiveDropView {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'LiveDrops';
    scene.add(this.group);
    this.solid = solidMaterial();
    this.glow = glowMaterial();
    this.shaft = shaftGeometry();
    this.ring = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
    this.crates = new Map(); // sponsor id -> its two geometries, built the first time it throws something
    this.shown = new Map(); // drop id -> what is drawn of it
  }

  #crateOf(sponsorId) {
    if (!this.crates.has(sponsorId)) {
      const { colors, crest } = SPONSORS[sponsorId];
      this.crates.set(sponsorId, { solid: merged(crateParts(colors)), glow: merged(CRESTS[crest](colors.trim)) });
    }
    return this.crates.get(sponsorId);
  }

  #light(color, opacity) {
    return new THREE.MeshBasicMaterial({
      color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    });
  }

  #add({ id, sponsorId, x, z, left }) {
    const { solid, glow } = this.#crateOf(sponsorId);
    const { trim } = SPONSORS[sponsorId].colors;
    const root = new THREE.Group();
    root.name = `LiveDrop:${id}`;
    root.position.set(x, 0, z);
    const crate = new THREE.Group();
    const body = new THREE.Mesh(solid, this.solid);
    body.castShadow = true;
    const crest = new THREE.Mesh(glow, this.glow);
    crest.position.y = LID;
    crate.add(body, crest);
    const shaft = new THREE.Mesh(this.shaft, this.#light(trim, 0.16));
    shaft.material.vertexColors = true;
    const mark = new THREE.Mesh(this.ring, this.#light(trim, 0.7));
    mark.position.y = 0.04;
    root.add(crate, shaft, mark);
    this.group.add(root);
    const view = { root, crate, crest, shaft, mark, seconds: Math.max(left, 1e-3), landedAt: null };
    this.shown.set(id, view);
    return view;
  }

  #remove(id) {
    const { root, shaft, mark } = this.shown.get(id);
    this.group.remove(root);
    shaft.material.dispose();
    mark.material.dispose();
    this.shown.delete(id);
  }

  sync(drops, seconds) {
    for (const id of [...this.shown.keys()]) if (!drops.some((drop) => drop.id === id)) this.#remove(id);
    for (const drop of drops) {
      const view = this.shown.get(drop.id) ?? this.#add(drop);
      view.root.position.set(drop.x, 0, drop.z); // It may be on a revolve.
      const fallen = 1 - drop.left / view.seconds;
      if (drop.left > 0) {
        view.crate.position.y = FALL_FROM * (1 - fallen * fallen);
        view.crate.rotation.set(0.5 * (1 - fallen), 3 * (1 - fallen), 0);
        view.mark.scale.setScalar(1.5 - 0.9 * fallen);
        view.shaft.material.opacity = 0.06 + 0.12 * fallen;
        continue;
      }
      view.landedAt ??= seconds;
      const since = seconds - view.landedAt;
      const blast = Math.min(1, since / BLAST_SECONDS);
      view.crate.rotation.set(0, 0, 0);
      view.crate.position.y = 0.16 * Math.abs(Math.sin(blast * Math.PI)) * (1 - blast);
      view.crest.position.y = LID + 0.05 * Math.sin(seconds * 3);
      view.crest.rotation.y = seconds * 1.6;
      view.shaft.material.opacity = 0.16 + 0.05 * Math.sin(seconds * 4);
      view.mark.scale.setScalar(blast < 1 ? 0.6 + (BLAST_RADIUS - 0.6) * blast : 0.75);
      view.mark.material.opacity = blast < 1 ? 0.9 * (1 - blast) : 0.45;
    }
  }

  dispose() {
    for (const id of [...this.shown.keys()]) this.#remove(id);
    for (const { solid, glow } of this.crates.values()) {
      solid.dispose();
      glow.dispose();
    }
    this.crates.clear();
    for (const spent of [this.solid, this.glow, this.shaft, this.ring]) spent.dispose();
    this.scene.remove(this.group);
  }
}
