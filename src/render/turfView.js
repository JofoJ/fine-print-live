// Draws who holds what on a floor that gangs hold: a line of light round each block and an emblem over
// each of its doors, the shutter on a stall that is shut, and the lamps over the tower's door, one
// for each block that it takes. All of it follows from `game.turf` every frame, so a war that was
// saved is drawn as it stands. Reads, and changes nothing.

import * as THREE from 'three';
import { TURF_TUNING } from '../game/content/live/gangs.js';
import { isSettled } from '../game/turf.js';
import { ball, box, merged, paint, solidMaterial } from './paint.js';
import { TURF_COLORS, sideOf } from './turfColors.js';

const WHITE = 0xffffff;
const EMBLEM_Y = 2.85;
const LINE = 0.09;
const IN = 0.16; // metres from the wall to the line
const UNLIT = 0x3a3f52;
const LAMP_STEP = 0.42;

const ring = (radius, tube, sides = 24) => paint(new THREE.TorusGeometry(radius, tube, 6, sides), WHITE, [0, 0, 0]);
const around = (count, part) => Array.from({ length: count }, (_, i) => part((i / count) * Math.PI * 2));
/** Each about a metre across, upright, and the same from both sides. In white, as the colour is the side's. */
const EMBLEMS = {
  /** A cog, for parts. */
  warranties: () => [ring(0.27, 0.07), ...around(8, (turn) => box(WHITE, [0.13, 0.15, 0.12], [Math.sin(turn) * 0.39, Math.cos(turn) * 0.39, 0], [0, 0, -turn])), ball(WHITE, 0.08, [0, 0, 0])],
  /** A coin and the slot it goes in. */
  change: () => [ring(0.4, 0.055), ring(0.28, 0.02), box(WHITE, [0.1, 0.36, 0.1], [0, 0, 0])],
  /** Three bars of something loud. */
  choir: () => [-0.36, -0.18, 0, 0.18, 0.36].map((x, i) => box(WHITE, [0.1, [0.3, 0.62, 0.92, 0.5, 0.24][i], 0.1], [x, 0, 0])),
  /** A star, as the show has it. */
  contestants: () => around(5, (turn) => paint(new THREE.ConeGeometry(0.16, 0.5, 4).scale(1, 1, 0.5), WHITE, [Math.sin(turn) * 0.24, Math.cos(turn) * 0.24, 0], [0, 0, -turn])),
};

export class TurfView {
  constructor({ scene, turf, dungeon, doors, stations }) {
    this.group = new THREE.Group();
    this.group.name = 'Turf';
    scene.add(this.group);
    this.blocks = [];
    this.shutters = [];
    this.lamps = [];
    this.materials = {};
    if (!turf) return;
    this.solid = solidMaterial();
    this.shapes = Object.fromEntries(Object.entries(EMBLEMS).map(([side, parts]) => [side, merged(parts())]));
    this.materials = Object.fromEntries([...Object.keys(TURF_COLORS), 'unlit'].map((side) => [side, new THREE.MeshBasicMaterial({ color: TURF_COLORS[side] ?? UNLIT, toneMapped: false })]));
    this.blocks = turf.blocks.map((block) => this.#block(block, dungeon.rooms[block.roomId], doors.filter(({ roomId }) => roomId === block.roomId)));
    this.shutters = stations.filter(({ roomId }) => turf.blocks.some((block) => block.roomId === roomId)).map((station) => this.#shutter(station));
    this.lamps = this.#lampsOver(doors.find(({ roomId }) => roomId === dungeon.exitRoomId));
  }

  #mesh(geometry, material, parent = this.group) {
    const mesh = new THREE.Mesh(geometry, material);
    parent.add(mesh);
    return mesh;
  }

  #block({ roomId }, { x, z, width: w, depth: d }, doors) {
    const [cx, cz] = [x + w / 2, z + d / 2];
    const line = this.#mesh(merged([
      ...[z + IN, z + d - IN].map((at) => box(WHITE, [w - IN * 2, 0.02, LINE], [cx, 0.03, at])),
      ...[x + IN, x + w - IN].map((at) => box(WHITE, [LINE, 0.02, d - IN * 2], [at, 0.03, cz])),
    ]), this.materials.unlit);
    const emblems = doors.map((door) => {
      const mesh = this.#mesh(this.shapes.contestants, this.materials.unlit);
      mesh.position.set(door.x, EMBLEM_Y, door.z);
      // The camera looks down one corner of the map, and so do they.
      mesh.rotation.y = Math.PI / 4;
      return mesh;
    });
    return { roomId, line, emblems };
  }

  #shutter(station) {
    const root = new THREE.Group();
    root.position.set(station.x, 0, station.z);
    root.rotation.y = station.facing;
    const slats = Array.from({ length: 7 }, (_, i) => box(i % 2 ? 0x565e7a : 0x434a62, [1.06, 0.25, 0.04], [0, 0.14 + i * 0.25, 0.34]));
    this.#mesh(merged([...slats, box(0x2a2e40, [1.12, 0.14, 0.72], [0, 1.88, 0])]), this.solid, root).castShadow = true;
    const mark = this.#mesh(this.shapes.contestants, this.materials.unlit, root);
    mark.position.set(0, 1.05, 0.4);
    mark.scale.setScalar(0.62);
    this.group.add(root);
    return { station, root, mark };
  }

  #lampsOver({ x, z, orientation }) {
    const along = orientation === 'vertical' ? 'z' : 'x';
    const shape = merged([ball(WHITE, 0.13, [0, 0, 0])]);
    return Array.from({ length: TURF_TUNING.needed }, (_, i) => {
      const lamp = this.#mesh(shape, this.materials.unlit);
      lamp.position.set(x, 2.55, z);
      lamp.position[along] += (i - (TURF_TUNING.needed - 1) / 2) * LAMP_STEP;
      return lamp;
    });
  }

  sync(turf, rooms, seconds) {
    if (!turf || this.blocks.length === 0) return;
    const sides = new Map(turf.blocks.map((block) => [block.roomId, sideOf(turf, block, seconds)]));
    for (const { roomId, line, emblems } of this.blocks) {
      const side = sides.get(roomId);
      line.visible = rooms[roomId].seen;
      line.material = this.materials[side];
      for (const [i, emblem] of emblems.entries()) {
        emblem.geometry = this.shapes[side];
        emblem.material = this.materials[side];
        emblem.position.y = EMBLEM_Y + Math.sin(seconds * 1.7 + roomId + i) * 0.07;
        emblem.scale.setScalar(turf.raid?.roomId === roomId ? 1.25 + 0.15 * Math.sin(seconds * 9) : 1);
      }
    }
    for (const { station, root, mark } of this.shutters) {
      root.visible = !isSettled(turf, station.roomId) && rooms[station.roomId].seen;
      const side = sides.get(station.roomId);
      mark.geometry = this.shapes[side];
      mark.material = this.materials[side];
    }
    const held = turf.unsealed ? TURF_TUNING.needed : turf.blocks.filter(({ holder }) => holder === 'contestants').length;
    this.lamps.forEach((lamp, i) => { lamp.material = i < held ? this.materials.contestants : this.materials.unlit; });
  }

  dispose() {
    this.group.removeFromParent();
    const shapes = new Set(Object.values(this.shapes ?? {}));
    this.group.traverse((part) => { if (part.geometry) shapes.add(part.geometry); });
    for (const shape of shapes) shape.dispose();
    for (const material of Object.values(this.materials)) material.dispose();
    this.solid?.dispose();
  }
}
