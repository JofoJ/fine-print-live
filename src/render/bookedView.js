// Who has which place in Double Booked, as it is seen in the country. Round each stand posts, and what is on
// them says whose it is, by its shape before its colour:
//   open     bare posts
//   ours     square lanterns, with pennants from one post to the next
//   theirs   a loose balloon over every post, a round lamp under it, and confetti all over the ground
// Where the act is a headliner there is a star on every post, whoever has it. Their van hangs in the air by the
// place they go to next, with its lamps on, or with them out while its crew misses a turn.
//
// All of it follows from `game.billing` every frame, so a floor that was saved is drawn as it stands. It reads that and
// changes nothing. Until that is joined it draws bookedState.js's stand-in.
//
// The ship is seen from every town, over the roofs. It is a long way from three of them and is not really in that
// direction, as up the screen is always north-west and it is always south: it is a picture, behind everything
// that stands, and goes as whoever is looking leaves town.

import * as THREE from 'three';
import { RNG } from '../core/rng.js';
import { HONEY, MILK, PINK, PINK_DEEP, TURQUOISE, cushion, looseBalloon, shipParts } from './bookedCountry.js';
import { lightShare, placesOf, standInBilling, townAt, vanSpot } from './bookedState.js';
import { ISO_DIRECTION } from './camera.js';
import { requireIsHidden } from './hidden.js';
import { pennants } from './holdingCountry.js';
import { roundOf } from './holdingState.js';
import { LightPools, poolMaterial } from './lightPools.js';
import { ball, box, glowMaterial, merged, paint, rod, solidMaterial } from './paint.js';

const { PI, sin, cos } = Math;
const POST = 1.9; // metres
const SECONDS = 1.4; // that a place takes to change hands
const LIGHT_SECONDS = 1.8; // that the light takes to go all the way from one side to the other
const STEPS = 40; // the light goes by so many steps, as every one of them is a change to every lamp there is
const FLIGHT = 3.2; // seconds that the van is in the air between two places
const HOVER = 2.3; // metres
const LANTERN = 0xffb45a;
const [PINK_LIT, TURQUOISE_LIT] = [0xff8ccc, 0x5af0e4];

const glide = (value, wanted, step) => (value < wanted ? Math.min(wanted, value + step) : Math.max(wanted, value - step));
const ease = (t) => t * t * (3 - 2 * t);

/** A star that is the same from both sides, `size` metres from its middle to a point. */
export function starParts([x, y, z], size, color = 0xffe08a, turn = PI / 4) {
  const shape = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(sin((i * PI) / 5) * size * (i % 2 ? 0.45 : 1), cos((i * PI) / 5) * size * (i % 2 ? 0.45 : 1))));
  return [paint(new THREE.ExtrudeGeometry(shape, { depth: size * 0.25, bevelEnabled: false }).translate(0, 0, -size * 0.125), color, [x, y, z], [0, turn, 0])];
}

/** Their van: as soft as the rest of it, with no wheels, and up in the air by two balloons that are not tied to it. It faces +z. */
export const vanParts = () => ({
  solid: [
    cushion(MILK, [1.7, 1.3, 2.9], [0, 0, 0], { square: 0.6, round: 20, high: 10 }), cushion(PINK, [1.76, 0.6, 2.96], [0, -0.34, 0], { square: 0.6, round: 20, high: 8 }), cushion(0x9ad8e4, [1.3, 0.5, 0.3], [0, 0.26, 1.33], { square: 0.5, round: 14, high: 8 }),
    ...[-1, 1].map((s) => cushion(TURQUOISE, [0.2, 0.5, 1.1], [s * 0.84, 0.2, -0.3], { square: 0.5, round: 12, high: 8 })), box(PINK_DEEP, [0.7, 0.07, 0.05], [0, -0.24, 1.5]),
    ...looseBalloon([-0.36, 1.5, -0.5], 0.95, PINK, 14), ...looseBalloon([0.42, 1.3, 0.35], 0.75, TURQUOISE, 14),
  ],
  lamps: [...[-1, 1].map((s) => ball(0xffffff, 0.2, [s * 0.52, -0.08, 1.4], [1, 1, 0.6])), ...[-0.5, 0, 0.5].map((x) => ball(0xffffff, 0.07, [x, 0.66, 1.1]))],
});

