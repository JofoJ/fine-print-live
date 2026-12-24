// Draws what an attack leaves in play: zones on the floor, waves that spread over it,
// projectiles in the air, and the line of a chain. All but the chains are read from the
// FieldSystem each frame, so whatever it drops is gone from the screen as well.

import * as THREE from 'three';
import { moveById } from '../game/content/live/monsters.js';
import { skillById } from '../game/skills.js';
import { STATUS_COLORS } from './combatView.js';
import { requireIsHidden } from './hidden.js';

export const CHAIN_FADE_SECONDS = 0.15;

const TYPE_COLORS = Object.freeze({
  blunt: '#d8c7a4', sharp: '#ffe8bd', fire: '#ff8a2a', shock: '#7cc4ff', toxic: '#8fd44a', emotional: '#e07ad8',
});
const DEFAULT_COLOR = '#f0e6d2';
const FLIGHT_HEIGHT = 0.9;
const BALL_RADIUS = 0.15;
const CHAIN_WIDTH = 0.08;
const WAVE_SEGMENTS = 64;
const HARMLESS_COLOR = '#dff4ff';

/** The colour of a skill or a monster's move: that of its first damage type, or else of its first status. */
export function skillColor(skillId) {
  const effects = (skillById(skillId) ?? moveById(skillId))?.effects ?? [];
  const type = effects.find(({ kind }) => kind === 'damage')?.type;
  const status = effects.find(({ kind }) => kind === 'status')?.id;
  return TYPE_COLORS[type] ?? STATUS_COLORS[status] ?? DEFAULT_COLOR;
}

function overlayMaterial(options) {
  return new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...options });
}

/** A flat ring that `sizeRing` can give any two radii. */
function ringGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((WAVE_SEGMENTS + 1) * 6), 3));
  const index = [];
  for (let i = 0; i < WAVE_SEGMENTS * 2; i += 2) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  geometry.setIndex(index);
  return geometry;
}

function sizeRing(geometry, inner, outer) {
  const position = geometry.getAttribute('position');
  for (let i = 0; i <= WAVE_SEGMENTS; i += 1) {
    const angle = (i / WAVE_SEGMENTS) * Math.PI * 2;
    position.setXYZ(i * 2, Math.sin(angle) * inner, 0, Math.cos(angle) * inner);
    position.setXYZ(i * 2 + 1, Math.sin(angle) * outer, 0, Math.cos(angle) * outer);
  }
  position.needsUpdate = true;
}

export class FieldView {
  /** `isHidden` tells whether a point { x, z } is in a room nobody has seen. */
  constructor({ fields, game, materials, scene, isHidden }) {
    this.fields = fields;
    this.isHidden = requireIsHidden(isHidden, 'FieldView');
    this.game = game;
    this.materials = materials;
    this.group = new THREE.Group();
    this.group.name = 'Fields';
    scene.add(this.group);
    this.discGeometry = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    this.rimGeometry = new THREE.RingGeometry(0.95, 1, 40).rotateX(-Math.PI / 2);
    this.ballGeometry = new THREE.SphereGeometry(BALL_RADIUS, 8, 6);
    this.boltGeometry = new THREE.BoxGeometry(CHAIN_WIDTH, CHAIN_WIDTH, 1);
    this.zones = new Map(); // zone id -> its drawing
    this.waves = new Map(); // wave id -> its drawing
    this.projectiles = new Map(); // projectile id -> its drawing
    this.chains = []; // { root, material, born }, where `born` is a game time
    game.events.on('chain', ({ points }) => this.#addChain(points));
  }

  #createZone({ skillId, delay, harmless }) {
    const root = new THREE.Group();
    const color = harmless ? HARMLESS_COLOR : skillColor(skillId);
    // A delayed circle is the shadow of something on its way down.
    const discMaterial = overlayMaterial({ color: delay > 0 ? '#000000' : color, opacity: 0.2 });
    const rimMaterial = overlayMaterial({ color, opacity: 0.75 });
    for (const [geometry, material, order] of [
      [this.discGeometry, discMaterial, 5], [this.rimGeometry, rimMaterial, 6],
    ]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      root.add(mesh);
    }
    return { root, discMaterial, owned: [discMaterial, rimMaterial] };
  }

