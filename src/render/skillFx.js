// The show of skills: what marks a cast, a blink, a blow from behind, a critical hit, a
// pull, a decoy, a Shield with a debt in it. All in the caster's class colour. It reads
// state and listens to events, and changes neither. Shapes that stay in play (zones,
// waves, projectiles) are fieldView.js's.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLASSES } from '../game/content/index.js';
import { decoysOf } from '../game/decoyTargets.js';
import { skillById } from '../game/skills.js';
import { hasStatus } from '../game/statuses.js';
import { skillColor, typeColor } from './fieldView.js';
import { requireIsHidden } from './hidden.js';
import { ICON_SIZE, drawSkillIcon } from './skillIcons.js';

/** The cost from which a skill is one of the big ones, and gets a pillar of light. */
const BIG_COST = 20;
const FINALE_WINDUP = 0.5;
const MAX_FLASHES = 72; // Lightning on everyone in a full room is most of them at once.
const BOLT = 9; // how tall a bolt of lightning is
const SHELL_HEIGHT = 9;
const WELL_SECONDS = 1.8; // as `encore.js` keeps one open
const WELL_RINGS = 0.22; // seconds from one ring going into it to the next
const GHOST_EVERY = 0.07; // seconds between the after-images of someone rushed
const SIGN_SECONDS = 0.75;
const SIGN_HEIGHT = 2.25;
const SIGN_SIZE = 0.62;
const PLAIN = '#dfe8f5';
const GOLD = '#ffd84a';
const UP = Math.PI / 2;

/** Whether a skill is a finale: one its caster stands and winds up for, and that then takes everyone round it. */
const isFinale = ({ windup, shape }) => windup >= FINALE_WINDUP && shape.kind === 'circle' && !shape.range && !shape.duration;