/** The posts of a place, and what goes on them once it is somebody's, which is made when it is and not before. */
function dressing(dungeon, room) {
  const { poles, spans } = roundOf(dungeon, room.id);
  const star = Boolean(room.act.headliner);
  const top = POST + (star ? 0.36 : 0.06);
  const posts = poles.flatMap(({ x, z }, i) => [
    rod(i % 3 ? 0x7c5a3c : 0x9a7048, 0.05, POST, [x, POST / 2, z]), box(0x573c28, [0.26, 0.08, 0.26], [x, 0.04, z], [0, i, 0]), ...(star ? [] : [ball(0x9a7048, 0.07, [x, POST + 0.02, z])]),
  ]);
  const ours = () => ({
    solid: [
      ...poles.flatMap(({ x, z, way }) => { const [a, b] = [x + sin(way) * 0.2, z + cos(way) * 0.2]; return [box(0x2b2c36, [0.24, 0.05, 0.24], [a, 1.62, b], [0, way, 0]), box(0x2b2c36, [0.2, 0.04, 0.2], [a, 1.26, b], [0, way, 0]), ...[-1, 1].flatMap((p) => [-1, 1].map((q) => box(0x2b2c36, [0.025, 0.34, 0.025], [a + p * 0.09, 1.44, b + q * 0.09]))), rod(0x573c28, 0.02, 0.26, [x + sin(way) * 0.1, 1.68, z + cos(way) * 0.1], [cos(way) * PI / 2, 0, -sin(way) * PI / 2])]; }),
      ...spans.flatMap(([from, to], n) => pennants([poles[from].x, 1.82, poles[from].z], [poles[to].x, 1.82, poles[to].z], 0.26, n * 2)),
    ],
    glow: poles.map(({ x, z, way }) => box(LANTERN, [0.15, 0.3, 0.15], [x + sin(way) * 0.2, 1.44, z + cos(way) * 0.2], [0, way, 0])),
  });
  /** Where the confetti has come down: on the place itself, and not in the hedge. */
  const bits = (rng = new RNG(`confetti:${room.act.id}`)) => Array.from({ length: Math.round(room.width * room.depth * 0.5) }, () => [rng.float(0.2, room.width - 0.2), rng.float(0.2, room.depth - 0.2), rng.float(0, 3), rng.int(0, 3)])
    .filter(([x, z]) => { const tile = dungeon.floorMap.get(`${Math.floor(room.x + x)},${Math.floor(room.z + z)}`); return tile?.type === 'room' && tile.id === room.id; });
  const theirs = () => ({
    solid: [
      ...poles.flatMap(({ x, z }, i) => looseBalloon([x, top + 0.75, z], 0.86, i % 2 ? TURQUOISE : PINK, 12)),
      ...bits().map(([x, z, turn, color]) => box([PINK, TURQUOISE, HONEY, MILK][color], [0.13, 0.008, 0.07], [room.x + x, 0.008, room.z + z], [0, turn, 0])),
    ],
    glow: poles.flatMap(({ x, z }, i) => [ball(i % 2 ? TURQUOISE_LIT : PINK_LIT, 0.2, [x, 1.42, z]), ...[1.1, 1.72].map((y) => ball(i % 2 ? TURQUOISE_LIT : PINK_LIT, 0.11, [x, y, z]))]),
  });
  return { poles, posts, stars: star ? poles.flatMap(({ x, z }) => starParts([x, POST + 0.24, z], 0.3)) : [], ours, theirs };
}

// ---- The ship over the roofs --------------------------------------------------

