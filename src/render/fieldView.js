// Draws what an attack leaves in play: zones on the floor, what is lobbed at one, waves
// that spread over the floor, projectiles in the air, and the line of a chain or a beam.
// Zones, waves and projectiles are read from the FieldSystem each frame, so whatever it
// drops is gone from the screen as well.

import * as THREE from 'three';
import { CLASSES } from '../game/content/index.js';
import { moveById } from '../game/content/live/monsters.js';
import { recordById } from '../game/items.js';
import { STATUS_COLORS } from './combatView.js';
import { HazardView } from './hazardView.js';
import { requireIsHidden } from './hidden.js';
import { createEdges, fitEdges } from './roomEdges.js';

export const CHAIN_FADE_SECONDS = 0.15;

const TYPE_COLORS = Object.freeze({
  blunt: '#d8c7a4', sharp: '#ffe8bd', fire: '#ff8a2a', shock: '#7cc4ff', toxic: '#8fd44a', emotional: '#e07ad8',
});
const DEFAULT_COLOR = '#f0e6d2';
const FLIGHT_HEIGHT = 0.9;
const BALL_RADIUS = 0.15;
const CHAIN_WIDTH = 0.08;
const CHAIN_THICKNESS = 1.4;
const BEAM_THICKNESS = 2; // times a chain's
const LOB_ARC = 2.2; // how far over the straight line a lobbed ball flies
const ROCK_COLOR = '#8c6a50'; // what is thrown that is heavy
const WAVE_SEGMENTS = 64;
const HARMLESS_COLOR = '#dff4ff';
const WARNING_COLOR = '#ff4326';

/** The Line Cook is white steel, and half of what it does is fire: that half is drawn as fire. */
const OWN_COLORS = Object.freeze({ sear: '#ff9a45', stoke: '#ff9a45', small_flaming_sword: '#ffb35c' });

export const typeColor = (type) => TYPE_COLORS[type] ?? DEFAULT_COLOR;

