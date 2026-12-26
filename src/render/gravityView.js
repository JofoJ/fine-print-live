// The gravity of Low Orbit, as it is seen. In each room that has a switch stands its lever, up for a light
// room and down for one with its weight, with a lamp over it and, round the lamp, a ring that runs out
// with the lock, in the color of whoever has it. And the room itself says which way it is: light, its dust
// hangs, its cables stand up, and a thin blue line is lit along the foot of its walls and round everything
// that somebody could be thrown against. With weight all that lies down. One draw for the rooms and one for
// the switches, moved by the graphics card. The count of Mission Control goes up on the walls of the halls.
// It lies under every warning, and reads `game.gravity` and changes nothing.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, deriveSeed } from '../core/rng.js';
import { CHANGE_SECONDS, LOCK_SECONDS } from '../game/gravity.js';
import { tileKey } from '../world/dungeon.js';
import { comfort } from './comfort.js';
import { lit } from './fxFamilies.js';
import { requireIsHidden } from './hidden.js';
import { ball, box, merged, paint, rod } from './paint.js';
import { SHAPES } from './spriteBatch.js';
import { countNow, counterOf, lightness } from './stationState.js';
import { FLOOR_MARK_ORDER } from './tideView.js';

const LYING = 0.024; // above the rugs, and below the telegraphs
const LINE_HALF = 0.11; // of the width of the line with its glow
const DUST_EVERY = 4; // tiles, on average, to a speck
const CABLE_EVERY = 2.4; // metres of wall
const CABLE_JOINTS = 6;
const KIND = Object.freeze({ line: 0, dust: 1, cable: 2 });
/** What hurts is what does not move: the posts and racks of a room, and its walls, and its doors while they are shut. */
const CLEAR = 0.05;

const ROOM_VERTEX = /* glsl */ `
uniform float uLevel[SLOTS]; // how light, or below 0 for what is not to be drawn
uniform float uTime;
in float aSlot;
in float aKind;
in vec3 aGo; // a line: how far across it. Dust: the corner, and how high it hangs. A cable: which way, how far along, and to which side
in vec2 aOwn; // a number of its own, and how far it is from the switch, from 0 to 1
flat out float vKind;
flat out float vOwn;
out vec2 vAt;
out float vLight;
void main() {
  float level = uLevel[int(aSlot + 0.5)];
  // It goes out from the switch, and has got everywhere by the end of the change.
  float light = smoothstep(0.0, 1.0, clamp(level * 1.6 - aOwn.y * 0.6, 0.0, 1.0));
  vec3 at = position;
  vec2 corner = vec2(0.0);
  float sway = sin(uTime * (0.5 + aOwn.x * 0.5) + aOwn.x * 40.0);
  if (aKind > 1.5) {
    float up = light * (0.95 + 0.5 * aGo.y) + light * sway * 0.13 * (0.4 + aGo.y);
    vec2 way = vec2(sin(aGo.x), cos(aGo.x));
    float bend = aGo.x + (1.0 - light) * sin(aGo.y * 5.0 + aOwn.x * 9.0) * 0.5;
    vec2 lies = vec2(sin(bend), cos(bend));
    at.xz += lies * aGo.y * cos(min(up, 1.5)) + vec2(-way.y, way.x) * aGo.z;
    at.y += aGo.y * sin(min(up, 1.5));
  } else if (aKind > 0.5) {
    corner = aGo.xy;
    at.y += light * (aGo.z + 0.12 * sway);
    at.xz += light * 0.16 * vec2(sway, cos(uTime * 0.4 + aOwn.x * 23.0));
  }
  vec4 view = viewMatrix * modelMatrix * vec4(at, 1.0);
  view.xy += corner * mix(0.028, 0.05, light);
  vKind = aKind;
  vOwn = aOwn.x;
  vAt = aKind > 1.5 ? vec2(aGo.z * 28.0, aGo.y) : aGo.xy;
  vLight = light;
  gl_Position = level < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
}
`;

