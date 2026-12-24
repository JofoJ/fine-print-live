// Draws what a boss has set moving: the carts of a ride, a line of dancers, a hunting
// spotlight. Each has a red mark on the floor under it, which is what hurts.

import * as THREE from 'three';
import { ball, box, cone, merged, rod, solidMaterial } from './paint.js';

const MARK = '#ff4326';
const LIGHT_HEIGHT = 7;
const WARM_SECONDS = 0.7;

const CARTS = [0xe0344a, 0x2f8fd8, 0xf0b52a];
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

export class HazardView {
  constructor() {
    this.solid = solidMaterial();
    this.disc = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2);
    this.rim = new THREE.RingGeometry(0.92, 1, 36).rotateX(-Math.PI / 2);
    this.beam = new THREE.CylinderGeometry(0.12, 1, 1, 28, 1, true).translate(0, 0.5, 0);
    this.shapes = new Map(); // what it looks like and its colour -> a geometry
  }

  #shape(looks, i) {
    const palette = { cart: CARTS, dancer: SHIRTS }[looks] ?? [0];
    const color = palette[i % palette.length];
    const key = `${looks}:${color}`;
    if (!this.shapes.has(key)) this.shapes.set(key, { cart, dancer, spotlight: light }[looks](color));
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
    root.visible = !isHidden(bodies[0]);
    // It comes up as it warms, before it can hurt.
    const here = Math.min(1, time / WARM_SECONDS, Math.max(0, (life - time) * 3));
    bodies.forEach(({ x, z, facing }, i) => {
      const { part, mesh } = parts[i];
      part.position.set(x, 0, z);
      mesh.rotation.y = facing;
      if (looks === 'dancer') {
        mesh.position.y = Math.abs(Math.sin(time * 6 + i * 0.5)) * 0.16;
        mesh.rotation.z = 0.2 * Math.sin(time * 6 + i * 0.5);
      }
      mesh.scale.setScalar(looks === 'spotlight' ? 1 : Math.max(0.01, here));
    });
    const caught = dwell > 0 ? Math.min(1, Math.max(0, ...Object.values(dwelt)) / dwell) : 0;
    if (looks === 'spotlight') materials[0].color.set('#fff0b8').lerp(new THREE.Color(MARK), caught);
    materials[0].opacity = (0.26 + 0.4 * caught) * here;
    materials[1].opacity = 0.85 * here * (time < WARM_SECONDS ? 0.5 : 1);
  }
}
