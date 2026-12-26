// The Cook, as she is seen on the floor before she looks in: cook.js. She is never seen herself. Each of her steps
// makes the crumbs of the room jump, higher each time. While she comes there is a ring round everything that somebody
// can be under, drawn in on itself for as long as it is free, filled when a contestant is there and hatched when a
// monster is, and a broken ring round the board. In the last second the light from under the door goes across the
// floor, from the left of the picture to the right, and it does not fall where a cover is. When it is across she looks.
// Then the room is bright for a moment, and whoever was put back is seen to go and to land.
//
// What is over somebody, or between them and the camera, is made see-through for as long as it is.
//
// Three draws, moved by the graphics card, of which the light is one only while there is any. All of it lies under
// every warning. It reads `game.cook` and changes nothing, and has no light of its own.

import * as THREE from 'three';
import { RNG, deriveSeed } from '../core/rng.js';
import { DOOR_SECONDS, LIGHT_FOR, STEPS, comingIn, coverAt, newCook, stepsBy } from '../game/cook.js';
import { tileKey } from '../world/dungeon.js';
import { comfort } from './comfort.js';
import { requireIsHidden } from './hidden.js';
import { FLOOR_MARK_ORDER } from './tideView.js';

/** Above the rugs, and below the telegraphs. */
const LYING = Object.freeze({ light: 0.03, ring: 0.036 });
/** To the right in the picture. */
const ACROSS = Object.freeze({ x: Math.SQRT1_2, z: -Math.SQRT1_2 });
const MOST_COVERS = 8; // in one room
const CRUMBS = 0.2; // to a tile
const HOP = Object.freeze({ first: 0.16, each: 0.09, door: 1.1 }); // metres: the first step's, what each after it adds, and the door's
/** How much of a cover is left with somebody under it or behind it, and how much of the way it goes a second. */
const THIN = 0.3;
const FADE = 5;
/** How far behind it, as the camera looks, a cover can hide a body, and how much wider than itself. */
const BEHIND = 2.2;
const BESIDE = 0.35;
export const STATES = Object.freeze({ calm: 0, free: 1, ours: 2, theirs: 3, board: 4 });

const LIGHT_VERTEX = /* glsl */ `
out vec2 vAt;
void main() {
  vAt = position.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const LIGHT_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uCovers[${MOST_COVERS}];
uniform float uFront; // how far across the edge of it has come, in metres
uniform float uBright;
in vec2 vAt;
out vec4 fragColor;
void main() {
  float past = uFront - dot(vAt, vec2(${ACROSS.x.toFixed(6)}, ${ACROSS.z.toFixed(6)}));
  if (past < -0.3) discard;
  float edge = exp(-past * past * 14.0);
  float light = max(smoothstep(0.0, 0.5, past) * uBright, edge * 0.85);
  for (int i = 0; i < ${MOST_COVERS}; i += 1) {
    if (uCovers[i].z > 0.0) light *= smoothstep(uCovers[i].z - 0.1, uCovers[i].z, distance(vAt, uCovers[i].xy));
  }
  if (light < 0.01) discard;
  fragColor = vec4(mix(vec3(1.0, 0.78, 0.36), vec3(1.0, 0.95, 0.78), edge), light);
}
`;

const RING_VERTEX = /* glsl */ `
in vec3 aSpot; // where, and how far round
in vec2 aState; // one of STATES, or below 0 for not at all, and how near she is, from 0 to 1
out vec2 vOff;
flat out float vRadius;
flat out vec2 vState;
void main() {
  vOff = position.xz * (aSpot.z + 1.1);
  vRadius = aSpot.z;
  vState = aState;
  gl_Position = aState.x < -0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vOff.x + aSpot.x, ${LYING.ring.toFixed(3)}, vOff.y + aSpot.y, 1.0);
}
`;

