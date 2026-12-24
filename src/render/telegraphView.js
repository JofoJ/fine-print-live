// Draws what a monster is about to do on the floor in front of it: the whole of the
// area it will hit, filling up until it does. Red hurts, green helps the other side.

import * as THREE from 'three';
import { moveOf } from '../game/content/live/monsters.js';
import { telegraphOf } from '../game/telegraph.js';
import { requireIsHidden } from './hidden.js';

const HARM = '#ff4326';
const HELP = '#54f0a0';
const HEIGHT = 0.045;
const CLIP_STEP = 0.2;

/** Flat shapes of size 1 that face +z, by a key. A sector's angle is part of its shape. */
function shapeFor(area) {
  if (area.kind === 'strip') return new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  if (area.kind === 'ring') return new THREE.RingGeometry(0.965, 1, 56).rotateX(-Math.PI / 2);
  const half = area.kind === 'sector' ? area.arcHalf : Math.PI;
  // A circle starts at +x and turns toward -z once it is laid flat.
  return new THREE.CircleGeometry(1, 40, -Math.PI / 2 - half, half * 2).rotateX(-Math.PI / 2);
}

/** The longest part of a strip that is over floor. The rest is behind a wall, and hits nobody. */
export function clipStrip(strip, isWall) {
  const at = (along) => ({ x: strip.x + Math.sin(strip.facing) * along, z: strip.z + Math.cos(strip.facing) * along });
  let best = { from: 0, length: 0 };
  let from = 0;
  for (let along = 0; along <= strip.length; along += CLIP_STEP) {
    const { x, z } = at(along);
    if (isWall(x, z)) from = along + CLIP_STEP;
    else if (along - from > best.length) best = { from, length: along - from };
  }
  if (best.length + CLIP_STEP >= strip.length) return strip;
  return { ...strip, ...at(best.from), length: best.length };
}

export class TelegraphView {
  /** `isWall(x, z)` tells whether a wall stands at a point of the floor that is loaded. */
  constructor({ scene, isHidden, isWall }) {
    this.isWall = isWall;
    this.isHidden = requireIsHidden(isHidden, 'TelegraphView');
    this.group = new THREE.Group();
    this.group.name = 'Telegraphs';
    scene.add(this.group);
    this.shapes = new Map();
    this.pool = []; // { root, area, fill }, used from the first each frame
    this.shown = 0;
  }

  #shape(area) {
    const key = area.kind === 'sector' ? `sector:${area.arcHalf}` : area.kind;
    if (!this.shapes.has(key)) this.shapes.set(key, shapeFor(area));
    return this.shapes.get(key);
  }

  #next() {
    if (this.shown === this.pool.length) {
      const layer = (order) => {
        const mesh = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({
          transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
        }));
        mesh.renderOrder = order;
        return mesh;
      };
      const entry = { root: new THREE.Group(), base: layer(5), fill: layer(6) };
      entry.root.add(entry.base, entry.fill);
      this.group.add(entry.root);
      this.pool.push(entry);
    }
    this.shown += 1;
    return this.pool[this.shown - 1];
  }

  /** Draw an area, `progress` of the way to landing. */
  #draw(area, progress) {
    const { root, base, fill } = this.#next();
    const color = area.helps ? HELP : HARM;
    const across = area.kind === 'strip' ? area.width : area.range ?? area.radius;
    const along = area.kind === 'strip' ? area.length : across;
    root.visible = true;
    root.position.set(area.x, HEIGHT, area.z);
    root.rotation.y = area.facing ?? 0;
    for (const mesh of [base, fill]) {
      mesh.geometry = this.#shape(area);
      mesh.material.color.set(color);
    }
    base.scale.set(across, 1, along);
    base.material.opacity = area.kind === 'ring' ? 0.8 : 0.2 + 0.1 * progress;
    // A strip fills along its length, and anything else from its middle.
    fill.scale.set(area.kind === 'strip' ? across : across * progress, 1, along * progress);
    fill.material.opacity = 0.34;
  }

  sync(enemies) {
    this.shown = 0;
    for (const enemy of enemies.values()) {
      if (!enemy.alive || enemy.state !== 'windup' || this.isHidden(enemy)) continue;
      for (const area of telegraphOf(enemy)) {
        this.#draw(area.kind === 'strip' ? clipStrip(area, this.isWall) : area, enemy.telegraph);
      }
      const ally = moveOf(enemy.kind, enemy.move)?.shape.kind === 'aid' ? enemies.get(enemy.allyId) : null;
      if (ally?.alive) this.#draw({ kind: 'disc', helps: true, x: ally.x, z: ally.z, radius: ally.radius + 0.5 }, enemy.telegraph);
    }
    for (const { root } of this.pool.slice(this.shown)) root.visible = false;
  }
}
