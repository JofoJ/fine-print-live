// Rain and steam, for a floor whose look has them. The graphics card moves every drop and puff, so
// a frame costs two draws and a few numbers however hard it rains. No rain falls in a room with a roof.

import * as THREE from 'three';
import { lookOf } from './floorLooks.js';

const DROPS = 520;
const REACH = 17; // metres of rain each way from what the camera looks at
const HIGH = 9;
const MOST_ROOFS = 12;
const PUFFS = 7;
const RAIN = 0xa8c8ff;
const STEAM = 0xb8c0d8;

const RAIN_VERTEX = /* glsl */ `
in float aEnd;
uniform vec2 uFocus;
uniform float uTime;
uniform vec4 uRoofs[${MOST_ROOFS}];
out float vAlpha;

void main() {
  vec2 at = uFocus + (fract(position.xz - uFocus / ${(REACH * 2).toFixed(1)}) - 0.5) * ${(REACH * 2).toFixed(1)};
  float fall = fract(position.y - uTime * (1.5 + position.x * 0.35));
  // A streak while it falls, and for the last of it a short bright dash where it lands.
  float landed = step(fall, 0.06);
  float y = landed > 0.5 ? 0.05 : fall * ${HIGH.toFixed(1)} + aEnd * 0.55;
  at.x += landed > 0.5 ? (aEnd - 0.5) * 0.22 : aEnd * 0.05;
  float dry = 0.0;
  for (int i = 0; i < ${MOST_ROOFS}; i += 1) {
    vec4 roof = uRoofs[i];
    dry = max(dry, step(roof.x, at.x) * step(at.x, roof.z) * step(roof.y, at.y) * step(at.y, roof.w));
  }
  vAlpha = (1.0 - dry) * (landed > 0.5 ? 0.5 : 0.24 + aEnd * 0.1);
  gl_Position = projectionMatrix * viewMatrix * vec4(at.x, y, at.y, 1.0);
  if (dry > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const RAIN_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uColor;
in float vAlpha;
out vec4 fragColor;
void main() { fragColor = vec4(uColor, vAlpha); }
`;

const STEAM_VERTEX = /* glsl */ `
in float aPhase;
uniform float uTime;
uniform float uPointScale;
out float vAlpha;

void main() {
  float life = fract(aPhase + uTime * 0.28);
  vec3 at = position + vec3(sin(life * 5.0 + aPhase * 9.0) * 0.16 + life * 0.35, 0.1 + life * 2.3, cos(life * 4.0 + aPhase * 7.0) * 0.12);
  vAlpha = 0.2 * smoothstep(0.0, 0.15, life) * (1.0 - life);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  gl_PointSize = clamp((0.45 + life * 1.0) * uPointScale, 1.0, 96.0);
}
`;

const STEAM_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uColor;
in float vAlpha;
out vec4 fragColor;
void main() {
  float near = 1.0 - smoothstep(0.1, 0.5, distance(gl_PointCoord, vec2(0.5)));
  fragColor = vec4(uColor, near * vAlpha);
}
`;

const material = (name, vertexShader, fragmentShader, uniforms) => new THREE.ShaderMaterial({
  name, glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, toneMapped: false,
});

/** The rooms of a floor that rain does not reach, as [west, north, east, south]. */
export function roofsOf(dungeon) {
  const look = lookOf(dungeon.theme);
  return dungeon.rooms.filter(({ style }) => !look.styles?.[style]?.open).map(({ x, z, width, depth }) => [x - 0.5, z - 0.5, x + width + 0.5, z + depth + 0.5]);
}

/** A run of numbers in no order that is the same every time: a picture, so it needs no seed of the run's. */
const spread = (i, step) => (0.5 + i * step) % 1;

export class WeatherView {
  constructor({ scene, dungeon }) {
    this.group = new THREE.Group();
    this.group.name = 'Weather';
    scene.add(this.group);
    if (!dungeon || !lookOf(dungeon.theme).rain) return;
    const roofs = roofsOf(dungeon);
    if (roofs.length > MOST_ROOFS) throw new RangeError(`WeatherView: ${roofs.length} roofs, and room for ${MOST_ROOFS}`);
    this.#rain(roofs);
    const open = new Set(dungeon.rooms.filter(({ role }) => role === 'street').map(({ id }) => id));
    this.#steam([...dungeon.plans].filter(([id]) => open.has(id)).flatMap(([, { props }]) => props.filter(({ type }) => type === 'steamVent')));
  }

  #add(Kind, geometry, shader) {
    const drawn = new Kind(geometry, shader);
    drawn.frustumCulled = false;
    drawn.renderOrder = 6;
    this.group.add(drawn);
    return shader;
  }

  #rain(roofs) {
    const geometry = new THREE.BufferGeometry();
    const at = new Float32Array(DROPS * 6);
    const ends = new Float32Array(DROPS * 2);
    for (let i = 0; i < DROPS; i += 1) {
      const drop = [spread(i, 0.754877666), spread(i, 0.618033989), spread(i, 0.569840296)];
      at.set([...drop, ...drop], i * 6);
      ends.set([0, 1], i * 2);
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
    geometry.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
    const nowhere = [1, 1, 0, 0];
    this.rain = this.#add(THREE.LineSegments, geometry, material('Rain', RAIN_VERTEX, RAIN_FRAGMENT, {
      uFocus: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uRoofs: { value: Array.from({ length: MOST_ROOFS }, (_, i) => new THREE.Vector4(...(roofs[i] ?? nowhere))) },
      uColor: { value: new THREE.Color(RAIN) },
    }));
  }

  #steam(vents) {
    if (vents.length === 0) return;
    const geometry = new THREE.BufferGeometry();
    const puffs = vents.flatMap(({ x, z }, vent) => Array.from({ length: PUFFS }, (_, i) => ({ x, z, phase: i / PUFFS + vent * 0.37 })));
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(puffs.flatMap(({ x, z }) => [x, 0, z])), 3));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(puffs.map(({ phase }) => phase)), 1));
    this.steam = this.#add(THREE.Points, geometry, material('Steam', STEAM_VERTEX, STEAM_FRAGMENT, {
      uTime: { value: 0 }, uPointScale: { value: 34 }, uColor: { value: new THREE.Color(STEAM) },
    }));
  }

  /** Rain round a point, `seconds` in. `pointScale` is how many pixels a metre is. */
  sync({ x, z }, seconds, pointScale) {
    if (!this.rain) return;
    this.rain.uniforms.uFocus.value.set(x, z);
    this.rain.uniforms.uTime.value = seconds;
    if (!this.steam) return;
    this.steam.uniforms.uTime.value = seconds;
    this.steam.uniforms.uPointScale.value = Math.max(1, pointScale);
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((part) => {
      part.geometry?.dispose();
      part.material?.dispose();
    });
  }
}