  #createWave({ skillId }) {
    const material = overlayMaterial({ color: skillColor(skillId), opacity: 0.7, side: THREE.DoubleSide });
    const geometry = ringGeometry();
    const root = new THREE.Mesh(geometry, material);
    root.frustumCulled = false;
    root.renderOrder = 6;
    return { root, owned: [material, geometry] };
  }

  #createProjectile({ skillId }) {
    const root = new THREE.Group();
    const color = skillColor(skillId);
    const ballMaterial = new THREE.MeshBasicMaterial({ color: '#fff3d6', toneMapped: false });
    const glowMaterial = this.materials.getSprite('glint').clone();
    glowMaterial.color.set(color);
    glowMaterial.opacity = 0.9;
    const glow = new THREE.Sprite(glowMaterial);
    glow.scale.setScalar(BALL_RADIUS * 8);
    glow.renderOrder = 8;
    root.add(new THREE.Mesh(this.ballGeometry, ballMaterial), glow);
    return { root, owned: [ballMaterial, glowMaterial] };
  }

  #addChain(points) {
    const root = new THREE.Group();
    const material = overlayMaterial({ color: TYPE_COLORS.shock });
    for (let i = 1; i < points.length; i += 1) {
      const from = new THREE.Vector3(points[i - 1].x, FLIGHT_HEIGHT, points[i - 1].z);
      const to = new THREE.Vector3(points[i].x, FLIGHT_HEIGHT, points[i].z);
      const bolt = new THREE.Mesh(this.boltGeometry, material);
      bolt.position.lerpVectors(from, to, 0.5);
      bolt.lookAt(to);
      bolt.scale.z = from.distanceTo(to);
      bolt.renderOrder = 9;
      root.add(bolt);
    }
    this.group.add(root);
    this.chains.push({ root, material, born: this.game.time });
  }

  #dropChain(chain) {
    this.group.remove(chain.root);
    chain.material.dispose();
  }

  /** Give everything in `list` a drawing, and take away the drawing of what is gone. */
  #match(views, list, create) {
    const ids = new Set(list.map(({ id }) => id));
    for (const [id, { root, owned }] of views) {
      if (ids.has(id)) continue;
      this.group.remove(root);
      for (const each of owned) each.dispose();
      views.delete(id);
    }
    for (const entry of list) {
      if (views.has(entry.id)) continue;
      const view = create(entry);
      this.group.add(view.root);
      views.set(entry.id, view);
    }
  }

  sync() {
    const { zones, waves, projectiles } = this.fields;
    this.#match(this.zones, zones, (zone) => this.#createZone(zone));
    for (const { id, x, z, radius, delay, time, harmless } of zones) {
      const { root, discMaterial } = this.zones.get(id);
      root.visible = !this.isHidden({ x, z });
      root.position.set(x, 0.05, z);
      root.scale.set(radius, 1, radius);
      // A harmless one never fills in: that is how to tell.
      if (harmless) discMaterial.opacity = 0.06;
      else if (delay > 0) discMaterial.opacity = 0.2 + 0.6 * Math.min(1, time / delay);
    }

    this.#match(this.waves, waves, (wave) => this.#createWave(wave));
    for (const { id, x, z, radius, width } of waves) {
      const { root } = this.waves.get(id);
      root.visible = !this.isHidden({ x, z });
      root.position.set(x, 0.07, z);
      sizeRing(root.geometry, Math.max(0, radius - width / 2), radius + width / 2);
    }

    this.#match(this.projectiles, projectiles, (projectile) => this.#createProjectile(projectile));
    for (const { id, x, z } of projectiles) {
      const { root } = this.projectiles.get(id);
      root.visible = !this.isHidden({ x, z });
      root.position.set(x, FLIGHT_HEIGHT, z);
    }

    this.chains = this.chains.filter((chain) => {
      const left = 1 - (this.game.time - chain.born) / CHAIN_FADE_SECONDS;
      chain.material.opacity = Math.max(0, left);
      if (left <= 0) this.#dropChain(chain);
      return left > 0;
    });
  }

  /** Drop the chains when the floor changes; the rest goes with the fields themselves. */
  resetFloor() {
    for (const chain of this.chains) this.#dropChain(chain);
    this.chains = [];
    this.sync();
  }

  getInfo() {
    return { zones: this.zones.size, projectiles: this.projectiles.size, chains: this.chains.length };
  }
}
