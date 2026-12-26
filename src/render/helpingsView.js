// The pieces that have come off Second Helping, on the cloth: helpings.js. Each flies off the pie, lies there with
// a pale mark round it that brightens as the time comes for it to go back, and then goes back; or somebody clears it,
// and it is crumbs. Nothing here hurts anybody, so none of it is red. It reads `cloth`, `off` and `under` off the
// monster, and changes nothing.

import * as THREE from 'three';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { requireIsHidden } from './hidden.js';
import { pieceOfPie } from './kitchenFigures.js';
import { glowMaterial, paint, solidMaterial } from './paint.js';
import { FLOOR_MARK_ORDER } from './tideView.js';

const MOST = 24; // Two pies' worth, with those that are on their way.
const OFF_SECONDS = 0.45;
const BACK_SECONDS = 0.55;
const ARC = 2.4;
const FROM = 1.2; // How high up the pie it comes away.
const SIZE = 0.62;
const LYING = 0.05;

export class HelpingsView {
  /** `recipes` makes the crumbs: fxFamilies.js. Without them a piece that is cleared is only gone. */
  constructor({ scene, isHidden, recipes = null }) {
    this.isHidden = requireIsHidden(isHidden, 'HelpingsView');
    this.recipes = recipes;
    this.solid = solidMaterial();
    this.glow = glowMaterial();
    this.pieces = new THREE.InstancedMesh(pieceOfPie(), this.solid, MOST);
    this.pieces.castShadow = true;
    this.marks = new THREE.InstancedMesh(paint(new THREE.TorusGeometry(0.72, 0.045, 5, 28), 0xfff4d8, [0, 0, 0], [Math.PI / 2, 0, 0]), this.glow, MOST);
    this.marks.renderOrder = FLOOR_MARK_ORDER;
    this.group = new THREE.Group();
    this.group.name = 'Helpings';
    this.group.add(this.pieces, this.marks);
    for (const mesh of [this.pieces, this.marks]) Object.assign(mesh, { count: 0, frustumCulled: false });
    this.seen = new Map(); // `monster:piece` -> { x, z, turn, since, leaving, to }
    this.offs = new Map(); // monster id -> how many were off it as it was last looked at
    this.spot = new THREE.Object3D();
    scene.add(this.group);
  }

  #crumbs({ x, z }) {
    if (!this.recipes || this.isHidden({ x, z })) return;
    this.recipes.drops(x, 0.3, z, 8, { color: '#e9b85a', speed: 2.8 });
    this.recipes.puffs(x, 0.2, z, 4, { color: '#f6e0b0', size: 0.24, speed: 1.8 });
  }

  /** `time` is any clock in seconds. */
  sync({ enemies }, time = 0) {
    const lying = new Set();
    const pies = new Map();
    for (const enemy of enemies.values()) {
      if (!enemy.cloth || !LIVE_MONSTERS[enemy.kind]?.helpings) continue;
      pies.set(String(enemy.id), enemy);
      for (const { id, x, z } of enemy.cloth) {
        const key = `${enemy.id}:${id}`;
        lying.add(key);
        if (!this.seen.has(key)) this.seen.set(key, { pie: String(enemy.id), x, z, turn: Math.atan2(enemy.x - x, enemy.z - z), since: time, leaving: false, fromX: enemy.x, fromZ: enemy.z });
      }
    }
    for (const [key, piece] of this.seen) {
      if (lying.has(key) || piece.leaving) continue;
      const pie = pies.get(piece.pie);
      // It has gone back if the pie has more on it than it had, or has got up. If not somebody has cleared it.
      const isBack = pie?.alive && (pie.off < (this.offs.get(piece.pie) ?? 0) || pie.again);
      if (isBack) Object.assign(piece, { leaving: true, since: time });
      else {
        if (pie) this.#crumbs(piece);
        this.seen.delete(key);
      }
    }
    for (const [id, { off = 0 }] of pies) this.offs.set(id, off);
    for (const id of this.offs.keys()) if (!pies.has(id)) this.offs.delete(id);
    this.#draw(pies, time);
  }

  #draw(pies, time) {
    let [count, marked] = [0, 0];
    for (const [key, piece] of this.seen) {
      const pie = pies.get(piece.pie);
      const age = time - piece.since;
      if (piece.leaving && (age >= BACK_SECONDS || !pie)) { this.seen.delete(key); continue; }
      if (count >= MOST || this.isHidden(piece)) continue;
      const along = piece.leaving ? 1 - age / BACK_SECONDS : Math.min(1, age / OFF_SECONDS);
      const [fromX, fromZ] = piece.leaving ? [pie.x, pie.z] : [piece.fromX, piece.fromZ];
      const isUp = along < 1;
      // While the pie is down, what is left shakes harder and harder.
      const shakes = pie?.ebbed ? 0.05 + 0.13 * (1 - pie.under / LIVE_MONSTERS[pie.kind].helpings.after) : 0;
      this.spot.position.set(fromX + (piece.x - fromX) * along, FROM * (1 - along) + ARC * 4 * along * (1 - along) * 0.5, fromZ + (piece.z - fromZ) * along);
      this.spot.rotation.set(isUp ? (1 - along) * 5 : shakes * Math.sin(time * 31 + piece.x * 3), piece.turn, isUp ? 0 : shakes * Math.sin(time * 37 + piece.z * 3));
      this.spot.scale.setScalar(SIZE * (isUp ? 0.7 + 0.3 * along : 1));
      this.spot.updateMatrix();
      this.pieces.setMatrixAt(count, this.spot.matrix);
      count += 1;
      if (isUp) continue;
      this.spot.position.y = LYING;
      this.spot.rotation.set(0, 0, 0);
      this.spot.scale.setScalar(1 + 0.05 * Math.sin(time * 5 + piece.x));
      this.spot.updateMatrix();
      this.marks.setMatrixAt(marked, this.spot.matrix);
      marked += 1;
    }
    this.pieces.count = count;
    this.marks.count = marked;
    this.group.visible = count > 0;
    this.pieces.instanceMatrix.needsUpdate = true;
    this.marks.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.removeFromParent();
    for (const mesh of [this.pieces, this.marks]) { mesh.geometry.dispose(); mesh.dispose(); }
    this.solid.dispose();
    this.glow.dispose();
  }
}
