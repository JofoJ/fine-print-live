// What one can get under in the Giant's Kitchen when the Cook looks in: cups, colanders, leaves, sieves and the
// rest, all of them propped up so that there is a way in. Each is drawn by itself, one mesh with a paint of its own,
// so that it can be made see-through while the others stay as they are.
//
//   world.covers                   Map, the id of one of `dungeon.covers` -> { id, roomId, group, fade }
//   world.covers.get(id).fade(s)   1 is solid, and 0 not there at all; it stays as it is put
//
// A cover is shown with its room. Who fades it, and when, is not known here: src/render/cookView.js says.

import * as THREE from 'three';
import { box, merged, paint, solidMaterial } from './paint.js';

const CHINA = 0xf6f3ea;
const BLUE = 0x2f5fa8;
const COPPER = 0xd07a42;
const COPPER_DARK = 0x8a4626;
const STEEL = 0xb4bec6;
const STEEL_DARK = 0x646e78;
const WOOD = 0xb88850;
const LEAF = 0x7cb84a;
const LEAF_DARK = 0x4a8432;
const LEAF_PALE = 0xc4dc86;
const SUGAR = 0xfcfaf4;
const RED = 0xc23c34;
const SHADE = 0x4c4440;
const PAPER = 0xf2e8d0;

const LYING = [Math.PI / 2, 0, 0];
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const disc = (color, high, low, height, at, turn, sides = 24, open = false) => paint(new THREE.CylinderGeometry(high, low, height, sides, 1, open), color, at, turn);
const ring = (color, radius, thick, at, turn = LYING, arc = Math.PI * 2, sides = 28) => paint(new THREE.TorusGeometry(radius, thick, thick < 0.06 ? 3 : 5, sides, arc), color, at, turn);
const turned = (color, points, at = [0, 0, 0], sides = 22) => paint(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides), color, at);
const ball = (color, radius, at, scale = [1, 1, 1]) => paint(new THREE.SphereGeometry(radius, 7, 5).scale(...scale), color, at);
const tube = (color, thick, points, steps = 12) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((at) => new THREE.Vector3(...at))), steps, thick, 5), color, [0, 0, 0]);
/** Three of something under the rim, for it to stand on. */
const props = (far, part) => upTo(3, (i) => { const turn = i * 2.094 + 0.5; return part(Math.sin(turn) * far, Math.cos(turn) * far, i); });
/** The dark there is under it, so that it reads as a place and not as a lump. */
const shade = (radius) => paint(new THREE.CircleGeometry(radius, 24), SHADE, [0, 0.02, 0], [-Math.PI / 2, 0, 0]);