const VIEW = new THREE.Vector3(ISO_DIRECTION.x, ISO_DIRECTION.y, ISO_DIRECTION.z).normalize();
const RIGHT = new THREE.Vector3(1, 0, -1).normalize();
const UP = new THREE.Vector3().crossVectors(VIEW, RIGHT).normalize();
const VISTA = Object.freeze({ scale: 0.36, across: 6.3, up: 1.15, seconds: 1.1, mist: 0x4a3a78 });

/**
 * The ship as one sheet with no depth: its parts are in the order they are from behind to before, which is right for things that are all
 * round, and it is lit once and for all. What is lowest of it is in the mist.
 */
function vistaShip() {
  const { solid, glow } = shipParts({ width: 19, depth: 15, height: 11 });
  const sun = new THREE.Vector3(0.75, 0.6, 0.25).normalize();
  const middle = new THREE.Vector3();
  const [normal, color] = [new THREE.Vector3(), new THREE.Color()];
  const haze = new THREE.Color(0x8a5aa8);
  const parts = [...solid.map((part) => ({ part, lit: false })), ...glow.map((part) => ({ part, lit: true }))].map(({ part, lit }) => {
    part.computeBoundingBox();
    part.boundingBox.getCenter(middle);
    const [normals, colors] = [part.getAttribute('normal'), part.getAttribute('color')];
    for (let i = 0; i < colors.count && !lit; i += 1) {
      color.fromBufferAttribute(colors, i).multiplyScalar(0.32 + 0.6 * Math.max(0, normal.fromBufferAttribute(normals, i).dot(sun))).lerp(haze, 0.16);
      colors.setXYZ(i, color.r, color.g, color.b);
    }
    return { part, near: middle.dot(VIEW) + (lit ? 0.1 : 0) };
  });
  return merged(parts.sort((a, b) => a.near - b.near).map(({ part }) => part));
}

/** Paint for what is behind everything but the ground: no depth, and drawn among what is solid, before the rest of it. */
function vistaMaterial(body, uniforms, more = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uShow: uniforms.show, ...more },
    vertexShader: 'in vec3 color; out vec3 vColor; out vec3 vAt; void main() { vColor = color; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uShow; in vec3 vColor; in vec3 vAt; out vec4 made; ${body}`,
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false,
    // Not `transparent`, which would have it drawn after all that is solid and over the roofs.
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

class Vista {
  constructor({ scene, own }) {
    this.scene = scene;
    this.show = { value: 0 };
    this.group = new THREE.Group();
    this.group.name = 'ShipOverRoofs';
    this.group.visible = false;
    this.side = -1;
    const mist = { uMist: { value: new THREE.Color(VISTA.mist) } };
    const cloud = own(new THREE.PlaneGeometry(2, 2));
    cloud.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12), 3));
    const patch = new THREE.Mesh(cloud, own(vistaMaterial(`uniform vec3 uMist; void main() {
      float far = length(vAt.xy);
      made = vec4(uMist * (1.0 + 0.7 * smoothstep(0.7, 0.0, far)), 0.94 * smoothstep(1.0, 0.35, far) * uShow); }`, this, mist)));
    patch.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(RIGHT, UP, VIEW));
    patch.scale.set(5.6, 3.9, 1);
    patch.position.copy(UP).multiplyScalar(1.5);
    patch.renderOrder = -82;
    const ship = new THREE.Mesh(own(vistaShip()), own(vistaMaterial(`uniform vec3 uMist; void main() {
      if (uShow < 0.99 && uShow < fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25)) + 0.125)) discard;
      made = vec4(mix(uMist * 1.6, vColor, smoothstep(0.2, 4.6, vAt.y)), 1.0); }`, this, mist)));
    ship.scale.setScalar(VISTA.scale);
    ship.renderOrder = -81;
    for (const mesh of [patch, ship]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.ship = ship;
  }

  sync(town, focus, seconds, dt) {
    const wanted = town ? 1 : 0;
    // It is east of Makeshift, and west of the other three, as far as the screen goes.
    if (town && this.show.value === 0) this.side = town.x + town.rows[0].length / 2 < 100 && town.z > 100 ? 1 : -1;
    this.show.value = glide(this.show.value, wanted, dt / VISTA.seconds);
    const isUp = this.show.value > 0.01;
    if (isUp !== this.group.visible) {
      this.group.visible = isUp;
      // The ground is drawn before it for as long as it is there: it has no depth to be sorted by.
      const land = this.scene.getObjectByName('Land');
      if (land) land.renderOrder = isUp ? -90 : 0;
    }
    if (!isUp) return;
    const slide = town ? ((town.x + town.rows[0].length / 2 - focus.x) - (town.z + town.rows.length / 2 - focus.z)) * Math.SQRT1_2 * 0.07 : 0;
    this.group.position.set(focus.x, 0.8, focus.z).addScaledVector(RIGHT, this.side * VISTA.across + slide).addScaledVector(UP, VISTA.up);
    this.ship.position.set(0, 0.05 * sin(seconds * 0.7), 0);
  }
}

