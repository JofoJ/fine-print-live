// What the Receiver and its removers have hold of, as it is seen: ribbon on posts round every lot of the
// room that is held, and the floor of it hatched, so that it is told by more than its color; a red tag over
// whoever has been tagged; what a Porter has under its arm, over its head; a paper ticket over whoever is
// waiting for their turn; and a green ring round a machine that reads for the contestants. It lies under
// every warning, and reads `lots`, `tagged`, `load`, `waiting` and `turned` off the monsters and changes nothing.

import * as THREE from 'three';
import { requireIsHidden } from './hidden.js';
import { ball, box, glowMaterial, merged, paint, rod, solidMaterial } from './paint.js';
import { FLOOR_MARK_ORDER } from './tideView.js';

const LYING = 0.03; // above the rugs, and below the telegraphs
const INSET = 0.14;
const TAPE_HEIGHT = 0.82;
const GOES_UP = 0.35; // Seconds in which the posts go up.
const RIBBON = 0xe04458;
const RIBBON_DARK = 0x8e2434;
const PAPER = 0xf4eedd;
const BRASS = 0xd8a84c;
const OURS = 0x54f0a0;
const STRIPES = 25;
const HATCHES = 11;
const MOST = { lots: 8, heads: 16 };

/** A ribbon one metre long, striped, with writing nobody will read on the pale ones. */
const tape = () => merged(Array.from({ length: STRIPES }, (_, i) => (
  box(i % 2 ? PAPER : RIBBON, [1 / STRIPES, 0.12, 0.018], [(i + 0.5) / STRIPES - 0.5, 0, 0]))));
const post = () => merged([rod(RIBBON_DARK, 0.035, 0.95, [0, 0.475, 0]), rod(BRASS, 0.13, 0.04, [0, 0.02, 0]), ball(BRASS, 0.065, [0, 0.97, 0])]);

