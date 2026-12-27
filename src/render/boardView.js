// What a floor has in its halls that keeps count of how much of it has been won: the boards, the
// indicators over the lifts, and the landmark in the middle of it, which comes back to life room
// by room. All of it is read off the rooms as they stand, so there is nothing to remember.

import * as THREE from 'three';
import { RNG, deriveSeed } from '../core/rng.js';
import { BOARD_FACE } from './hallFurniture.js';
import { ATRIUM_BOUGHS } from './officeFurniture.js';

const LAMPS = { won: 0x6dffa0, live: 0xffb648, ahead: 0x9a3830 };
const LIFT_LAMPS = 9;
const LEAVES = 132;
const BULBS = 12;
const DARK = new THREE.Color(0x3a3028);
const GOLD = new THREE.Color(0xffd080);

/** Whether a room has been won, and is no less so while somebody plays a segment in it. */
export const isWon = ({ state, encore }) => state === 'cleared' || Boolean(encore);

/** How a floor stands: how many of the rooms that can be won have been, of how many, and how each does. */
export function tallyOf(rooms) {
  const sealed = rooms.filter(({ kind }) => kind === 'sealed');
  const lamps = sealed.map((room) => (isWon(room) ? 'won' : room.state === 'live' ? 'live' : 'ahead'));
  // Those won come first: the board says how many there are to go, not which.
  const order = Object.keys(LAMPS);
  lamps.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const won = lamps.filter((lamp) => lamp === 'won').length;
  return { won, of: sealed.length, lamps };
}

/** The line a floor has for how much of it has just been won, or null for the usual ones. */
export function milestoneOf({ won, of }) {
  if (of < 4) return null;
  if (won === of - 1) return 'floorAllButOne';
  return won === Math.ceil(of / 2) ? 'floorHalfWon' : null;
}

const css = (color) => `#${color.toString(16).padStart(6, '0')}`;

/** The screen is a few hundred lines tall and a board a few dozen of them, so it says one thing, large. */
function drawBoard(canvas, { won, of, lamps }) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  ctx.fillStyle = '#0d1218';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = won === of ? css(LAMPS.won) : '#ffe2a0';
  ctx.font = '800 112px system-ui, sans-serif';
  ctx.fillText(`${won}/${of}`, width / 2, 66, width - 24);
  const gap = (width - 24) / lamps.length;
  lamps.forEach((lamp, i) => {
    ctx.fillStyle = css(LAMPS[lamp]);
    ctx.fillRect(12 + i * gap + gap * 0.14, 128, gap * 0.72, 38);
  });
}

export class BoardView {
  constructor({ scene, dungeon, rooms }) {
    this.rooms = rooms; // the RoomSystem's, read and never written
    this.group = new THREE.Group();
    this.group.name = 'Boards';
    scene.add(this.group);
    this.materials = [];
    this.shown = null; // the tally that is up
    this.grown = 0; // how much of the landmark has come back, which follows the tally
    this.at = new THREE.Object3D();
    this.tint = new THREE.Color();
    const props = (type) => dungeon?.halls?.props.filter((prop) => prop.type === type) ?? [];
    this.#hangBoards(props('progressBoard'));
    this.lifts = this.#lampsOver(props('lift'));
    this.leaves = this.#leaves(props('atriumTree'), dungeon);
    this.bulbs = this.#bulbs(props('anchor'));
  }

