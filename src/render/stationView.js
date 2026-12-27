// What stands against the walls of a safe room: the cot, the bank window, the shop
// counter, the locker, the mail slot and the careers desk. And Backstage a class's mark, the desk and the clock. Each has an outline of its own, from the front and from
// behind, and stays inside the box that blocks, STATION_SIZE across and deep.

import * as THREE from 'three';
import { ball, box, glowMaterial, merged, paint, rod, solidMaterial } from './paint.js';

// Each faces +z, with its width along x. `solid` takes the light; `glow` is lit from inside.
const SHAPES = {
  /** A bed under a hoop of healing light. */
  cot: () => ({
    solid: [
      box(0x3c4452, [0.84, 0.18, 0.4], [0, 0.09, 0]),
      box(0xc9d2dc, [1.0, 0.1, 0.6], [0, 0.23, 0]),
      box(0xf0e8d6, [0.92, 0.14, 0.52], [0.02, 0.35, 0]),
      box(0x2f8f86, [0.52, 0.06, 0.56], [0.2, 0.42, 0]),
      box(0xffffff, [0.24, 0.12, 0.4], [-0.3, 0.47, 0]),
      box(0xc9d2dc, [0.07, 0.72, 0.6], [-0.465, 0.5, 0]),
    ],
    glow: [
      paint(new THREE.TorusGeometry(0.26, 0.035, 6, 14, Math.PI).scale(1, 2.6, 1), 0x4fffc0, [0.1, 0.42, 0], [0, Math.PI / 2, 0]),
      box(0x4fffc0, [0.05, 0.34, 0.1], [-0.465, 1.08, 0]),
      box(0x4fffc0, [0.05, 0.1, 0.34], [-0.465, 1.08, 0]),
    ],
  }),
  /** A lit window with bars, under a great coin. */
  bank: () => ({
    solid: [
      box(0x5a2436, [0.96, 0.8, 0.52], [0, 0.4, 0]),
      box(0xd8a23c, [1.0, 0.08, 0.6], [0, 0.84, 0]),
      box(0x5a2436, [0.14, 0.86, 0.44], [-0.42, 1.31, 0]),
      box(0x5a2436, [0.14, 0.86, 0.44], [0.42, 1.31, 0]),
      box(0xd8a23c, [1.0, 0.14, 0.52], [0, 1.8, 0]),
      ...[-0.21, 0, 0.21].flatMap((x) => [-0.16, 0.16].map((z) => rod(0xd8a23c, 0.026, 0.86, [x, 1.31, z]))),
      box(0x5a3a10, [0.13, 0.13, 0.13], [0, 2.17, 0], [0, 0, Math.PI / 4]),
    ],
    glow: [
      box(0x7a4a12, [0.72, 0.86, 0.03], [0, 1.31, 0]),
      rod(0xffc23a, 0.31, 0.1, [0, 2.17, 0], [Math.PI / 2, 0, 0]),
    ],
  }),
  /** A counter of bottles under a striped awning. */
  shop: () => ({
    solid: [
      box(0x6b4a86, [0.94, 0.62, 0.5], [0, 0.31, 0]),
      box(0xe8d7b0, [1.0, 0.07, 0.6], [0, 0.65, 0]),
      ...[-0.45, 0.45].flatMap((x) => [-0.24, 0.24].map((z) => rod(0xe8d7b0, 0.03, 1.1, [x, 1.1, z]))),
      ...[-0.4, -0.2, 0, 0.2, 0.4].flatMap((x, i) => {
        const color = i % 2 === 0 ? 0xc9306e : 0xf4ead2;
        return [
          box(color, [0.2, 0.05, 0.3], [x, 1.72, 0.135], [0.5, 0, 0]),
          box(color, [0.2, 0.05, 0.3], [x, 1.72, -0.135], [-0.5, 0, 0]),
          box(color, [0.2, 0.16, 0.03], [x, 1.58, 0.275]),
          box(color, [0.2, 0.16, 0.03], [x, 1.58, -0.275]),
        ];
      }),
    ],
    glow: [
      rod(0xff5a5a, 0.07, 0.26, [-0.26, 0.81, 0.12]),
      rod(0x5ab4ff, 0.07, 0.2, [0, 0.78, 0.14]),
      rod(0x8fe05a, 0.07, 0.3, [0.26, 0.83, 0.12]),
    ],
  }),
  /** A tall steel cabinet with a crystal afloat above it. */
  locker: () => ({
    solid: [
      box(0x1f3346, [0.86, 0.1, 0.56], [0, 0.05, 0]),
      box(0x35607f, [0.8, 1.4, 0.48], [0, 0.8, 0]),
      box(0x4f86aa, [0.33, 1.24, 0.05], [-0.2, 0.8, 0.255]),
      box(0x4f86aa, [0.33, 1.24, 0.05], [0.2, 0.8, 0.255]),
      ...[-0.2, 0.2].flatMap((x) => [1.12, 1.22, 1.32].map((y) => box(0x1f3346, [0.2, 0.04, 0.02], [x, y, 0.285]))),
      box(0x1f3346, [0.86, 0.1, 0.56], [0, 1.55, 0]),
    ],
    glow: [
      box(0x49d8ff, [0.05, 1.24, 0.02], [0, 0.8, 0.255]),
      box(0x49d8ff, [0.3, 0.02, 0.3], [0, 1.61, 0]),
      paint(new THREE.ConeGeometry(0.19, 0.26, 4), 0xb4f2ff, [0, 2.09, 0]),
      paint(new THREE.ConeGeometry(0.19, 0.26, 4), 0x2fa8d8, [0, 1.83, 0], [Math.PI, 0, 0]),
    ],
  }),
  /** A brass chute with a mouth lit from inside, a parcel stuck in it and more at its foot. */
  mail: () => ({
    solid: [
      box(0x7a4a1c, [0.94, 0.1, 0.58], [0, 0.05, 0]),
      box(0xb87a2c, [0.74, 1.1, 0.42], [0, 0.65, -0.07]),
      box(0xe0a848, [0.82, 0.08, 0.5], [0, 1.22, -0.04]),
      paint(new THREE.CylinderGeometry(0.21, 0.37, 0.72, 4, 1), 0xb87a2c, [0, 1.6, -0.02], [0, Math.PI / 4, 0]),
      rod(0xe0a848, 0.15, 0.36, [0, 2.1, -0.02]),
      box(0x3a2410, [0.56, 0.05, 0.05], [0, 1.05, 0.16]),
      box(0x3a2410, [0.56, 0.05, 0.05], [0, 0.7, 0.16]),
      box(0xc79a62, [0.3, 0.22, 0.2], [-0.05, 0.84, 0.13], [0.25, 0.2, 0.12]),
      box(0xc9306e, [0.05, 0.225, 0.205], [-0.05, 0.84, 0.13], [0.25, 0.2, 0.12]),
      box(0xc79a62, [0.3, 0.24, 0.16], [0.28, 0.22, 0.19]),
      box(0x4f86aa, [0.3, 0.05, 0.165], [0.28, 0.22, 0.19]),
      box(0xd8b27a, [0.22, 0.16, 0.14], [-0.3, 0.18, 0.21]),
    ],
    glow: [
      box(0xffb43a, [0.52, 0.3, 0.02], [0, 0.875, 0.15]),
      box(0xff5a8a, [0.34, 0.22, 0.02], [0, 1.58, 0.24], [-0.2, 0, 0]),
      box(0xffe8f0, [0.24, 0.025, 0.02], [0.05, 1.555, 0.26], [-0.2, 0, 0.7]),
      box(0xffe8f0, [0.24, 0.025, 0.02], [-0.05, 1.555, 0.26], [-0.2, 0, -0.7]),
    ],
  }),
  /** A desk under a lit arch, with a contract unrolled down its front and a pen as tall as an arm. */
  careers: () => ({
    solid: [
      box(0x2a2358, [0.98, 0.1, 0.6], [0, 0.05, 0]),
      box(0x43388a, [0.9, 0.72, 0.46], [0, 0.44, -0.04]),
      box(0xd8a23c, [1.0, 0.07, 0.6], [0, 0.83, 0]),
      box(0xf4ead2, [0.42, 0.02, 0.5], [-0.12, 0.875, 0.02]),
      box(0xf4ead2, [0.42, 0.62, 0.02], [-0.12, 0.56, 0.27]),
      ...[0.76, 0.68, 0.6, 0.52].map((y, i) => box(0x6a6252, [0.32 - 0.06 * (i % 2), 0.022, 0.01], [-0.12, y, 0.281])),
      box(0xb8332a, [0.1, 0.1, 0.02], [0, 0.36, 0.28]),
      rod(0x15161c, 0.07, 0.1, [0.3, 0.91, 0.08]),
      box(0xf4f6ff, [0.05, 0.56, 0.12], [0.33, 1.2, 0.06], [0.1, 0, -0.18]),
      ...[-0.44, 0.44].map((x) => box(0xd8a23c, [0.09, 1.3, 0.09], [x, 1.5, -0.22])),
    ],
    glow: [
      box(0xb48aff, [0.96, 0.32, 0.06], [0, 2.14, -0.22]),
      ...[-0.3, 0, 0.3].map((x) => paint(new THREE.SphereGeometry(0.11, 4, 2), 0xfff3c0, [x, 2.14, -0.18])),
      ...[1.0, 1.25, 1.5, 1.75].flatMap((y) => [-0.44, 0.44].map((x) => ball(0xffe28a, 0.035, [x, y, -0.16]))),
    ],
  }),
  /** A coach stop: a bench, a post with a wheel on it, and a lamp that says it is running late. */
  coach: () => ({
    solid: [
      box(0x3a2a20, [0.98, 0.08, 0.58], [0, 0.04, 0]), box(0x7a5236, [0.62, 0.08, 0.4], [-0.16, 0.46, 0]), box(0x7a5236, [0.62, 0.4, 0.07], [-0.16, 0.76, -0.2]),
      ...[-0.42, 0.1].map((x) => box(0x4a3526, [0.08, 0.42, 0.38], [x, 0.24, 0])), rod(0x4a3526, 0.05, 2, [0.36, 1, -0.05]),
      paint(new THREE.TorusGeometry(0.22, 0.045, 6, 16), 0xa8432f, [0.2, 1.92, -0.02]), ...[0, 1, 2].map((i) => box(0xd8a23c, [0.42, 0.045, 0.04], [0.2, 1.92, -0.02], [0, 0, (i * Math.PI) / 3])), ball(0xd8a23c, 0.07, [0.2, 1.92, 0.02]),
      box(0xf4ead2, [0.46, 0.3, 0.03], [0.2, 1.34, 0]), ...[1.42, 1.34, 1.26].map((y) => box(0x6a6252, [0.34, 0.025, 0.01], [0.2, y, 0.02])),
    ],
    glow: [ball(0xffd27a, 0.1, [0.36, 2.12, 0.1]), box(0xffd27a, [0.3, 0.05, 0.02], [-0.16, 0.92, -0.155])],
  }),
  /** Where the Big Crane sets down: a crate with a rail round it, and the hook it goes up by. */
  crane: () => ({
    solid: [
      box(0x4a3526, [0.98, 0.1, 0.9], [0, 0.05, 0]), ...[-0.44, 0.44].flatMap((x) => [-0.4, 0.4].map((z) => box(0x7a5236, [0.08, 0.8, 0.08], [x, 0.5, z]))),
      box(0x7a5236, [0.96, 0.07, 0.07], [0, 0.86, -0.4]), ...[-0.44, 0.44].map((x) => box(0x7a5236, [0.07, 0.07, 0.88], [x, 0.86, 0])),
      rod(0x3a3f4a, 0.03, 1.4, [0, 1.6, -0.3]), paint(new THREE.TorusGeometry(0.13, 0.04, 6, 12), 0xd8a23c, [0, 1.0, -0.3]),
    ],
    glow: [ball(0xffd27a, 0.09, [0.44, 1.0, 0.4]), ball(0xffd27a, 0.09, [-0.44, 1.0, 0.4])],
  }),
  /** A low round of the stage with bulbs about its foot. Who stands on it is drawn elsewhere. */
  mark: () => ({
    solid: [
      paint(new THREE.CylinderGeometry(0.46, 0.5, 0.16, 24), 0x2b2530, [0, 0.08, 0]),
      paint(new THREE.CylinderGeometry(0.38, 0.38, 0.01, 24), 0x8f1f34, [0, 0.163, 0]),
    ],
    glow: Array.from({ length: 10 }, (_, i) => ball(0xffd890, 0.03, [Math.sin(i * 0.628) * 0.5, 0.07, Math.cos(i * 0.628) * 0.5])),
  }),
  /** A dressing table: a mirror with bulbs round it, and a file that has been read. */
  file: () => ({
    solid: [
      box(0x4a2c22, [1.0, 0.08, 0.6], [0, 0.72, 0]), ...[-0.36, 0.36].map((x) => box(0x5c382a, [0.26, 0.68, 0.52], [x, 0.34, -0.02])),
      ...[0.2, 0.44].flatMap((y) => [-0.36, 0.36].map((x) => box(0xc99a3e, [0.1, 0.03, 0.02], [x, y, 0.25]))),
      box(0xc99a3e, [0.96, 0.9, 0.06], [0, 1.24, -0.24]),
      box(0xe0c48a, [0.4, 0.04, 0.3], [-0.12, 0.78, 0.08], [0, 0.2, 0]), box(0xf4ead2, [0.34, 0.02, 0.25], [-0.1, 0.81, 0.08], [0, 0.32, 0]),
      box(0xb8332a, [0.1, 0.012, 0.1], [-0.04, 0.825, 0.12]), rod(0x15161c, 0.05, 0.09, [0.3, 0.8, 0.1]), box(0xf4f6ff, [0.02, 0.26, 0.05], [0.32, 0.94, 0.1], [0, 0, -0.3]),
    ],
    glow: [
      box(0x8fb0c8, [0.74, 0.68, 0.02], [0, 1.24, -0.2]),
      ...[-0.42, 0.42].flatMap((x) => [0.92, 1.13, 1.35, 1.56].map((y) => ball(0xffe6a8, 0.05, [x, y, -0.18]))),
      ...[-0.21, 0, 0.21].map((x) => ball(0xffe6a8, 0.05, [x, 1.63, -0.18])),
    ],
  }),
  /** The clock of the Term, as tall as a contestant. Its hands stand a minute before the hour. */
  clock: () => ({
    solid: [
      box(0x2b2530, [0.7, 0.14, 0.52], [0, 0.07, 0]), box(0x6e2432, [0.5, 1.1, 0.36], [0, 0.68, -0.04]), box(0xc99a3e, [0.6, 0.06, 0.44], [0, 1.25, -0.02]),
      paint(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 28), 0xc99a3e, [0, 1.68, -0.04], [Math.PI / 2, 0, 0]),
      box(0x1a1418, [0.04, 0.3, 0.02], [0, 1.8, 0.09]), box(0x1a1418, [0.03, 0.24, 0.02], [-0.03, 1.78, 0.09], [0, 0, 0.24]),
      ...[-0.2, 0.2].map((x) => ball(0xc99a3e, 0.11, [x, 2.1, -0.04])),
    ],
    glow: [
      paint(new THREE.CylinderGeometry(0.35, 0.35, 0.02, 28), 0xfff0c8, [0, 1.68, 0.065], [Math.PI / 2, 0, 0]),
      box(0x3a1a14, [0.28, 0.72, 0.02], [0, 0.68, 0.145]), rod(0xffc860, 0.09, 0.03, [0.03, 0.46, 0.16], [Math.PI / 2, 0, 0]), box(0xffc860, [0.025, 0.4, 0.02], [0.015, 0.74, 0.16]),
    ],
  }),
};