// ---- All of it ----------------------------------------------------------------

export class BookedView {
  constructor({ scene, dungeon, billing = null, materials, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'BookedView');
    this.group = new THREE.Group();
    this.group.name = 'Booked';
    scene.add(this.group);
    this.dungeon = dungeon;
    this.places = [];
    this.owned = [];
    this.hour = 0;
    const rooms = placesOf(dungeon);
    if (rooms.length === 0) return;
    const own = (thing) => { this.owned.push(thing); return thing; };
    this.standIn = standInBilling(dungeon);
    const now = billing ?? this.standIn;
    this.solid = own(solidMaterial());
    this.glow = own(glowMaterial());
    const mesh = (parts, material, parent, shadow = false) => {
      if (parts.length === 0) return null;
      const made = new THREE.Mesh(own(merged(parts)), material);
      made.castShadow = shadow;
      parent.add(made);
      return made;
    };
    const spots = [];
    this.places = rooms.map((room) => {
      const made = dressing(dungeon, room);
      const group = new THREE.Group();
      group.name = `Place:${room.act.id}`;
      this.group.add(group);
      mesh(made.posts, this.solid, group, true);
      mesh(made.stars, this.glow, group);
      const [ours, theirs] = ['ours', 'theirs'].map((side) => {
        const each = new THREE.Group();
        each.name = side;
        group.add(each);
        const make = () => {
          const { solid, glow } = made[side]();
          mesh(solid, this.solid, each, true);
          mesh(glow, this.glow, each);
        };
        return { each, make };
      });
      const from = spots.length;
      made.poles.forEach(({ x, z, way }, i) => {
        const at = { x: x + sin(way) * 1.4, z: z + cos(way) * 1.4 };
        spots.push({ ...at, width: 5, depth: 5, color: LANTERN }, { ...at, width: 5.6, depth: 5.6, color: i % 2 ? TURQUOISE_LIT : PINK_LIT });
      });
      const by = now.places.find(({ roomId }) => roomId === room.id)?.by ?? 'open';
      return { roomId: room.id, act: room.act.id, middle: { x: room.cx, z: room.cz }, group, ours, theirs, from, count: made.poles.length, shares: { ours: Number(by === 'ours'), theirs: Number(by === 'theirs') }, van: vanSpot(dungeon, room.id) };
    });
    this.pools = new LightPools({ parent: this.group, material: own(poolMaterial(materials, 0.3)), name: 'BookedLamps', spots });

    const van = vanParts();
    this.van = new THREE.Group();
    this.van.name = 'Van';
    mesh(van.solid, this.solid, this.van, true);
    this.lamps = mesh(van.lamps, own(new THREE.MeshBasicMaterial({ toneMapped: false })), this.van);
    this.group.add(this.van);
    const exit = dungeon.rooms[dungeon.exitRoomId];
    this.home = { x: exit.cx - 8, z: exit.z - 1 };
    this.flight = { to: null, from: null, t: 1 };
    this.beam = new LightPools({ parent: this.group, material: own(poolMaterial(materials, 0.5)), name: 'VanLamps', spots: [{ x: 0, z: 0, width: 4.6, depth: 4.6, color: 0xffe8c0 }] });
    this.vista = new Vista({ scene, own });
    this.group.add(this.vista.group);
  }

