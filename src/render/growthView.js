// Growth and light, as they are seen: growth.js. What has grown is a mat of leaves on the floor and tufts that stand up
// out of it, and both end exactly where the rule says that they do: at the circle of a lit lamp, round what fire has
// cleared, and as far in from the walls as it has crept. A lamp that is lit stands in a pool of gold with a line round
// all that it reaches. One that is out has a cold head and a small broken ring at its foot, to be found by.
// Four draws for the floor, whatever is lit: the mat, the tufts, the lamps and their light, moved by the graphics card.
// It lies under every warning, reads `game.growth` and changes nothing, and has no light of its own.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, deriveSeed } from '../core/rng.js';
import { CREEP_SECONDS, CUT, HALL_SECONDS, creptIn, newGrowth } from '../game/growth.js';
import { tileKey } from '../world/dungeon.js';
import { comfort } from './comfort.js';
import { requireIsHidden } from './hidden.js';
import { box, merged, paint } from './paint.js';
import { FLOOR_MARK_ORDER } from './tideView.js';

const LYING = 0.026; // above the rugs, and below the telegraphs
const POOL = 0.02;
const EASE = Object.freeze({ lamp: 6, hall: 2.5, cut: 5 }); // of the whole way, a second
const TUFTS = 0.9; // to a tile
/** How far in from its sides a hall shows leaves while it has yet to close, of the way to its middle. It is no slower for it. */
const WARNING = 0.45;
/** Once it has got to the middle it goes on by this much, as it is thin at its edge and there is none there. */
const DEEP = 0.8;
const NEAREST = 4;
/** What a shader gives is laid on, and what is there already is times its alpha, which may be more than 1. */
const LIGHTEN = Object.freeze({ blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
/** What a hall is called where rooms go by their ids. */
const HALLS = -1;

/** Whether a point is grown over, as growth.js has it, and how far in from the edge of that it is. */
const GROWN = /* glsl */ `
uniform float uIn[SLOTS]; // how far in from its walls each room or hall is grown over, in metres, or below 0 for not at all
uniform vec3 uLamps[LAMPS]; // where, and how far it reaches now
uniform vec4 uCuts[CUTS]; // where, how far round, and in which room
float grownAt(vec2 at, float slot, float group, vec4 rect, vec4 lamps) {
  float most = uIn[int(slot + 0.5)];
  vec2 wall = min(at - rect.xy, rect.zw - at);
  float inside = most - min(wall.x, wall.y);
  for (int i = 0; i < 4; i += 1) {
    if (lamps[i] < -0.5) break;
    vec3 lamp = uLamps[int(lamps[i] + 0.5)];
    if (lamp.z > 0.01) inside = min(inside, distance(at, lamp.xy) - lamp.z);
  }
  for (int i = 0; i < CUTS; i += 1) {
    vec4 cut = uCuts[i];
    if (cut.z > 0.01 && abs(cut.w - group) < 0.5) inside = min(inside, distance(at, cut.xy) - cut.z);
  }
  return inside;
}
`;

const MAT_VERTEX = /* glsl */ `
in vec2 aOwn; // the slot, and the room
in vec4 aRect;
in vec4 aLamps;
uniform float uIn[SLOTS];
out vec2 vAt;
flat out vec2 vOwn;
flat out vec4 vRect;
flat out vec4 vLamps;
void main() {
  vAt = position.xz;
  vOwn = aOwn;
  vRect = aRect;
  vLamps = aLamps;
  gl_Position = uIn[int(aOwn.x + 0.5)] < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const MAT_FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vAt;
flat in vec2 vOwn;
flat in vec4 vRect;
flat in vec4 vLamps;
out vec4 fragColor;
${GROWN}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/** Leaves that lie over each other: how light the top one is, and which it is. */
vec2 leaves(vec2 p) {
  vec2 cell = floor(p);
  vec2 best = vec2(0.0);
  for (int y = -1; y <= 1; y += 1) for (int x = -1; x <= 1; x += 1) {
    vec2 id = cell + vec2(x, y);
    float own = hash(id);
    float turn = own * 6.2831853;
    vec2 off = p - id - vec2(0.5) - 0.35 * vec2(cos(turn * 3.0), sin(turn * 5.0));
    off = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * off;
    float wide = 0.34 * (1.0 - off.x * off.x * 1.9);
    float leaf = step(abs(off.y), wide) * step(abs(off.x), 0.72);
    float light = leaf * (0.45 + 0.4 * own - 0.25 * step(abs(off.y), 0.035) + 0.18 * sign(off.y));
    if (leaf > 0.5 && own > best.y) best = vec2(light, own);
  }
  return best;
}
float patches(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = smoothstep(0.0, 1.0, p - cell);
  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  float inside = grownAt(vAt, vOwn.x, vOwn.y, vRect, vLamps);
  if (inside < 0.0) discard;
  vec2 leaf = leaves(vAt * 2.3);
  // Leaf by leaf at its edge, and thick from half a metre in.
  float thick = smoothstep(0.0, 0.5, inside);
  if (leaf.y < 0.55 * (1.0 - thick)) discard;
  // Plain at the edge, where it matters that it is there. Further in it is a ground to see others on: dark, and
  // in wide patches with hardly a leaf to be made out.
  float near = 1.0 - smoothstep(0.35, 1.5, inside);
  float plain = max(near, mix(0.05, 0.3, smoothstep(0.42, 0.62, patches(vAt * 0.3))));
  vec3 under = mix(vec3(0.008, 0.032, 0.022), vec3(0.006, 0.024, 0.016), near);
  vec3 color = mix(under, mix(vec3(0.012, 0.072, 0.03), vec3(0.055, 0.17, 0.055), leaf.x), step(0.01, leaf.y) * plain);
  color += vec3(0.05, 0.1, 0.02) * (1.0 - smoothstep(0.0, 0.28, inside));
  fragColor = vec4(color, mix(0.72, 0.965, thick));
}
`;

const TUFT_VERTEX = /* glsl */ `
in vec4 aAt; // where, which way it is turned, and how large
in vec2 aOwn;
in vec4 aRect;
in vec4 aLamps;
in float aTip; // from 0 at the root of a leaf to 1 at its tip
uniform float uTime;
out float vTip;
flat out float vShade;
flat out float vNear; // 1 at the edge of what has grown, and 0 well inside it
${GROWN}
void main() {
  float most = uIn[int(aOwn.x + 0.5)];
  float inside = most < 0.0 ? -1.0 : grownAt(aAt.xy, aOwn.x, aOwn.y, aRect, aLamps);
  vNear = 1.0 - smoothstep(0.6, 1.6, inside);
  // Away from the edge three in four of them lie down, and the rest are low.
  float stands = mix(step(0.75, fract(aAt.z * 13.7)) * 0.6, 1.0, vNear);
  float up = clamp(inside / 0.6, 0.0, 1.0) * stands;
  float c = cos(aAt.z);
  float s = sin(aAt.z);
  vec3 at = position * aAt.w * up;
  at.xz = mat2(c, s, -s, c) * at.xz;
  at.xz += aTip * aTip * 0.05 * vec2(sin(uTime * 1.1 + aAt.x * 1.7), cos(uTime * 0.9 + aAt.y * 1.3));
  vTip = aTip;
  vShade = fract(aAt.z * 7.31);
  gl_Position = up < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at + vec3(aAt.x, LYING, aAt.y), 1.0);
}
`;

const TUFT_FRAGMENT = /* glsl */ `
precision highp float;
in float vTip;
flat in float vShade;
flat in float vNear;
out vec4 fragColor;
void main() {
  vec3 color = mix(vec3(0.01, 0.045, 0.024), mix(vec3(0.04, 0.16, 0.055), vec3(0.12, 0.21, 0.055), vShade), vTip);
  fragColor = vec4(color * mix(0.4, 1.0, vNear), 0.95);
}
`;

const LAMP_VERTEX = /* glsl */ `
in vec3 color;
in float aPart; // the post, or the glass
in vec4 aLamp; // where, how lit, and whether it is to be seen: 1, or 2 by a bed
out vec3 vColor;
void main() {
  float facing = 0.5 + 0.5 * max(0.0, dot(normal, normalize(vec3(-0.35, 0.85, 0.45))));
  vec3 lit = aLamp.w > 1.5 ? vec3(1.2, 0.42, 0.3) : vec3(1.3, 0.66, 0.13);
  vColor = aPart > 0.5 ? mix(vec3(0.05, 0.24, 0.2) * (0.6 + facing), lit, aLamp.z) : color * facing * mix(0.8, 1.35, aLamp.z);
  gl_Position = aLamp.w < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(position + vec3(aLamp.x, 0.0, aLamp.y), 1.0);
}
`;

const LAMP_FRAGMENT = /* glsl */ `
precision highp float;
in vec3 vColor;
out vec4 fragColor;
void main() { fragColor = vec4(vColor, 1.0); }
`;

const LIGHT_VERTEX = /* glsl */ `
in vec4 aLamp;
in float aReach;
out vec2 vOff;
flat out vec3 vState;
void main() {
  float wide = max(0.9, aReach * aLamp.z) + 0.15;
  vOff = position.xz * wide;
  vState = vec3(aLamp.z, aReach, aLamp.w); // the whole of the last is whether it is by a bed, and the rest how much of its flash is left
  gl_Position = aLamp.w < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vOff.x + aLamp.x, POOL, vOff.y + aLamp.y, 1.0);
}
`;

const LIGHT_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uFlash;
in vec2 vOff;
flat in vec3 vState;
out vec4 fragColor;
void main() {
  float far = length(vOff);
  float lit = vState.x;
  float reach = vState.y * lit;
  vec3 gold = vState.z > 1.5 ? vec3(1.0, 0.62, 0.45) : vec3(1.0, 0.72, 0.3);
  float pool = lit * step(far, reach) * (0.8 * (1.0 - smoothstep(0.0, vState.y, far)) + 0.2);
  // Just lit it is much too bright, for a moment: that is what dazzles them.
  pool += uFlash * fract(vState.z) * 2.0 * step(far, reach) * (1.2 - 0.6 * far / vState.y);
  float line = lit * (1.0 - smoothstep(0.03, 0.09, abs(far - reach + 0.06))) * 0.75;
  // Out: a small ring in four pieces.
  float turn = fract(atan(vOff.x, vOff.y) / 6.2831853 * 4.0 + 0.5);
  float breath = 0.55 + 0.25 * uFlash * sin(uTime * 2.4);
  float ring = (1.0 - lit) * (1.0 - smoothstep(0.03, 0.07, abs(far - 0.72))) * step(0.22, turn) * breath;
  if (pool + line + ring < 0.004) discard;
  // The first three are laid on, and what lies under them is made brighter by the last: so a floor in the light
  // still shows what it is made of, with a little gold on it.
  fragColor = vec4(gold * (pool * 0.055 + line) + vec3(0.45, 0.95, 0.78) * ring, 1.0 + 0.7 * pool);
}
`;

/** A post with a cage on it and a glass in that: an inch taller than whoever is to light it. */
function lampShape() {
  // A post for every lamp of the floor is drawn at once, and none is nearer than the camera is: a few sides do.
  const rod = (color, radius, height, at) => paint(new THREE.CylinderGeometry(radius, radius, height, 6, 1), color, at);
  const ball = (color, radius, at, scale) => paint(new THREE.SphereGeometry(radius, 7, 4).scale(...scale), color, at);
  const iron = 0x4c5a52;
  const parts = [
    [rod(iron, 0.05, 1.75, [0, 0.875, 0]), rod(iron, 0.19, 0.1, [0, 0.05, 0]), rod(0x9a7a3c, 0.075, 0.07, [0, 1.45, 0]), rod(iron, 0.17, 0.05, [0, 1.76, 0]), rod(iron, 0.19, 0.06, [0, 2.2, 0]),
      ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => box(iron, [0.03, 0.44, 0.03], [x * 0.13, 1.98, z * 0.13]))],
    [ball(0xffffff, 0.16, [0, 1.98, 0], [1, 1.25, 1])],
  ].map((list, part) => {
    const shape = merged(list);
    shape.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count).fill(part), 1));
    return shape;
  });
  const whole = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  return whole;
}

/** Four leaves from one root, each bent over at its tip. */
function tuftShape() {
  const [position, tip, index] = [[], [], []];
  for (let i = 0; i < 4; i += 1) {
    const turn = (i / 4) * Math.PI * 2 + 0.3;
    const [out, high] = [0.34 + 0.08 * (i % 2), 0.36 + 0.13 * ((i * 2) % 3)];
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const first = position.length / 3;
    position.push(0, 0, 0, s * out * 0.5 + c * 0.09, high * 0.8, c * out * 0.5 - s * 0.09, s * out * 0.5 - c * 0.09, high * 0.8, c * out * 0.5 + s * 0.09, s * out, high * 0.85, c * out);
    tip.push(0, 0.55, 0.65, 1);
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }
  const shape = new THREE.InstancedBufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  shape.setIndex(index);
  return shape;
}

const flatSquare = () => {
  const shape = new THREE.InstancedBufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3));
  shape.setIndex([0, 2, 1, 1, 2, 3]);
  return shape;
};
/** How bright a lamp is as it is lit, below a half as it is kept beside a whole number, and for how long. */
const FLASH = { most: 0.45, seconds: 0.6 };
const toward = (from, to, step) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));

/** The tiles that something can grow on, each with the slot it belongs to: the rooms first, and then the halls. */
export function grownTiles({ rooms, halls }, dungeon) {
  const tiles = [];
  [...rooms, ...halls].forEach((area, slot) => {
    const isRoom = slot < rooms.length;
    for (let z = area.z; z < area.z + area.depth; z += 1) {
      for (let x = area.x; x < area.x + area.width; x += 1) {
        const tile = dungeon.floorMap.get(tileKey(x, z));
        if (tile && (tile.type === 'room') === isRoom) tiles.push({ x, z, slot, group: isRoom ? area.id : HALLS, area });
      }
    }
  });
  return tiles;
}

export class GrowthView {
  constructor({ scene, dungeon, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'GrowthView');
    this.group = new THREE.Group();
    this.group.name = 'Growth';
    scene.add(this.group);
    const drawn = newGrowth(dungeon);
    this.lamps = drawn?.lamps ?? [];
    this.last = null;
    if (!drawn) return;
    this.rooms = drawn.rooms.length;
    this.areas = [...drawn.rooms, ...drawn.halls].map(({ id, x, z, width, depth }) => ({ id, x: x + width / 2, z: z + depth / 2, half: Math.min(width, depth) / 2 }));
    this.in = new Float32Array(this.areas.length).fill(-1);
    this.deep = new Float32Array(this.rooms);
    this.reaches = new Float32Array(this.lamps.length * 3);
    this.cuts = new Float32Array(CUT.most * 4);
    this.lit = new Float32Array(this.lamps.length);
    this.wasLit = new Uint8Array(this.lamps.length);
    this.flash = new Float32Array(this.lamps.length); // from FLASH down to 0, once one is lit
    const uniforms = { uIn: { value: this.in }, uLamps: { value: this.reaches }, uCuts: { value: this.cuts }, uTime: { value: 0 }, uFlash: { value: 1 } };
    this.uniforms = uniforms;
    const defines = { SLOTS: this.areas.length, LAMPS: this.lamps.length, CUTS: CUT.most, LYING: LYING.toFixed(3), POOL: POOL.toFixed(3) };
    const material = (name, vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, defines, vertexShader, fragmentShader, uniforms, toneMapped: false, ...more });
    const lying = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
    const tiles = grownTiles(drawn, dungeon);
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(this.lamps.length * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.meshes = [
      this.#mesh('GrowthMat', this.#mat(tiles), material('GrowthMat', MAT_VERTEX, MAT_FRAGMENT, lying), FLOOR_MARK_ORDER - 1),
      this.#mesh('GrowthTufts', this.#tufts(tiles, new RNG(deriveSeed(dungeon.seed, 'growth'))), material('GrowthTufts', TUFT_VERTEX, TUFT_FRAGMENT, lying), FLOOR_MARK_ORDER),
      // After the leaves, though it lies lower: the ring round a lamp that is out is found in the thick of them.
      this.#mesh('GrowthLight', this.#light(), material('GrowthLight', LIGHT_VERTEX, LIGHT_FRAGMENT, { ...lying, ...LIGHTEN }), FLOOR_MARK_ORDER),
      this.#mesh('GrowthLamps', this.#posts(), material('GrowthLamps', LAMP_VERTEX, LAMP_FRAGMENT), 0),
    ];
  }

  #mesh(name, geometry, material, order) {
    const mesh = new THREE.Mesh(geometry, material);
    Object.assign(mesh, { name, renderOrder: order, frustumCulled: false });
    this.group.add(mesh);
    return mesh;
  }

  /** The lamps that reach a tile, as their places in the list, the nearest first, and -1 for none. */
  #lampsFor({ x, z, group }) {
    const far = ({ x: lx, z: lz }) => Math.hypot(lx - x - 0.5, lz - z - 0.5);
    const near = this.lamps.map((lamp, i) => ({ i, lamp, gap: far(lamp) }))
      .filter(({ lamp, gap }) => (lamp.roomId ?? HALLS) === group && gap <= lamp.reach + 0.8)
      .sort((a, b) => a.gap - b.gap).slice(0, NEAREST).map(({ i }) => i);
    while (near.length < NEAREST) near.push(-1);
    return near;
  }

  #mat(tiles) {
    const [position, own, rect, lamps, index] = [[], [], [], [], []];
    for (const tile of tiles) {
      const { x, z, slot, group, area } = tile;
      const first = position.length / 3;
      const near = this.#lampsFor(tile);
      for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        position.push(x + dx, LYING, z + dz);
        own.push(slot, group);
        rect.push(area.x, area.z, area.x + area.width, area.z + area.depth);
        lamps.push(...near);
      }
      index.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', position, 3], ['aOwn', own, 2], ['aRect', rect, 4], ['aLamps', lamps, 4]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    geometry.setIndex(index);
    return geometry;
  }

  #tufts(tiles, rng) {
    const tufts = tiles.flatMap((tile) => Array.from({ length: Math.floor(TUFTS) + Number(rng.chance(TUFTS % 1)) }, () => ({
      tile, x: tile.x + rng.float(0.1, 0.9), z: tile.z + rng.float(0.1, 0.9), turn: rng.float(0, Math.PI * 2), size: rng.float(0.55, 1.05),
    })));
    tufts.sort((a, b) => a.x + a.z - b.x - b.z); // From the back of the picture to the front, as they hide each other by their order alone.
    const geometry = tuftShape();
    const put = (name, size, of) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(tufts.flatMap(of)), size));
    put('aAt', 4, ({ x, z, turn, size }) => [x, z, turn, size]);
    put('aOwn', 2, ({ tile: { slot, group } }) => [slot, group]);
    put('aRect', 4, ({ tile: { area } }) => [area.x, area.z, area.x + area.width, area.z + area.depth]);
    put('aLamps', 4, ({ tile }) => this.#lampsFor(tile));
    geometry.instanceCount = tufts.length;
    return geometry;
  }

  #posts() {
    const shape = lampShape();
    const geometry = new THREE.InstancedBufferGeometry();
    for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
    geometry.setIndex(shape.index);
    geometry.setAttribute('aLamp', this.state);
    geometry.instanceCount = this.lamps.length;
    return geometry;
  }

  #light() {
    const geometry = flatSquare();
    geometry.setAttribute('aLamp', this.state);
    geometry.setAttribute('aReach', new THREE.InstancedBufferAttribute(new Float32Array(this.lamps.map(({ reach }) => reach)), 1));
    geometry.instanceCount = this.lamps.length;
    return geometry;
  }

  /** `game` is read for `growth`. */
  sync({ game }, seconds) {
    const { growth } = game;
    if (this.lamps.length === 0 || !growth) return;
    const first = this.last === null;
    const dt = first ? 0 : Math.min(0.1, Math.max(0, seconds - this.last));
    this.last = seconds;
    this.uniforms.uTime.value = seconds;
    this.uniforms.uFlash.value = comfort.flash;
    for (let i = 0; i < this.lamps.length; i += 1) {
      const drawn = this.lamps[i];
      const lit = growth.lamps[i]?.lit ? 1 : 0;
      this.flash[i] = !first && lit && !this.wasLit[i] ? FLASH.most : Math.max(0, this.flash[i] - (dt * FLASH.most) / FLASH.seconds);
      this.wasLit[i] = lit;
      this.lit[i] = first ? lit : toward(this.lit[i], lit, dt * EASE.lamp);
      const shown = drawn.roomId === null || !this.isHidden(drawn);
      this.state.setXYZW(i, drawn.x, drawn.z, this.lit[i], shown ? (drawn.bed === null ? 1 : 2) + this.flash[i] : 0);
      this.reaches[i * 3] = drawn.x;
      this.reaches[i * 3 + 1] = drawn.z;
      this.reaches[i * 3 + 2] = this.lit[i] * drawn.reach;
    }
    this.state.needsUpdate = true;
    for (let i = 0; i < this.areas.length; i += 1) {
      const area = this.areas[i];
      if (i < this.rooms) {
        const room = growth.rooms[i];
        this.deep[i] = room.crept === CREEP_SECONDS ? toward(this.deep[i], DEEP, first ? DEEP : dt * EASE.hall) : 0;
        this.in[i] = room.crept === null || this.isHidden(area) ? -1 : creptIn(room) + this.deep[i];
        continue;
      }
      const { left } = growth.halls[i - this.rooms];
      const to = left === null ? 0 : left === 0 ? area.half + DEEP : WARNING * area.half * (1 - left / HALL_SECONDS);
      const now = Math.max(0, this.in[i]);
      const next = first ? to : toward(now, to, dt * EASE.hall * area.half);
      this.in[i] = next > 0 ? next : -1;
    }
    for (let i = 0; i < CUT.most; i += 1) {
      const cut = growth.cut[i];
      // It closes in over its last moment.
      this.cuts[i * 4] = cut?.x ?? 0;
      this.cuts[i * 4 + 1] = cut?.z ?? 0;
      this.cuts[i * 4 + 2] = cut ? CUT.radius * Math.min(1, cut.left * EASE.cut) : 0;
      this.cuts[i * 4 + 3] = cut?.roomId ?? HALLS;
    }
  }

  getInfo() {
    if (this.lamps.length === 0) return { lamps: 0, lit: 0, grown: 0 };
    return { lamps: this.lamps.length, lit: this.lit.filter((lit) => lit > 0.5).length, grown: this.in.filter((far) => far > 0).length };
  }

  dispose() {
    this.group.removeFromParent();
    for (const { geometry, material } of this.group.children) {
      geometry.dispose();
      material.dispose();
    }
  }
}