const RING_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uFlash;
in vec2 vOff;
flat in float vRadius;
flat in vec2 vState;
out vec4 fragColor;
float band(float d, float at, float wide) { return 1.0 - smoothstep(wide, wide + 0.035, abs(d - at)); }
void main() {
  float d = length(vOff);
  float turn = atan(vOff.x, vOff.y) / 6.2831853;
  int state = int(vState.x + 0.5);
  float near = vState.y;
  vec3 dark = vec3(0.02, 0.05, 0.09);
  vec3 color = vec3(0.1, 0.42, 0.58);
  float shown = 0.0; // of the color
  float under = 0.0; // of the dark that it stands on, so that it is seen on pale boards
  if (state == 0) {
    shown = band(d, vRadius, 0.025) * step(0.42, fract(turn * 14.0)) * 0.75;
  } else if (state == 4) {
    color = vec3(0.95, 0.93, 0.82);
    float dash = step(0.38, fract(turn * 10.0 + uTime * 0.06));
    shown = band(d, vRadius, 0.045) * dash;
    under = band(d, vRadius, 0.1) * dash * 0.8;
  } else {
    color = state == 1 ? vec3(0.2, 0.85, 1.0) : state == 2 ? vec3(0.8, 0.97, 1.0) : vec3(1.0, 0.62, 0.2);
    shown = band(d, vRadius, state == 2 ? 0.09 : 0.055);
    under = band(d, vRadius, state == 2 ? 0.17 : 0.13) * 0.85;
    float inside = step(d, vRadius);
    if (state == 1) {
      // Two rings that close in on it: come here.
      for (int i = 0; i < 2; i += 1) {
        float go = fract(uTime * mix(0.8, 1.5, near) + float(i) * 0.5);
        float ring = band(d, vRadius + 0.95 * (1.0 - go), 0.03) * go * mix(1.0, 0.7, 1.0 - uFlash);
        shown = max(shown, ring);
        under = max(under, band(d, vRadius + 0.95 * (1.0 - go), 0.07) * go * 0.6);
      }
      shown = max(shown, inside * 0.14);
    } else if (state == 2) {
      shown = max(shown, inside * 0.3);
    } else {
      shown = max(shown, inside * step(0.62, fract((vOff.x + vOff.y) * 1.6)) * 0.6);
    }
  }
  float cover = max(shown, under);
  if (cover < 0.01) discard;
  fragColor = vec4(mix(dark, color, clamp(shown / cover, 0.0, 1.0)), cover);
}
`;

const CRUMB_VERTEX = /* glsl */ `
in vec4 aAt; // where, how large, and a number of its own
in float aSlot;
uniform float uSeen[SLOTS];
uniform float uSlot;
uniform float uAge; // seconds since her last step
uniform float uHigh; // how high that one makes them jump, in metres
out vec3 vColor;
void main() {
  float own = aAt.w;
  float air = 0.2 + 0.16 * own + 0.16 * uHigh;
  float t = abs(aSlot - uSlot) < 0.5 ? clamp((uAge - own * 0.04) / air, 0.0, 1.0) : 1.0;
  float up = 4.0 * t * (1.0 - t) * uHigh * (0.55 + 0.75 * own);
  float a = own * 40.0 + (t < 1.0 ? t * 7.0 * (own - 0.5) : 0.0);
  mat2 roll = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec3 at = position * aAt.z;
  vec3 facing = normal;
  at.xz = roll * at.xz;
  facing.xz = roll * facing.xz;
  if (t < 1.0) { at.yz = roll * at.yz; facing.yz = roll * facing.yz; }
  float light = 0.62 + 0.5 * max(0.0, dot(facing, normalize(vec3(-0.35, 0.85, 0.45))));
  vColor = mix(vec3(0.42, 0.22, 0.08), vec3(0.78, 0.56, 0.28), fract(own * 7.3)) * light;
  gl_Position = uSeen[int(aSlot + 0.5)] < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at + vec3(aAt.x, up + aAt.z * 0.4, aAt.y), 1.0);
}
`;

const CRUMB_FRAGMENT = /* glsl */ `
precision highp float;
in vec3 vColor;
out vec4 fragColor;
void main() { fragColor = vec4(vColor, 1.0); }
`;

const toward = (from, to, step) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));

/** Whether a cover is over a body, or between it and the camera, which looks from the south and east. */
export function isInTheWay({ x, z, radius }, body) {
  const [dx, dz] = [x - body.x, z - body.z];
  const behind = Math.max(0, Math.min(BEHIND, (dx + dz) * Math.SQRT1_2));
  return Math.hypot(dx - behind * Math.SQRT1_2, dz - behind * Math.SQRT1_2) < radius + BESIDE;
}

export class CookView {
  /**
   * `covers` are the things to be under as the floor draws them, each by its id with a `fade(share)`, if it draws any.
   * `recipes` are ImpactFx's.
   */
  constructor({ scene, dungeon, covers = null, isHidden, events = null, recipes = null }) {
    this.isHidden = requireIsHidden(isHidden, 'CookView');
    this.group = new THREE.Group();
    this.group.name = 'Cook';
    scene.add(this.group);
    this.events = events;
    this.recipes = recipes;
    this.drawn = newCook(dungeon);
    this.covers = covers;
    this.last = null;
    this.meshes = [];
    if (!this.drawn) return;
    const { covers: spots, boards } = this.drawn;
    this.shares = new Float32Array(spots.length).fill(1);
    this.rooms = boards.map(({ roomId }) => dungeon.rooms.find(({ id }) => id === roomId));
    this.slots = new Map(this.rooms.map(({ id }, slot) => [id, slot]));
    this.seen = new Float32Array(this.rooms.length);
    this.uniforms = {
      uSlot: { value: -1 }, uTime: { value: 0 }, uFlash: { value: 1 }, uFront: { value: 0 }, uBright: { value: 0 }, uAge: { value: 9 }, uHigh: { value: 0 },
      uSeen: { value: this.seen }, uCovers: { value: new Float32Array(MOST_COVERS * 3) },
    };
    const material = (name, vertexShader, fragmentShader, more) => new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, defines: { SLOTS: this.rooms.length }, vertexShader, fragmentShader, uniforms: this.uniforms, toneMapped: false, ...more });
    const lying = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
    const tiles = this.rooms.map((room) => tilesOf(room, dungeon));
    let first = 0;
    this.spans = tiles.map((list) => {
      const far = list.map(({ x, z }) => (x + 0.5) * ACROSS.x + (z + 0.5) * ACROSS.z);
      const start = first;
      first += list.length * 6;
      return { from: Math.min(...far) - 1, to: Math.max(...far) + 1, start, count: list.length * 6 };
    });
    this.light = this.#mesh('CookLight', lightShape(tiles), material('CookLight', LIGHT_VERTEX, LIGHT_FRAGMENT, lying), FLOOR_MARK_ORDER - 1);
    this.light.visible = false;
    this.states = new THREE.InstancedBufferAttribute(new Float32Array((spots.length + boards.length) * 2).fill(-1), 2).setUsage(THREE.DynamicDrawUsage);
    this.#mesh('CookRings', ringShape([...spots, ...boards], this.states), material('CookRings', RING_VERTEX, RING_FRAGMENT, lying), FLOOR_MARK_ORDER);
    this.#mesh('CookCrumbs', crumbShape(tiles, new RNG(deriveSeed(dungeon.seed, 'crumbs'))), material('CookCrumbs', CRUMB_VERTEX, CRUMB_FRAGMENT), 0);
    this.onLook = ({ moved }) => this.#putBack(moved);
    events?.on('cookLooks', this.onLook);
  }

  #mesh(name, geometry, material, order) {
    const mesh = new THREE.Mesh(geometry, material);
    Object.assign(mesh, { name, renderOrder: order, frustumCulled: false });
    this.group.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  /** Flour where each was, and flour where each is now. */
  #putBack(moved) {
    if (!this.recipes) return;
    for (const { fromX, fromZ, x, z } of moved) {
      if (this.isHidden({ x, z })) continue;
      this.recipes.puffs(fromX, 0.5, fromZ, 3, { size: 0.28, speed: 1.2, color: '#fff0cc' });
      this.recipes.ring(x, z, 0.9, '#fff0cc', { life: 0.35, opacity: 0.35 + 0.35 * comfort.flash });
      this.recipes.puffs(x, 0.1, z, 3, { size: 0.24, speed: 1.8, color: '#fff0cc' });
    }
  }

  /** `game` is read for `cook` and `contestants`, and `enemies` are all of the floor's. */
  sync({ game, enemies }, seconds) {
    const { cook } = game;
    if (!this.drawn || !cook) return;
    const first = this.last === null;
    const dt = first ? 0 : Math.min(0.1, Math.max(0, seconds - this.last));
    this.last = seconds;
    const { uniforms } = this;
    uniforms.uTime.value = seconds;
    uniforms.uFlash.value = comfort.flash;
    this.rooms.forEach((room, slot) => { this.seen[slot] = this.isHidden({ x: room.cx, z: room.cz }) ? 0 : 1; });
    const bodies = game.contestants.map(({ body }) => body).filter(({ dead }) => !dead);
    const monsters = [...enemies.values()].filter(({ alive }) => alive);
    const roomId = cook.open?.roomId ?? cook.fight?.roomId;
    const left = comingIn(cook, roomId);
    uniforms.uSlot.value = this.slots.get(roomId) ?? -1;
    this.#hop(cook, left);
    this.#shine(cook, roomId, left);
    this.#ring(cook, left, bodies, monsters);
    this.#fade(bodies, monsters, first ? 1 : dt * FADE);
  }

  /** How long ago the last thing was that the crumbs felt, and how hard. */
  #hop({ open }, left) {
    const { uAge, uHigh } = this.uniforms;
    const step = left === null ? 0 : stepsBy(left);
    if (open) [uAge.value, uHigh.value] = [DOOR_SECONDS - open.left, HOP.door];
    else if (step > 0) [uAge.value, uHigh.value] = [STEPS[step - 1] - left, HOP.first + HOP.each * step];
    else uAge.value = 9;
  }

  #shine({ open }, roomId, left) {
    const span = this.spans[this.slots.get(roomId)];
    const isComing = left !== null && left <= LIGHT_FOR;
    this.light.visible = Boolean(span) && (Boolean(open) || isComing);
    if (!this.light.visible) return;
    this.light.geometry.setDrawRange(span.start, span.count); // the tiles of that room alone
    const { uFront, uBright, uCovers } = this.uniforms;
    uFront.value = open ? span.to + 9 : span.from + (span.to - span.from) * (1 - left / LIGHT_FOR);
    uBright.value = open ? (0.3 + 0.3 * comfort.flash) * Math.max(0, open.left / DOOR_SECONDS) : 0.38;
    const here = this.drawn.covers.filter((cover) => cover.roomId === roomId);
    for (let i = 0; i < MOST_COVERS; i += 1) uCovers.value.set(here[i] ? [here[i].x, here[i].z, here[i].radius] : [0, 0, 0], i * 3);
  }

  #ring(cook, left, bodies, monsters) {
    const { covers, boards } = this.drawn;
    const near = left === null ? 0 : 1 - left / STEPS[0];
    const isOver = (cover) => (body) => coverAt(cook, cover.roomId, body.x, body.z)?.id === cover.id;
    covers.forEach((cover, i) => {
      const isTold = left !== null && cover.roomId === cook.fight.roomId;
      let state = isTold ? STATES.free : STATES.calm;
      if (!this.seen[this.slots.get(cover.roomId)]) state = -1;
      else if (bodies.some(isOver(cover))) state = STATES.ours;
      else if (isTold && monsters.some(isOver(cover))) state = STATES.theirs;
      this.states.setXY(i, state, near);
    });
    boards.forEach(({ roomId }, i) => this.states.setXY(covers.length + i, left !== null && roomId === cook.fight.roomId ? STATES.board : -1, near));
    this.states.needsUpdate = true;
  }

  #fade(bodies, monsters, step) {
    if (!this.covers) return;
    this.drawn.covers.forEach((cover, i) => {
      const to = [...bodies, ...monsters].some((body) => isInTheWay(cover, body)) ? THIN : 1;
      if (this.shares[i] === to) return;
      this.shares[i] = toward(this.shares[i], to, step);
      this.covers.get(cover.id)?.fade(this.shares[i]);
    });
  }

  getInfo() {
    if (!this.drawn) return { covers: 0, light: false, states: [] };
    const states = this.drawn.covers.map((_, i) => this.states.getX(i));
    return { covers: states.length, light: this.light.visible, states };
  }

  dispose() {
    this.events?.off('cookLooks', this.onLook);
    this.group.removeFromParent();
    for (const { geometry, material } of this.meshes) {
      geometry.dispose();
      material.dispose();
    }
  }
}

/** The floor of a room, tile by tile. */
function tilesOf(room, dungeon) {
  const tiles = [];
  for (let z = room.z; z < room.z + room.depth; z += 1) {
    for (let x = room.x; x < room.x + room.width; x += 1) {
      const tile = dungeon.floorMap.get(tileKey(x, z));
      if (tile?.type === 'room' && tile.id === room.id) tiles.push({ x, z });
    }
  }
  return tiles;
}

/** One room after another, so that one can be drawn by itself. */
function lightShape(rooms) {
  const [position, index] = [[], []];
  for (const { x, z } of rooms.flat()) {
    const start = position.length / 3;
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) position.push(x + dx, LYING.light, z + dz);
    index.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setIndex(index);
  return shape;
}

function ringShape(spots, states) {
  const shape = new THREE.InstancedBufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3));
  shape.setIndex([0, 2, 1, 1, 2, 3]);
  shape.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(({ x, z, radius }) => [x, z, radius])), 3));
  shape.setAttribute('aState', states);
  shape.instanceCount = spots.length;
  return shape;
}

function crumbShape(rooms, rng) {
  const crumbs = rooms.flatMap((tiles, slot) => tiles.filter(() => rng.chance(CRUMBS)).map(({ x, z }) => (
    { slot, at: [x + rng.float(0.1, 0.9), z + rng.float(0.1, 0.9), rng.float(0.07, 0.15), rng.float(0, 1)] })));
  // Four faces: there are hundreds of them, and none is more than a few dots across.
  const chip = new THREE.TetrahedronGeometry(0.85).rotateX(0.6).scale(1.2, 0.9, 1);
  const shape = new THREE.InstancedBufferGeometry();
  for (const name of ['position', 'normal']) shape.setAttribute(name, chip.getAttribute(name));
  shape.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(crumbs.flatMap(({ at }) => at)), 4));
  shape.setAttribute('aSlot', new THREE.InstancedBufferAttribute(new Float32Array(crumbs.map(({ slot }) => slot)), 1));
  shape.instanceCount = crumbs.length;
  return shape;
}
