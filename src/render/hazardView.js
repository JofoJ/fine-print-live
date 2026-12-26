// Draws what a boss has set moving: the carts of a ride, a line of dancers, a hunting
// spotlight, a wall of shelves or of water. Each has a red mark on the floor under it, which is what hurts.

import * as THREE from 'three';
import { rollingPlate } from './kitchenFigures.js';
import { ball, box, cone, merged, paint, rod, solidMaterial } from './paint.js';

const MARK = '#ff4326';
const LIGHT_HEIGHT = 7;
const WARM_SECONDS = 0.7;

const CARTS = [0xe0344a, 0x2f8fd8, 0xf0b52a];
const BOOKS = [0x9a3630, 0x35705a, 0x3c5088, 0xb08840, 0x74406a, 0x56646a, 0xc0a878];
const SHIPS = [0x2f8c94, 0xd8503a, 0xd8a83a, 0x6a5aa8];
const SEAS = [0x1f8c88, 0x27988f, 0x1a7f80];
const POLLENS = [0xf2cc4a, 0xe8bc3a, 0xf8d868];
const SHIRTS = [0xff5a8a, 0x35c4b0, 0xffc23a, 0x8f6ae0, 0xff8a3c, 0x4aa8ff, 0x9ad84a];

function cart(color) {
  return merged([
    box(color, [0.86, 0.42, 1.24], [0, 0.4, 0]), box(0xfff2d8, [0.9, 0.09, 1.28], [0, 0.6, 0]),
    ball(color, 0.42, [0, 0.42, 0.52], [1, 0.75, 0.9]), box(0x2a2d38, [0.6, 0.5, 0.12], [0, 0.82, -0.44]),
    rod(0x8a949c, 0.04, 0.8, [0, 0.86, 0.12], [0, 0, Math.PI / 2]),
    ...[-0.4, 0.4].flatMap((x) => [-0.4, 0.4].map((z) => rod(0x1c1e22, 0.15, 0.1, [x, 0.15, z], [0, 0, Math.PI / 2]))),
  ]);
}

/** One of the line, with their hands on whoever is before them. */
function dancer(shirt) {
  return merged([
    ...[-0.1, 0.1].map((x) => box(0xf4eedd, [0.15, 0.5, 0.17], [x, 0.27, 0])),
    box(shirt, [0.46, 0.56, 0.28], [0, 0.8, 0]), ball(0xe2b48c, 0.17, [0, 1.25, 0]),
    rod(0xf0dc9a, 0.27, 0.03, [0, 1.36, 0]), rod(0xf0dc9a, 0.15, 0.13, [0, 1.42, 0]),
    ...[-0.24, 0.24].map((x) => box(0xe2b48c, [0.09, 0.09, 0.5], [x, 0.98, 0.28])),
    ...[0, 1, 2, 3, 4].map((i) => ball(0xff5a8a, 0.06, [Math.sin(i * 1.26) * 0.19, 1.05, Math.cos(i * 1.26) * 0.17])),
  ]);
}

const light = () => merged([
  box(0x23242a, [0.5, 0.5, 0.6], [0, LIGHT_HEIGHT, 0]), cone(0x3a3d48, 0.36, 0.4, [0, LIGHT_HEIGHT - 0.35, 0]),
]);

/** One bookcase of a wall of them that walks, as wide as it is dangerous. */
function shelf(color) {
  return merged([
    box(0x442b20, [1.12, 2.1, 0.5], [0, 1.09, 0]), box(0x94643f, [1.14, 0.1, 0.56], [0, 2.18, 0]),
    ...[-0.4, 0.4].flatMap((x) => [-0.16, 0.16].map((z) => rod(0x23242a, 0.07, 0.06, [x, 0.06, z], [0, 0, Math.PI / 2]))),
    ...[0.22, 0.72, 1.22, 1.72].flatMap((y, row) => Array.from({ length: 9 }, (_, i) => (
      box(BOOKS[(i * 5 + row * 3 + color) % BOOKS.length], [0.1, 0.3 + ((i + row) % 3) * 0.04, 0.54], [-0.46 + i * 0.115, y + 0.18, 0])))),
  ]);
}

