// The gates of the ways back: a shutter in a frame across a hall, with a lamp over it. Red
// while it is down. Once its rooms have been won it rolls up, and the lamp is green for good.
// Round open ground it is a line of show barriers, striped, with an amber lamp on every other
// foot. They go down into the grass, and are gone.

import * as THREE from 'three';
import { box, glowMaterial, merged, solidMaterial } from './paint.js';

const HEIGHT = 1.9;
const ROLLED = 0.07; // how much of the shutter still shows when it is up
/** The colors of a shutter and of the stripe across it, by the floor's look. */
const PAINTS = { office: [0xb8433a, 0xf1ead8], lido: [0x24405f, 0xf2c832], backstage: [0x2f3a34, 0xd8a24a], undertow: [0x3e6a60, 0xb08a44], orbit: [0xc8bfa4, 0xe0702a], holding: [0x7a5a3c, 0xe2507e], glasshouse: [0x3f6a52, 0xe0b04a], kitchen: [0x3a64a0, 0xf4efe2], booked: [0xfff0ea, 0xf07ab4] };
const LAMPS = { shut: new THREE.Color(0xff4a3a), open: new THREE.Color(0x6dffa0) };

function frameOf(width) {
  const post = 0x59636b;
  return merged([
    ...[-1, 1].map((side) => box(post, [0.16, HEIGHT + 0.3, 0.3], [side * (width / 2 - 0.06), (HEIGHT + 0.3) / 2, 0])),
    box(post, [width, 0.28, 0.34], [0, HEIGHT + 0.2, 0]),
  ]);
}

function shutterOf(width, [color, stripe]) {
  const across = width - 0.26;
  const slats = Math.round(HEIGHT / 0.19);
  return merged([
    ...Array.from({ length: slats }, (_, i) => box(color, [across, 0.15, 0.07], [0, -0.1 - i * 0.19, 0])),
    box(new THREE.Color(color).multiplyScalar(0.6), [across, HEIGHT, 0.03], [0, -HEIGHT / 2, 0]),
    box(stripe, [across, 0.14, 0.09], [0, -HEIGHT * 0.52, 0]),
  ]);
}

const BARRIER = Object.freeze({ apart: 2, stripe: 0.5, red: 0xb8433a, cream: 0xf1ead8, foot: 0x3c3a44, lamp: new THREE.Color(0xffb040) });

/** The barriers along an edge of open ground: two striped boards on feet, and the lamps apart from them. */
function barriersOf(width) {
  const { apart, stripe, red, cream, foot } = BARRIER;
  const feet = Math.max(1, Math.round(width / apart));
  const stripes = Math.round(width / stripe);
  const at = (i, count) => -width / 2 + (i * width) / count;
  const boards = [0.86, 0.48].flatMap((y, up) => Array.from({ length: stripes }, (_, i) => (
    box((i + up) % 2 ? red : cream, [width / stripes, 0.2, 0.05], [at(i + 0.5, stripes), y, 0]))));
  const posts = Array.from({ length: feet + 1 }, (_, i) => at(i, feet));
  return {
    solid: merged([...boards, ...posts.flatMap((x) => [box(foot, [0.08, 1.02, 0.08], [x, 0.51, 0]), box(foot, [0.1, 0.07, 0.6], [x, 0.035, 0])])]),
    lamps: merged(posts.filter((_, i) => i % 2 === 0).map((x) => box(BARRIER.lamp, [0.15, 0.17, 0.12], [x, 1.09, 0]))),
  };
}

export class GateView {
  constructor({ scene, shortcuts, look }) {
    this.group = new THREE.Group();
    this.group.name = 'Gates';
    scene.add(this.group);
    this.solid = solidMaterial();
    this.lamps = { shut: glowMaterial(), open: glowMaterial() };
    this.views = shortcuts.flatMap((shortcut) => shortcut.doors.map((door) => this.#build(shortcut, door, PAINTS[look] ?? PAINTS.office)));
  }

  #build(shortcut, { x, z, width, orientation, edge }, paints) {
    const root = new THREE.Group();
    root.name = `Gate:${shortcut.id}`;
    root.position.set(x, 0, z);
    root.rotation.y = orientation === 'vertical' ? Math.PI / 2 : 0;
    const add = (geometry, material) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = material === this.solid;
      mesh.receiveShadow = mesh.castShadow;
      root.add(mesh);
      return mesh;
    };
    this.group.add(root);
    if (edge) {
      const { solid, lamps } = barriersOf(width);
      add(solid, this.solid);
      add(lamps, this.lamps.shut);
      return { shortcut, barriers: root };
    }
    add(frameOf(width), this.solid);
    const shutter = add(shutterOf(width, paints), this.solid);
    shutter.position.y = HEIGHT + 0.06;
    const lamp = add(box(LAMPS.shut, [0.5, 0.12, 0.4], [0, HEIGHT + 0.2, 0]), this.lamps.shut);
    const lit = add(box(LAMPS.open, [0.5, 0.12, 0.4], [0, HEIGHT + 0.2, 0]), this.lamps.open);
    return { shortcut, shutter, lamp, lit };
  }

  sync(time) {
    this.lamps.shut.color.setScalar(0.75 + 0.25 * Math.sin(time * 2.2));
    for (const { shortcut: { open, swing }, barriers, shutter, lamp, lit } of this.views) {
      if (barriers) {
        barriers.visible = swing < 1;
        barriers.scale.y = Math.max(0.01, 1 - swing);
        continue;
      }
      shutter.scale.y = 1 - (1 - ROLLED) * swing * swing * (3 - 2 * swing);
      lamp.visible = !open;
      lit.visible = open;
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((object) => object.geometry?.dispose());
    this.solid.dispose();
    for (const lamp of Object.values(this.lamps)) lamp.dispose();
    this.views = [];
  }
}
