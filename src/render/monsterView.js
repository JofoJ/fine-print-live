// Draws the monsters of the live content. One set of motions does for them all: the body
// leans back as it winds up and forward as it strikes, and the arm goes with it.

import * as THREE from 'three';
import { LIVE_MONSTERS, moveOf } from '../game/content/live/monsters.js';
import { requireIsHidden } from './hidden.js';
import { buildFigure } from './officeFigures.js';
import { glowMaterial, solidMaterial } from './paint.js';

const ARM_REST = -0.25;
const SMALL = 0.72; // Half of a split swarm.
const LANDING_SECONDS = 0.14;

const ease = (t) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

export class MonsterView {
  /** `isHidden` tells whether a point { x, z } is in a room nobody has seen. */
  constructor({ scene, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'MonsterView');
    this.group = new THREE.Group();
    this.group.name = 'Monsters';
    scene.add(this.group);
    this.glowMaterial = glowMaterial();
    this.figures = new Map(); // kind -> its figure, shared by all of the kind
    this.views = new Map(); // monster id -> its drawing
    this.drawn = 0;
  }

  #figureOf(kind) {
    if (!this.figures.has(kind)) this.figures.set(kind, buildFigure(kind));
    return this.figures.get(kind);
  }

  #create({ id, kind, x, z }) {
    const figure = this.#figureOf(kind);
    const root = new THREE.Group();
    root.name = `Monster:${id}`;
    const body = new THREE.Group();
    root.add(body);
    // Of its own, so that one that is hit can flash alone.
    const material = solidMaterial();
    material.emissive.set(0xffffff);
    material.emissiveIntensity = 0;
    const add = (parent, geometry) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    };
    add(body, figure.solid);
    if (figure.glow) body.add(new THREE.Mesh(figure.glow, this.glowMaterial));
    let arm = null;
    if (figure.arm) {
      arm = new THREE.Group();
      arm.position.set(...figure.arm.at);
      add(arm, figure.arm.solid);
      body.add(arm);
    }
    this.group.add(root);
    return { root, body, arm, material, figure, phase: (x * 0.7 + z * 1.3) % 6.28, leapt: -9 };
  }

  #pose(view, enemy, time) {
    const { root, body, arm, material, figure, phase } = view;
    const live = LIVE_MONSTERS[enemy.kind];
    const move = moveOf(enemy.kind, enemy.move);
    const scale = live.scale * (enemy.size === 'small' ? SMALL : 1);
    root.position.set(enemy.x, 0, enemy.z);
    root.rotation.y = enemy.facing;

    let lift = figure.hovers ? 0.12 + 0.07 * Math.sin(time * 2.3 + phase) : 0;
    let lean = 0;
    let tilt = 0;
    let turn = 0;
    let swing = ARM_REST;
    let squash = 0;
    if (enemy.state === 'windup') {
      const p = ease(enemy.telegraph);
      lean = -0.22 * p;
      swing = ARM_REST - 2.3 * p;
      squash = 0.1 * p;
      tilt = 0.03 * p * Math.sin(time * 34);
      if (move.leaps) lift += 2.4 * ease((enemy.telegraph - 0.55) / 0.45);
      if (figure.spins) turn = p * p * time * 14;
      if (move.leaps && enemy.telegraph > 0.95) view.leapt = time;
    } else if (enemy.state === 'swing') {
      const p = ease(enemy.swingProgress * 2);
      lean = 0.34 * p;
      swing = -2.5 + 2.7 * p;
      squash = -0.08;
    } else if (enemy.state === 'recover') {
      const p = ease(enemy.stateTime / move.recovery);
      lean = 0.26 * (1 - p);
      swing = 0.2 + (ARM_REST - 0.2) * p;
    } else if (enemy.state === 'stagger') {
      tilt = 0.16 * Math.sin(time * 24 + phase);
      lean = -0.12;
    } else {
      const walking = enemy.moveSpeed > 0.2;
      lift += walking && !figure.hovers ? Math.abs(Math.sin(enemy.walkPhase * 0.9)) * 0.06 : 0;
      tilt = walking ? 0.05 * Math.sin(enemy.walkPhase * 0.9) : 0;
      swing += 0.07 * Math.sin(time * 2 + phase) + (walking ? 0.3 * Math.sin(enemy.walkPhase * 0.9) : 0);
      squash = 0.012 * Math.sin(time * 2.4 + phase);
    }
    if (move?.leaps && enemy.state !== 'windup') lift += 2.4 * Math.max(0, 1 - (time - view.leapt) / LANDING_SECONDS);
    body.position.y = lift;
    body.rotation.set(lean, turn, tilt);
    body.scale.set(scale * (1 + squash * 0.6), scale * (1 - squash), scale * (1 + squash * 0.6));
    if (arm) arm.rotation.x = swing;
    material.emissiveIntensity = Math.min(1, enemy.hitFlash) * 0.8;
    if (enemy.enraged) {
      material.emissive.set(enemy.hitFlash > 0.01 ? 0xffffff : 0xff3a1a);
      material.emissiveIntensity = Math.max(material.emissiveIntensity, 0.12 + 0.06 * Math.sin(time * 7));
    }
  }

  sync(enemies, time) {
    this.drawn = 0;
    const live = [...enemies.values()].filter(({ kind }) => LIVE_MONSTERS[kind]);
    const ids = new Set(live.map(({ id }) => id));
    for (const [id, view] of this.views) {
      if (ids.has(id)) continue;
      this.group.remove(view.root);
      view.material.dispose();
      this.views.delete(id);
    }
    for (const enemy of live) {
      const shown = enemy.alive && !this.isHidden(enemy);
      if (shown && !this.views.has(enemy.id)) this.views.set(enemy.id, this.#create(enemy));
      const view = this.views.get(enemy.id);
      if (!view) continue;
      view.root.visible = shown;
      if (!shown) continue;
      this.#pose(view, enemy, time);
      this.drawn += 1;
    }
  }
}
