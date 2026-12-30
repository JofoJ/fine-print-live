// Draws what the perks of oddPerks.js have that no field or decoy shows: the ring that
// fills round one who stands its ground, or is there while a cast, a change of school or
// something solid beside it pays, or the next skill is done over, how large somebody has become, the links between joined foes, and the moments a roll
// drags, or a cast is paid for. Reads the state and the events, and changes nothing.

import * as THREE from 'three';
import { requireIsHidden } from './hidden.js';

const GOLD = '#ffd84a';
const PLANTED = '#7dffb0';
const LEANING = '#d8c7a4';
const LINK = '#e07ad8';
const TIDE = '#5cb8ff';
/** What the wheel has given: a blast, Health, MP or time. */
const PRIZE_COLORS = Object.freeze({ blast: '#ff9a45', health: PLANTED, mp: '#6aa8ff', time: '#f4eedd' });
const STAND_RADIUS = 0.78;
const MOST_LINKS = 12;
/** How quickly somebody grows or shrinks to the size they are. */
const RESIZE = 12;

const overlay = (color, opacity) => new THREE.MeshBasicMaterial({
  color, opacity, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});

export class OddPerkView {
  /** `rigOf` gives the model of a contestant by id, or null. */
  constructor({ game, combat, oddPerks, scene, isHidden, sparks, rigOf = () => null }) {
    Object.assign(this, { game, combat, oddPerks, sparks, rigOf });
    this.sizes = {}; // contestant id -> how large it is drawn
    this.isHidden = requireIsHidden(isHidden, 'OddPerkView');
    this.group = new THREE.Group();
    this.group.name = 'OddPerks';
    scene.add(this.group);
    this.ring = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
    this.strip = new THREE.PlaneGeometry(0.07, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    this.stands = new Map(); // contestant id -> its ring
    this.links = Array.from({ length: MOST_LINKS }, () => this.#mesh(this.strip, LINK, 0.75));
    this.tides = []; // { mesh, age, radius }
    game.events.on('dragged', ({ x, z, radius }) => {
      if (this.isHidden({ x, z })) return;
      const mesh = this.#mesh(this.ring, TIDE, 0.9);
      mesh.position.set(x, 0.07, z);
      this.tides.push({ mesh, age: 0, radius });
    });
    game.events.on('undone', ({ x, z }) => this.sparks(x, 1, z, { color: PLANTED, count: 14 }));
    game.events.on('applauded', ({ x, z }) => this.sparks(x, 1.5, z, { color: GOLD, count: 16 }));
    game.events.on('sentBack', ({ x, z }) => this.sparks(x, 1.1, z, { color: LEANING, count: 9 }));
    game.events.on('wheelWon', ({ prize, x, z }) => this.sparks(x, 1.7, z, { color: PRIZE_COLORS[prize], count: 12 }));
    game.events.on('castPaid', ({ x, z }) => this.sparks(x, 1.1, z, { color: GOLD, count: 9 }));
  }

  #mesh(geometry, color, opacity) {
    const mesh = new THREE.Mesh(geometry, overlay(color, opacity));
    mesh.renderOrder = 7;
    mesh.visible = false;
    this.group.add(mesh);
    return mesh;
  }

  /** Small and dim as it fills, bright and full once it pays. */
  #updateStands(time) {
    for (const { id, body, derived } of this.game.contestants) {
      const { paid, cover, alternate } = derived.odd;
      const planted = derived.odd.planted ?? derived.odd.stance;
      const isLarge = this.oddPerks.isNextLarge(id);
      if (!planted && !paid && !cover && !alternate && !isLarge) {
        if (this.stands.has(id)) this.stands.get(id).visible = false; // Whatever it was for has been taken off.
        continue;
      }
      if (!this.stands.has(id)) this.stands.set(id, this.#mesh(this.ring, PLANTED, 0));
      const mesh = this.stands.get(id);
      const share = planted ? (this.oddPerks.still[id] ?? 0) / planted.after : 0;
      const bought = (paid && this.oddPerks.paid[id] > 0) || (alternate && this.oddPerks.changed[id] > 0) || isLarge;
      const leaning = Boolean(this.oddPerks.covered[id]);
      mesh.visible = body.alive && (share > 0.15 || bought || leaning) && !this.isHidden(body);
      if (!mesh.visible) continue;
      const full = share >= 1 || bought || leaning;
      mesh.material.color.set(share >= 1 ? PLANTED : bought ? GOLD : leaning ? LEANING : PLANTED);
      mesh.material.opacity = full ? 0.85 + 0.15 * Math.sin(time * 6) : 0.35;
      mesh.scale.setScalar(STAND_RADIUS * (full ? 1 : 1.7 - 0.7 * share));
      mesh.position.set(body.x, 0.065, body.z);
    }
  }

  #updateSizes(dt) {
    for (const { id } of this.game.contestants) {
      const wanted = this.oddPerks.sizeOf(id);
      const now = this.sizes[id] ?? 1;
      if (now === wanted) continue;
      const next = now + (wanted - now) * Math.min(1, dt * RESIZE);
      this.sizes[id] = Math.abs(next - wanted) < 0.005 ? wanted : next;
      this.rigOf(id)?.resize(this.sizes[id]);
    }
  }

  /** A strip from each joined foe to the next. */
  #updateLinks(time) {
    let used = 0;
    for (const held of Object.values(this.oddPerks.joined)) {
      const foes = Object.keys(held).map((id) => this.combat.byId(id)).filter((foe) => foe?.alive && !this.isHidden(foe));
      for (let i = 1; i < foes.length && used < MOST_LINKS; i += 1) {
        const [from, to] = [foes[i - 1], foes[i]];
        const mesh = this.links[used];
        used += 1;
        mesh.visible = true;
        mesh.position.set(from.x, 0.55, from.z);
        mesh.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
        mesh.scale.set(1, 1, Math.hypot(to.x - from.x, to.z - from.z));
        mesh.material.opacity = 0.6 + 0.2 * Math.sin(time * 9 + i);
      }
    }
    for (let i = used; i < MOST_LINKS; i += 1) this.links[i].visible = false;
  }

  /** The ring closes on where the roll began. */
  #updateTides(dt) {
    this.tides = this.tides.filter((tide) => {
      tide.age += dt / 0.4;
      if (tide.age >= 1) {
        this.group.remove(tide.mesh);
        tide.mesh.material.dispose();
        return false;
      }
      tide.mesh.visible = true;
      tide.mesh.scale.setScalar(tide.radius * (1 - 0.85 * tide.age));
      return true;
    });
  }

  update(dt, time) {
    this.#updateStands(time);
    this.#updateSizes(dt);
    this.#updateLinks(time);
    this.#updateTides(dt);
  }
}
