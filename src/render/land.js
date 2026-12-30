// The ground of a world floor: grass, roads, fields, wood and water as one sheet, painted from the
// same data the rules walk on. Two small pictures say what is where, four texels to the metre, and
// the shader breaks their edges up, so that nothing on the ground is square.
//
// Past the lease the ground goes grey, and a little further on it ends in mist.

import * as THREE from 'three';
import { RNG } from '../core/rng.js';
import { isLeased } from '../world/worldFloor.js';

const TEXELS = 4; // to the metre
export const FRINGE = 1.6; // metres of ground past the lease, before the mist
export const MIST = 2.6;
export const HILL = 0.28; // of its distance is what the hill by the town counts for
const NOISE = 128;
/** How far each kind of edge is spread, in metres. What the shader cuts is the middle of it. */
const SOFT = 0.9;

/** The picture's channels: which of the two, and which of its four. */
const CHANNELS = Object.freeze({
  dirt: [0, 0], cobble: [0, 1], sawdust: [0, 2], field: [0, 3], green: [1, 0], wood: [1, 1], water: [1, 2], land: [1, 3],
});

/** The part of a world that is drawn on a floor: what is leased, and as far round it as there is ground. */
export function viewOf({ leases, plot, floor }) {
  const [xs, zs] = [[], []];
  leases.forEach((row, j) => [...row].forEach((mark, i) => {
    if (!isLeased({ leases, plot }, floor, i * plot, j * plot)) return;
    xs.push(i);
    zs.push(j);
  }));
  const round = Math.ceil(FRINGE + MIST) + 9; // The hill beside the town is drawn further out than the rest.
  const [x, z] = [Math.min(...xs) * plot - round, Math.min(...zs) * plot - round];
  return { x, z, width: (Math.max(...xs) + 1) * plot + round - x, depth: (Math.max(...zs) + 1) * plot + round - z };
}