  #material(options) {
    const material = new THREE.MeshBasicMaterial({ toneMapped: false, ...options });
    this.materials.push(material);
    return material;
  }

  #hangBoards(boards) {
    if (boards.length === 0 || typeof document === 'undefined') return;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 320;
    this.canvas.height = 180;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const material = this.#material({ map: this.texture });
    for (const { x, z } of boards) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_FACE.width, BOARD_FACE.height), material);
      face.position.set(x, BOARD_FACE.y, z + BOARD_FACE.z);
      this.group.add(face);
    }
  }

  #instances(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
    mesh.count = count;
    this.group.add(mesh);
    return mesh;
  }

  /** A lamp for each floor the lift has yet to come down, over every lift. It is on its way. */
  #lampsOver(lifts) {
    if (lifts.length === 0) return null;
    const mesh = this.#instances(new THREE.BoxGeometry(0.09, 0.09, 0.02), this.#material({}), lifts.length * LIFT_LAMPS);
    lifts.forEach(({ x, z }, lift) => {
      for (let i = 0; i < LIFT_LAMPS; i += 1) {
        this.at.position.set(x + (i - (LIFT_LAMPS - 1) / 2) * 0.125, 2.16, z - 0.395);
        this.at.updateMatrix();
        mesh.setMatrixAt(lift * LIFT_LAMPS + i, this.at.matrix);
        mesh.setColorAt(lift * LIFT_LAMPS + i, DARK);
      }
    });
    return { mesh, lifts: lifts.length };
  }

  #leaves(trees, dungeon) {
    if (trees.length === 0) return null;
    const rng = new RNG(deriveSeed(dungeon.seed, 'leaves'));
    const material = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
    this.materials.push(material);
    const mesh = this.#instances(new THREE.PlaneGeometry(0.24, 0.17), material, trees.length * LEAVES);
    mesh.castShadow = true;
    const places = trees.flatMap(({ x, z }) => Array.from({ length: LEAVES }, (_, i) => {
      const { turn, up, long } = ATRIUM_BOUGHS[i % ATRIUM_BOUGHS.length];
      const along = long * rng.float(0.3, 0.98);
      return {
        x: x + Math.sin(turn) * along * 0.74 + rng.float(-0.24, 0.24), y: up - 0.24 + along * 0.62 + rng.float(-0.12, 0.2),
        z: z + Math.cos(turn) * along * 0.74 + rng.float(-0.24, 0.24), turn: rng.float(0, 6.28), tip: rng.float(-0.9, 0.5), size: rng.float(0.8, 1.35),
      };
    }));
    places.forEach((_, i) => mesh.setColorAt(i, this.tint.setHSL(rng.float(0.25, 0.36), rng.float(0.4, 0.6), rng.float(0.28, 0.44))));
    return { mesh, places };
  }

  #bulbs(anchors) {
    if (anchors.length === 0) return null;
    const mesh = this.#instances(new THREE.SphereGeometry(0.085, 10, 8), this.#material({}), anchors.length * BULBS);
    anchors.forEach(({ x, z }, anchor) => {
      for (let i = 0; i < BULBS; i += 1) {
        const turn = (i / BULBS) * Math.PI * 2;
        this.at.position.set(x + Math.sin(turn) * 1.18, 0.47, z + Math.cos(turn) * 1.18);
        this.at.updateMatrix();
        mesh.setMatrixAt(anchor * BULBS + i, this.at.matrix);
        mesh.setColorAt(anchor * BULBS + i, DARK);
      }
    });
    return { mesh, anchors: anchors.length };
  }

  /** Light the first `share` of each set of `each` lamps. */
  #light(mesh, sets, each, share, blink = false) {
    const lit = share * each;
    for (let i = 0; i < sets * each; i += 1) {
      const on = Math.max(0, Math.min(1, lit - (i % each)));
      const next = blink && Math.floor(lit) === i % each;
      mesh.setColorAt(i, this.tint.copy(DARK).lerp(GOLD, next ? 1 : on));
    }
    mesh.instanceColor.needsUpdate = true;
  }

  sync(time) {
    const tally = tallyOf(this.rooms.rooms);
    const says = JSON.stringify(tally);
    const share = tally.of ? tally.won / tally.of : 0;
    if (says !== this.shown) {
      if (this.shown === null) this.grown = share; // As it was left, on the way in.
      this.shown = says;
      this.dirty = true;
      if (this.texture) {
        drawBoard(this.canvas, tally);
        this.texture.needsUpdate = true;
      }
    }
    const blink = Math.sin(time * 5) > 0;
    if (this.lifts && (this.dirty || blink !== this.blink)) this.#light(this.lifts.mesh, this.lifts.lifts, LIFT_LAMPS, share, blink && share < 1);
    this.blink = blink;
    if (!this.dirty) return;
    this.grown = Math.min(share, this.grown + 0.004);
    if (this.bulbs) this.#light(this.bulbs.mesh, this.bulbs.anchors, BULBS, this.grown);
    if (this.leaves) this.#grow(this.grown);
    this.dirty = this.grown < share;
  }

  /** A few leaves held on. The rest come back in no order, each opening out as it does. */
  #grow(share) {
    const { mesh, places } = this.leaves;
    const out = (0.08 + 0.92 * share) * LEAVES;
    places.forEach(({ x, y, z, turn, tip, size }, i) => {
      this.at.position.set(x, y, z);
      this.at.rotation.set(tip, turn, 0);
      this.at.scale.setScalar(Math.max(0.0001, size * Math.max(0, Math.min(1, out - (i % LEAVES)))));
      this.at.updateMatrix();
      mesh.setMatrixAt(i, this.at.matrix);
    });
    this.at.rotation.set(0, 0, 0);
    this.at.scale.setScalar(1);
    mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((object) => {
      object.geometry?.dispose();
      if (object.isInstancedMesh) object.dispose();
    });
    for (const material of this.materials) material.dispose();
    this.texture?.dispose();
  }
}