/** Diagonal bands over a square of side 1, cut off at its edges. */
function hatching() {
  const [points, index] = [[], []];
  const cut = (sum) => (sum <= 1 ? [[0, sum], [sum, 0]] : [[sum - 1, 1], [1, sum - 1]]);
  for (let i = 0; i < HATCHES; i += 1) {
    const [near, far] = [(i * 2) / HATCHES, ((i + 0.42) * 2) / HATCHES];
    const ring = [...cut(near), ...(near < 1 && far > 1 ? [[1, 0]] : []), ...cut(far).reverse(), ...(near < 1 && far > 1 ? [[0, 1]] : [])];
    const first = points.length / 3;
    points.push(...ring.flatMap(([x, z]) => [x - 0.5, 0, z - 0.5]));
    for (let j = 1; j < ring.length - 1; j += 1) index.push(first, first + j, first + j + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  return geometry;
}

const tag = () => merged([
  box(RIBBON, [0.26, 0.34, 0.03], [0, 0, 0]), box(PAPER, [0.18, 0.05, 0.036], [0, 0.03, 0]), box(PAPER, [0.18, 0.05, 0.036], [0, -0.07, 0]), box(BRASS, [0.06, 0.06, 0.04], [0, 0.13, 0]), box(RIBBON_DARK, [0.02, 0.16, 0.02], [0, 0.24, 0]),
]);
const ticket = () => merged([box(PAPER, [0.24, 0.3, 0.02], [0, 0, 0]), ...[0.07, 0, -0.07].map((y) => box(0x6a6c78, [0.05, 0.035, 0.026], [0, y, 0])), box(RIBBON, [0.24, 0.05, 0.026], [0, 0.125, 0])]);
const parcel = () => merged([box(BRASS, [0.3, 0.24, 0.3], [0, 0, 0]), box(RIBBON, [0.31, 0.25, 0.06], [0, 0, 0]), box(RIBBON, [0.06, 0.25, 0.31], [0, 0, 0]), ball(RIBBON, 0.07, [0, 0.15, 0])]);
const rolled = () => merged([paint(new THREE.TorusGeometry(0.2, 0.05, 6, 20), 0x9ae0ff, [0, 0, 0], [Math.PI / 2, 0, 0]), box(RIBBON, [0.08, 0.16, 0.16], [0.2, 0, 0])]);
const ring = () => paint(new THREE.TorusGeometry(0.75, 0.045, 6, 32), OURS, [0, 0, 0], [Math.PI / 2, 0, 0]);

export class PossessionView {
  constructor({ scene, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'PossessionView');
    this.group = new THREE.Group();
    this.group.name = 'Possession';
    scene.add(this.group);
    const washed = new THREE.MeshBasicMaterial({ color: RIBBON, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    this.solid = solidMaterial();
    this.glow = glowMaterial();
    const many = (name, geometry, material, count) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      Object.assign(mesh, { name, count: 0, frustumCulled: false });
      this.group.add(mesh);
      return mesh;
    };
    this.parts = {
      floors: many('Hatching', hatching(), washed, MOST.lots),
      tapes: many('Tapes', tape(), this.solid, MOST.lots * 4),
      posts: many('Posts', post(), this.solid, MOST.lots * 4),
      tags: many('Tags', tag(), this.glow, MOST.heads),
      tickets: many('Tickets', ticket(), this.solid, MOST.heads),
      parcels: many('Parcels', parcel(), this.solid, MOST.heads),
      fields: many('Carried fields', rolled(), this.glow, MOST.heads),
      rings: many('Turned', ring(), this.glow, MOST.heads),
    };
    this.parts.floors.renderOrder = FLOOR_MARK_ORDER;
    this.spot = new THREE.Object3D();
  }

  #put(part, x, y, z, { turn = 0, scale = [1, 1, 1] } = {}) {
    const mesh = this.parts[part];
    if (mesh.count >= mesh.instanceMatrix.count) return;
    this.spot.position.set(x, y, z);
    this.spot.rotation.set(0, turn, 0);
    this.spot.scale.set(...scale);
    this.spot.updateMatrix();
    mesh.setMatrixAt(mesh.count, this.spot.matrix);
    mesh.count += 1;
  }

  #fence({ x, z, width, depth, since }) {
    const up = Math.min(1, since / GOES_UP);
    const [cx, cz] = [x + width / 2, z + depth / 2];
    const [halfX, halfZ] = [width / 2 - INSET, depth / 2 - INSET];
    this.#put('floors', cx, LYING, cz, { scale: [halfX * 2, 1, halfZ * 2] });
    for (const side of [-1, 1]) {
      this.#put('tapes', cx, TAPE_HEIGHT * up, cz + side * halfZ, { scale: [halfX * 2, 1, 1] });
      this.#put('tapes', cx + side * halfX, TAPE_HEIGHT * up, cz, { turn: Math.PI / 2, scale: [halfZ * 2, 1, 1] });
      for (const end of [-1, 1]) this.#put('posts', cx + side * halfX, 0, cz + end * halfZ, { scale: [1, Math.max(0.01, up), 1] });
    }
  }

  /** `time` is any clock in seconds, for what hangs in the air. */
  sync({ contestants, enemies }, time = 0) {
    for (const mesh of Object.values(this.parts)) mesh.count = 0;
    const turn = Math.sin(time * 2) * 0.4;
    const bob = Math.sin(time * 3) * 0.05;
    const tagged = new Set();
    for (const enemy of enemies.values()) {
      if (!enemy.alive) continue;
      if (enemy.tagged) tagged.add(enemy.tagged.id);
      for (const lot of enemy.lots ?? []) if (lot.held) this.#fence(lot);
      if (this.isHidden(enemy) || enemy.held) continue;
      if (enemy.waiting) this.#put('tickets', enemy.x, 2.25 + bob, enemy.z, { turn });
      if (enemy.load) this.#put(enemy.load.zone ? 'fields' : 'parcels', enemy.x, 2.85 + bob, enemy.z, { turn: time });
      if (enemy.turned > 0) this.#put('rings', enemy.x, 0.08, enemy.z);
    }
    for (const { id, body } of contestants) if (tagged.has(id) && !body.dead) this.#put('tags', body.x, 2.3 + bob, body.z, { turn });
    for (const mesh of Object.values(this.parts)) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = mesh.count > 0;
    }
  }

  getInfo() {
    return Object.fromEntries(Object.entries(this.parts).map(([name, { count }]) => [name, count]));
  }

  dispose() {
    for (const mesh of Object.values(this.parts)) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    for (const material of [this.solid, this.glow, this.parts.floors.material]) material.dispose();
    this.group.removeFromParent();
  }
}
