// What is seen of the running order (billing.js) in a fight: a star who has walked on has a light over them, and the
// floor that the Mill turns is a round of boards. Whose each place is, and the van, are in bookedView.js.
//
// All of it follows from `game.billing` every frame, so a floor that was saved is drawn as it stands. Reads that, and changes nothing.

import * as THREE from 'three';
import { merged, paint } from './paint.js';
import { FLOOR_MARK_ORDER } from './tideView.js';

const { PI } = Math;
const CREAM = 0xfff1dc;
const LIGHT_SECONDS = 5; // that the light stays on a star who has walked on

export class BillingView {
  constructor({ scene, billing }) {
    this.group = new THREE.Group();
    this.group.name = 'Billing';
    scene.add(this.group);
    this.owned = [];
    if (!billing) return;
    const own = (thing) => { this.owned.push(thing); return thing; };
    const flat = own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }));
    const mesh = (geometry, material) => {
      const made = new THREE.Mesh(own(geometry), material);
      this.group.add(made);
      return made;
    };

    const cone = own(new THREE.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.light = mesh(new THREE.CylinderGeometry(0.25, 1.2, 6, 20, 1, true).translate(0, 3, 0), cone);
    this.light.visible = false;
    this.lit = { id: null, since: 0 };

    const boards = Array.from({ length: 12 }, (_, i) => paint(new THREE.RingGeometry(0.3, 1, 4, 1, (i / 12) * PI * 2, PI / 6), i % 2 ? 0xb98a5a : 0x7c5a3c, [0, 0.022, 0], [-PI / 2, 0, 0]));
    this.round = mesh(merged(boards), flat);
    this.round.renderOrder = FLOOR_MARK_ORDER - 1;
    this.round.visible = false;
  }

  sync(billing, enemies, seconds) {
    if (!billing || !this.light) return;
    this.#syncLight(billing.on, enemies, seconds);
    this.#syncRound(billing.last?.round ?? null);
  }

  #syncLight(on, enemies, seconds) {
    const id = on?.booked ? on.star : null;
    if (id !== this.lit.id) this.lit = { id, since: seconds };
    const star = id === null ? null : enemies.get(id);
    this.light.visible = Boolean(star?.alive) && seconds - this.lit.since < LIGHT_SECONDS;
    if (this.light.visible) this.light.position.set(star.x, 0, star.z);
  }

  #syncRound(round) {
    this.round.visible = Boolean(round);
    if (!round) return;
    const { x, z, radius, phase, left } = round;
    this.round.position.set(x, 0, z);
    this.round.scale.set(radius, 1, radius);
    // As fast as whoever stands on it goes: `left` runs out with the turn.
    if (phase === 'lit') this.turnsIn = null;
    else this.turnsIn ??= left;
    this.round.rotation.y = this.turnsIn ? PI * (1 - Math.max(0, left) / this.turnsIn) : 0;
  }

  getInfo() {
    return { light: Boolean(this.light?.visible), round: Boolean(this.round?.visible) };
  }

  dispose() {
    this.group.removeFromParent();
    for (const thing of this.owned) thing.dispose();
  }
}
