// What Backstage has over and on its marks: on each, the local contestant as that class, but for the one they are, and over each door
// the crest of who pays. A figure is a rig stood still and baked into one mesh, as eight that move would cost too much.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLASSES } from '../game/content/index.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { derive } from '../game/derive.js';
import { seasonContestant } from '../game/season.js';
import { sheetAtLevel } from '../game/sheet.js';
import { ContestantRig } from './contestantRig.js';
import { drawCrest } from './crests.js';
import { pictureOf } from './offerView.js';
import { solidMaterial } from './paint.js';

export const DAIS = 0.16; // how high a mark is
const CREST = Object.freeze({ y: 3.05, size: 0.95 });

/** Everything a group draws as one geometry, each part in the plain colour of its material. */
function baked(group) {
  group.updateMatrixWorld(true);
  const parts = [];
  group.traverse((node) => {
    if (!node.isMesh || !node.visible || node.material.transparent || node.material.isShaderMaterial) return;
    const source = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry;
    const part = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) part.setAttribute(name, source.getAttribute(name).clone());
    if (source !== node.geometry) source.dispose();
    const { r, g, b } = node.material.color;
    const colors = new Float32Array(part.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(part.applyMatrix4(node.matrixWorld));
  });
  const geometry = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  return geometry;
}

export class CastView {
  /** `stations` are the marks with where they face, from the floor's plans, and `doors` those out, with who pays in `contracts`. */
  constructor({ scene, materials, stations, doors, contracts }) {
    this.group = new THREE.Group();
    this.group.name = 'Cast';
    scene.add(this.group);
    this.materials = materials;
    this.stations = stations.filter(({ kind }) => kind === 'mark');
    this.cloth = solidMaterial();
    this.figures = new Map(); // class -> { key, mesh }
    this.rings = [];
    for (const { cls, x, z } of this.stations) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 6, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: CLASSES[cls].color, toneMapped: false }));
      ring.position.set(x, DAIS, z);
      this.group.add(ring);
      this.rings.push({ cls, ring });
    }
    for (const { x, z, contract } of doors) {
      const crest = pictureOf((ctx, cell) => drawCrest(ctx, SPONSORS[contracts[contract].reward.sponsor], cell));
      crest.scale.setScalar(CREST.size);
      crest.position.set(x, CREST.y, z + 0.45);
      this.group.add(crest);
    }
  }

  #drop(cls) {
    const { mesh } = this.figures.get(cls);
    mesh.removeFromParent();
    mesh.geometry.dispose();
    this.figures.delete(cls);
  }

  /** Each figure as its class would go on, by the local contestant's file. Built again only when that has changed. */
  sync({ name, look, file, sheet: { race, cls: own } }, time) {
    for (const { cls, x, z, facing } of this.stations) {
      const contestant = seasonContestant({ name, race, look, cls, file });
      const key = contestant.gear.join();
      if (this.figures.has(cls) && this.figures.get(cls).key !== key) this.#drop(cls);
      if (!this.figures.has(cls)) {
        const rig = new ContestantRig(this.materials, { look, race });
        const sheet = sheetAtLevel({ race, cls, level: 1, gear: contestant.gear });
        rig.wear({ sheet, derived: derive(sheet) });
        rig.update(0, 0, { speed: 0, action: 'idle', facing });
        const mesh = new THREE.Mesh(baked(rig.group), this.cloth);
        rig.dispose();
        mesh.castShadow = true;
        mesh.position.set(x, DAIS, z);
        this.group.add(mesh);
        this.figures.set(cls, { key, mesh });
      }
      this.figures.get(cls).mesh.visible = cls !== own;
    }
    for (const { cls, ring } of this.rings) ring.scale.setScalar(cls === own ? 1 + 0.05 * Math.sin(time * 3) : 1);
  }

  dispose() {
    for (const cls of [...this.figures.keys()]) this.#drop(cls);
    this.group.traverse((part) => {
      if (part.isMesh) part.geometry.dispose(); // Every sprite shares one.
      part.material?.map?.dispose();
      part.material?.dispose();
    });
    this.cloth.dispose();
    this.group.removeFromParent();
  }
}