const SHAPES = {
  // Upside down to dry, on three lumps of sugar.
  upturnedCup: (n) => [
    turned(CHINA, [[1.5, 1], [1.54, 1.06], [1.44, 1.5], [1.22, 2.3], [0.86, 2.86], [0.72, 2.92]]), disc(CHINA, 0.7, 0.72, 0.1, [0, 2.95, 0], undefined, 16), ring(CHINA, 0.66, 0.07, [0, 3.02, 0], LYING, undefined, 16), ring(BLUE, 1.5, 0.05, [0, 1.2, 0], LYING, undefined, 22), ring(BLUE, 1.29, 0.035, [0, 2.1, 0], LYING, undefined, 22),
    ...upTo(8, (i) => { const turn = i * 0.785 + n; return [paint(new THREE.SphereGeometry(0.2, 6, 3), BLUE, [Math.sin(turn) * 1.27, 1.66, Math.cos(turn) * 1.27])]; }),
    ring(CHINA, 0.46, 0.12, [1.24, 1.9, 0.3], [0, -0.25, -1.45], 3.1, 10), ...props(1.3, (x, z, i) => [box(SUGAR, [0.44, 0.98, 0.44], [x, 0.49, z], [0, i * 0.7, 0])]),
  ],
  colander: () => [
    turned(COPPER, [[1.58, 1], [1.6, 1.08], [1.46, 1.5], [1.14, 2.2], [0.62, 2.66], [0.02, 2.78]]), ring(COPPER_DARK, 1.58, 0.075, [0, 1.05, 0]), ring(COPPER_DARK, 0.6, 0.09, [0, 2.76, 0]),
    // Holes, lying on the slope of it.
    ...[[1.53, 1.4, 16, 0.24], [1.34, 1.9, 13, 0.5], [0.94, 2.45, 9, 0.86]].flatMap(([far, y, count, tilt]) => upTo(count, (i) => { const turn = (i / count) * Math.PI * 2 + y; return [paint(new THREE.CircleGeometry(0.1, 7), SHADE, [0, 0, 0], [-tilt, 0, 0]).rotateY(turn).translate(Math.sin(turn) * far, y, Math.cos(turn) * far)]; })),
    ...props(1.34, (x, z) => [disc(COPPER_DARK, 0.1, 0.15, 1, [x, 0.5, z], undefined, 8)]), ...[-1, 1].flatMap((side) => [ring(COPPER_DARK, 0.2, 0.06, [side * 1.58, 1.1, 0], LYING, undefined, 10)]),
  ],
  // One leaf, fallen on its face. It holds itself up by its own ribs.
  lettuceLeaf: (n) => {
    // Every face is one colour: ribs, then green, then a darker frill.
    const leaf = new THREE.PlaneGeometry(3.3, 3.4, 14, 14).toNonIndexed();
    const at = leaf.getAttribute('position');
    const colors = new Float32Array(at.count * 3);
    const [dark, mid, pale] = [LEAF_DARK, LEAF, LEAF_PALE].map((each) => new THREE.Color(each));
    for (let i = 0; i < at.count; i += 3) {
      const middle = [0, 0];
      for (let k = i; k < i + 3; k += 1) {
        const [u, v] = [at.getX(k) / 1.65, at.getY(k) / 1.7];
        middle[0] += u / 3;
        middle[1] += v / 3;
        // The square drawn in to a round, with a frill to it.
        const [far, turn] = [Math.max(Math.abs(u), Math.abs(v)), Math.atan2(v, u)];
        const frill = far > 0.7 ? Math.sin(turn * 10 + n) * 0.2 * (far - 0.55) : 0;
        const reach = far * (1 + frill * 0.12);
        at.setXYZ(k, Math.cos(turn) * reach * 1.68, 2.5 - reach * reach * 1.45 + frill + Math.abs(Math.cos(turn)) * far * 0.16, Math.sin(turn) * reach * 1.72);
      }
      const [u, v] = middle;
      const rib = Math.abs(u) < 0.07 || Math.abs(((v + Math.abs(u) * 0.8 + 2) % 0.44) - 0.1) < 0.045;
      const color = rib ? pale : Math.max(Math.abs(u), Math.abs(v)) > 0.76 ? dark : mid;
      for (let k = i; k < i + 3; k += 1) colors.set([color.r, color.g, color.b], k * 3);
      // Wound the other way about, as its face is now up.
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
      at.setXYZ(i, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2));
      at.setXYZ(i + 2, x, y, z);
    }
    leaf.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    leaf.computeVertexNormals();
    return [leaf, tube(LEAF_PALE, 0.1, [[0, 2.5, 0.1], [0, 2.36, -0.7], [0, 1.6, -1.3], [0, 0.9, -1.62]], 10), ...[[1.3, 0.5], [-1.3, 0.4], [0.5, 1.4], [-0.6, 1.36]].map(([x, z]) => tube(LEAF_DARK, 0.07, [[x * 0.8, 1.7, z * 0.8], [x * 1.02, 0.9, z * 1.02], [x * 1.08, 0, z * 1.08]], 6))];
  },
  sieve: () => [
    ring(STEEL_DARK, 1.52, 0.1, [0, 1.16, 0]), ...upTo(6, (i) => [ring(STEEL, 1.5, 0.032, [0, 1.16, 0], [0, i * 0.5236, 0], Math.PI, 14)]), ...[[0.4, 1.38], [0.78, 1.28], [1.1, 1.02], [1.34, 0.67]].map(([up, r]) => ring(STEEL, r, 0.032, [0, 1.16 + up, 0], LYING, undefined, 18)),
    turned(0xd4dade, [[1.46, 1.2], [1.3, 1.86], [0.96, 2.32], [0.5, 2.6], [0.02, 2.66]], undefined, 18), box(WOOD, [0.3, 0.16, 0.4], [1.62, 1.16, 0]), ...props(1.42, (x, z, i) => [disc(i === 1 ? RED : WOOD, 0.09, 0.09, 1.1, [x, 0.55, z], undefined, 6)]),
  ],
  cheeseDish: () => [
    turned(CHINA, [[1.54, 1], [1.56, 1.08], [1.46, 1.8], [1.2, 2.3], [0.6, 2.62], [0.02, 2.68]]), disc(CHINA, 0.2, 0.12, 0.3, [0, 2.82, 0], undefined, 10), ball(BLUE, 0.25, [0, 3.04, 0]), ring(BLUE, 1.55, 0.055, [0, 1.12, 0]), ring(BLUE, 1.36, 0.04, [0, 2.02, 0]),
    ...upTo(6, (i) => [ball(BLUE, 0.24, [Math.sin(i * 1.047) * 1.33, 1.56, Math.cos(i * 1.047) * 1.33])]), ...props(1.32, (x, z, i) => [box(0xeebe4c, [0.5, 1, 0.42], [x, 0.5, z], [0, i, 0])]),
  ],
  foldedNapkin: () => [-1, 1].flatMap((side) => [
    box(0xf4f0e6, [3.1, 0.07, 2.86], [0, 1.42, side * 0.82], [side * 1.08, 0, 0]), ...[-1.2, -1.02, 1.02, 1.2].map((x) => box(RED, [0.07, 0.075, 2.84], [x, 1.425, side * 0.835], [side * 1.08, 0, 0])),
  ]).concat([disc(0xe6dfce, 0.1, 0.1, 3.1, [0, 2.7, 0], [0, 0, Math.PI / 2], 8)]),
  openBook: (n) => [-1, 1].flatMap((side) => [
    box([0x7a2c34, 0x2f4a6a, 0x4a6a48][n % 3], [3.1, 0.12, 2.8], [0, 1.42, side * 0.9], [side * 1.02, 0, 0]), box(PAPER, [2.9, 0.2, 2.6], [0, 1.3, side * 0.78], [side * 1.02, 0, 0]), box(0xe0b850, [2.2, 0.13, 0.08], [0, 1.9, side * 0.63], [side * 1.02, 0, 0]), box(0xe0b850, [1.6, 0.13, 0.4], [0, 1.44, side * 0.905], [side * 1.02, 0, 0]),
  ]).concat([box([0x7a2c34, 0x2f4a6a, 0x4a6a48][n % 3], [3.1, 0.14, 0.4], [0, 2.62, 0])]),
};
const REACH = 1.5;

/** Every kind there is, for a test to ask after. */
export const COVER_TYPES = Object.freeze(Object.keys(SHAPES));

/** One of them about the origin, as a single painted shape. */
export const coverShape = (type, n = 0) => merged([...SHAPES[type](n), shade(REACH - 0.2)]);

function fadeTo(mesh, share) {
  const solid = share >= 1;
  const { material } = mesh;
  if (material.transparent === solid) {
    material.transparent = !solid;
    material.depthWrite = solid;
    material.needsUpdate = true;
  }
  material.opacity = share;
  mesh.visible = share > 0;
}

/** The covers of a floor, or an empty Map for a floor with none. */
export function buildCovers({ covers = [] }) {
  return new Map(covers.map(({ id, roomId, x, z, type }) => {
    const material = solidMaterial();
    material.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(coverShape(type, Math.floor(x) + Math.floor(z)), material);
    mesh.position.set(x, 0, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const group = new THREE.Group();
    group.name = `Cover:${id}`;
    group.visible = false;
    group.add(mesh);
    return [id, { id, roomId, group, mesh, material, fade: (share) => fadeTo(mesh, share) }];
  }));
}
