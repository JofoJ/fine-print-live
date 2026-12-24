// What stands against the walls of a safe room: the cot, the bank window, the shop
// counter and the locker. Each has an outline of its own, from the front and from
// behind, and stays inside the box that blocks, STATION_SIZE across and deep.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** One shape of one colour. The colour is in its vertices, so a whole station is a single mesh. */
function paint(geometry, color, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
  const { r, g, b } = new THREE.Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
  return geometry;
}

const box = (color, size, at, turn) => paint(new THREE.BoxGeometry(...size), color, at, turn);
const rod = (color, radius, height, at, turn) => (
  paint(new THREE.CylinderGeometry(radius, radius, height, 12), color, at, turn));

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
};

function merged(parts) {
  const geometry = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  return geometry;
}

export class StationView {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'Stations';
    scene.add(this.group);
    this.solidMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
    this.glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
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