/** A ship that was told to go round once more. */
function shuttle(color) {
  return merged([
    ball(0xe4eaf0, 0.4, [0, 1.0, 0], [0.8, 0.7, 1.7]), box(color, [0.16, 0.06, 1.2], [0, 1.27, -0.05]), box(0x14181f, [0.36, 0.14, 0.2], [0, 1.12, 0.46], [0.5, 0, 0]),
    ...[-1, 1].flatMap((side) => [box(0xe4eaf0, [0.62, 0.05, 0.4], [side * 0.5, 0.94, -0.16], [0, side * 0.4, 0]), box(color, [0.08, 0.06, 0.42], [side * 0.78, 0.94, -0.28], [0, side * 0.4, 0]), rod(0x5a6878, 0.09, 0.34, [side * 0.26, 0.92, -0.6], [Math.PI / 2, 0, 0]), ball(0xffa04a, 0.09, [side * 0.26, 0.92, -0.8], [1, 1, 1.8])]),
    box(color, [0.05, 0.36, 0.26], [0, 1.42, -0.5], [-0.4, 0, 0]),
  ]);
}

/** Where everything is going: a dark thing with rings round it, a little way off the floor. */
const pit = () => merged([
  ball(0x05060c, 0.62, [0, 1, 0]), ...[0.78, 0.98, 1.2].map((radius, i) => paint(new THREE.TorusGeometry(radius, 0.022, 6, 40), [0xd8a0ff, 0x8a6aff, 0x5a6ae0][i], [0, 1, 0], [Math.PI / 2 + 0.25 * (i - 1), 0.2 * i, 0])),
]);

/** A length of a wave that crosses a room: green to the shoulder, and white where it is about to break. */
function swell(color) {
  return merged([
    ball(color, 0.62, [0, 0.35, -0.12], [1.05, 1.5, 0.8]), ball(0x8ff0de, 0.42, [0, 1.12, 0.14], [1.45, 0.55, 0.75]),
    ...[-0.36, 0, 0.36].map((x, i) => ball(0xf2fffa, 0.17, [x, 1.3 - (i % 2) * 0.08, 0.34], [1.25, 0.7, 1])),
  ]);
}

/** A length of a drift of pollen, which is after everybody's nose. It is no higher than a knee, so that whoever is behind it is seen. */
function pollen(color) {
  return merged([
    ...[[-0.34, 0.2, 0, 0.28], [0.3, 0.22, 0.08, 0.3], [0, 0.34, -0.08, 0.3]].map(([x, y, z, size], i) => ball(i % 2 ? 0xfff0a8 : color, size, [x, y, z], [1.15, 0.7, 0.8])),
    ...Array.from({ length: 9 }, (_, i) => ball(i % 3 ? 0xfff6d0 : 0xe89a2a, 0.05, [Math.sin(i * 2.4) * 0.58, 0.3 + (i % 5) * 0.2, Math.cos(i * 2.4) * 0.42])),
  ]);
}

/** The same sea, on its way out by the middle of the floor. */
const eddy = () => merged([1.35, 1, 0.66, 0.34].map((radius, i) => (
  paint(new THREE.TorusGeometry(radius, 0.07, 6, 36), [0x8ff0de, 0x3fc6b4, 0x1f8c88, 0x0c4a50][i], [0.06 * i, 0.3 - i * 0.07, 0], [Math.PI / 2 + 0.08 * (i - 1), 0.08 * i, 0]))));