const ROOM_FRAGMENT = /* glsl */ `
precision highp float;
flat in float vKind;
flat in float vOwn;
in vec2 vAt;
in float vLight;
out vec4 fragColor;
void main() {
  if (vKind > 1.5) {
    vec3 color = vOwn < 0.34 ? vec3(0.62, 0.26, 0.08) : vOwn < 0.67 ? vec3(0.14, 0.26, 0.42) : vec3(0.6, 0.57, 0.48);
    fragColor = vec4(color * (1.15 - 0.4 * abs(vAt.x)) * (0.75 + 0.45 * vLight), 0.95);
  } else if (vKind > 0.5) {
    float far = length(vAt);
    fragColor = vec4(mix(vec3(0.55, 0.52, 0.44), vec3(0.78, 0.9, 1.0), vLight), (1.0 - smoothstep(0.35, 1.0, far)) * mix(0.22, 0.75, vLight));
  } else {
    float far = abs(vAt.x);
    float core = 1.0 - smoothstep(0.2, 0.36, far);
    fragColor = vec4(mix(vec3(0.08, 0.36, 1.0), vec3(0.3, 0.7, 1.0), core), vLight * max(core * 0.95, 0.42 * (1.0 - smoothstep(0.2, 1.0, far))));
  }
}
`;

const SWITCH_VERTEX = /* glsl */ `
uniform float uTime;
in vec3 color;
in float aPart; // the lever, the lamp, and the ring round the lamp
in vec3 aAt; // where it stands, and whether it is to be seen
in vec3 aState; // how light the room is, how much of the lock is left, and who has it
out vec3 vColor;
out vec2 vRing;
flat out float vPart;
flat out vec3 vState;
void main() {
  vec3 at = position;
  vec3 facing = normal;
  if (aPart < 0.5) {
    float turn = mix(-0.72, 1.0, aState.x);
    mat2 swing = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
    at.xy = swing * at.xy;
    facing.xy = swing * facing.xy;
    at += vec3(0.0, 1.06, 0.24);
    // Square to the camera, which looks along both.
    mat2 round = mat2(0.7071, -0.7071, 0.7071, 0.7071);
    at.xz = round * at.xz;
    facing.xz = round * facing.xz;
  }
  vColor = color * (0.55 + 0.45 * max(0.0, dot(facing, normalize(vec3(-0.35, 0.85, 0.45)))));
  vRing = position.xz;
  vPart = aPart;
  vState = aState;
  gl_Position = projectionMatrix * viewMatrix * vec4(at * aAt.z + vec3(aAt.x, 0.0, aAt.y), 1.0);
}
`;

const SWITCH_FRAGMENT = /* glsl */ `
precision highp float;
in vec3 vColor;
in vec2 vRing;
flat in float vPart;
flat in vec3 vState;
out vec4 fragColor;
void main() {
  vec3 color = vColor;
  if (vPart > 1.5) {
    float turn = atan(vRing.x, -vRing.y) / 6.2831853 + 0.5;
    if (turn > vState.y) discard;
    // A monster's is in pieces, so that it is not only by its color that it is known.
    if (vState.z > 2.5 && fract(turn * 9.0) > 0.62) discard;
    color = vState.z > 2.5 ? vec3(1.0, 0.16, 0.1) : vState.z > 1.5 ? vec3(1.0, 0.8, 0.3) : vec3(0.5, 1.0, 0.78);
  } else if (vPart > 0.5) {
    color = mix(vec3(1.0, 0.46, 0.14), vec3(0.3, 0.72, 1.0), vState.x) * mix(1.15, 0.6, step(0.001, vState.y)) * (0.8 + 0.3 * vColor.x);
  }
  fragColor = vec4(color, 1.0);
}
`;

