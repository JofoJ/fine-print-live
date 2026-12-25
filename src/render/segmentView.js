// Draws what the show puts on in a cleared room: the sign a segment is started at, the marks
// to stand on, the light to stay in with its camera overhead, and the spots where monsters
// are about to walk in. Reads the floor's sign and the game's segment, and changes nothing.

import * as THREE from 'three';
import { SEGMENTS, SEGMENT_TUNING } from '../game/content/live/segments.js';
import { requireIsHidden } from './hidden.js';
import { ball, box, cone, glowMaterial, merged, paint, rod, solidMaterial } from './paint.js';
import { PlayView } from './playView.js';

const LABEL_HEIGHT = 2.75;
const ARRIVAL = '#ff5a4a';
const DRONE_HEIGHT = 3.3;

const coin = (c, [x, y, z]) => paint(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 18), c, [x, y, z], [Math.PI / 2, 0, 0]);
const CRESTS = {
  coins: (c) => [coin(c, [-0.13, -0.06, 0]), coin('#ffffff', [0.02, 0.05, 0.05]), coin(c, [0.15, 0.13, 0.1])],
  mark: (c) => [box(c, [0.62, 0.13, 0.06], [0, 0, 0], [0, 0, Math.PI / 4]), box(c, [0.62, 0.13, 0.06], [0, 0, 0], [0, 0, -Math.PI / 4])],
  camera: (c) => [box(c, [0.42, 0.28, 0.24], [-0.05, 0, 0]), cone('#ffffff', 0.15, 0.2, [0.25, 0, 0], [0, 0, Math.PI / 2]), rod(c, 0.09, 0.08, [-0.16, 0.2, 0], [Math.PI / 2, 0, 0]), rod(c, 0.09, 0.08, [0.05, 0.2, 0], [Math.PI / 2, 0, 0])],
  crate: (c) => [box(c, [0.46, 0.36, 0.36], [0, 0, 0]), box('#ffffff', [0.48, 0.06, 0.38], [0, 0.08, 0]), box('#ffffff', [0.08, 0.38, 0.38], [0, 0, 0])],
  parcel: (c) => [box('#b98a55', [0.46, 0.38, 0.3], [-0.08, 0, 0]), box(c, [0.48, 0.08, 0.32], [-0.08, 0, 0]), box('#ffffff', [0.3, 0.07, 0.05], [0.3, 0.12, 0.1]), cone('#ffffff', 0.11, 0.16, [0.46, 0.12, 0.1], [0, 0, -Math.PI / 2])],
  strips: (c) => [-0.24, 0, 0.24].map((y, i) => box(i === 1 ? '#ffffff' : c, [0.68, 0.13, 0.06], [0, y, 0])),
  legs: (c) => [box(c, [0.46, 0.36, 0.2], [0, 0.1, 0]), rod('#ffffff', 0.08, 0.06, [0.05, 0.1, 0.12], [Math.PI / 2, 0, 0]), box('#ffffff', [0.07, 0.2, 0.07], [-0.13, -0.18, 0], [0, 0, 0.5]), box('#ffffff', [0.07, 0.2, 0.07], [0.13, -0.18, 0], [0, 0, 0.5])],
  plates: () => [['#ff6f61', 0, 0.2], ['#ffd23f', 0.22, 0], ['#4fd27a', 0, -0.2], ['#5aa9ff', -0.22, 0]].map(([c, x, y]) => paint(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 18), c, [x, y, 0], [Math.PI / 2, 0, 0])),
  scales: (c) => [box(c, [0.05, 0.5, 0.05], [0, 0, 0]), box(c, [0.6, 0.05, 0.05], [0, 0.22, 0]), box(c, [0.24, 0.05, 0.16], [-0.28, 0, 0]), box(c, [0.24, 0.05, 0.16], [0.28, 0, 0]), box(c, [0.02, 0.22, 0.02], [-0.28, 0.11, 0]), box(c, [0.02, 0.22, 0.02], [0.28, 0.11, 0]), box(c, [0.26, 0.05, 0.16], [0, -0.26, 0])],
};