function glow(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, opacity, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/** Someone's outline, for after-images and decoys. */
function figureGeometry() {
  const pieces = [
    new THREE.CapsuleGeometry(0.24, 0.42, 3, 9).translate(0, 0.83, 0),
    new THREE.SphereGeometry(0.23, 10, 8).translate(0, 1.4, 0),
    new THREE.CylinderGeometry(0.085, 0.085, 0.55, 7).translate(-0.13, 0.28, 0),
    new THREE.CylinderGeometry(0.085, 0.085, 0.55, 7).translate(0.13, 0.28, 0),
  ];
  return mergeGeometries(pieces, false);
}

/** A thin sliver, long along x: one cut of a blade. */
function slashGeometry() {
  const shape = new THREE.Shape([[-1, 0], [0, 0.07], [1, 0], [0, -0.07]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry(shape);
}

export class SkillFx {
  /** `sparks(x, y, z, options)` throws sparks; `isHidden` tells whether a point is in a room nobody has seen. */
  constructor({ game, combat, scene, isHidden, sparks }) {
    this.game = game;
    this.combat = combat;
    this.sparks = sparks;
    this.isHidden = requireIsHidden(isHidden, 'SkillFx');
    this.group = new THREE.Group();
    this.group.name = 'SkillFx';
    scene.add(this.group);
    this.ring = new THREE.RingGeometry(0.9, 1, 44).rotateX(-UP);
    this.disc = new THREE.CircleGeometry(1, 44).rotateX(-UP);
    this.pillar = new THREE.CylinderGeometry(1, 1, 1, 22, 1, true).translate(0, 0.5, 0);
    this.streak = new THREE.BoxGeometry(1, 1, 1);
    this.slash = slashGeometry();
    this.figure = figureGeometry();
    this.bubble = new THREE.SphereGeometry(0.95, 18, 12);
    this.flashes = []; // { mesh, material, age, seconds, opacity, from, to, spin, rise }
    this.decoys = new Map(); // decoy id -> { mesh, material }
    this.marks = new Map(); // contestant id -> what stands round it
    this.shells = []; // { x, z, seconds, left, mesh, material }: what an Encore drops from above
    this.wells = []; // { x, z, color, left, since }: an Encore's, while it is open
    this.landings = new Map(); // zone id -> where a delayed one comes down
    this.icons = new Map(); // skill id -> texture
    this.signs = new Map(); // contestant id -> the picture over it
    this.sinceGhost = 0;
    this.#listen(game.events);
  }

  #classColor(id) {
    const cls = this.game.contestants.find((entry) => entry.id === id)?.sheet.cls;
    return (cls && CLASSES[cls].color) || PLAIN;
  }

  #flash(geometry, color, { x, y = 0.09, z, seconds = 0.3, opacity = 0.8, from = [1, 1, 1], to = from, turn = [0, 0, 0], spin = 0 }) {
    if (this.isHidden({ x, z })) return;
    if (this.flashes.length >= MAX_FLASHES) this.#drop(this.flashes.shift());
    const material = glow(color, opacity);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...turn);
    mesh.scale.set(...from);
    mesh.renderOrder = 9;
    this.group.add(mesh);
    this.flashes.push({ mesh, material, age: 0, seconds, opacity, from, to, spin });
  }

  #drop({ mesh, material }) {
    this.group.remove(mesh);
    material.dispose();
  }

  #ringOut(point, radius, color, { seconds = 0.35, from = 0.2, opacity = 0.9 } = {}) {
    this.#flash(this.ring, color, { ...point, seconds, opacity, from: [from, 1, from], to: [radius, 1, radius] });
  }

  #ringIn(point, radius, color) {
    this.#flash(this.ring, color, { ...point, seconds: 0.4, opacity: 0.9, from: [radius, 1, radius], to: [0.5, 1, 0.5] });
  }

  #pillarOf(point, radius, color, height = 5) {
    this.#flash(this.pillar, color, {
      ...point, y: 0, seconds: 0.55, opacity: 0.5, from: [radius, height, radius], to: [radius * 0.15, height * 1.3, radius * 0.15],
    });
  }

  /** A finale winds up: its reach on the floor, and light drawn in from there to whoever is winding. */
  #gather(point, radius, color, seconds) {
    const flat = [radius, 1, radius];
    this.#flash(this.ring, color, { ...point, seconds: seconds * 1.6, opacity: 1, from: flat });
    this.#flash(this.disc, color, { ...point, seconds: seconds * 1.6, opacity: 0.35, from: flat });
    this.#flash(this.ring, '#ffffff', { ...point, seconds, opacity: 0.9, from: flat, to: [0.3, 1, 0.3] });
    this.#flash(this.bubble, color, { ...point, y: 0.9, seconds: seconds * 1.4, opacity: 0.9, from: [0.1, 0.1, 0.1], to: [1.3, 1.3, 1.3] });
  }

  /** And goes off: a dome of light as wide as it reaches, over a floor of it. */
  #goOff({ x, z }, radius, color) {
    const point = { x, z };
    this.#flash(this.bubble, color, { ...point, y: 0, seconds: 0.55, opacity: 0.75, from: [1, 1, 1], to: [radius, radius * 0.7, radius] });
    this.#flash(this.bubble, '#ffffff', { ...point, y: 0, seconds: 0.3, opacity: 0.8, from: [0.5, 0.5, 0.5], to: [radius * 0.55, radius * 0.5, radius * 0.55] });
    this.#flash(this.disc, color, { ...point, seconds: 0.9, opacity: 0.7, from: [radius, 1, radius] });
    this.#pillarOf(point, radius * 0.4, color, 9);
    for (const wide of [0.7, 1, 1.25]) this.#ringOut(point, radius * wide, color, { seconds: 0.35 * wide + 0.15 });
    for (let i = 0; i < 6; i += 1) {
      const turn = (i / 6) * Math.PI * 2;
      this.#burst({ x: x + Math.cos(turn) * radius * 0.5, z: z + Math.sin(turn) * radius * 0.5 }, color, 10, true);
    }
  }

  #ghost({ x, z }, facing, color, seconds = 0.32) {
    this.#flash(this.figure, color, { x, y: 0, z, seconds, opacity: 0.42, turn: [0, facing, 0] });
  }

  /** Two cuts across a target, standing up in the air and facing the camera's corner. */
  #cross({ x, z }, color, size = 0.95, y = 0.95) {
    for (const lean of [0.75, -0.75]) {
      this.#flash(this.slash, color, {
        x, y, z, seconds: 0.2, opacity: 1, turn: [0, Math.PI / 4, lean], from: [size * 0.3, 1.6, 1], to: [size, 0.5, 1],
      });
    }
  }

  #iconOf(skillId) {
    if (!this.icons.has(skillId)) {
      const canvas = document.createElement('canvas');
      canvas.width = ICON_SIZE;
      canvas.height = ICON_SIZE;
      drawSkillIcon(canvas.getContext('2d'), skillId, 0, 0, 1);
      const texture = new THREE.CanvasTexture(canvas);
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      texture.colorSpace = THREE.SRGBColorSpace;
      this.icons.set(skillId, texture);
    }
    return this.icons.get(skillId);
  }

  /** The skill's own picture, over whoever cast it: what it was can be told from across the room. */
  #announce(id, skillId, { x, z }) {
    let sign = this.signs.get(id);
    if (!sign) {
      const material = new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
      sign = { sprite: new THREE.Sprite(material), material, age: 0 };
      sign.sprite.renderOrder = 12;
      this.group.add(sign.sprite);
      this.signs.set(id, sign);
    }
    sign.material.map = this.#iconOf(skillId);
    sign.material.needsUpdate = true;
    sign.age = 0;
    sign.sprite.position.set(x, SIGN_HEIGHT, z);
  }

  #updateSigns(dt) {
    for (const [id, sign] of this.signs) {
      const { sprite, material } = sign;
      sign.age += dt;
      const body = this.game.contestants.find((entry) => entry.id === id)?.body;
      const left = 1 - sign.age / SIGN_SECONDS;
      sprite.visible = left > 0 && Boolean(body?.alive) && !this.isHidden(body);
      if (!sprite.visible) continue;
      const pop = Math.min(1, sign.age / 0.09);
      sprite.scale.setScalar(SIGN_SIZE * (0.5 + 0.5 * pop + 0.25 * Math.sin(pop * Math.PI)));
      sprite.position.set(body.x, SIGN_HEIGHT + 0.35 * (1 - left), body.z);
      material.opacity = Math.min(1, left * 3);
    }
  }

  #burst({ x, z }, color, count = 12, heavy = false) {
    this.sparks(x, 0.9, z, { count, heavy, color });
  }

  #listen(events) {
    const at = (id) => this.game.contestants.find((entry) => entry.id === id)?.body;
    events.on('skillCast', ({ id, skillId, x, z }) => {
      const skill = skillById(skillId);
      if (!skill) return;
      const color = skillColor(skillId);
      this.#announce(id, skillId, { x, z });
      this.#ringIn({ x, z }, 1.1, color);
      this.#burst({ x, z }, color, 6);
      if (isFinale(skill)) this.#gather({ x, z }, skill.shape.radius, color, skill.windup);
      if (skill.cost < BIG_COST) return;
      this.#pillarOf({ x, z }, 0.75, color);
      this.#ringOut({ x, z }, 2.4, this.#classColor(id), { seconds: 0.5 });
    });
    events.on('effectsLanded', ({ id, skillId }) => {
      const skill = skillById(skillId);
      const body = at(id);
      if (!skill || !body) return;
      const pulls = [skill, skill.also].find((record) => record?.effects.some(({ kind }) => kind === 'pull'));
      if (isFinale(skill)) this.#goOff(body, skill.shape.radius, skillColor(skillId));
      if (pulls && !pulls.shape.range) this.#ringIn(body, pulls.shape.radius ?? 3, skillColor(skillId));
    });
    events.on('blink', ({ fromX, fromZ, x, z, id, skillId }) => {
      const color = skillId ? skillColor(skillId) : this.#classColor(id);
      const length = Math.hypot(x - fromX, z - fromZ);
      const facing = Math.atan2(x - fromX, z - fromZ);
      this.#ghost({ x: fromX, z: fromZ }, facing, color, 0.4);
      if (length < 0.2) return;
      this.#flash(this.streak, color, {
        x: (x + fromX) / 2, y: 0.8, z: (z + fromZ) / 2, seconds: 0.24, opacity: 0.8,
        turn: [0, facing, 0], from: [0.34, 0.5, length], to: [0.02, 0.05, length],
      });
      this.#burst({ x, z }, color, 8);
    });
    events.on('shadowStrike', ({ skillId, x, z }) => this.#cross({ x, z }, skillColor(skillId), 1.15));
    events.on('hit', ({ crit, x, z }) => {
      if (!crit) return;
      this.#cross({ x, z }, '#fff3b0', 1.5, 1.1);
      this.#burst({ x, z }, GOLD, 14, true);
    });
    events.on('zoneSpawned', ({ id, skillId, x, z, radius, delay }) => {
      if (delay > 0 && skillById(skillId)) this.landings.set(id, { x, z, radius, color: skillColor(skillId), delay });
    });
    events.on('decoySpawned', ({ x, z, skillId }) => this.#ringOut({ x, z }, 0.9, skillColor(skillId)));
    events.on('decoyBurst', ({ x, z, skillId, radius }) => {
      this.#ringOut({ x, z }, radius, skillColor(skillId));
      this.#pillarOf({ x, z }, radius * 0.5, skillColor(skillId), 2.4);
      this.#burst({ x, z }, skillColor(skillId), 18, true);
    });
    events.on('echoed', ({ x, z, skillId }) => {
      for (const radius of [1.4, 2.1]) this.#ringOut({ x, z }, radius, skillColor(skillId), { seconds: radius * 0.22 });
    });
    events.on('freeCast', ({ x, z }) => { this.#burst({ x, z }, GOLD, 16); this.#ringOut({ x, z }, 1.2, GOLD); });
    events.on('refunded', ({ id }) => {
      const body = at(id);
      if (!body) return;
      this.#ringOut(body, 1.3, '#ffffff');
      this.#burst(body, this.#classColor(id), 10);
    });
    events.on('rushed', ({ id }) => { const body = at(id); if (body) this.#ringOut(body, 1.5, this.#classColor(id)); });
    events.on('stolen', ({ x, z }) => this.#burst({ x, z }, GOLD, 16));
    events.on('restored', ({ id }) => { const body = at(id); if (body) this.#burst(body, '#7cb4ff', 7); });
    events.on('poisonSpread', ({ fromX, fromZ, x, z }) => {
      this.#flash(this.streak, '#9fe04a', {
        x: (x + fromX) / 2, y: 0.7, z: (z + fromZ) / 2, seconds: 0.35, opacity: 0.8,
        turn: [0, Math.atan2(x - fromX, z - fromZ), 0], from: [0.14, 0.14, Math.hypot(x - fromX, z - fromZ)],
      });
    });
    events.on('gearWentOff', ({ type, x, z, radius, points }) => {
      const color = typeColor(type);
      if (!points) {
        this.#ringOut({ x, z }, radius, color, { seconds: 0.3 });
        this.#pillarOf({ x, z }, radius * 0.45, color, 2.2);
        this.#burst({ x, z }, color, 18, true);
        return;
      }
      for (const to of points) {
        this.#flash(this.streak, color, {
          x: (x + to.x) / 2, y: 0.95, z: (z + to.z) / 2, seconds: 0.26, opacity: 0.95,
          turn: [0, Math.atan2(to.x - x, to.z - z), 0], from: [0.13, 0.13, Math.hypot(to.x - x, to.z - z)],
        });
        this.#burst(to, color, 9);
      }
    });
    this.#listenForEncores(events, at);
    events.on('classSigned', ({ id }) => {
      const body = at(id);
      if (!body) return;
      const color = this.#classColor(id);
      this.#pillarOf(body, 1.1, color, 7);
      for (const radius of [1.6, 2.8, 4]) this.#ringOut(body, radius, color, { seconds: radius * 0.25 });
      this.#burst(body, color, 30, true);
    });
  }

  /** A bolt from the ceiling: a hard white core in a wider light. */
  #bolt(point, color) {
    this.#flash(this.streak, '#ffffff', { ...point, y: BOLT / 2, seconds: 0.3, opacity: 1, turn: [0, 0.6, 0.05], from: [0.16, BOLT, 0.16], to: [0.02, BOLT, 0.02] });
    this.#flash(this.streak, color, { ...point, y: BOLT / 2, seconds: 0.45, opacity: 0.8, turn: [0, 0.2, -0.03], from: [0.4, BOLT, 0.4], to: [0.06, BOLT, 0.06] });
    this.#ringOut(point, 1.5, color);
    this.#burst(point, color, 12, true);
  }

  /** The Encores: how each begins, and what each blow of it looks like. `encore.js` tells of them. */
  #listenForEncores(events, at) {
    events.on('encoreBegan', ({ id, act, type, x, z, seconds }) => {
      const body = at(id);
      const color = typeColor(type);
      if (body) {
        this.#pillarOf(body, 0.9, color, 8);
        this.#burst(body, GOLD, 24, true);
      }
      if (act === 'curtain') {
        if (body) this.#ghost(body, body.facing, color, 0.6);
        return;
      }
      if (act === 'well') this.wells.push({ x, z, color, left: WELL_SECONDS, since: WELL_RINGS });
      else this.#gather({ x, z }, act === 'wave' ? 5 : 2.4, color, seconds * 0.55);
    });
    events.on('encoreLanded', ({ act, type, x, z, radius, points }) => {
      const color = typeColor(type);
      if (act === 'wave' || act === 'well') this.#goOff({ x, z }, radius, color);
      else if (act === 'curtain') {
        this.#cross({ x, z }, '#ffffff', 1.7, 1.1);
        this.#ringOut({ x, z }, 1.3, color);
        this.#burst({ x, z }, color, 12, true);
      } else if (act === 'shells') {
        const shell = type === 'blunt' ? GOLD : color;
        this.#pillarOf({ x, z }, radius * 0.6, color, 3);
        this.#ringOut({ x, z }, radius, shell, { seconds: 0.3 });
        this.#burst({ x, z }, shell, 16, true);
      } else if (act === 'verdict') {
        // One for each of them, from above.
        for (const point of points ?? []) {
          this.#pillarOf(point, 0.45, color, 6);
          this.#cross(point, '#ffffff', 1.5, 1.1);
          this.#burst(point, color, 12, true);
        }
      } else {
        for (const point of points ?? []) this.#bolt(point, color);
      }
    });
    events.on('crowdActed', ({ act, points }) => {
      for (const point of points) {
        if (act === 'lightning') this.#bolt(point, typeColor('shock'));
        else {
          this.#pillarOf(point, 0.8, GOLD, 5);
          this.#burst(point, GOLD, 16, true);
        }
      }
    });
    events.on('encoreJump', ({ type, fromX, fromZ, x, z }) => {
      const length = Math.hypot(x - fromX, z - fromZ);
      this.#flash(this.streak, typeColor(type), {
        x: (x + fromX) / 2, y: 1, z: (z + fromZ) / 2, seconds: 0.35, opacity: 1,
        turn: [0, Math.atan2(x - fromX, z - fromZ), 0], from: [0.2, 0.2, length], to: [0.02, 0.02, length],
      });
      this.#burst({ x, z }, typeColor(type), 10);
    });
    events.on('crateLeft', ({ type, x, z, radius, seconds }) => {
      if (this.isHidden({ x, z })) return;
      const flat = [radius, 1, radius];
      this.#flash(this.ring, typeColor(type), { x, z, seconds: seconds * 1.5, opacity: 0.9, from: [0.2, 1, 0.2], to: flat });
      this.#pillarOf({ x, z }, 0.3, typeColor(type), 0.8);
    });
    events.on('encoreShell', ({ x, z, radius, seconds }) => {
      if (this.isHidden({ x, z })) return;
      const flat = [radius, 1, radius];
      this.#flash(this.ring, GOLD, { x, z, seconds: seconds * 1.5, opacity: 1, from: flat, to: flat });
      this.#flash(this.ring, '#ffffff', { x, z, seconds, opacity: 0.8, from: flat, to: [0.2, 1, 0.2] });
      const material = new THREE.MeshBasicMaterial({ color: '#2b2622' });
      const mesh = new THREE.Mesh(this.bubble, material);
      mesh.scale.setScalar(0.32);
      this.group.add(mesh);
      this.shells.push({ x, z, seconds, left: seconds, mesh, material });
    });
  }

  #updateShells(dt) {
    this.shells = this.shells.filter((shell) => {
      shell.left -= dt;
      if (shell.left <= 0) { this.#drop(shell); return false; }
      shell.mesh.position.set(shell.x, 0.3 + SHELL_HEIGHT * (shell.left / shell.seconds), shell.z);
      return true;
    });
  }

  /** While a well is open the light goes into it, ring after ring. */
  #updateWells(dt) {
    this.wells = this.wells.filter((well) => {
      well.left -= dt;
      well.since += dt;
      if (well.since >= WELL_RINGS) {
        well.since = 0;
        this.#ringIn(well, 5.5, well.color);
        this.#flash(this.disc, '#05030f', { x: well.x, y: 0.1, z: well.z, seconds: 0.6, opacity: 1, from: [1.4, 1, 1.4], to: [1.7, 1, 1.7] });
        this.#flash(this.bubble, well.color, { x: well.x, y: 0.2, z: well.z, seconds: 0.4, opacity: 0.7, from: [1.6, 0.9, 1.6], to: [0.2, 0.1, 0.2] });
      }
      return well.left > 0;
    });
  }

  /** A delayed blow comes down: a pillar as wide as its circle. The moment is read off the wait. */
  #updateLandings(dt) {
    for (const [id, landing] of this.landings) {
      landing.delay -= dt;
      if (landing.delay > 0) continue;
      this.landings.delete(id);
      this.#pillarOf(landing, landing.radius * 0.8, landing.color, 4);
      this.#ringOut(landing, landing.radius * 1.1, landing.color, { from: landing.radius * 0.4 });
    }
  }

  #updateFlashes(dt) {
    this.flashes = this.flashes.filter((flash) => {
      flash.age += dt;
      const along = flash.age / flash.seconds;
      if (along >= 1) { this.#drop(flash); return false; }
      const eased = 1 - (1 - along) ** 2;
      flash.mesh.scale.set(...flash.from.map((from, i) => Math.max(0.001, from + (flash.to[i] - from) * eased)));
      flash.mesh.rotation.y += flash.spin * dt;
      flash.material.opacity = flash.opacity * (1 - along);
      return true;
    });
  }

  #updateDecoys(time) {
    const live = decoysOf(this.combat);
    for (const [id, view] of this.decoys) {
      if (live.some((decoy) => decoy.id === id)) continue;
      this.#drop(view);
      this.decoys.delete(id);
    }
    for (const decoy of live) {
      let view = this.decoys.get(decoy.id);
      if (!view) {
        const material = glow(skillColor(decoy.skillId), 0.6);
        view = { material, mesh: new THREE.Mesh(this.figure, material) };
        this.group.add(view.mesh);
        this.decoys.set(decoy.id, view);
      }
      view.mesh.visible = !this.isHidden(decoy);
      view.mesh.position.set(decoy.x, 0.03 * Math.sin(time * 5), decoy.z);
      view.mesh.rotation.y = decoy.facing + 0.25 * Math.sin(time * 3);
      // It flickers as it runs out.
      view.material.opacity = decoy.left < 0.8 ? 0.25 + 0.35 * Math.abs(Math.sin(time * 18)) : 0.55;
    }
  }

  #marksOf(contestant) {
    if (!this.marks.has(contestant.id)) {
      const make = (geometry) => {
        const mesh = new THREE.Mesh(geometry, glow(PLAIN, 0));
        mesh.renderOrder = 7;
        this.group.add(mesh);
        return mesh;
      };
      this.marks.set(contestant.id, { feet: make(this.ring), shield: make(this.bubble), vow: make(this.ring) });
    }
    return this.marks.get(contestant.id);
  }

  /** What stands round each contestant: its class's ring, its Shield and what that has soaked up, a vow. */
  #updateMarks(dt, time) {
    this.sinceGhost += dt;
    const ghosts = this.sinceGhost >= GHOST_EVERY;
    if (ghosts) this.sinceGhost = 0;
    for (const contestant of this.game.contestants) {
      const { body, sheet } = contestant;
      const { feet, shield, vow } = this.#marksOf(contestant);
      const color = this.#classColor(contestant.id);
      const seen = body.alive && !this.isHidden(body);
      feet.visible = seen && sheet.cls !== null;
      feet.material.color.set(color);
      feet.material.opacity = 0.55;
      feet.position.set(body.x, 0.06, body.z);
      feet.scale.setScalar(0.5);

      shield.visible = seen && hasStatus(body, 'shielded');
      const debt = Math.min(1, (body.stored ?? 0) / Math.max(1, body.maxHp * 0.4));
      shield.material.color.set(color).lerp(new THREE.Color('#ffffff'), debt * 0.6);
      shield.material.opacity = 0.1 + 0.14 * debt + 0.03 * Math.sin(time * (4 + 10 * debt));
      shield.position.set(body.x, 0.85, body.z);
      shield.scale.setScalar(1 + 0.12 * debt);

      vow.visible = seen && Boolean(body.vow);
      vow.material.color.set(color).lerp(new THREE.Color('#ffffff'), 0.4);
      vow.material.opacity = 0.7 + 0.3 * Math.sin(time * 8);
      vow.position.set(body.x, 0.07, body.z);
      vow.scale.setScalar(0.9 + 0.08 * Math.sin(time * 8));

      if (ghosts && seen && body.rush > 0 && body.lastSpeed > 0.5) this.#ghost(body, body.facing, color, 0.28);
    }
  }

  update(dt, time) {
    this.#updateLandings(dt);
    this.#updateShells(dt);
    this.#updateWells(dt);
    this.#updateFlashes(dt);
    this.#updateDecoys(time);
    this.#updateSigns(dt);
    this.#updateMarks(dt, time);
  }

  resetFloor() {
    for (const flash of this.flashes) this.#drop(flash);
    for (const shell of this.shells) this.#drop(shell);
    this.flashes = [];
    this.shells = [];
    this.wells = [];
    this.landings.clear();
  }

  getInfo() {
    return { flashes: this.flashes.length, decoys: this.decoys.size };
  }
}