/** The lever along +x from what it turns on, the lamp over the post, and a flat ring round that. */
function switchShape() {
  const parts = [
    [rod(0xd6cfb8, 0.05, 0.72, [0.4, 0, 0], [0, 0, Math.PI / 2]), ball(0xf0702a, 0.135, [0.8, 0, 0]), ball(0x4a4c54, 0.1, [0, 0, 0]), box(0x4a4c54, [0.2, 0.09, 0.09], [0.12, 0, 0])],
    [ball(0xffffff, 0.17, [0, 1.52, 0], [1, 1.1, 1])],
    [paint(new THREE.RingGeometry(0.27, 0.41, 48).rotateX(-Math.PI / 2), 0xffffff, [0, 1.5, 0])],
  ].map((list, part) => {
    const shape = merged(list);
    shape.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count).fill(part), 1));
    return shape;
  });
  const whole = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  return whole;
}

/** Everything in the rooms, as corners in fours, before it goes to the graphics card. */
class Corners {
  constructor() {
    this.position = [];
    this.slot = [];
    this.kind = [];
    this.go = [];
    this.own = [];
    this.index = [];
  }

  four(slot, kind, own, far, corners) {
    const first = this.slot.length;
    for (const { at, go } of corners) {
      this.position.push(...at);
      this.go.push(...go);
      this.slot.push(slot);
      this.kind.push(kind);
      this.own.push(own, far);
    }
    this.index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }

  /** A stretch of the line on the floor, which lies to one side of the edge it runs along: that of `out`. */
  line(slot, far, [ax, az], [bx, bz], [ox, oz]) {
    const wide = 2 * LINE_HALF;
    this.four(slot, KIND.line, 0, far, [
      { at: [ax, LYING, az], go: [-1, 0, 0] }, { at: [bx, LYING, bz], go: [-1, 0, 0] },
      { at: [ax + ox * wide, LYING, az + oz * wide], go: [1, 0, 0] }, { at: [bx + ox * wide, LYING, bz + oz * wide], go: [1, 0, 0] },
    ]);
  }

  dust(slot, own, far, x, z, high) {
    this.four(slot, KIND.dust, own, far, [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => ({ at: [x, LYING, z], go: [u, v, high] })));
  }

  cable(slot, own, far, x, z, turn, long) {
    for (let i = 0; i < CABLE_JOINTS; i += 1) {
      this.four(slot, KIND.cable, own, far, [[i, -1], [i, 1], [i + 1, -1], [i + 1, 1]].map(([joint, side]) => ({ at: [x, LYING, z], go: [turn, (joint / CABLE_JOINTS) * long, side * 0.036] })));
    }
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', this.position, 3], ['aSlot', this.slot, 1], ['aKind', this.kind, 1], ['aGo', this.go, 3], ['aOwn', this.own, 2]]) {
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size));
    }
    geometry.setIndex(this.index);
    return geometry;
  }
}