  /** `at` is where the local contestant is, and `focus` what the camera looks at. */
  sync(billing, { at, focus = at } = {}, seconds, dt) {
    if (this.places.length === 0 || !at) return;
    const now = billing ?? this.standIn;
    const isNew = this.at === undefined;
    this.at = at;
    const share = lightShare(this.dungeon, now, at);
    this.exact = isNew ? share : glide(this.exact, share, dt / LIGHT_SECONDS);
    this.hour = Math.round(this.exact * STEPS) / STEPS;
    for (const place of this.places) {
      const { by } = now.places.find(({ roomId }) => roomId === place.roomId) ?? { by: 'open' };
      place.by = by;
      place.group.visible = by !== 'open' || !this.isHidden(place.middle);
      for (const side of ['ours', 'theirs']) {
        const up = glide(place.shares[side], Number(by === side), dt / SECONDS);
        place.shares[side] = up;
        const { each, make } = place[side];
        each.visible = up > 0.02;
        if (!each.visible) continue;
        if (each.children.length === 0) make();
        each.scale.y = 0.2 + 0.8 * ease(up);
        // Theirs go up into the air, and come down out of it.
        if (side === 'theirs') each.position.y = 1.6 * (1 - ease(up)) + (up === 1 ? 0.03 * sin(seconds * 1.3 + place.roomId) : 0);
      }
      const isThere = place.group.visible;
      for (let i = 0; i < place.count; i += 1) {
        this.pools.set(place.from + i * 2, isThere ? place.shares.ours * (0.92 + 0.08 * sin(seconds * 3.1 + i * 2)) : 0);
        this.pools.set(place.from + i * 2 + 1, isThere ? place.shares.theirs : 0);
      }
    }
    this.#fly(now, seconds, dt, isNew);
    this.vista.sync(townAt(this.dungeon, at), focus, seconds, dt);
  }

  #fly({ van, out }, seconds, dt, isNew) {
    const { flight } = this;
    const to = van.to;
    if (isNew || to !== flight.to) {
      const spot = to === null ? this.home : this.places.find(({ roomId }) => roomId === to)?.van ?? this.home;
      Object.assign(flight, { to, from: isNew ? spot : { x: this.van.position.x, z: this.van.position.z }, spot, t: isNew ? 1 : 0 });
    }
    flight.t = Math.min(1, flight.t + dt / FLIGHT);
    const t = ease(flight.t);
    const { from, spot } = flight;
    const [x, z] = [from.x + (spot.x - from.x) * t, from.z + (spot.z - from.z) * t];
    this.van.position.set(x, HOVER + 7 * sin(flight.t * PI) + 0.09 * sin(seconds * 1.6), z);
    // It is parked with its lamps to the camera, so that it can be seen whether they are on.
    const heading = flight.t < 1 ? Math.atan2(spot.x - from.x, spot.z - from.z) : PI / 3.2;
    this.van.rotation.set(0.05 * sin(seconds * 1.1), heading, 0.04 * sin(seconds * 0.9));
    const lit = out > 0 ? 0.12 : 1;
    this.lamps.material.color.setRGB(lit, lit * 0.94, lit * 0.8);
    this.beam.mesh.position.set(x + sin(heading) * 2.4, 0, z + cos(heading) * 2.4);
    this.beam.mesh.visible = flight.t === 1;
    this.beam.set(0, lit);
  }

  getInfo() {
    return {
      hour: this.hour, van: this.van ? { x: this.van.position.x, z: this.van.position.z, to: this.flight.to, isFlying: this.flight.t < 1 } : null,
      vista: this.vista?.show.value ?? 0, places: this.places.map(({ roomId, act, by, shares, van }) => ({ roomId, act, by, ...shares, van })),
    };
  }

  dispose() {
    this.group.removeFromParent();
    this.pools?.dispose();
    this.beam?.dispose();
    for (const each of this.owned) each.dispose();
  }
}