export class StationView {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'Stations';
    scene.add(this.group);
    this.solidMaterial = solidMaterial();
    this.glowMaterial = glowMaterial();
    this.shapes = new Map(); // kind -> { solid, glow }, shared by every station of the kind
    this.views = new Map(); // station -> its drawing
  }

  #shapeOf(kind) {
    if (!this.shapes.has(kind)) {
      const { solid, glow } = SHAPES[kind]();
      this.shapes.set(kind, { solid: merged(solid), glow: merged(glow) });
    }
    return this.shapes.get(kind);
  }

  #build({ kind, x, z, facing }) {
    const { solid, glow } = this.#shapeOf(kind);
    const root = new THREE.Group();
    root.name = `Station:${kind}`;
    root.position.set(x, 0, z);
    root.rotation.y = facing;
    const body = new THREE.Mesh(solid, this.solidMaterial);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body, new THREE.Mesh(glow, this.glowMaterial));
    this.group.add(root);
    return root;
  }

  /** Draw each station of `{ kind, roomId, x, z, facing }` whose room has been seen. */
  sync(stations, rooms, time) {
    const seen = new Set(rooms.filter((room) => room.seen).map(({ id }) => id));
    for (const station of stations) {
      if (!this.views.has(station)) this.views.set(station, this.#build(station));
      this.views.get(station).visible = seen.has(station.roomId);
    }
    this.glowMaterial.color.setScalar(1 + 0.12 * Math.sin(time * 2.4));
  }

  dispose() {
    this.group.removeFromParent();
    for (const { solid, glow } of this.shapes.values()) {
      solid.dispose();
      glow.dispose();
    }
    this.solidMaterial.dispose();
    this.glowMaterial.dispose();
    this.shapes.clear();
    this.views.clear();
  }
}