/** What is where, as two pictures of four channels each. */
export function paintLand(world, view) {
  const [wide, deep] = [view.width * TEXELS, view.depth * TEXELS];
  const pictures = [new Uint8Array(wide * deep * 4), new Uint8Array(wide * deep * 4)];
  /** Raise a channel to `inside(x, z)`, how many metres in from an edge a point is, over a rectangle. */
  const lay = (channel, rect, inside, soft = SOFT) => {
    const [which, at] = CHANNELS[channel];
    const from = (value, start, most) => Math.max(0, Math.min(most, Math.floor((value - start) * TEXELS)));
    const [x0, x1] = [from(rect.x - soft, view.x, wide), from(rect.x + rect.width + soft, view.x, wide)];
    const [z0, z1] = [from(rect.z - soft, view.z, deep), from(rect.z + rect.depth + soft, view.z, deep)];
    for (let j = z0; j < z1; j += 1) {
      for (let i = x0; i < x1; i += 1) {
        const value = 0.5 + inside(view.x + (i + 0.5) / TEXELS, view.z + (j + 0.5) / TEXELS) / (soft * 2);
        const texel = (j * wide + i) * 4 + at;
        pictures[which][texel] = Math.max(pictures[which][texel], Math.max(0, Math.min(1, value)) * 255);
      }
    }
  };
  const rect = (channel, { x, z, width, depth }, soft) => lay(channel, { x, z, width, depth }, (px, pz) => (
    Math.min(px - x, x + width - px, pz - z, z + depth - pz)), soft);
  const oval = (channel, { x, z, rx, rz }) => lay(channel, { x: x - rx, z: z - rz, width: rx * 2, depth: rz * 2 }, (px, pz) => (
    (1 - Math.hypot((px - x) / rx, (pz - z) / rz)) * Math.min(rx, rz)));
  const line = (channel, points, half, soft) => points.slice(1).forEach((b, i) => {
    const a = points[i];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    lay(channel, {
      x: Math.min(a.x, b.x) - half, z: Math.min(a.z, b.z) - half, width: Math.abs(dx) + half * 2, depth: Math.abs(dz) + half * 2,
    }, (px, pz) => {
      const along = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz)));
      return half - Math.hypot(px - a.x - dx * along, pz - a.z - dz * along);
    }, soft);
  });

  /** Mown round and round something, as far out as `rings` metres, in turns of `wide` metres. */
  const mown = (channel, { x, z, rings, wide: turn }) => lay(channel, { x: x - rings, z: z - rings, width: rings * 2, depth: rings * 2 }, (px, pz) => {
    const from = Math.hypot(px - x, pz - z);
    const at = from % (turn * 2);
    return from > rings ? -turn : at < turn ? Math.min(at, turn - at) : -Math.min(at - turn, turn * 2 - at);
  }, 0.5);

  for (const patch of world.patches) (patch.rings ? mown : patch.rx ? oval : rect)(patch.kind, patch);
  for (const { kind, points, half } of world.roads) line(kind, points, half - 0.1);
  for (const river of world.rivers) line('water', river.points, river.half + 0.15, 0.6);
  for (const wood of world.woods) oval('wood', { ...wood, rx: wood.rx + 0.8, rz: wood.rz + 0.8 });
  for (const rock of world.rocks) oval('wood', { ...rock, rx: rock.rx + 0.6, rz: rock.rz + 0.6 });
  // Ground worn round whatever is built on it.
  for (const { x, z, width, depth } of world.buildings) rect('dirt', { x: x - 0.5, z: z - 0.5, width: width + 1, depth: depth + 1 }, 0.7);

  // How far the nearest leased plot is. The hill by the town is let to be seen from the end of its road.
  const { leases, plot, floor, landmarks } = world;
  const plots = [];
  leases.forEach((row, j) => [...row].forEach((mark, i) => {
    if (isLeased(world, floor, i * plot, j * plot)) plots.push([i * plot, j * plot]);
  }));
  const sold = landmarks.find(({ id, state }) => id === 'hill' && state === 'sold');
  const isHill = (x, z) => sold && x < sold.x + sold.width / 2 && z > sold.z - sold.depth / 2;
  // Whatever lies further off than this is in the mist, on the hill too: only the plots nearer than that need asking.
  const reach = (FRINGE + MIST) / HILL + 1;
  const nearPlots = new Map(); // a plot of the ground, leased or not -> the leased ones in reach of it, or null if it is leased
  const nearTo = (px, pz) => {
    const [i, j] = [Math.floor(px / plot), Math.floor(pz / plot)];
    const key = `${i} ${j}`;
    let near = nearPlots.get(key);
    if (near === undefined) {
      near = isLeased(world, floor, px, pz) ? null : plots.filter(([x, z]) => (
        Math.max(Math.abs(x - i * plot), Math.abs(z - j * plot)) - plot <= reach));
      nearPlots.set(key, near);
    }
    return near;
  };
  for (let j = 0; j < deep; j += 1) {
    const pz = view.z + (j + 0.5) / TEXELS;
    let near = null;
    let until = -Infinity; // where the next plot along begins
    for (let i = 0; i < wide; i += 1) {
      const px = view.x + (i + 0.5) / TEXELS;
      if (px >= until) {
        near = nearTo(px, pz);
        until = (Math.floor(px / plot) + 1) * plot;
      }
      let far = 0;
      if (near) {
        far = Infinity;
        for (const [x, z] of near) {
          const dx = Math.max(x - px, 0, px - x - plot);
          const dz = Math.max(z - pz, 0, pz - z - plot);
          far = Math.min(far, dx * dx + dz * dz);
        }
        far = Math.sqrt(far);
        if (isHill(px, pz)) far *= HILL;
      }
      // 1 on the lease, 0.75 at once past it, and down to 0 where the mist has it.
      const value = far === 0 ? 1 : Math.max(0, Math.min(0.75, 0.75 * (1 - (far - FRINGE) / MIST)));
      pictures[1][(j * wide + i) * 4 + 3] = value * 255;
    }
  }
  return { wide, deep, pictures };
}

