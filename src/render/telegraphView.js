// Draws what a monster is about to do on the floor in front of it: the whole of the
// area it will hit, filling up until it does, and a flash as it lands. Red hurts, green
// helps the other side, and a pale rim is round the one place that is safe.

import * as THREE from 'three';
import { moveOf } from '../game/content/live/monsters.js';
import { risingOf, sweepsOf, telegraphOf } from '../game/telegraph.js';
import { comfort } from './comfort.js';
import { requireIsHidden } from './hidden.js';
import { createEdges, fitEdges } from './roomEdges.js';
import { DANGER } from './sides.js';

const HARM = DANGER;
const HELP = '#54f0a0';
const SAFE = '#fff2c0';
const HEIGHT = 0.045;
const FLASH_SECONDS = 0.16;
const CLIP_STEP = 0.2;

/** Flat shapes of size 1 that face +z, by a key. A sector's angle is part of its shape. */
function shapeFor(area) {
  if (area.kind === 'strip') return new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  if (area.kind === 'ring') return new THREE.RingGeometry(0.965, 1, 56).rotateX(-Math.PI / 2);
  if (area.kind === 'donut') return new THREE.RingGeometry(area.inner / area.radius, 1, 64).rotateX(-Math.PI / 2);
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
  /** `isWall(x, z)` tells whether a wall stands at a point of the floor that is loaded, and `roomAt(x, z)` which room it is in. */
  constructor({ scene, isHidden, isWall, roomAt = () => null }) {
    this.isWall = isWall;
    this.roomAt = roomAt;
    this.isHidden = requireIsHidden(isHidden, 'TelegraphView');
    this.group = new THREE.Group();
    this.group.name = 'Telegraphs';
    scene.add(this.group);
    this.shapes = new Map();
    this.pool = []; // { root, base, fill, edges }, used from the first each frame
    this.shown = 0;
    this.warned = new Map(); // monster id -> { areas, landed }, the areas it warned of last
  }

  #shape(area) {
    let key = area.kind;
    if (area.kind === 'sector') key = `sector:${area.arcHalf}`;
    // Rides fit their room, so their rings come in many sizes: near enough is one shape.
    if (area.kind === 'donut') key = `donut:${(area.inner / area.radius).toFixed(2)}`;
    if (!this.shapes.has(key)) this.shapes.set(key, shapeFor(area));
    return this.shapes.get(key);
  }

  #next() {
    if (this.shown === this.pool.length) {
      const edges = createEdges();
      const layer = (order) => {
        const mesh = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({
          transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, clippingPlanes: edges,
        }));
        mesh.renderOrder = order;
        return mesh;
      };
      const entry = { root: new THREE.Group(), base: layer(5), fill: layer(6), edges };
      entry.root.add(entry.base, entry.fill);
      this.group.add(entry.root);
      this.pool.push(entry);
    }
    this.shown += 1;
    return this.pool[this.shown - 1];
  }

  /** Draw an area, `progress` of the way to landing. `flash` is what is left of the light of one that has. */
  #draw(area, progress, { flash = 0, color = area.helps ? HELP : HARM } = {}) {
    const { root, base, fill, edges } = this.#next();
    fitEdges(edges, this.roomAt(area.x, area.z));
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
    base.material.opacity = area.kind === 'ring' ? 0.8 : 0.26 + 0.1 * progress; // Seen on the palest floor there is.
    // A strip fills along its length, a donut all at once, and anything else from its middle.
    const donut = area.kind === 'donut';
    const grown = donut ? 1 : progress;
    fill.scale.set(area.kind === 'strip' ? across : across * grown, 1, along * grown);
    fill.material.opacity = donut ? 0.42 * progress * progress : 0.34;
    if (flash > 0) {
      base.material.opacity = 0.75 * flash * comfort.flash;
      fill.material.opacity = 0;
    }
  }

  #drawAll(areas, progress, options) {
    for (const area of areas) {
      this.#draw(area.kind === 'strip' ? clipStrip(area, this.isWall) : area, progress, options);
      if (area.kind === 'donut' && !area.band && !options?.flash) {
        this.#draw({ kind: 'ring', x: area.x, z: area.z, radius: area.inner }, 0, { color: SAFE });
      }
    }
  }

  /** `time` is any clock in seconds, for the flash. */
  sync(enemies, time = 0) {
    this.shown = 0;
    for (const id of this.warned.keys()) if (!enemies.get(id)?.alive) this.warned.delete(id);
    for (const enemy of enemies.values()) {
      if (!enemy.alive || this.isHidden(enemy)) continue;
      this.#drawAll(sweepsOf(enemy), 1);
      for (const area of risingOf(enemy)) this.#draw(area, area.progress);
      const warned = this.warned.get(enemy.id);
      if (enemy.state !== 'windup') {
        if (!warned) continue;
        // Only what lands at once flashes: a runner or a ring is there to be seen.
        if (warned.landed === null) warned.landed = enemy.state === 'swing' && !enemy.charge && !enemy.sweep ? time : -9;
        const flash = 1 - (time - warned.landed) / FLASH_SECONDS;
        if (flash > 0 && flash <= 1) this.#drawAll(warned.areas, 1, { flash });
        else this.warned.delete(enemy.id);
        continue;
      }
      const areas = telegraphOf(enemy);
      const lands = areas.filter(({ kind, helps }) => kind !== 'ring' && !helps);
      this.warned.set(enemy.id, { areas: moveOf(enemy.kind, enemy.move)?.shape.kind === 'hazard' ? [] : lands, landed: null });
      this.#drawAll(areas, enemy.telegraph);
      const ally = moveOf(enemy.kind, enemy.move)?.shape.kind === 'aid' ? enemies.get(enemy.allyId) : null;
      if (ally?.alive) this.#draw({ kind: 'disc', helps: true, x: ally.x, z: ally.z, radius: ally.radius + 0.5 }, enemy.telegraph);
    }
    for (const { root } of this.pool.slice(this.shown)) root.visible = false;
  }
}