export class HazardView {
  constructor() {
    this.solid = solidMaterial();
    this.disc = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2);
    this.rim = new THREE.RingGeometry(0.92, 1, 36).rotateX(-Math.PI / 2);
    this.beam = new THREE.CylinderGeometry(0.12, 1, 1, 28, 1, true).translate(0, 0.5, 0);
    this.shapes = new Map(); // what it looks like and its colour -> a geometry
  }

  #shape(looks, i) {
    const palette = { cart: CARTS, dancer: SHIRTS, shelf: [0, 1, 2, 3], shuttle: SHIPS, swell: SEAS, pollen: POLLENS }[looks] ?? [0];
    const color = palette[i % palette.length];
    const key = `${looks}:${color}`;
    if (!this.shapes.has(key)) this.shapes.set(key, { cart, dancer, plate: rollingPlate, shelf, shuttle, well: pit, swell, eddy, pollen, spotlight: light }[looks](color));
    return this.shapes.get(key);
  }

  create({ looks, bodies, radius }) {
    const root = new THREE.Group();
    const lit = looks === 'spotlight';
    const flat = (color, opacity, more) => new THREE.MeshBasicMaterial({
      color, opacity, transparent: true, depthWrite: false, toneMapped: false, ...more,
    });
    const materials = [flat(lit ? '#fff0b8' : MARK, 0.3), flat(MARK, 0.85)];
    const beam = flat('#fff0b8', 0.12, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const parts = bodies.map((_, i) => {
      const part = new THREE.Group();
      const mesh = new THREE.Mesh(this.#shape(looks, i), this.solid);
      mesh.castShadow = !lit;
      part.add(mesh);
      [this.disc, this.rim].forEach((geometry, which) => {
        const mark = new THREE.Mesh(geometry, materials[which]);
        mark.scale.set(radius, 1, radius);
        mark.position.y = 0.05;
        mark.renderOrder = 5 + which;
        part.add(mark);
      });
      if (lit) {
        const shaft = new THREE.Mesh(this.beam, beam);
        // Its wide end is on the floor.
        shaft.scale.set(radius, LIGHT_HEIGHT, radius);
        shaft.renderOrder = 8;
        part.add(shaft);
      }
      root.add(part);
      return { part, mesh };
    });
    return { root, parts, materials, owned: [...materials, beam] };
  }

  /** Put it where the rules have it. A spotlight reddens as it settles on somebody. */
  pose({ root, parts, materials }, { bodies, looks, time, life, dwelt, dwell }, isHidden) {
    const first = bodies.find(({ out }) => !out);
    root.visible = Boolean(first) && !isHidden(first);
    // It comes up as it warms, before it can hurt.
    const here = Math.min(1, time / WARM_SECONDS, Math.max(0, (life - time) * 3));
    bodies.forEach(({ x, z, facing, out = false }, i) => {
      const { part, mesh } = parts[i];
      part.visible = !out;
      part.position.set(x, 0, z);
      mesh.rotation.y = facing;
      if (looks === 'dancer') {
        mesh.position.y = Math.abs(Math.sin(time * 6 + i * 0.5)) * 0.16;
        mesh.rotation.z = 0.2 * Math.sin(time * 6 + i * 0.5);
      }
      if (looks === 'well' || looks === 'eddy') mesh.rotation.y = time * 2.4;
      if (looks === 'plate') {
        mesh.rotation.x = time * 5.4;
        mesh.position.y = 0.78 * Math.max(0.01, here);
      }
      if (looks === 'shuttle') mesh.rotation.z = -0.22;
      mesh.scale.setScalar(looks === 'spotlight' ? 1 : Math.max(0.01, here));
    });
    const caught = dwell > 0 ? Math.min(1, Math.max(0, ...Object.values(dwelt)) / dwell) : 0;
    if (looks === 'spotlight') materials[0].color.set('#fff0b8').lerp(new THREE.Color(MARK), caught);
    materials[0].opacity = (0.26 + 0.4 * caught) * here;
    materials[1].opacity = 0.85 * here * (time < WARM_SECONDS ? 0.5 : 1);
  }
}