/** Round a thing that stands in a room. */
function around(corners, slot, far, { x, z, solid }) {
  if (solid.radius) {
    const [sides, radius] = [16, solid.radius + CLEAR];
    for (let i = 0; i < sides; i += 1) {
      const [a, b, mid] = [i, i + 1, i + 0.5].map((at) => (at / sides) * Math.PI * 2);
      corners.line(slot, far, [x + Math.sin(a) * radius, z + Math.cos(a) * radius], [x + Math.sin(b) * radius, z + Math.cos(b) * radius], [Math.sin(mid), Math.cos(mid)]);
    }
    return;
  }
  const [w, d] = [solid.halfX + CLEAR, solid.halfZ + CLEAR];
  for (const side of [-1, 1]) {
    corners.line(slot, far, [x - w, z + side * d], [x + w, z + side * d], [0, side]);
    corners.line(slot, far, [x + side * w, z - d], [x + side * w, z + d], [side, 0]);
  }
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** One room: its dust, its cables, and the line along the foot of its walls and round what stands in it. */
function furnishRoom(corners, slot, { dungeon, room, at, rng }) {
  const reach = Math.hypot(Math.max(at.x - room.x, room.x + room.width - at.x), Math.max(at.z - room.z, room.z + room.depth - at.z));
  const farOf = (x, z) => Math.min(1, Math.hypot(x - at.x, z - at.z) / reach);
  let since = rng.float(0, CABLE_EVERY);
  for (let z = room.z; z < room.z + room.depth; z += 1) {
    for (let x = room.x; x < room.x + room.width; x += 1) {
      if (dungeon.floorMap.get(tileKey(x, z))?.type !== 'room') continue;
      for (const [dx, dz] of SIDES) {
        if (dungeon.floorMap.has(tileKey(x + dx, z + dz))) continue;
        const [ex, ez] = [x + 0.5 + dx * 0.5, z + 0.5 + dz * 0.5];
        const far = farOf(ex, ez);
        corners.line(slot, far, [ex - Math.abs(dz) * 0.5, ez - Math.abs(dx) * 0.5], [ex + Math.abs(dz) * 0.5, ez + Math.abs(dx) * 0.5], [-dx, -dz]);
        since += 1;
        if (since < CABLE_EVERY) continue;
        since = rng.float(-1, 1);
        corners.cable(slot, rng.float(0, 1), far, ex - dx * 0.12, ez - dz * 0.12, Math.atan2(-dx, -dz) + rng.float(-0.9, 0.9), rng.float(0.8, 1.4));
      }
      if (!rng.chance(1 / DUST_EVERY)) continue;
      const [px, pz] = [x + rng.float(0, 1), z + rng.float(0, 1)];
      corners.dust(slot, rng.float(0, 1), farOf(px, pz), px, pz, rng.float(0.25, 1.9));
    }
  }
  for (const prop of dungeon.plans.get(room.id)?.props ?? []) {
    if (!prop.solid) continue;
    const far = farOf(prop.x, prop.z);
    around(corners, slot, far, prop);
    // What it is strapped down with.
    if (prop.type === 'gravitySwitch' || !rng.chance(0.6)) continue;
    const turn = rng.float(-0.8, 0.8);
    corners.cable(slot, rng.float(0, 1), far, prop.x + (prop.solid.halfX ?? prop.solid.radius) * rng.float(-0.8, 0.8), prop.z + (prop.solid.halfZ ?? prop.solid.radius) + 0.04, turn, rng.float(0.45, 0.8));
  }
}

// ---- The count --------------------------------------------------------------------

const BOARD = Object.freeze({ width: 1.9, height: 1.07, y: 1.82, apart: 11 });
/** And the one over whoever is counting, for as long as they are fought. It is turned to the camera. */
const OVERHEAD = Object.freeze({ width: 1.5, height: 0.84, y: 4.45, turn: Math.PI / 4 });
/** Its faces on what is built to carry it, from the middle of that: spindle and boardScreen in orbitFurniture.js. */
const FACES = Object.freeze({
  spindle: [{ dx: 0, dz: 0.77, y: 1.66, turn: 0, width: 1.16, height: 0.65 }, { dx: 0.77, dz: 0, y: 1.66, turn: Math.PI / 2, width: 1.16, height: 0.65 }],
  boardScreen: [{ dx: 0, dz: 0.09, y: 1.72, turn: 0, width: 2.5, height: 1.4 }],
});

/** Where a board can hang in the halls: in the middle of three tiles of wall that face the camera, well apart. */
export function hungBoards(dungeon) {
  const boards = [];
  const halls = [...dungeon.floorMap].filter(([, { type }]) => type !== 'room').map(([key]) => key.split(',').map(Number)).sort(([ax, az], [bx, bz]) => az - bz || ax - bx);
  const taken = [...(dungeon.halls?.props ?? []), ...(dungeon.speakers ?? []), ...dungeon.doors, ...(dungeon.shortcuts ?? []), ...(dungeon.panes ?? [])];
  const isWall = (x, z) => !dungeon.floorMap.has(tileKey(x, z)) && dungeon.wallSet.has(tileKey(x, z));
  for (const [x, z] of halls) {
    const at = { x: x + 0.5, z: z + 0.03 };
    if (![-1, 0, 1].every((by) => isWall(x + by, z - 1) && dungeon.floorMap.get(tileKey(x + by, z))?.type !== 'room' && dungeon.floorMap.has(tileKey(x + by, z)))) continue;
    if (boards.some((other) => Math.hypot(other.x - at.x, other.z - at.z) < BOARD.apart) || taken.some((thing) => Math.hypot(thing.x - at.x, thing.z - at.z) < 2)) continue;
    boards.push(at);
  }
  return boards;
}

const face = ({ x, y, z, turn = 0, width, height }) => new THREE.PlaneGeometry(width, height).rotateY(turn).translate(x, y, z);
const facesOf = (props) => props.flatMap(({ type, x, z }) => (FACES[type] ?? []).map(({ dx, dz, ...more }) => face({ x: x + dx, z: z + dz, ...more })));

/** One number, as large as there is room for: the screen is a few hundred lines tall. */
function drawCount(canvas, count) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  ctx.fillStyle = '#c9c1a8';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#0a1018';
  ctx.fillRect(8, 8, width - 16, height - 16);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const [says, color, size] = count === null ? ['HOLD', '#7fe0b0', 104] : count === 0 ? ['NOTHING', '#ff6a4a', 72] : [String(count), count <= 3 ? '#ff6a4a' : '#ffe9b0', 150];
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.fillText(says, width / 2, height / 2 + 6, width - 40);
}

