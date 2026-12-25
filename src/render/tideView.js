// The water of Undertow: a sheet over all the low ground of a floor, and the light that comes down
// through more of it. At low water the ground is damp and there are puddles. As the tide turns the rim
// lights and the water comes in from it; at high water a causeway runs, and its streaks go the way it
// takes you. One draw for the sheets and one for the light, moved by the graphics card.
// It lies under every warning, and reads `game.tide` and changes nothing.

import * as THREE from 'three';
import { comfort } from './comfort.js';
import { lit } from './fxFamilies.js';
import { requireIsHidden } from './hidden.js';
import { SHAPES } from './spriteBatch.js';

/** No more than this for what lies under the marks on a floor, the zones and the telegraphs. */
export const FLOOR_MARK_ORDER = 2;
/** Over the rugs and the painted light, and under the telegraphs. */
const SHEET_AT = Object.freeze({ y: 0.032, order: 2 });
const LIGHT_AT = Object.freeze({ y: 0.018, order: 1 });
/** Rooms that no light comes down into, by `style`. */
const DARK = Object.freeze(['cistern']);
/** How bright the rim is in each phase. What is about to change is the brightest thing on the floor. */
const RIMS = Object.freeze({ low: 0.16, rising: 1, high: 0.62, falling: 0.35 });
const CAUSTIC = 0.13;
const SPRING_LOOKS = 4; // times a second that the ground of a boss is measured again

const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

const SHEET_VERTEX = /* glsl */ `
in vec4 aGround; // half its width and half its depth, and the way it runs
out vec2 vAt;
out vec2 vWorld;
flat out vec4 vGround;
void main() {
  vec4 world = instanceMatrix * vec4(position, 1.0);
  vAt = position.xz * 2.0 * aGround.xy;
  vWorld = world.xz;
  vGround = aGround;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const SHEET_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uLevel;
uniform float uRim;
in vec2 vAt;
in vec2 vWorld;
flat in vec4 vGround;
out vec4 fragColor;
${NOISE}
void main() {
  vec2 inward = vGround.xy - abs(vAt);
  float edge = min(inward.x, inward.y);
  float middle = min(vGround.x, vGround.y);
  float ragged = noise(vWorld * 1.7);

  // Low water: a damp floor, and what the last tide left in the dips of it.
  float damp = 0.2 * smoothstep(0.0, 0.5, edge + ragged * 0.3);
  float puddle = smoothstep(0.58, 0.64, noise(vWorld * 0.9 + 7.0) * 0.8 + ragged * 0.2) * smoothstep(0.1, 0.5, edge);
  vec4 color = vec4(mix(vec3(0.03, 0.07, 0.07), vec3(0.2, 0.42, 0.42), puddle * (0.45 + 0.2 * ragged)), max(damp, puddle * 0.46));

  // The water comes in from the rim. Where it has got to there is a line of foam.
  float reach = uLevel * (middle + 0.7) - edge + (ragged - 0.5) * 1.1 * (1.0 - uLevel) * min(1.0, uLevel * 6.0);
  float wet = smoothstep(0.0, 0.12, reach) * step(0.001, uLevel);
  float foam = smoothstep(0.0, 0.06, reach) * (1.0 - smoothstep(0.1, 0.34, reach)) * step(0.001, uLevel) * (1.0 - smoothstep(0.9, 1.0, uLevel));

  float swell = sin(vWorld.x * 2.3 + uTime * 1.1 + ragged * 2.0) + sin(vWorld.y * 2.9 - uTime * 0.9) + sin((vWorld.x + vWorld.y) * 1.7 + uTime * 1.6);
  float crest = smoothstep(1.5, 2.6, swell);
  vec3 water = mix(vec3(0.05, 0.25, 0.28), vec3(0.12, 0.47, 0.47), 0.5 + swell / 6.0) + crest * 0.16;

  // A causeway runs. Each streak has a bright point and a long tail, so that one stopped still says which way.
  float speed = length(vGround.zw);
  if (speed > 0.0) {
    vec2 way = vGround.zw / speed;
    float across = dot(vWorld, vec2(-way.y, way.x)) / 0.46;
    float lane = floor(across);
    float beside = abs(fract(across) - 0.5) * 2.0;
    float at = fract(dot(vWorld, way) / 3.6 - uTime * speed * 0.13 + hash(vec2(lane, 3.0)) + beside * 0.14);
    float streak = pow(at, 3.0) * (1.0 - smoothstep(0.96, 1.0, at)) * (1.0 - smoothstep(0.25 + 0.4 * at, 0.4 + 0.5 * at, beside));
    water += vec3(0.52, 0.72, 0.66) * streak * (0.4 + 0.6 * uLevel);
  }
  color = mix(color, vec4(water + foam * vec3(0.6, 0.7, 0.64), 0.62 + foam * 0.25), wet);

  // The rim, on top of all of it.
  float rim = (1.0 - smoothstep(0.07, 0.13, edge)) + 0.35 * (1.0 - smoothstep(0.1, 0.55, edge));
  float shine = min(1.0, rim) * uRim;
  fragColor = vec4(mix(color.rgb, vec3(0.55, 1.0, 0.86), shine), max(color.a, shine * 0.9));
}
`;

