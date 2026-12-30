// Draws what an attack leaves in play: zones on the floor, what is lobbed at one, waves
// that spread over the floor and projectiles in the air. The line of a chain or a beam is
// impactFx.js's, with all else that is over in a moment.
// Zones, waves and projectiles are read from the FieldSystem each frame, so whatever it
// drops is gone from the screen as well.

import * as THREE from 'three';
import { CLASSES } from '../game/content/index.js';
import { moveById } from '../game/content/live/monsters.js';
import { recordById } from '../game/items.js';
import { STATUS_COLORS } from './combatView.js';
import { custardPie, gift } from './bookedFigures.js';
import { HazardView } from './hazardView.js';
import { requireIsHidden } from './hidden.js';
import { blackbird, breadArm, greatSpoon, peppercorn, tumbler } from './kitchenFigures.js';
import { solidMaterial } from './paint.js';
import { createEdges, fitEdges } from './roomEdges.js';
import { classColor } from './classColors.js';
import { DANGER, ours } from './sides.js';

const TYPE_COLORS = Object.freeze({
  blunt: '#d8c7a4', sharp: '#ffe8bd', fire: '#ff8a2a', shock: '#7cc4ff', toxic: '#8fd44a', emotional: '#e07ad8',
});
const DEFAULT_COLOR = '#f0e6d2';
const FLIGHT_HEIGHT = 0.9;
const BALL_RADIUS = 0.15;
const CHAIN_WIDTH = 0.08;
const LOB_ARC = 2.2; // how far over the straight line a lobbed ball flies
const ROCK_COLOR = '#8c6a50'; // what is thrown that is heavy
const WAVE_SEGMENTS = 64;
const HARMLESS_COLOR = '#dff4ff';
/** What a contestant leaves on the floor lies under every warning, and under the mark round whoever is aimed at. */
const UNDER = 1.5;

/** The Line Cook is white steel, and half of what it does is fire: that half is drawn as fire. A mark to come back to deals nothing, and is gold. */
const OWN_COLORS = Object.freeze({ sear: '#ff9a45', stoke: '#ff9a45', lap_mark: '#ffd84a', small_flaming_sword: '#ffb35c' });

/** What a contestant leaves wherever it goes, as a share of how strongly ground is drawn: it lies there in most of a fight, and must not cover one. */
const FAINT = Object.freeze({ slow_minute: 0.4, tread: 0.5, first_prize: 0.6 });

/** What a monster spills that neither hurts nor wets anybody. */
const SPILL_COLORS = Object.freeze({ spilled_ink: '#5a5ae0' });

/** What a monster's move looks like in the air, by its id: one that `drops` comes straight down onto its mark, a metre of it for each metre of that, and one that `lands` is there after so many seconds, and lies there for the rest of its wait. */
const THINGS = Object.freeze({
  four_of_the_twenty: { shape: blackbird, flaps: true },
  freshly_ground: { shape: peppercorn, rolls: true },
  parts_with_an_arm: { shape: breadArm },
  under_glass: { shape: tumbler, drops: true, size: 1.7 },
  rest_of_the_set: { shape: tumbler, drops: true, size: 1.7 },
  mind_the_spoon: { shape: greatSpoon, drops: true, size: 1.5 },
  somebody_elses_spoon: { shape: greatSpoon, drops: true, size: 1.5 },
  something_for_you: { shape: gift, lands: 0.6 },
  this_one_is_from_me: { shape: gift, lands: 0.6 },
  sent_back: { shape: gift },
  custard: { shape: custardPie, drops: true, size: 0.9 },
});
/** How high above its mark one begins that drops, and the share of the wait it is out of sight for. */
const DROP_HEIGHT = 7;
const DROPS_AFTER = 0.5;
/** What the floor itself does, and is no monster's move. */
const FLOOR_COLORS = Object.freeze({ hob_ring: '#ff6a1c' });
/** What comes down for the contestants, and is no warning to them: a parcel on its way back. */
const THEIRS = Object.freeze(['sent_back']);

export const typeColor = (type) => ours(TYPE_COLORS[type] ?? DEFAULT_COLOR);

/**
 * The colour of a skill: its class's. One of no class, an item or a monster's move has that of its first damage type,
 * or else of its first status. What is not a monster's is kept clear of the red of a warning.
 */
export function skillColor(skillId) {
  const skill = recordById(skillId);
  if (OWN_COLORS[skillId]) return ours(OWN_COLORS[skillId]);
  if (skill?.cls && CLASSES[skill.cls].color) return classColor(skill.cls);
  const effects = (skill ?? moveById(skillId))?.effects ?? [];
  const type = effects.find(({ kind }) => kind === 'damage')?.type;
  const status = effects.find(({ kind }) => kind === 'status')?.id;
  const color = SPILL_COLORS[skillId] ?? FLOOR_COLORS[skillId] ?? TYPE_COLORS[type] ?? STATUS_COLORS[status] ?? DEFAULT_COLOR;
  return skill ? ours(color) : color;
}