/** The colour of a skill: its class's. One of no class, an item or a monster's move has that of its first damage type, or else of its first status. */
export function skillColor(skillId) {
  const skill = recordById(skillId);
  if (OWN_COLORS[skillId]) return OWN_COLORS[skillId];
  if (skill?.cls && CLASSES[skill.cls].color) return CLASSES[skill.cls].color;
  const effects = (skill ?? moveById(skillId))?.effects ?? [];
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
  /** `isHidden` tells whether a point { x, z } is in a room nobody has seen, and `roomAt(x, z)` which room it is in. */
  constructor({ fields, game, materials, scene, isHidden, roomAt = () => null }) {
    this.fields = fields;
    this.roomAt = roomAt;
    this.isHidden = requireIsHidden(isHidden, 'FieldView');
    this.game = game;
    this.materials = materials;
    this.group = new THREE.Group();
    this.group.name = 'Fields';
    scene.add(this.group);
    this.discGeometry = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    this.rimGeometry = new THREE.RingGeometry(0.95, 1, 40).rotateX(-Math.PI / 2);
    this.ballGeometry = new THREE.SphereGeometry(BALL_RADIUS, 8, 6);
    this.rockGeometry = new THREE.DodecahedronGeometry(BALL_RADIUS);
    this.boltGeometry = new THREE.BoxGeometry(CHAIN_WIDTH, CHAIN_WIDTH, 1);
    this.tailGeometry = new THREE.ConeGeometry(BALL_RADIUS * 1.1, 1.1, 7, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.55);
    this.bladeGeometry = new THREE.OctahedronGeometry(0.5).scale(0.95, 0.12, 0.3);
    this.spokeGeometry = new THREE.RingGeometry(0.62, 0.72, 5, 1, -0.32, 0.64).rotateX(-Math.PI / 2);
    this.zones = new Map(); // zone id -> its drawing
    this.waves = new Map(); // wave id -> its drawing
    this.projectiles = new Map(); // projectile id -> its drawing
    this.hazards = new Map(); // hazard id -> its drawing
    this.hazardView = new HazardView();
    this.tubeGeometry = new THREE.TorusGeometry(0.34, 0.11, 8, 20).rotateX(Math.PI / 2);
    this.chains = []; // { root, material, born }, of a chain or a beam, where `born` is a game time
    game.events.on('chain', ({ points, skillId }) => this.#addBolts(points, skillColor(skillId), CHAIN_THICKNESS));
    game.events.on('beam', ({ points, skillId }) => this.#addBolts(points, skillColor(skillId), BEAM_THICKNESS));
  }

  /** The edges of the room a mark lies in, which it is cut off at. */
  #edgesAt(x, z) {
    const edges = createEdges();
    fitEdges(edges, this.roomAt(x, z));
    return edges;
  }

  #createZone({ skillId, x, z, delay, duration, radius, harmless, throwX, blades = 0 }) {
    const root = new THREE.Group();
    const floor = new THREE.Group(); // sized to the circle
    floor.scale.set(radius, 1, radius);
    root.add(floor);
    const color = harmless ? HARMLESS_COLOR : skillColor(skillId);
    // A delayed circle is the shadow of something on its way down, and red like any warning if a monster sent it.
    const shadow = recordById(skillId) ? '#000000' : WARNING_COLOR;
    const clippingPlanes = this.#edgesAt(x, z);
    const discMaterial = overlayMaterial({ color: delay > 0 ? shadow : color, opacity: 0.2, clippingPlanes });
    const rimMaterial = overlayMaterial({ color, opacity: 0.75, clippingPlanes });
    for (const [geometry, material, order] of [
      [this.discGeometry, discMaterial, 5], [this.rimGeometry, rimMaterial, 6],
    ]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      floor.add(mesh);
    }
    const view = { root, discMaterial, edges: clippingPlanes, color, landed: false, owned: [discMaterial, rimMaterial] };
    if (duration > 0 && recordById(skillId)) {
      // What stays turns: spokes on the floor, or blades in the air.
      view.turning = new THREE.Group();
      const material = overlayMaterial({ color, opacity: blades ? 0.95 : 0.4, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, clippingPlanes });
      const count = blades || 6;
      for (let i = 0; i < count; i += 1) {
        const arm = new THREE.Group();
        arm.rotation.y = (i / count) * Math.PI * 2;
        const piece = new THREE.Mesh(blades ? this.bladeGeometry : this.spokeGeometry, material);
        if (blades) piece.position.set(0, FLIGHT_HEIGHT, radius * 0.8);
        else { piece.scale.set(radius, 1, radius); piece.position.y = 0.01; }
        piece.renderOrder = 7;
        arm.add(piece);
        view.turning.add(arm);
      }
      view.turnSpeed = blades ? 7.5 : 0.9;
      root.add(view.turning);
      view.owned.push(material);
    }
    if (throwX === undefined) return view;
    view.ball = this.#createThrown(skillId);
    view.ball.scale.setScalar(radius * 1.2); // The bigger the crater, the bigger the thing.
    root.add(view.ball);
    view.owned.push(view.ball.material);
    return view;
  }

  /** What is lobbed: a solid thing, unlike what is shot. A heavy one is a rock. */
  #createThrown(skillId) {
    const heavy = Boolean(recordById(skillId)?.heavy);
    const color = heavy ? ROCK_COLOR : skillColor(skillId);
    const material = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: 0.35, roughness: 0.8, flatShading: true,
    });
    return new THREE.Mesh(heavy ? this.rockGeometry : this.ballGeometry, material);
  }

  #createWave({ skillId, x, z }) {
    const material = overlayMaterial({ color: skillColor(skillId), opacity: 0.7, side: THREE.DoubleSide, clippingPlanes: this.#edgesAt(x, z) });
    const geometry = ringGeometry();
    const root = new THREE.Mesh(geometry, material);
    root.frustumCulled = false;
    root.renderOrder = 6;
    return { root, owned: [material, geometry] };
  }

  /** What comes back to its thrower is a ring, to be told from what does not. */
  #createTube() {
    const material = new THREE.MeshStandardMaterial({ color: '#ff5a3c', emissive: '#ff5a3c', emissiveIntensity: 0.45 });
    return { root: new THREE.Mesh(this.tubeGeometry, material), owned: [material] };
  }

  #createProjectile({ skillId, returns, wall = 0, dirX, dirZ }) {
    if (returns) return this.#createTube();
    const root = new THREE.Group();
    const color = skillColor(skillId);
    root.rotation.y = Math.atan2(dirX, dirZ);
    if (wall > 0) return this.#createWall(root, color, wall);
    const ballMaterial = new THREE.MeshBasicMaterial({ color: '#fff3d6', toneMapped: false });
    const glowMaterial = this.materials.getSprite('glint').clone();
    glowMaterial.color.set(color);
    glowMaterial.opacity = 0.9;
    const glow = new THREE.Sprite(glowMaterial);
    glow.scale.setScalar(BALL_RADIUS * 8);
    glow.renderOrder = 8;
    root.add(new THREE.Mesh(this.ballGeometry, ballMaterial), glow);
    if (!recordById(skillId)) return { root, owned: [ballMaterial, glowMaterial] };
    // A skill's leaves a tail behind it, so that where it is going shows.
    const tailMaterial = overlayMaterial({ color, opacity: 0.65, blending: THREE.AdditiveBlending });
    const tail = new THREE.Mesh(this.tailGeometry, tailMaterial);
    tail.renderOrder = 7;
    root.add(tail);
    glow.scale.setScalar(BALL_RADIUS * 11);
    return { root, owned: [ballMaterial, glowMaterial, tailMaterial] };
  }

  /** One that is as wide as a wall: a tall bright sheet, and a paler one after it. */
  #createWall(root, color, width) {
    const owned = [];
    for (const [z, height, opacity] of [[0, 1.7, 0.75], [-0.35, 1.25, 0.4], [-0.7, 0.8, 0.22]]) {
      const material = overlayMaterial({ color, opacity, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const sheet = new THREE.Mesh(this.boltGeometry, material);
      sheet.scale.set(width / CHAIN_WIDTH, height / CHAIN_WIDTH, 0.1);
      sheet.position.set(0, height / 2 - FLIGHT_HEIGHT, z);
      sheet.renderOrder = 8;
      root.add(sheet);
      owned.push(material);
    }
    return { root, owned };
  }

  #addBolts(points, color, thickness = 1) {
    const root = new THREE.Group();
    const material = overlayMaterial({ color });
    for (let i = 1; i < points.length; i += 1) {
      const from = new THREE.Vector3(points[i - 1].x, FLIGHT_HEIGHT, points[i - 1].z);
      const to = new THREE.Vector3(points[i].x, FLIGHT_HEIGHT, points[i].z);
      const bolt = new THREE.Mesh(this.boltGeometry, material);
      bolt.position.lerpVectors(from, to, 0.5);
      bolt.lookAt(to);
      bolt.scale.set(thickness, thickness, from.distanceTo(to));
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
    const { zones, waves, projectiles, hazards = [] } = this.fields;
    this.#match(this.zones, zones, (zone) => this.#createZone(zone));
    for (const { id, x, z, delay, duration, time, harmless, throwX, throwZ, lit = 0 } of zones) {
      const view = this.zones.get(id);
      const { root, discMaterial, ball, turning, turnSpeed } = view;
      root.visible = time >= lit && !this.isHidden({ x, z });
      root.position.set(x, 0.05, z);
      fitEdges(view.edges, this.roomAt(x, z)); // One that follows somebody may go from room to room.
      if (turning) {
        turning.rotation.y = this.game.time * turnSpeed;
        turning.visible = time >= delay;
      }
      // A harmless one never fills in: that is how to tell.
      if (harmless) discMaterial.opacity = 0.06;
      if (harmless || !(delay > 0)) continue;
      if (time >= delay && duration > 0) {
        // It has landed, and what is left of it lies there.
        if (!view.landed) discMaterial.color.set(view.color);
        view.landed = true;
        discMaterial.opacity = (turning ? 0.24 : 0.34) * Math.min(1, (delay + duration - time) * 2);
        if (ball) ball.visible = false;
        continue;
      }
      const along = Math.min(1, (time - lit) / Math.max(1e-6, delay - lit));
      discMaterial.opacity = 0.2 + 0.6 * along;
      // From the thrower's hand to the middle of the shadow, turning as it goes.
      ball?.rotation.set(along * 9, along * 5, 0);
      ball?.position.set(
        (throwX - x) * (1 - along), FLIGHT_HEIGHT * (1 - along) + LOB_ARC * 4 * along * (1 - along),
        (throwZ - z) * (1 - along),
      );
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

    this.#match(this.hazards, hazards, (hazard) => this.hazardView.create(hazard));
    for (const hazard of hazards) this.hazardView.pose(this.hazards.get(hazard.id), hazard, this.isHidden);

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