/** A shaft of light that fades as it climbs: it is added, so black is nothing. */
function shaft(top, bottom, height) {
  const geometry = new THREE.CylinderGeometry(top, bottom, height, 28, 1, true).translate(0, height / 2, 0);
  const at = geometry.getAttribute('position');
  const colors = Array.from({ length: at.count }, (_, i) => (at.getY(i) > height / 2 ? 0 : 1)).flatMap((c) => [c, c, c]);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

const flat = (geometry) => geometry.rotateX(-Math.PI / 2);

/** The sign's name over it, for a contestant it is still open to, on top of the labels there are. */
export function addSignName(labels, sign, contestantId) {
  if (!sign || sign.closedTo.includes(contestantId)) return labels;
  const { name, color } = SEGMENTS[sign.segment];
  return [...labels, { x: sign.x, y: LABEL_HEIGHT, z: sign.z, lines: [{ text: name.toUpperCase(), color }] }];
}

export class SegmentView {
  constructor({ scene, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'SegmentView');
    this.group = new THREE.Group();
    this.group.name = 'Segments';
    scene.add(this.group);
    this.solid = solidMaterial();
    this.glow = glowMaterial();
    this.shapes = {
      ring: flat(new THREE.RingGeometry(0.88, 1, 48)), disc: flat(new THREE.CircleGeometry(1, 40)), shaft: shaft(0.82, 0.86, 2.6),
    };
    this.sign = null; // { key, root, ... } of what is drawn
    this.spot = null;
    this.mark = null;
    this.arrivals = [];
    this.plays = new PlayView({ scene });
  }

  #light(color, opacity, extra = {}) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...extra });
  }

  #mesh(geometry, material, parent, y = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    mesh.renderOrder = 4;
    parent.add(mesh);
    return mesh;
  }

  /** A ring, a disc and a shaft of one colour, of radius 1, on the floor. */
  #lit(color, { ring = 0.9, disc = 0.2, beam = 0.3 } = {}) {
    const root = new THREE.Group();
    const own = [this.#light(color, ring), this.#light(color, disc), this.#light(color, beam, { vertexColors: true, blending: THREE.AdditiveBlending })];
    const [outer, inner, light] = [this.shapes.ring, this.shapes.disc, this.shapes.shaft].map((shape, i) => this.#mesh(shape, own[i], root, [0.055, 0.045, 0.03][i]));
    this.group.add(root);
    return { root, outer, inner, light, own };
  }

  #drop(view) {
    if (!view) return null;
    view.root.removeFromParent();
    for (const each of view.own) each.dispose();
    return null;
  }

  #makeSign(segment) {
    const { crest, color } = SEGMENTS[segment];
    const view = this.#lit(color);
    const crestShape = merged(CRESTS[crest](color));
    const board = merged([
      box('#1b1a24', [1.36, 0.86, 0.06], [0, 0, 0]), box(color, [1.44, 0.05, 0.09], [0, 0.44, 0]), box(color, [1.44, 0.05, 0.09], [0, -0.44, 0]),
      box(color, [0.05, 0.9, 0.09], [-0.7, 0, 0]), box(color, [0.05, 0.9, 0.09], [0.7, 0, 0]),
    ]);
    view.board = this.#mesh(board, this.glow, view.root, 1.75);
    view.crest = this.#mesh(crestShape, this.glow, view.board);
    view.crest.position.z = 0.16;
    view.crest.scale.setScalar(1.15);
    view.own.push(crestShape, board);
    return view;
  }

  #syncSign(sign, contestantId, time) {
    const shown = sign && !sign.closedTo.includes(contestantId) && !this.isHidden(sign) ? sign : null;
    if (this.sign?.key !== (shown ? shown.segment : undefined)) this.sign = this.#drop(this.sign);
    if (!shown) return;
    if (!this.sign) this.sign = { ...this.#makeSign(shown.segment), key: shown.segment };
    const { root, board, outer } = this.sign;
    root.position.set(shown.x, 0, shown.z);
    outer.scale.setScalar(1 + 0.05 * Math.sin(time * 3));
    board.position.y = 1.75 + 0.06 * Math.sin(time * 1.7);
    board.rotation.y = Math.PI / 4 + 0.16 * Math.sin(time * 0.9);
  }

  #syncMark(mark, time) {
    if (!mark) {
      this.mark = this.#drop(this.mark);
      return;
    }
    this.mark ??= this.#lit(SEGMENTS.marks.color, { ring: 1, disc: 0.5, beam: 0.55 });
    const { root, inner, light } = this.mark;
    root.position.set(mark.x, 0, mark.z);
    root.scale.set(mark.radius, 1, mark.radius);
    // The disc closes as its time runs out.
    inner.scale.setScalar(Math.max(0.02, mark.left / mark.total));
    light.material.opacity = 0.5 + 0.15 * Math.sin(time * 12);
  }

  #makeDrone() {
    const { color } = SEGMENTS.hold;
    const view = this.#lit(color, { ring: 0.9, disc: 0.12, beam: 0 });
    const body = merged([
      box('#2b2a36', [0.5, 0.24, 0.5], [0, 0, 0]), ball(color, 0.13, [0, -0.16, 0]),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]) => [
        box('#2b2a36', [0.3, 0.04, 0.05], [x * 0.33, 0.05, z * 0.33], [0, -x * z * Math.PI / 4, 0]), rod('#c9ccd6', 0.17, 0.02, [x * 0.45, 0.1, z * 0.45]),
      ]),
    ]);
    const cast = shaft(0.1, 1, DRONE_HEIGHT);
    const light = this.#light(color, 0.16, { vertexColors: true, blending: THREE.AdditiveBlending });
    view.drone = this.#mesh(body, this.solid, this.group, DRONE_HEIGHT);
    view.cast = this.#mesh(cast, light, view.root, 0.02);
    view.own.push(body, cast, light);
    return view;
  }

  #syncSpot(segment, time) {
    if (!segment?.spot) {
      this.spot?.drone.removeFromParent();
      this.spot = this.#drop(this.spot);
      return;
    }
    this.spot ??= this.#makeDrone();
    const { spot, inside } = segment;
    const { root, inner, outer, cast, drone } = this.spot;
    root.position.set(spot.x, 0, spot.z);
    root.scale.set(spot.radius, 1, spot.radius);
    drone.position.set(spot.x + 0.1 * Math.sin(time * 1.3), DRONE_HEIGHT + 0.08 * Math.sin(time * 2.1), spot.z);
    inner.material.opacity = inside ? 0.3 : 0.1;
    cast.material.opacity = inside ? 0.3 : 0.13;
    outer.material.opacity = inside ? 1 : 0.55 + 0.3 * Math.sin(time * 7);
  }

  #syncArrivals(next, time) {
    const spots = next?.spots ?? [];
    while (this.arrivals.length > spots.length) this.#drop(this.arrivals.pop());
    while (this.arrivals.length < spots.length) this.arrivals.push(this.#lit(ARRIVAL, { ring: 0.9, disc: 0.25, beam: 0.4 }));
    this.arrivals.forEach(({ root }, i) => {
      root.position.set(spots[i].x, 0, spots[i].z);
      const size = 0.75 + 0.08 * Math.sin(time * 16);
      root.scale.set(size, 1, size);
    });
  }

  sync({ sign = null, segment = null, contestantId }, time) {
    this.#syncSign(sign, contestantId, time);
    this.#syncMark(segment?.mark ?? null, time);
    this.#syncSpot(segment, time);
    this.#syncArrivals(segment?.next ?? null, time);
    this.plays.sync(segment, SEGMENT_TUNING[segment?.id], time);
  }

  get drawn() {
    return { sign: this.sign?.key ?? null, mark: Boolean(this.mark), spot: Boolean(this.spot), arrivals: this.arrivals.length, play: this.plays.drawn };
  }
}