/** The colour of a projectile or a zone: its skill's, and for a basic attack's shot that of what the weapon deals. */
export function shotColor({ skillId, effects = [] }) {
  const type = effects.find(({ kind }) => kind === 'damage')?.type;
  return type && (!skillId || skillId === 'attack') ? typeColor(type) : skillColor(skillId);
}

function overlayMaterial(options) {
  return new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...options });
}

/** A flat ring that `sizeRing` can give any two radii. Its front is full, and it thins to `back` behind. */
function ringGeometry(back) {
  const geometry = new THREE.BufferGeometry();
  const colors = Array.from({ length: (WAVE_SEGMENTS + 1) * 8 }, (_, i) => (i % 8 === 3 ? back : 1));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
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
    this.solid = solidMaterial();
    this.things = new Map(); // the shape of a thing -> its geometry
    this.zones = new Map(); // zone id -> its drawing
    this.waves = new Map(); // wave id -> its drawing
    this.projectiles = new Map(); // projectile id -> its drawing
    this.hazards = new Map(); // hazard id -> its drawing
    this.hazardView = new HazardView();
    this.tubeGeometry = new THREE.TorusGeometry(0.34, 0.11, 8, 20).rotateX(Math.PI / 2);
  }

  /** What a move throws or drops, if it is a thing of its own. */
  #thingOf(skillId) {
    const thing = THINGS[skillId];
    if (!thing) return null;
    if (!this.things.has(thing.shape)) this.things.set(thing.shape, thing.shape());
    const mesh = new THREE.Mesh(this.things.get(thing.shape), this.solid);
    mesh.castShadow = true;
    return mesh;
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
    const shadow = recordById(skillId) || THEIRS.includes(skillId) ? '#000000' : DANGER;
    const under = recordById(skillId) ? UNDER : 0;
    const faint = FAINT[skillId] ?? 1;
    const clippingPlanes = this.#edgesAt(x, z);
    const discMaterial = overlayMaterial({ color: delay > 0 ? shadow : color, opacity: 0.2 * faint, clippingPlanes });
    const rimMaterial = overlayMaterial({ color, opacity: 0.75 * faint, clippingPlanes });
    for (const [geometry, material, order] of [
      [this.discGeometry, discMaterial, 5], [this.rimGeometry, rimMaterial, 6],
    ]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order - under;
      floor.add(mesh);
    }
    const view = { root, discMaterial, edges: clippingPlanes, color, landed: false, owned: [discMaterial, rimMaterial] };
    if (duration > 0 && recordById(skillId)) {
      // What stays turns: spokes on the floor, or blades in the air.
      view.turning = new THREE.Group();
      const material = overlayMaterial({ color, opacity: blades ? 0.95 : 0.28 * faint, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, clippingPlanes });
      const count = blades || 6;
      for (let i = 0; i < count; i += 1) {
        const arm = new THREE.Group();
        arm.rotation.y = (i / count) * Math.PI * 2;
        const piece = new THREE.Mesh(blades ? this.bladeGeometry : this.spokeGeometry, material);
        if (blades) piece.position.set(0, FLIGHT_HEIGHT, radius * 0.8);
        else { piece.scale.set(radius, 1, radius); piece.position.y = 0.01; }
        piece.renderOrder = blades ? 7 : 7 - UNDER - 1;
        arm.add(piece);
        view.turning.add(arm);
      }
      view.turnSpeed = blades ? 7.5 : 0.9;
      root.add(view.turning);
      view.owned.push(material);
    }
    if (THINGS[skillId]?.drops) {
      view.falling = this.#thingOf(skillId);
      view.falling.scale.setScalar(radius * THINGS[skillId].size);
      root.add(view.falling);
    }
    if (throwX === undefined) return view;
    if (THINGS[skillId]) {
      view.ball = this.#thingOf(skillId);
      root.add(view.ball);
      return view;
    }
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

  #createWave({ skillId, x, z, effects }) {
    // The ring of a hammer is of what the hammer deals.
    const color = skillId === 'aftershock' ? shotColor({ effects }) : skillColor(skillId);
    const material = overlayMaterial({ color, opacity: 0.85, vertexColors: true, side: THREE.DoubleSide, clippingPlanes: this.#edgesAt(x, z) });
    // A monster's is a warning, and as wide as it looks: that one stays solid to its back.
    const geometry = ringGeometry(recordById(skillId) ? 0.05 : 0.6);
    const root = new THREE.Mesh(geometry, material);
    root.frustumCulled = false;
    root.renderOrder = recordById(skillId) ? 6 - UNDER : 6;
    return { root, owned: [material, geometry] };
  }

  /** What comes back to its thrower is a ring, to be told from what does not. */
  #createTube() {
    const material = new THREE.MeshStandardMaterial({ color: ours('#ff5a3c'), emissive: ours('#ff5a3c'), emissiveIntensity: 0.45 });
    return { root: new THREE.Mesh(this.tubeGeometry, material), owned: [material] };
  }

  /** A weapon that is thrown: a bright rim round a dark plate, as wide as what it hits. */
  #createDisc(color, radius) {
    const rim = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const plate = new THREE.MeshStandardMaterial({ color: '#c3cbd6', emissive: color, emissiveIntensity: 0.25, roughness: 0.5 });
    const glow = this.materials.getSprite('glint').clone();
    glow.color.set(color);
    glow.opacity = 0.55;
    const root = new THREE.Group();
    const size = radius / 0.45; // the tube is that far out
    const ring = new THREE.Mesh(this.tubeGeometry, rim);
    ring.scale.set(size, size * 0.6, size);
    const sprite = new THREE.Sprite(glow);
    sprite.scale.setScalar(radius * 4.5);
    sprite.renderOrder = 8;
    const middle = new THREE.Mesh(this.boltGeometry, plate);
    middle.scale.set((radius * 1.5) / CHAIN_WIDTH, 0.6, radius * 0.4);
    root.add(ring, middle, sprite);
    return { root, owned: [rim, plate, glow], spins: 16 };
  }

  #createProjectile({ skillId, effects, returns, radius, wall = 0, dirX, dirZ }) {
    if (returns) return skillId === 'attack' ? this.#createDisc(shotColor({ skillId, effects }), radius) : this.#createTube();
    const root = new THREE.Group();
    const color = shotColor({ skillId, effects });
    root.rotation.y = Math.atan2(dirX, dirZ);
    const thing = this.#thingOf(skillId);
    if (thing) {
      root.add(thing);
      return { root, thing, looks: THINGS[skillId], owned: [] };
    }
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
    for (const { id, skillId, x, z, delay, duration, time, harmless, throwX, throwZ, lit = 0 } of zones) {
      const view = this.zones.get(id);
      const { root, discMaterial, ball, falling, turning, turnSpeed } = view;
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
        discMaterial.opacity = (turning ? 0.16 : 0.26) * Math.min(1, (delay + duration - time) * 2);
        if (ball) ball.visible = false;
        continue;
      }
      const along = Math.min(1, (time - lit) / Math.max(1e-6, delay - lit));
      discMaterial.opacity = 0.2 + 0.6 * along;
      if (falling) {
        const down = Math.max(0, (along - DROPS_AFTER) / (1 - DROPS_AFTER));
        falling.visible = down > 0;
        falling.position.y = DROP_HEIGHT * (1 - down * down);
      }
      // From the thrower's hand to the middle of the shadow, turning as it goes.
      const { lands } = THINGS[skillId] ?? {};
      if (ball && lands && time >= lands) {
        // It lies there, and shakes harder as its time runs out.
        const near = (time - lands) / Math.max(1e-6, delay - lands);
        ball.rotation.set(0.12 * near * Math.sin(time * 34), 0.5, 0.12 * near * Math.sin(time * 41));
        ball.position.set(0, 0, 0);
        ball.scale.setScalar(1 + 0.16 * near * Math.abs(Math.sin(time * (6 + 8 * near))));
        continue;
      }
      const gone = lands ? Math.min(1, time / lands) : along;
      ball?.rotation.set(gone * 9, gone * 5, 0);
      ball?.position.set((throwX - x) * (1 - gone), FLIGHT_HEIGHT * (1 - gone) + LOB_ARC * 4 * gone * (1 - gone), (throwZ - z) * (1 - gone));
    }

    this.#match(this.waves, waves, (wave) => this.#createWave(wave));
    for (const { id, x, z, radius, width } of waves) {
      const { root } = this.waves.get(id);
      root.visible = !this.isHidden({ x, z });
      root.position.set(x, 0.07, z);
      sizeRing(root.geometry, Math.max(0, radius - width / 2), radius + width / 2);
    }

    this.#match(this.projectiles, projectiles, (projectile) => this.#createProjectile(projectile));
    for (const { id, x, z, dirX, dirZ } of projectiles) {
      const { root, spins, thing, looks } = this.projectiles.get(id);
      root.visible = !this.isHidden({ x, z });
      root.position.set(x, FLIGHT_HEIGHT, z);
      if (spins) root.rotation.y = this.game.time * spins;
      if (thing) root.rotation.y = Math.atan2(dirX, dirZ);
      if (looks?.flaps) { thing.rotation.z = 0.35 * Math.sin(this.game.time * 22 + id); thing.position.y = 0.12 * Math.sin(this.game.time * 11 + id); }
      if (looks?.rolls) thing.rotation.x = this.game.time * 16;
    }

    this.#match(this.hazards, hazards, (hazard) => this.hazardView.create(hazard));
    for (const hazard of hazards) this.hazardView.pose(this.hazards.get(hazard.id), hazard, this.isHidden);
  }

  /** What is drawn goes with the fields themselves. */
  resetFloor() {
    this.sync();
  }

  getInfo() {
    return { zones: this.zones.size, projectiles: this.projectiles.size };
  }
}
