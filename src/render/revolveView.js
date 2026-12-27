// Draws the revolves of a floor: a round of boards, the scenery that stands on it, and the lights
// in its rim, which say what it is about to do. They burn low while it rests, flash quicker and quicker
// before it goes, and run round it the way it is going. Reads `game.revolves` and changes nothing.

import * as THREE from 'three';
import { sceneryFlat } from './backstageFurniture.js';
import { requireIsHidden } from './hidden.js';
import { box, merged, paint, solidMaterial } from './paint.js';

const BOARD = 0.5; // metres across one
const LAMP_STEP = 0.62; // metres of rim to a lamp
const LOW = new THREE.Color(0x6a4420);
const WARNING = new THREE.Color(0xffc040);
const GOING = new THREE.Color(0xff7a3a);

const place = new THREE.Object3D();
const lampColor = new THREE.Color();

/** How bright a lamp is, from 0 to 1: `at` is how far round the rim it is, as a share. */
export function lampLevel({ phase, clock }, at, seconds, count) {
  if (phase === 'rest') return 0;
  if (phase === 'warned') return Math.sin((3 - Math.min(3, clock)) ** 2 * 3.2) > 0 ? 1 : 0.15;
  const gone = (seconds * 0.9 + at * Math.max(1, Math.round(count / 7))) % 1;
  return gone < 0.35 ? 1 : 0.2;
}

function deck(radius) {
  const parts = [
    paint(new THREE.CylinderGeometry(radius, radius, 0.02, 72), 0x7c6452, [0, 0.012, 0]),
    paint(new THREE.RingGeometry(radius - 0.34, radius - 0.02, 72), 0x453a3c, [0, 0.0245, 0], [-Math.PI / 2, 0, 0]),
  ];
  const inner = radius - 0.36;
  for (let at = -Math.floor(inner / BOARD) * BOARD, i = 0; at < inner; at += BOARD, i += 1) {
    const half = Math.sqrt(Math.max(0, inner * inner - at * at));
    parts.push(box(0x4c3e38, [half * 2, 0.002, 0.03], [0, 0.0235, at]));
    if (i % 3 === 1) parts.push(box(0x92785f, [half * 1.5, 0.0015, BOARD - 0.06], [0, 0.023, at + BOARD / 2]));
  }
  // Tape: where the scenery goes back to.
  parts.push(box(0xe8e2d2, [0.5, 0.002, 0.06], [0, 0.0255, 0]), box(0xe8e2d2, [0.06, 0.002, 0.5], [0, 0.0256, 0]));
  return parts;
}

/** The geometry of a revolve's scenery, before it has gone round at all. */
export function sceneryOf(flats) {
  return flats.flatMap(({ x, z, halfX, halfZ, set, faced }) => {
    const isAlong = halfX > halfZ;
    const turn = (isAlong ? 0 : Math.PI / 2) + (faced < 0 ? Math.PI : 0);
    const { solid } = sceneryFlat(set, Math.max(halfX, halfZ) * 2, Math.min(halfX, halfZ) * 2);
    return solid.map((part) => part.rotateY(turn).translate(x, 0, z));
  });
}

export class RevolveView {
  constructor({ scene, revolves, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'RevolveView');
    this.group = new THREE.Group();
    this.group.name = 'Revolves';
    scene.add(this.group);
    this.solid = solidMaterial();
    this.lit = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.views = new Map(revolves.map((revolve) => [revolve.id, this.#create(revolve)]));
  }

  #create({ x, z, radius, flats }) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    const floor = new THREE.Mesh(merged(deck(radius)), this.solid);
    floor.receiveShadow = true;
    const scenery = new THREE.Mesh(merged(sceneryOf(flats)), this.solid);
    scenery.castShadow = true;
    scenery.receiveShadow = true;
    const going = new THREE.Group(); // What goes round. The lamps are in the rim, and do not.
    going.add(floor, scenery);
    const count = Math.round((Math.PI * 2 * radius) / LAMP_STEP);
    const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.03, 0.09), this.lit, count);
    lamps.frustumCulled = false;
    for (let i = 0; i < count; i += 1) {
      const turn = (i / count) * Math.PI * 2;
      place.position.set(Math.cos(turn) * (radius - 0.02), 0.03, -Math.sin(turn) * (radius - 0.02));
      place.rotation.set(0, turn + Math.PI / 2, 0);
      place.updateMatrix();
      lamps.setMatrixAt(i, place.matrix);
      lamps.setColorAt(i, LOW);
    }
    root.add(going, lamps);
    this.group.add(root);
    return { root, going, lamps, count };
  }

  /** Put each where it has got to. `seconds` is the picture's own clock. */
  sync(revolves, seconds) {
    for (const revolve of revolves) {
      const view = this.views.get(revolve.id);
      if (!view) continue;
      const { root, going, lamps, count } = view;
      root.visible = !this.isHidden(revolve);
      if (!root.visible) continue;
      going.rotation.y = revolve.angle;
      const color = revolve.phase === 'turning' ? GOING : WARNING;
      for (let i = 0; i < count; i += 1) {
        // They run the way it goes, so each is a little behind the one before it.
        lamps.setColorAt(i, lampColor.copy(LOW).lerp(color, lampLevel(revolve, 1 - i / count, seconds, count)));
      }
      lamps.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((part) => part.geometry?.dispose());
    for (const { lamps } of this.views.values()) lamps.dispose();
    this.solid.dispose();
    this.lit.dispose();
  }
}