const instanced = (count, size) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);

export class GravityView {
  /** `recipes` are ImpactFx's, for what a slam and a switch look like as they happen. */
  constructor({ scene, dungeon, isHidden, events = null, recipes = null }) {
    this.isHidden = requireIsHidden(isHidden, 'GravityView');
    this.recipes = recipes;
    this.group = new THREE.Group();
    this.group.name = 'Gravity';
    scene.add(this.group);
    this.listening = [];
    this.count = undefined;
    this.switches = dungeon?.switches ?? [];
    this.doors = [];
    if (this.switches.length === 0) return;
    const { rooms, doors } = dungeon;
    this.lastRoom = dungeon.exitRoomId; // where the count is Mission Control's own
    // A door is a wall for as long as it is shut, and has a line of its own.
    this.doors = doors.flatMap((door) => {
      const slot = this.switches.findIndex(({ roomId }) => roomId === door.roomId);
      return slot < 0 ? [] : [{ id: door.id, of: slot, door, now: null }];
    });
    const corners = new Corners();
    this.switches.forEach((at, slot) => furnishRoom(corners, slot, { dungeon, room: rooms[at.roomId], at, rng: new RNG(deriveSeed(dungeon.seed, 'gravity', slot)) }));
    this.doors.forEach(({ of, door }, i) => {
      const room = rooms[this.switches[of].roomId];
      const upright = door.orientation === 'vertical';
      const inward = upright ? Math.sign(room.cx - door.x) : Math.sign(room.cz - door.z);
      const [across, along] = [door.width / 2, 0.16 * inward];
      const ends = upright ? [[door.x + along, door.z - across], [door.x + along, door.z + across], [inward, 0]] : [[door.x - across, door.z + along], [door.x + across, door.z + along], [0, inward]];
      corners.line(this.switches.length + i, 0.7, ...ends);
    });
    this.levels = new Float32Array(this.switches.length + this.doors.length).fill(-1);
    this.rooms = new THREE.Mesh(corners.geometry(), new THREE.ShaderMaterial({
      name: 'GravityRooms', glslVersion: THREE.GLSL3, defines: { SLOTS: this.levels.length }, vertexShader: ROOM_VERTEX, fragmentShader: ROOM_FRAGMENT,
      uniforms: { uLevel: { value: this.levels }, uTime: { value: 0 } }, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    }));
    this.rooms.name = 'GravityRooms';
    this.rooms.renderOrder = FLOOR_MARK_ORDER;
    this.#addLevers();
    for (const mesh of [this.rooms, this.levers]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.#hang(dungeon);
    if (!events) return;
    this.listening.push(events.on('switchThrown', (event) => this.#thrown(event)), events.on('switchHeld', (event) => this.#held(event)), events.on('slammed', (event) => this.#slammed(event)));
  }

  #addLevers() {
    const shape = switchShape();
    const geometry = new THREE.InstancedBufferGeometry();
    for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
    geometry.setIndex(shape.index);
    geometry.instanceCount = this.switches.length;
    this.at = instanced(this.switches.length, 3);
    this.state = instanced(this.switches.length, 3);
    geometry.setAttribute('aAt', this.at);
    geometry.setAttribute('aState', this.state);
    this.levers = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ name: 'GravityLevers', glslVersion: THREE.GLSL3, vertexShader: SWITCH_VERTEX, fragmentShader: SWITCH_FRAGMENT, uniforms: { uTime: { value: 0 } }, toneMapped: false, side: THREE.DoubleSide }));
    this.levers.name = 'GravityLevers';
  }

  /** The boards of the halls are one draw, and those of the last room another, for as long as it is hidden. */
  #hang(dungeon) {
    if (typeof document !== 'undefined') {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 320;
      this.canvas.height = 180;
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;
    }
    this.paper = new THREE.MeshBasicMaterial({ map: this.texture ?? null, toneMapped: false });
    const halls = [...facesOf(dungeon.halls?.props ?? []), ...hungBoards(dungeon).map((at) => face({ ...at, y: BOARD.y, width: BOARD.width, height: BOARD.height }))];
    const last = dungeon.rooms[dungeon.exitRoomId];
    const room = facesOf(dungeon.plans.get(dungeon.exitRoomId)?.props ?? []);
    this.boards = [[halls, null, 'CountInHalls'], [room, last, 'CountInRoom']].filter(([list]) => list.length > 0).map(([list, where, name]) => {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), this.paper);
      for (const geometry of list) geometry.dispose();
      mesh.name = name;
      this.group.add(mesh);
      return { mesh, where: where && { x: where.cx, z: where.cz } };
    });
    this.overhead = new THREE.Mesh(face({ x: 0, z: 0, ...OVERHEAD }), this.paper);
    this.overhead.name = 'CountOverhead';
    this.overhead.visible = false;
    this.group.add(this.overhead);
  }

  /**
   * `game` is read for `gravity`, `time`, `localId` and `contestants`; `enemies` are the floor's monsters by id, `doors`
   * those of interactables.js, and `rooms` the rules' own.
   */
  sync({ game, enemies, doors = [], rooms = [] }, seconds) {
    if (this.switches.length === 0) return;
    const switches = game.gravity?.switches ?? [];
    for (let i = 0; i < this.switches.length; i += 1) {
      const drawn = this.switches[i];
      const each = switches[i] ?? drawn;
      const shown = !this.isHidden(drawn);
      const level = switches[i] ? lightness(each) : Number(Boolean(drawn.starts));
      this.levels[i] = shown ? level : -1;
      this.at.setXYZ(i, drawn.x, drawn.z, shown ? 1 : 0);
      this.state.setXYZ(i, level, each.lock > 0 ? Math.min(1, each.lock / LOCK_SECONDS) : 0, this.#whoseIs(each.by ?? null, game));
    }
    this.at.needsUpdate = true;
    this.state.needsUpdate = true;
    for (let i = 0; i < this.doors.length; i += 1) {
      const own = this.doors[i];
      own.now ??= doors.find(({ id }) => id === own.id) ?? null;
      this.levels[this.switches.length + i] = own.now?.collider ? this.levels[own.of] : -1;
    }
    this.rooms.material.uniforms.uTime.value = seconds;
    const counter = counterOf(enemies);
    const live = rooms[this.lastRoom]?.state === 'live';
    this.overhead.visible = Boolean(live && counter?.alive && Number.isFinite(counter.count) && !this.isHidden(counter));
    if (this.overhead.visible) this.overhead.position.set(counter.x, 0, counter.z);
    this.#showCount(countNow(counter, game.time ?? 0, live));
  }

  /** 1 for whoever looks at this screen, 2 for another contestant, 3 for a monster, and 0 for nobody. */
  #whoseIs(by, { localId, contestants = [] }) {
    if (by === null) return 0;
    if (by === localId) return 1;
    for (const { id } of contestants) if (id === by) return 2;
    return 3;
  }

  #showCount(count) {
    for (const { mesh, where } of this.boards) if (where) mesh.visible = !this.isHidden(where);
    if (count === this.count) return;
    this.count = count;
    if (!this.texture) return;
    drawCount(this.canvas, count);
    this.texture.needsUpdate = true;
  }

  /** It goes over: a small ring, in the color of what the room is to be. That the rest of it changes is told by the room. */
  #thrown({ x, z, light }) {
    const { recipes } = this;
    if (!recipes || this.isHidden({ x, z })) return;
    const color = light ? '#5ab4ff' : '#ff9a4a';
    recipes.ring(x, z, 1.5, color, { life: 0.35, from: 0.3, opacity: 0.12 + 0.33 * comfort.flash, y: 0.04 });
    recipes.streaks(x, 1.2, z, color, 8, { speed: 3, up: light ? 3 : 0.6, life: 0.3 });
  }

  /** It will not go. */
  #held({ x, z }) {
    if (this.recipes && !this.isHidden({ x, z })) this.recipes.streaks(x, 1.1, z, '#ffd890', 6, { speed: 2.4, up: 1.4, life: 0.22, size: 0.045 });
  }

  /** A body into a panel: what was on the panel comes off it, and more of that the harder it was. */
  #slammed({ x, z, into, contestant }) {
    const { recipes } = this;
    if (!recipes || !Number.isFinite(x) || this.isHidden({ x, z })) return;
    const { flash } = comfort;
    const hard = Math.min(1.6, 0.6 + (into ?? 3) / 8);
    const color = contestant ? '#ff7a5a' : '#8ad0ff';
    recipes.star(x, 0.95, z, '#eaf6ff', 0.5 * hard * (0.5 + 0.5 * flash), 0.13);
    for (let i = 0; i < 2; i += 1) recipes.floor.add({ x, y: 0.08, z, shape: SHAPES.floorRing, ...lit(color, 0.9 + 0.5 * flash), size: 0.35 * hard, grow: 2.6, life: 0.36, age: -0.09 * i, opacity: 0.2 + 0.35 * flash, hold: 0.2 });
    recipes.streaks(x, 0.9, z, color, Math.round(10 * hard), { speed: 5 * hard, up: 2.6, life: 0.32 });
    recipes.puffs(x, 0.6, z, Math.round(6 * hard), { color: '#d8d0bc', size: 0.2 * hard, speed: 2.4, rise: 0.9, life: 0.5, opacity: 0.4 });
  }

  getInfo() {
    if (this.switches.length === 0) return { switches: 0, light: 0, count: null };
    return { switches: this.switches.length, light: this.switches.filter((_, i) => this.levels[i] > 0.5).length, count: this.count ?? null };
  }

  dispose() {
    for (const stop of this.listening) stop();
    this.group.removeFromParent();
    for (const { geometry, material } of this.group.children) {
      geometry.dispose();
      material.dispose();
    }
    this.texture?.dispose();
  }
}
