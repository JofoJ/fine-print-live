// Draws the terms a monster has attached to it: a ring in the rider's colour at its feet, its
// crest turning over its head, and for an underwriter a line to everybody it covers. Its
// name and terms hang over it as text. Reads the monsters, and changes nothing.

import * as THREE from 'three';
import { RIDERS } from '../game/content/live/riders.js';
import { isRoused } from '../game/riders.js';
import { requireIsHidden } from './hidden.js';
import { ball, box, cone, glowMaterial, merged, paint, rod } from './paint.js';

const LABEL_HEIGHT = 2.35;
const TERMS_COLOR = '#fff6dc';

const CRESTS = {
  shield: (c) => [
    box(c, [0.4, 0.28, 0.07], [0, 0.08, 0]), paint(new THREE.ConeGeometry(0.285, 0.26, 4).scale(1, 1, 0.24), c, [0, -0.19, 0], [Math.PI, Math.PI / 4, 0]),
    box('#ffffff', [0.07, 0.26, 0.09], [0, 0.04, 0]), box('#ffffff', [0.22, 0.07, 0.09], [0, 0.08, 0]),
  ],
  pages: (c) => [
    box(c, [0.28, 0.36, 0.04], [-0.08, 0.06, -0.05]), box('#ffffff', [0.28, 0.36, 0.04], [0.07, -0.04, 0.03]),
    ...[0.06, -0.03, -0.12].map((y) => box(c, [0.18, 0.03, 0.02], [0.07, y, 0.06])),
  ],
  fuse: (c) => [ball(c, 0.2, [0, -0.05, 0]), rod('#ffffff', 0.035, 0.16, [0.05, 0.2, 0], [0, 0, -0.35]), cone('#fff3a0', 0.07, 0.16, [0.09, 0.34, 0])],
  clock: (c) => [
    paint(new THREE.TorusGeometry(0.2, 0.045, 6, 20), c, [0, 0, 0]), box('#ffffff', [0.04, 0.16, 0.05], [0, 0.06, 0]), box('#ffffff', [0.13, 0.04, 0.05], [0.05, 0, 0]),
  ],
  loop: (c) => [
    paint(new THREE.TorusGeometry(0.19, 0.05, 6, 20, Math.PI * 1.6), c, [0, 0, 0]), cone('#ffffff', 0.1, 0.17, [0.06, -0.18, 0], [0, 0, Math.PI / 2]),
  ],
  heart: (c) => [
    ball(c, 0.13, [-0.1, 0.09, 0]), ball(c, 0.13, [0.1, 0.09, 0]), cone(c, 0.21, 0.3, [0, -0.1, 0], [Math.PI, 0, 0]),
    box('#ffffff', [0.05, 0.17, 0.3], [0, 0.03, 0]), box('#ffffff', [0.17, 0.05, 0.3], [0, 0.03, 0]),
  ],
  coin: (c) => [paint(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 20), c, [0, 0, 0], [Math.PI / 2, 0, 0]), box('#7a4a00', [0.06, 0.22, 0.09], [0, 0, 0])],
};

/** The labels over monsters with a rider, on top of whatever is over them already. */
export function addRiderNames(labels, enemies) {
  const found = [...labels];
  for (const enemy of enemies.values()) {
    if (!enemy.rider || !enemy.alive) continue;
    const { name, terms, color } = RIDERS[enemy.rider];
    const said = enemy.taken > 0 ? `Holds ${enemy.taken} of your gold` : terms;
    const lines = [{ text: said.toUpperCase(), color: TERMS_COLOR }, { text: name.toUpperCase(), color }];
    const at = found.findIndex(({ x, z }) => x === enemy.x && z === enemy.z);
    const under = at >= 0 ? found.splice(at, 1)[0].lines : [];
    found.push({ x: enemy.x, y: LABEL_HEIGHT, z: enemy.z, lines: [...under, ...lines] });
  }
  return found;
}

export class RiderView {
  constructor({ scene, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'RiderView');
    this.group = new THREE.Group();
    this.group.name = 'Riders';
    scene.add(this.group);
    this.glow = glowMaterial();
    this.ring = new THREE.RingGeometry(0.72, 0.92, 32).rotateX(-Math.PI / 2);
    this.strip = new THREE.PlaneGeometry(0.09, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    this.crests = new Map(); // crest -> its geometry
    this.views = new Map(); // monster id -> its drawing
  }

  #crestOf(crest, color) {
    if (!this.crests.has(crest)) this.crests.set(crest, merged(CRESTS[crest](color)));
    return this.crests.get(crest);
  }

  #create({ id, rider }) {
    const { crest, color } = RIDERS[rider];
    const root = new THREE.Group();
    root.name = `Rider:${id}`;
    const material = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(this.ring, material);
    ring.position.y = 0.05;
    ring.renderOrder = 4;
    const mark = new THREE.Mesh(this.#crestOf(crest, color), this.glow);
    root.add(ring, mark);
    const lines = new THREE.Group(); // Not in `root`: they run from one monster to another.
    this.group.add(root, lines);
    return { root, ring, mark, lines, material };
  }

  #drop(id) {
    const { root, lines, material } = this.views.get(id);
    this.group.remove(root, lines);
    material.dispose();
    this.views.delete(id);
  }

  /** A line along the floor from an underwriter to each it covers. */
  #tether({ lines, material }, enemy, enemies) {
    const covered = [...enemies.values()].filter((other) => other.alive && other.statuses.shielded?.sourceId === enemy.id);
    while (lines.children.length < covered.length) {
      const line = new THREE.Mesh(this.strip, material);
      line.renderOrder = 4;
      lines.add(line);
    }
    lines.children.forEach((line, i) => {
      line.visible = i < covered.length;
      if (!line.visible) return;
      const [dx, dz] = [covered[i].x - enemy.x, covered[i].z - enemy.z];
      line.position.set(enemy.x, 0.055, enemy.z);
      line.rotation.y = Math.atan2(dx, dz);
      line.scale.set(1, 1, Math.max(0.01, Math.hypot(dx, dz)));
    });
  }

  sync(enemies, time) {
    for (const id of [...this.views.keys()]) if (!enemies.get(id)?.alive) this.#drop(id);
    for (const enemy of enemies.values()) {
      if (!enemy.rider || !enemy.alive) continue;
      const view = this.views.get(enemy.id) ?? this.#create(enemy);
      this.views.set(enemy.id, view);
      const shown = !this.isHidden(enemy);
      view.root.visible = shown;
      view.lines.visible = shown;
      if (!shown) continue;
      const roused = enemy.rider === 'penalty' && isRoused(enemy);
      const beat = Math.sin(time * (roused ? 14 : 3));
      view.root.position.set(enemy.x, 0, enemy.z);
      view.ring.scale.setScalar(1 + (roused ? 0.14 : 0.05) * beat);
      view.material.opacity = 0.62 + 0.22 * beat;
      view.mark.position.y = 1.95 + 0.05 * Math.sin(time * 2.6);
      view.mark.rotation.y = time * (roused ? 7 : 1.7);
      if (enemy.rider === 'underwriter') this.#tether(view, enemy, enemies);
    }
  }

  get drawn() { return this.views.size; }
}