/** Speckle in red, and in green soft clouds; both run on from one copy to the next. */
function noiseTexture() {
  const rng = new RNG('land-noise');
  const lattice = Array.from({ length: 16 * 16 }, () => rng.float(0, 1));
  const data = new Uint8Array(NOISE * NOISE * 4);
  for (let z = 0; z < NOISE; z += 1) {
    for (let x = 0; x < NOISE; x += 1) {
      const [u, v] = [x / 8, z / 8];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const ease = (t) => t * t * (3 - 2 * t);
      const [s, t] = [ease(u - i), ease(v - j)];
      const at = (a, b) => lattice[(b % 16) * 16 + (a % 16)];
      const cloud = (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
      data.set([rng.float(0, 255), cloud * 255, 0, 255], (z * NOISE + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, NOISE, NOISE);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const HEAD = /* glsl */ `
uniform sampler2D uWhat;
uniform sampler2D uWhat2;
uniform sampler2D uNoise;
uniform sampler2D uGrass;
uniform sampler2D uDirt;
uniform sampler2D uSawdust;
uniform vec4 uView;
uniform vec3 uMist;
uniform float uClock;
in vec2 vGround;
float landGlint = 0.0;
float landMist = 0.0;
float landWet = 0.0;

// Setts, a little uneven, in rows that are half a stone out from each other.
vec3 cobbles(vec2 p) {
  vec2 q = p * vec2(2.6, 3.4);
  q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 stone = floor(q);
  vec2 f = abs(fract(q) - 0.5);
  float shade = texture2D(uNoise, (stone + 0.5) / ${NOISE.toFixed(1)}).r;
  float joint = smoothstep(0.5, 0.4, max(f.x, f.y) + 0.12 * f.x * f.y);
  return mix(vec3(0.035, 0.035, 0.045), mix(vec3(0.13, 0.13, 0.155), vec3(0.24, 0.22, 0.22), shade), joint);
}

/** Lay one ground over another, with a dark lip where it ends. */
vec3 over(vec3 under, vec3 top, float value, float rough) {
  float at = value + rough;
  return mix(under * mix(1.0, 0.72, smoothstep(0.36, 0.5, at)), top, smoothstep(0.47, 0.53, at));
}
`;

const COLOUR = /* glsl */ `
vec2 land = vGround;
vec4 what = texture2D(uWhat, (land - uView.xy) / uView.zw);
vec4 what2 = texture2D(uWhat2, (land - uView.xy) / uView.zw);
float speck = texture2D(uNoise, land * 0.11).r;
vec2 cloud = vec2(texture2D(uNoise, land * 0.045).g, texture2D(uNoise, land * 0.21 + 0.3).g);
float rough = (speck - 0.5) * 0.16 + (cloud.y - 0.5) * 0.34;
if (what2.a < 0.02 + speck * 0.12) discard;

vec3 grass = texture2D(uGrass, land / 4.0).rgb;
vec3 ground = grass * mix(vec3(0.8, 0.95, 0.95), vec3(1.5, 1.55, 1.1), cloud.x);
ground = over(ground, grass * vec3(1.55, 2.0, 1.25) * (0.88 + 0.24 * step(0.5, fract(land.x * 0.5))), what2.r, rough * 0.4);
ground = over(ground, mix(grass * 0.5, vec3(0.035, 0.026, 0.02), 0.55), what2.g, rough);
vec3 dirt = texture2D(uDirt, land / 4.0).rgb;
dirt = mix(dirt, dot(dirt, vec3(0.3, 0.55, 0.15)) * vec3(1.16, 0.95, 0.74), 0.65); // the fair's paper has not blown everywhere
float furrow = 0.5 + 0.5 * sin(land.x * 7.4 + cloud.y);
ground = over(ground, mix(dirt * 0.4, dirt * 0.95, furrow) + vec3(0.02, 0.07, 0.015) * step(0.82, furrow) * step(0.45, speck), what.a, rough * 0.4);
ground = over(ground, dirt * (0.75 + 0.4 * cloud.y), what.r, rough);
ground = over(ground, texture2D(uSawdust, land / 4.0).rgb * (0.5 + 0.25 * cloud.x), what.b, rough);
ground = over(ground, cobbles(land), what.g, rough * 0.5);

// The river lies half a metre down: past its near edge the far bank is seen first, and then the water.
if (what2.b + rough * 0.3 > 0.5) {
  landWet = 1.0;
  vec2 low = land - vec2(0.42);
  float still = texture2D(uWhat2, (low - uView.xy) / uView.zw).b + rough * 0.3;
  if (still < 0.5) {
    ground = mix(vec3(0.05, 0.036, 0.026), vec3(0.012, 0.012, 0.016), smoothstep(0.5, 0.2, still)) * (0.7 + 0.8 * speck);
    landWet = 0.0;
  } else {
    // It runs from west to east, so a ripple is long that way and short across it.
    vec2 flow = low * vec2(0.055, 0.3) - vec2(uClock * 0.02, 0.0);
    float wave = texture2D(uNoise, flow).g * 0.5 + texture2D(uNoise, flow * vec2(2.1, 1.7) + vec2(uClock * -0.03, 0.4)).g * 0.5;
    ground = mix(vec3(0.006, 0.018, 0.034), vec3(0.018, 0.06, 0.085), smoothstep(0.3, 0.7, wave));
    landGlint = smoothstep(0.66, 0.7, wave) * 0.55 + smoothstep(0.62, 0.5, still) * step(0.5, wave) * 0.3;
  }
}
// Nobody has paid for the colour out there.
float leased = smoothstep(0.8, 0.95, what2.a);
ground = mix(mix(vec3(dot(ground, vec3(0.3, 0.55, 0.15))), ground, 0.35) * vec3(0.5, 0.54, 0.66), ground, leased);
landMist = 1.0 - smoothstep(0.05, 0.68, what2.a);
diffuseColor.rgb = ground;
`;

/** One sheet of ground, in the light like any other floor. `tick(time)` moves the water. */
export function buildLand({ world, materials, mist }) {
  const view = viewOf(world);
  const { wide, deep, pictures } = paintLand(world, view);
  const textures = pictures.map((data) => {
    const texture = new THREE.DataTexture(data, wide, deep);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  });
  const noise = noiseTexture();
  const uniforms = {
    uWhat: { value: textures[0] },
    uWhat2: { value: textures[1] },
    uNoise: { value: noise },
    uGrass: { value: materials.get('grass').map },
    uDirt: { value: materials.get('fairGround').map },
    uSawdust: { value: materials.get('sawdust').map },
    uView: { value: new THREE.Vector4(view.x, view.z, view.width, view.depth) },
    uMist: { value: new THREE.Color(mist) },
    uClock: { value: 0 },
  };
  const material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nout vec2 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <map_fragment>', COLOUR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, landWet);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += landGlint * vec3(0.16, 0.24, 0.34);')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uMist, landMist);');
  };
  material.customProgramCacheKey = () => 'land';
  const geometry = new THREE.PlaneGeometry(view.width, view.depth).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Land';
  // Under the floors of what is indoors, which are laid at nothing.
  mesh.position.set(view.x + view.width / 2, -0.015, view.z + view.depth / 2);
  mesh.receiveShadow = true;
  const [first, second] = pictures;
  const texelAt = (x, z) => {
    const [i, j] = [Math.floor((x - view.x) * TEXELS), Math.floor((z - view.z) * TEXELS)];
    return i < 0 || j < 0 || i >= wide || j >= deep ? null : (j * wide + i) * 4;
  };
  return {
    mesh,
    view,
    /** Whether plain grass shows at a point, and has not gone into the mist. */
    isGrass(x, z) {
      const at = texelAt(x, z);
      return at !== null && first[at] + first[at + 1] + first[at + 2] + first[at + 3] < 60 && second[at + 1] < 90 && second[at + 2] < 40 && second[at + 3] > 150;
    },
    /** How much of the ground there is at a point: 1 on the lease, and 0 in the mist. */
    fades(x, z) {
      const at = texelAt(x, z);
      return at === null ? 0 : second[at + 3] / 255;
    },
    tick(time) { uniforms.uClock.value = time; },
    /** The mist it ends in, which is the colour of the hour. */
    setMist(color) { uniforms.uMist.value.copy(color); },
    dispose() {
      geometry.dispose();
      material.dispose();
      for (const texture of [...textures, noise]) texture.dispose();
    },
  };
}