const LIGHT_VERTEX = /* glsl */ `
in vec2 aHalf;
out vec2 vWorld;
out vec2 vInward;
void main() {
  vec4 world = instanceMatrix * vec4(position, 1.0);
  vWorld = world.xz;
  vInward = position.xz * 2.0 * aHalf;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const LIGHT_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uBright;
in vec2 vWorld;
in vec2 vInward;
out vec4 fragColor;
void main() {
  vec2 at = vWorld * 1.35;
  at += vec2(sin(at.y * 0.9 + uTime * 0.6), cos(at.x * 0.8 - uTime * 0.5)) * 0.9;
  at += vec2(sin(at.y * 1.7 - uTime * 0.7), sin(at.x * 1.5 + uTime * 0.8)) * 0.45;
  float line = 1.0 - min(1.0, abs(sin(at.x) + sin(at.y)));
  float patches = 0.5 + 0.5 * sin(vWorld.x * 0.31 + uTime * 0.11) * sin(vWorld.y * 0.37 - uTime * 0.09);
  fragColor = vec4(vec3(0.62, 1.0, 0.88) * line * line * line * patches * uBright, 1.0);
}
`;

const material = (name, vertexShader, fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({
  name, glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, toneMapped: false, ...more,
});

const place = new THREE.Object3D();
/** Lay a sheet of an instanced mesh on its ground, or take it away. */
function lay(mesh, i, { x, z, width, depth }, y, shown) {
  place.position.set(x, y, z);
  place.scale.set(shown ? width : 0, 1, shown ? depth : 0);
  place.updateMatrix();
  mesh.setMatrixAt(i, place.matrix);
  mesh.instanceMatrix.needsUpdate = true;
}

export class TideView {
  /**
   * `waterOf(tide)` is how high the water is, from 0 to 1, and `groundOf(area, monsters)` how much of the
   * floor a stretch of `dungeon.tidal` covers now: both are src/game/tide.js's. `recipes` are ImpactFx's,
   * for the splashes of a boss that goes out with the tide.
   */
  constructor({ scene, dungeon, waterOf, groundOf = (area) => area, isHidden, events = null, recipes = null }) {
    this.isHidden = requireIsHidden(isHidden, 'TideView');
    this.waterOf = waterOf;
    this.groundOf = groundOf;
    this.recipes = recipes;
    this.group = new THREE.Group();
    this.group.name = 'Tide';
    scene.add(this.group);
    this.sheets = [];
    this.lights = [];
    this.listening = [];
    const tidal = dungeon?.tidal ?? [];
    if (tidal.length === 0) return;
    this.sheets = tidal.map((area) => ({ area, ground: area, shown: null }));
    this.lights = dungeon.rooms.filter(({ style }) => !DARK.includes(style)).map(({ x, z, width, depth }) => ({ ground: { x: x + width / 2, z: z + depth / 2, width, depth }, shown: null }));
    this.measured = -1;
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.water = this.#add('Water', plane, this.sheets.length, SHEET_AT, material('Water', SHEET_VERTEX, SHEET_FRAGMENT, {
      uTime: { value: 0 }, uLevel: { value: 0 }, uRim: { value: 0 },
    }));
    this.ground = new THREE.InstancedBufferAttribute(new Float32Array(this.sheets.length * 4), 4);
    this.water.geometry.setAttribute('aGround', this.ground);
    this.sheets.forEach(({ area }, i) => this.#measure(i, area));
    this.light = this.#add('Caustics', plane.clone(), this.lights.length, LIGHT_AT, material('Caustics', LIGHT_VERTEX, LIGHT_FRAGMENT, {
      uTime: { value: 0 }, uBright: { value: CAUSTIC },
    }, { blending: THREE.AdditiveBlending }));
    this.light.geometry.setAttribute('aHalf', new THREE.InstancedBufferAttribute(new Float32Array(this.lights.flatMap(({ ground }) => [ground.width / 2, ground.depth / 2])), 2));
    if (!events) return;
    this.listening.push(events.on('bossEbbed', (event) => this.#splash(event, 1)), events.on('bossReturned', (event) => this.#splash(event, 1.5)));
  }

  #add(name, geometry, count, { y, order }, shader) {
    const mesh = new THREE.InstancedMesh(geometry, shader, count);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.userData.y = y;
    this.group.add(mesh);
    return mesh;
  }

  #measure(i, ground) {
    const { area } = this.sheets[i];
    this.sheets[i].ground = ground;
    this.sheets[i].shown = null;
    this.ground.setXYZW(i, ground.width / 2, ground.depth / 2, area.flow?.x ?? 0, area.flow?.z ?? 0);
    this.ground.needsUpdate = true;
  }

  /** Whatever the boss of a pool has made of it. It is asked a few times a second, not every frame. */
  #measureAgain(enemies, seconds) {
    const look = Math.floor(seconds * SPRING_LOOKS);
    if (look === this.measured) return;
    this.measured = look;
    for (let i = 0; i < this.sheets.length; i += 1) {
      const { area, ground } = this.sheets[i];
      if (!area.spring) continue;
      const now = this.groundOf(area, enemies.values());
      if (now.width !== ground.width || now.depth !== ground.depth || now.x !== ground.x || now.z !== ground.z) this.#measure(i, now);
    }
  }

  #uncover(mesh, sheets) {
    for (let i = 0; i < sheets.length; i += 1) {
      const sheet = sheets[i];
      const shown = !this.isHidden(sheet.ground);
      if (shown === sheet.shown) continue;
      sheet.shown = shown;
      lay(mesh, i, sheet.ground, mesh.userData.y, shown);
    }
  }

  /** `tide` is `game.tide`, and `enemies` the floor's monsters by id. */
  sync(tide, enemies, seconds) {
    if (!tide || this.sheets.length === 0) return;
    this.#measureAgain(enemies, seconds);
    this.#uncover(this.water, this.sheets);
    this.#uncover(this.light, this.lights);
    const { uTime, uLevel, uRim } = this.water.material.uniforms;
    uTime.value = seconds;
    uLevel.value = this.waterOf(tide);
    // It beats while the water is on its way in. With fewer flashes it is lit and hardly beats.
    uRim.value = RIMS[tide.phase] - (tide.phase === 'rising' ? 0.45 * comfort.flash * comfort.flash * (0.5 + 0.5 * Math.sin(seconds * 7)) : 0);
    this.light.material.uniforms.uTime.value = seconds;
    this.light.material.uniforms.uBright.value = CAUSTIC * comfort.flash;
  }

  /** She goes down into it, or comes up out of it. */
  #splash({ x, z }, size) {
    const { recipes } = this;
    if (!recipes || !Number.isFinite(x) || this.isHidden({ x, z })) return;
    const { flash } = comfort;
    for (let i = 0; i < 3; i += 1) recipes.floor.add({ x, y: 0.09, z, shape: SHAPES.floorRing, ...lit('#9af0dc', 1 + 0.3 * flash), size: 0.6 * size, grow: 4, life: 0.8, age: -0.16 * i, opacity: 0.2 + 0.35 * flash, hold: 0.2 });
    recipes.pool(x, z, 1.8 * size, '#5ac8c0', { life: 0.8, opacity: 0.6 * flash });
    recipes.drops(x, 0.3, z, Math.round(22 * size), { color: '#a8ece0', speed: 3.4 * size, up: 6.5 * size, size: 0.1 });
    recipes.puffs(x, 0.2, z, 9, { color: '#cfeee6', size: 0.4 * size, speed: 2.2, rise: 1.1, life: 0.8, opacity: 0.5 });
  }

  getInfo() {
    if (this.sheets.length === 0) return { sheets: 0, level: 0, rim: 0 };
    const { uLevel, uRim } = this.water.material.uniforms;
    return { sheets: this.sheets.filter(({ shown }) => shown).length, level: uLevel.value, rim: uRim.value };
  }

  dispose() {
    for (const stop of this.listening) stop();
    this.group.removeFromParent();
    for (const mesh of this.group.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }
}
