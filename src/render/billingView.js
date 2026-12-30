// What is seen of the running order (billing.js), simply. Round a place of theirs stand balloons on their strings, and
// round one of ours lanterns on poles. One that is open is dark, with a star marked on the ground in its middle. Over a
// headliner turns a star that can be seen from outside, whoever has it. The other show's van stands with its lamps on
// by the place it goes to next, and drives there from the last one. In a fight a star who has walked on has a light over
// them, and the floor that the Mill turns is a round of boards.
//
// All of it follows from `game.billing` every frame, so a floor that was saved is drawn as it stands, but for the
// drive, which is only a picture: the rules have the van there at once. Reads that, and changes nothing.

import * as THREE from 'three';
import { floorAtWorld } from '../world/dungeon.js';
import { requireIsHidden } from './hidden.js';
import { roundOf } from './holdingState.js';
import { box, glowMaterial, merged, paint, rod, solidMaterial } from './paint.js';
import { FLOOR_MARK_ORDER } from './tideView.js';

const { PI, sin, cos } = Math;
const PINK = 0xff7ac0;
const TURQUOISE = 0x4fe0d8;
const CREAM = 0xfff1dc;
const GOLD = 0xffd24a;
const LANTERN = 0xffb45a;
const WOOD = 0x5a4030;
const DRIVE_SECONDS = 4;
const LIGHT_SECONDS = 5; // that the light stays on a star who has walked on
const OUT = 1.8; // metres from the edge of a place to the van

const orb = (color, radius, at) => paint(new THREE.IcosahedronGeometry(radius, 1).scale(1, 1.2, 1), color, at);

/** Five points, flat on the ground, with a second one inside for its edge. */
function flatStar(radius, color, y) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const [turn, out] = [(i / 10) * PI * 2, i % 2 ? radius * 0.42 : radius];
    shape[i ? 'lineTo' : 'moveTo'](sin(turn) * out, cos(turn) * out);
  }
  return paint(new THREE.ShapeGeometry(shape), color, [0, y, 0], [-PI / 2, 0, 0]);
}

/** Three on their strings, tied to a weight. */
const balloonsAt = ({ x, z }) => ({
  solid: [paint(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 6), CREAM, [x, 0.09, z]), ...[[-0.22, 0.05], [0.2, 0.14], [0, -0.2]].map(([dx, dz]) => rod(CREAM, 0.012, 1.7, [x + dx / 2, 1, z + dz / 2], [dz / 1.7, 0, -dx / 1.7]))],
  glow: [orb(PINK, 0.25, [x - 0.24, 2.05, z + 0.05]), orb(TURQUOISE, 0.23, [x + 0.22, 1.95, z + 0.14]), orb(CREAM, 0.21, [x, 2.3, z - 0.2])],
});
const lanternAt = ({ x, z }) => ({
  solid: [box(WOOD, [0.09, 1.9, 0.09], [x, 0.95, z]), box(WOOD, [0.34, 0.05, 0.34], [x, 1.93, z]), box(WOOD, [0.28, 0.05, 0.28], [x, 2.36, z])],
  glow: [box(LANTERN, [0.22, 0.36, 0.22], [x, 2.14, z])],
});

/** A rounded van, 3.4 m long, looking along +z. */
const vanParts = () => ({
  solid: [
    box(CREAM, [1.6, 1.25, 2.3], [0, 1.05, -0.45]), box(PINK, [1.62, 0.22, 2.32], [0, 0.85, -0.45]), box(TURQUOISE, [1.5, 0.75, 0.95], [0, 0.8, 1.15]), box(0x33405c, [1.3, 0.42, 0.06], [0, 1.32, 0.72]),
    ...[-0.75, 0.75].flatMap((x) => [-1.05, 1].map((z) => paint(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10).rotateZ(PI / 2), 0x2a2733, [x, 0.3, z]))),
  ],
  glow: [...[-0.5, 0.5].map((x) => paint(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 10).rotateX(PI / 2), GOLD, [x, 0.8, 1.65])), box(GOLD, [1.1, 0.12, 0.05], [0, 1.85, 0.72])],
});

/**
 * Where the van stands by a place, and which way it looks: on open country just outside an edge of it, near a corner so
 * that it is in nobody's way. Where there is little room, wherever it fits best, and at the worst in the middle of the place.
 */
export function vanStand(dungeon, roomId) {
  const { cx, cz } = dungeon.rooms[roomId];
  const doors = dungeon.doors.filter((door) => door.roomId === roomId);
  const spots = doors.flatMap(({ x, z, width, orientation }) => {
    const vertical = orientation === 'vertical';
    const out = Math.sign(vertical ? x - cx : z - cz);
    return [width / 2 - 2, 2 - width / 2, 0].map((along) => ({
      x: vertical ? x + out * OUT : x + along, z: vertical ? z + along : z + out * OUT, facing: vertical ? 0 : PI / 2,
    }));
  });
  const isOpen = (x, z) => floorAtWorld(dungeon, x, z)?.type === 'corridor';
  const hasRoom = (by) => ({ x, z }) => [-by, 0, by].every((ahead) => isOpen(x, z + ahead) && isOpen(x + ahead, z));
  return spots.find(hasRoom(1.5)) ?? spots.find(hasRoom(0.8)) ?? spots.find(hasRoom(0)) ?? { x: cx, z: cz, facing: 0 };
}

export class BillingView {
  constructor({ scene, dungeon, billing, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'BillingView');
    this.group = new THREE.Group();
    this.group.name = 'Billing';
    scene.add(this.group);
    this.owned = [];
    this.places = [];
    if (!billing) return;
    this.dungeon = dungeon;
    const own = (thing) => { this.owned.push(thing); return thing; };
    this.solid = own(solidMaterial());
    this.glow = own(glowMaterial());
    const flat = own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }));
    const mesh = (geometry, material, parent = this.group) => {
      const made = new THREE.Mesh(own(geometry), material);
      parent.add(made);
      return made;
    };
    /** What stands round a place, as one thing of two meshes. */
    const roundWith = (poles, make) => {
      const root = new THREE.Group();
      const parts = poles.map(make);
      mesh(merged(parts.flatMap(({ solid }) => solid)), this.solid, root);
      mesh(merged(parts.flatMap(({ glow }) => glow)), this.glow, root);
      this.group.add(root);
      return root;
    };

    const mark = own(merged([flatStar(1.5, CREAM, 0.02), flatStar(1.1, 0x574b70, 0.024)]));
    const over = own(merged([0, PI / 2].map((turn) => flatStar(0.55, GOLD, 0).rotateX(PI / 2).rotateY(turn))));
    this.headed = own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
    this.places = billing.places.map(({ roomId, headliner }) => {
      const { cx, cz } = dungeon.rooms[roomId];
      const { poles } = roundOf(dungeon, roomId);
      const ground = new THREE.Mesh(mark, flat);
      ground.position.set(cx, 0, cz);
      ground.renderOrder = FLOOR_MARK_ORDER - 1;
      this.group.add(ground);
      const star = headliner ? new THREE.Mesh(over, this.headed) : null;
      if (star) {
        star.position.set(cx, 3.6, cz);
        this.group.add(star);
      }
      return { roomId, middle: { x: cx, z: cz }, ground, star, theirs: roundWith(poles, balloonsAt), ours: roundWith(poles, lanternAt) };
    });

    const { solid, glow } = vanParts();
    this.van = new THREE.Group();
    mesh(merged(solid), this.solid, this.van).castShadow = true;
    mesh(merged(glow), this.glow, this.van);
    this.group.add(this.van);
    this.drive = null; // { from, to, since }, in the picture's own seconds
    this.parked = null; // the room it is by

    const cone = own(new THREE.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.light = mesh(new THREE.CylinderGeometry(0.25, 1.2, 6, 20, 1, true).translate(0, 3, 0), cone);
    this.light.visible = false;
    this.lit = { id: null, since: 0 };

    const boards = Array.from({ length: 12 }, (_, i) => paint(new THREE.RingGeometry(0.3, 1, 4, 1, (i / 12) * PI * 2, PI / 6), i % 2 ? 0xb98a5a : 0x7c5a3c, [0, 0.022, 0], [-PI / 2, 0, 0]));
    this.round = mesh(merged(boards), flat);
    this.round.renderOrder = FLOOR_MARK_ORDER - 1;
    this.round.visible = false;
  }

  sync(billing, enemies, seconds) {
    if (!billing || this.places.length === 0) return;
    for (const [i, { roomId, middle, ground, star, theirs, ours }] of this.places.entries()) {
      const { by } = billing.places[i];
      const isUnseen = this.isHidden(middle);
      ground.visible = by === 'open' && billing.on?.roomId !== roomId && !isUnseen;
      theirs.visible = by === 'theirs' && !isUnseen;
      ours.visible = by === 'ours' && !isUnseen;
      if (star) star.rotation.y = seconds * 0.9;
    }
    this.#syncVan(billing.van, seconds);
    this.#syncLight(billing.on, enemies, seconds);
    this.#syncRound(billing.last?.round ?? null);
  }

  #syncVan({ at, to }, seconds) {
    const roomId = to ?? at;
    this.van.visible = roomId !== null;
    if (roomId === null) return;
    if (this.parked !== roomId) {
      const stand = vanStand(this.dungeon, roomId);
      // A floor that is begun, or come back to, has it standing there.
      this.drive = { from: this.parked === null ? stand : { x: this.van.position.x, z: this.van.position.z }, to: stand, since: seconds };
      this.parked = roomId;
    }
    const { from, to: stand, since } = this.drive;
    const share = Math.min(1, (seconds - since) / DRIVE_SECONDS);
    const eased = share * share * (3 - 2 * share);
    const isGoing = share < 1 && Math.hypot(stand.x - from.x, stand.z - from.z) > 0.1;
    this.van.position.set(from.x + (stand.x - from.x) * eased, isGoing ? 0.03 * Math.abs(sin(seconds * 14)) : 0, from.z + (stand.z - from.z) * eased);
    this.van.rotation.y = isGoing ? Math.atan2(stand.x - from.x, stand.z - from.z) : stand.facing;
  }

  #syncLight(on, enemies, seconds) {
    const id = on?.booked ? on.star : null;
    if (id !== this.lit.id) this.lit = { id, since: seconds };
    const star = id === null ? null : enemies.get(id);
    this.light.visible = Boolean(star?.alive) && seconds - this.lit.since < LIGHT_SECONDS;
    if (this.light.visible) this.light.position.set(star.x, 0, star.z);
  }

  #syncRound(round) {
    this.round.visible = Boolean(round);
    if (!round) return;
    const { x, z, radius, phase, left } = round;
    this.round.position.set(x, 0, z);
    this.round.scale.set(radius, 1, radius);
    // As fast as whoever stands on it goes: `left` runs out with the turn.
    if (phase === 'lit') this.turnsIn = null;
    else this.turnsIn ??= left;
    this.round.rotation.y = this.turnsIn ? PI * (1 - Math.max(0, left) / this.turnsIn) : 0;
  }

  getInfo() {
    return {
      places: this.places.map(({ theirs, ours, ground, star }) => ({ theirs: theirs.visible, ours: ours.visible, open: ground.visible, star: Boolean(star) })),
      van: this.van ? { x: this.van.position.x, z: this.van.position.z, visible: this.van.visible } : null, light: Boolean(this.light?.visible), round: Boolean(this.round?.visible),
    };
  }

  dispose() {
    this.group.removeFromParent();
    for (const thing of this.owned) thing.dispose();
  }
}
