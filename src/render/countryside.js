// The country of a world floor: the land, the woods and rock on it, the town's houses and the
// fair's canvas, the lights strung between them, the survey line, and what is past it.
//
// Nothing here may hide whoever is being played. Trees and rocks are only as tall as the open
// ground behind them allows, once and for all; a house or a tent thins out while the contestant
// is behind it, and is gone while they are inside.

import * as THREE from 'three';
import { RNG } from '../core/rng.js';
import { tileKey } from '../world/dungeon.js';
import { GROUND, isLeased } from '../world/worldFloor.js';
import { SKIES, buildBackdrop } from './backdrop.js';
import { wingParts } from './bookedCountry.js';
import { bulb } from './buildingBits.js';
import {
  SIGHTS, bigTopParts, bridgeParts, buildingParts, funhouseParts,
} from './countryBuildings.js';
import { FURNITURE, furnish } from './furniture.js';
import { castleParts, cryptParts, hallParts } from './hillBuildings.js';
import { buntingLine } from './holdingCountry.js';
import { buildLand } from './land.js';
import { box, glowMaterial, merged, paint, rod, solidMaterial } from './paint.js';
import { byPlot } from './plots.js';

const CHUNK = 20; // metres of country drawn together, so that what is far off costs nothing
/** How much higher on the screen a metre of height is than a metre of ground going away. */
const STEEP = 0.94;
/** How tall what lights are strung from is. */
const HANGS = Object.freeze({ lampPost: 2.4, foodCart: 2.2, gameStall: 2.4, ticketBooth: 2.3, carousel: 3, setLamp: 1.9, turnipStall: 1.8 });
const BEHIND = 0.26; // how much is left of a house that the contestant is behind

// ---- What grows -------------------------------------------------------------

const tint = (hex, by) => new THREE.Color(hex).multiplyScalar(by).getHex();

const GROWS = {
  pine: () => merged([
    rod(0x3a2a20, 0.1, 0.7, [0, 0.35, 0]),
    ...[[0.95, 1.1, 0.95], [0.75, 1.0, 1.55], [0.52, 0.9, 2.1], [0.28, 0.7, 2.6]].map(([wide, high, y], i) => paint(new THREE.ConeGeometry(wide, high, 7), tint(0x2c5a50, 0.72 + i * 0.16), [0, y, 0], [0, i * 0.9, 0])),
  ]),
  round: () => merged([
    rod(0x4a3426, 0.12, 1.1, [0, 0.55, 0]),
    ...[[0.95, 1.7, 0, 0, 0.8], [0.7, 2.25, 0.25, 0.1, 1.08], [0.62, 1.75, -0.55, 0.35, 0.95], [0.55, 1.6, 0.5, -0.45, 0.86]]
      .map(([size, y, x, z, shade], i) => paint(new THREE.IcosahedronGeometry(size, 1), tint(0x3b6b45, shade), [x, y, z], [i, i * 2, 0])),
  ]),
  bush: () => merged([[0.42, 0.26, 0, 0, 0.9], [0.32, 0.36, 0.24, 0.08, 1.1], [0.3, 0.22, -0.28, 0.14, 0.8]]
    .map(([size, y, x, z, shade], i) => paint(new THREE.IcosahedronGeometry(size, 1), tint(0x3a6a4a, shade), [x, y, z], [i, i, 0]))),
  rock: () => merged([[0.72, 0.34, 0, 0, 0.95], [0.46, 0.7, 0.16, -0.1, 1.15], [0.4, 0.2, -0.5, 0.3, 0.8]]
    .map(([size, y, x, z, shade], i) => paint(new THREE.IcosahedronGeometry(size, 0), tint(0x646a80, shade), [x, y, z], [i * 1.3, i * 2.1, i]))),
  tuft: () => merged([-0.5, 0.1, 0.6].map((lean, i) => paint(new THREE.ConeGeometry(0.035, 0.34, 3), tint(0x5f9a68, 0.7 + i * 0.25), [lean * 0.16, 0.15, (i - 1) * 0.06], [0, i, -lean * 0.7]))),
  flower: () => merged([rod(0x4a7a4a, 0.012, 0.22, [0, 0.11, 0]), paint(new THREE.OctahedronGeometry(0.06), 0xffffff, [0, 0.24, 0])]),
};
/** Each kind's own height as it is made, so that it can be made to a height. */
const TALL = { pine: 2.95, round: 2.9, bush: 0.62, rock: 1.1 };

/** Whether a point is on the floor of a tent. */
const isIndoors = ({ rooms }, x, z) => rooms.some((room) => room.indoors && x >= room.x && z >= room.z && x < room.x + room.width && z < room.z + room.depth);

/** Places for everything that grows or lies about, by kind: { x, z, turn, size: [wide, tall], color }. */
function growOver({ dungeon, land }) {
  const { world, floorMap } = dungeon;
  const { ground, width, depth, floor } = world;
  const { view } = land;
  const rng = new RNG('growing');
  const isOpen = (x, z) => floorMap.has(tileKey(Math.floor(x), Math.floor(z)));
  /** As tall as it can be without hiding any ground that is walked on. */
  const mostTall = (x, z) => {
    for (let s = 0.4; s < 3.6; s += 0.4) {
      const [px, pz] = [x - s * Math.SQRT1_2, z - s * Math.SQRT1_2];
      if ([-0.6, 0, 0.6].some((aside) => isOpen(px + aside, pz - aside))) return Math.max(0, s - 0.5) * STEEP + 0.35;
    }
    return Infinity;
  };
  const grown = Object.fromEntries(Object.keys(GROWS).map((kind) => [kind, []]));
  const plant = (kind, x, z, tall, wide = tall, color = 0xffffff) => {
    const by = tall / (TALL[kind] ?? 1);
    grown[kind].push({ x, z, turn: rng.float(0, 6.28), size: [wide / (TALL[kind] ?? 1), by], color });
  };
  const at = (x, z) => ground[Math.floor(z) * width + Math.floor(x)];
  const STEP = 1.35;
  for (let j = 0; j < view.depth / STEP; j += 1) {
    for (let i = 0; i < view.width / STEP; i += 1) {
      const x = view.x + (i + rng.float(0.1, 0.9)) * STEP;
      const z = view.z + (j + rng.float(0.1, 0.9)) * STEP;
      if (x < 0 || z < 0 || x >= width || z >= depth || land.fades(x, z) < 0.35) continue;
      const kind = at(x, z);
      if (kind !== GROUND.wood && kind !== GROUND.rock) continue;
      const most = mostTall(x, z);
      const pale = isLeased(world, floor, x, z) ? 1 : 0.6;
      const shade = new THREE.Color().setHSL(rng.float(0.28, 0.44), 0.18, rng.float(0.72, 0.95)).multiplyScalar(pale).getHex();
      if (kind === GROUND.rock) {
        const tall = Math.min(most, rng.float(1.1, 2.6));
        plant('rock', x, z, tall, Math.min(1.5, Math.max(0.8, tall)), new THREE.Color(pale, pale, pale).multiplyScalar(rng.float(0.75, 1.1)).getHex());
      } else if (most < 1.5) {
        plant('bush', x, z, Math.min(most, rng.float(0.45, 0.85)), rng.float(0.6, 0.9), shade);
      } else if (rng.chance(0.86)) {
        const tall = Math.min(most, rng.float(2.4, 4.4));
        plant(rng.chance(0.6) ? 'pine' : 'round', x, z, tall, Math.max(tall * 0.85, 2), shade);
      }
    }
  }
  // Grass that stands up, where there is grass, and a few things in flower.
  const FLOWERS = [0xf4ead2, 0xe8a0c0, 0xb8a0f0, 0xf0d070];
  for (let i = 0; i < view.width * view.depth * 0.5; i += 1) {
    const [x, z] = [view.x + rng.float(0, view.width), view.z + rng.float(0, view.depth)];
    if (x < 0 || z < 0 || x >= width || z >= depth || !land.isGrass(x, z) || at(x, z) === GROUND.built || isIndoors(dungeon, x, z)) continue;
    if (rng.chance(0.14)) plant('flower', x, z, rng.float(0.7, 1.1), 1, rng.pick(FLOWERS));
    else plant('tuft', x, z, rng.float(0.6, 1.25), rng.float(0.8, 1.2));
  }
  return grown;
}

// ---- What is put up ---------------------------------------------------------

/** Lights on a wire, from one point to another, that hang down between them. */
function strung([x1, y1, z1], [x2, y2, z2], { solid, glow }) {
  const long = Math.hypot(x2 - x1, z2 - z1);
  const count = Math.max(4, Math.round(long / 0.62));
  const sag = Math.min(1, long * 0.075);
  const at = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - sag * 4 * t * (1 - t), z1 + (z2 - z1) * t];
  const COLORS = [0xffd27a, 0xff8a5a, 0xffd27a, 0x7ad8c8, 0xffd27a, 0xe88ad0];
  for (let i = 0; i < count; i += 1) {
    const [a, b] = [at(i / count), at((i + 1) / count)];
    const wire = new THREE.CylinderGeometry(0.014, 0.014, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 3);
    wire.rotateX(Math.PI / 2).lookAt(new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    solid.push(paint(wire, 0x241e2c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]));
    if (i > 0) glow.push(bulb([a[0], a[1] - 0.07, a[2]], COLORS[i % COLORS.length], 0.07));
  }
}

/** Lights from the top of a tent's mast to the nearest houses before it. They are the tent's, and go when its roof does. */
function strungFrom(tent, { buildings }, parts) {
  const near = buildings.filter(({ z, x }) => z > tent.z + tent.depth && Math.abs(x - tent.cx) < 14).sort((a, b) => a.z - b.z).slice(0, 3);
  for (const { x, z, width, depth, height } of near) strung([0, 8.7, 0], [x + width / 2 - tent.cx, height + 1.2, z + depth / 2 - tent.cz], parts);
}

/** Which posts, stalls and house fronts to string lights between: near ones, no more than two from each, and none over a tent, whose roof comes off. */
export function stringsOf(dungeon) {
  const posts = [...dungeon.plans.values()].filter(({ roomId }) => !dungeon.rooms[roomId].indoors)
    .flatMap(({ props }) => props.filter(({ type }) => HANGS[type]).map(({ type, x, z }) => [x, HANGS[type], z]));
  for (const { x, z, width, depth, height, style } of dungeon.world.buildings) {
    if (style !== 'cottage') posts.push([x + width - 0.3, height, z + depth]);
    posts.push([x + 0.3, height, z + depth]);
  }
  const far = ([x1, , z1], [x2, , z2]) => Math.hypot(x1 - x2, z1 - z2);
  const isClear = ([x1, , z1], [x2, , z2]) => ![0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].some((t) => isIndoors(dungeon, x1 + (x2 - x1) * t, z1 + (z2 - z1) * t));
  const pairs = posts.flatMap((a, i) => posts.slice(i + 1).map((b) => [a, b, far(a, b)]))
    .filter(([a, b, long]) => long > 4.5 && long < 13 && isClear(a, b));
  const tied = new Map(posts.map((post) => [post, 0]));
  return pairs.sort((a, b) => a[2] - b[2]).filter(([a, b]) => {
    if (tied.get(a) > 1 || tied.get(b) > 1) return false;
    tied.set(a, tied.get(a) + 1);
    tied.set(b, tied.get(b) + 1);
    return true;
  });
}

/** Stakes along the edge of the lease wherever it could be walked over, with tape between them. */
function survey({ line, landmarks, plot, leases, floor }, land, { solid, glow }) {
  const stake = (x, z, lean = 0) => {
    solid.push(box(0xe8dcc0, [0.09, 1.1, 0.09], [x, 0.5, z], [lean, 0, lean]), box(0xff7a2a, [0.11, 0.24, 0.11], [x, 0.98, z], [lean, 0, lean]));
  };
  for (const { x1, z1, x2, z2, side } of line) {
    const out = { north: [0, -0.35], south: [0, 0.35], west: [-0.35, 0], east: [0.35, 0] }[side];
    const long = Math.hypot(x2 - x1, z2 - z1);
    const posts = Math.max(1, Math.round(long / 2.6));
    const at = (t) => [x1 + (x2 - x1) * t + out[0], z1 + (z2 - z1) * t + out[1]];
    for (let i = 0; i <= posts; i += 1) stake(...at(i / posts), ((i * 7) % 5 - 2) * 0.03);
    const bits = Math.round(long / 0.42);
    for (let i = 0; i < bits; i += 1) {
      const [x, z] = at((i + 0.5) / bits);
      const t = ((((i + 0.5) / bits) * posts) % 1);
      const y = 0.84 - 0.36 * t * (1 - t);
      const size = x1 === x2 ? [0.02, 0.13, long / bits + 0.01] : [long / bits + 0.01, 0.13, 0.02];
      if (i % 2) solid.push(box(0x1a1a22, size, [x, y, z]));
      else glow.push(box(0xd8a41e, size, [x, y, z]));
    }
  }
  // The hill is marked out in squares, by whoever has bought it.
  const hill = landmarks.find(({ id, state }) => id === 'hill' && state === 'sold');
  if (!hill) return;
  const [west, north] = [hill.x - hill.width / 2, hill.z - hill.depth / 2];
  for (let z = north + 4; z < north + hill.depth; z += 5) {
    for (let x = west + 2; x < west + hill.width; x += 5) {
      if (!isLeased({ leases, plot }, floor, x, z) && land.fades(x, z) > 0.3) stake(x, z, 0.06);
    }
  }
}

// ---- What thins out ---------------------------------------------------------

const DITHER = /* glsl */ `
if (uShow < 0.999) {
  const float steps[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  ivec2 cell = ivec2(mod(floor(gl_FragCoord.xy), 4.0));
  if (uShow < (steps[cell.x + cell.y * 4] + 0.5) / 16.0) discard;
}
`;

/** Something that can be seen through, and how much of it is there now. */
class Thinning {
  constructor({ parts, x, z, width, depth, height, inside = null, name }) {
    Object.assign(this, { x, z, width, depth, height, inside, beyond: inside ? 2.2 : 0.3 });
    this.show = { value: 1 };
    this.group = new THREE.Group();
    this.group.name = name;
    this.group.position.set(x + width / 2, 0, z + depth / 2);
    this.materials = [];
    for (const [paintName, material] of [['solid', solidMaterial()], ['glow', glowMaterial()]]) {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uShow = this.show;
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uShow;')
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${DITHER}`);
      };
      material.customProgramCacheKey = () => 'thinning';
      this.materials.push(material);
      if (parts[paintName].length === 0) continue;
      const mesh = new THREE.Mesh(merged(parts[paintName]), material);
      mesh.castShadow = paintName === 'solid';
      mesh.receiveShadow = mesh.castShadow;
      this.group.add(mesh);
    }
  }

  /** How much of it should be there, with someone at a point. */
  #wanted(px, pz) {
    const within = ({ x, z, width, depth }, ax, az, by = 0) => ax > x - by && ax < x + width + by && az > z - by && az < z + depth + by;
    if (this.inside && within(this.inside, px, pz, 0.7)) return 0;
    // From behind it, as far as it hides: further by a tent, so that a fight there can be seen.
    const reach = this.height * 0.76 + this.beyond;
    for (let s = 0; s <= reach; s += 0.5) {
      if ([-0.6, 0, 0.6].some((aside) => within(this, px + s + aside, pz + s - aside))) return BEHIND;
    }
    return 1;
  }

  look(px, pz, dt, snap) {
    const wanted = this.#wanted(px, pz);
    const step = snap ? 1 : dt * 4;
    const { value } = this.show;
    this.show.value = value < wanted ? Math.min(wanted, value + step) : Math.max(wanted, value - step);
    this.group.visible = this.show.value > 0.02;
  }

  dispose() {
    for (const mesh of this.group.children) mesh.geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}

// ---- All of it --------------------------------------------------------------

/** What is over an indoor room, by its style. */
const COVERS = Object.freeze({ bigTop: bigTopParts, funhouse: funhouseParts, castle: castleParts, hall: hallParts, crypt: cryptParts, wing: wingParts });

const FLIES = 46;

/** Everything of a world floor but its rooms' own things. `look` follows the contestant; `animate` is what moves by itself. */
export function buildCountryside({ dungeon, materials }) {
  const { world } = dungeon;
  const group = new THREE.Group();
  group.name = 'Countryside';
  const sky = SKIES[world.mood];
  const land = buildLand({ world, materials, mist: sky.mist });
  const backdrop = buildBackdrop(world);
  group.add(land.mesh, backdrop.mesh);

  const owned = []; // whatever has to be let go
  const paints = { solid: solidMaterial(), glow: glowMaterial(), other: glowMaterial() };
  const add = (parts, name) => {
    for (const [paintName, list] of Object.entries(parts)) {
      if (!list || list.length === 0) continue;
      const geometry = Array.isArray(list) ? merged(list) : list;
      const mesh = new THREE.Mesh(geometry, paints[paintName]);
      mesh.name = name;
      mesh.castShadow = paintName === 'solid';
      mesh.receiveShadow = mesh.castShadow;
      group.add(mesh);
      owned.push(geometry);
    }
  };

  /** The same, a stretch of country at a time, by where the middle of each part is. */
  const addAbout = (parts, name) => {
    const at = (part) => {
      part.computeBoundingBox();
      const { min, max } = part.boundingBox;
      return { x: (min.x + max.x) / 2, z: (min.z + max.z) / 2, part };
    };
    const placed = Object.fromEntries(Object.entries(parts).map(([paintName, list]) => [paintName, list.map(at)]));
    for (const plot of byPlot(placed, CHUNK)) {
      add(Object.fromEntries(Object.entries(plot).map(([paintName, list]) => [paintName, list.map(({ part }) => part)])), name);
    }
  };

  // Trees, rocks and grass, each kind of a stretch drawn at once.
  const dummy = new THREE.Object3D();
  const grown = growOver({ dungeon, land });
  const shapes = Object.fromEntries(Object.keys(grown).map((kind) => [kind, GROWS[kind]()]));
  owned.push(...Object.values(shapes));
  for (const [kind, places] of byPlot(grown, CHUNK).flatMap((plot) => Object.entries(plot))) {
    if (places.length === 0) continue;
    const geometry = shapes[kind];
    const mesh = new THREE.InstancedMesh(geometry, paints.solid, places.length);
    const color = new THREE.Color();
    places.forEach(({ x, z, turn, size: [wide, tall], color: hue }, i) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, turn, 0);
      dummy.scale.set(wide, tall, wide);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(hue));
    });
    mesh.name = `Grown:${kind}`;
    mesh.castShadow = kind !== 'tuft' && kind !== 'flower';
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    owned.push(mesh);
  }

  // What the visit has set out between its rooms, a stretch of country at a time.
  for (const { props } of byPlot({ props: dungeon.props.filter(({ type }) => FURNITURE.includes(type)) }, CHUNK)) add(furnish(props), 'Country');

  const thinning = world.buildings.map((building, n) => new Thinning({
    ...building, parts: buildingParts(building, n), name: `Building:${building.id}`,
  }));
  for (const room of dungeon.rooms.filter(({ indoors }) => indoors)) {
    const way = dungeon.doors.find(({ roomId }) => roomId === room.id);
    const east = way.orientation === 'vertical';
    const parts = COVERS[room.style]?.({ ...room, east, door: east ? way.z - room.cz : way.x - room.cx });
    if (!parts) continue;
    if (room.style === 'bigTop') strungFrom(room, world, parts);
    thinning.push(new Thinning({
      parts, x: room.x - 1, z: room.z - 1, width: room.width + 2, depth: room.depth + 2, height: 3, inside: room, name: `Canvas:${room.id}`,
    }));
  }
  for (const each of thinning) group.add(each.group);

  // Lights on wires, half of which are brighter at a time.
  const wires = { solid: [], glow: [] };
  if (sky.strung) for (const [a, b] of stringsOf(dungeon)) strung(a, b, wires);
  const tent = dungeon.rooms.find(({ style }) => style === 'bigTop');
  const beams = [];
  if (tent) {
    const top = [tent.cx, 8.7, tent.cz];
    const material = new THREE.MeshBasicMaterial({
      color: 0xbcd0ff, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const geometry = new THREE.CylinderGeometry(2.6, 0.16, 30, 20, 1, true).translate(0, 15, 0);
    for (const [lean, turn] of [[0.5, 0.4], [0.62, 2.6]]) {
      const beam = new THREE.Mesh(geometry, material);
      beam.position.set(...top);
      beam.rotation.order = 'YXZ';
      beam.rotation.x = lean;
      group.add(beam);
      beams.push({ beam, turn });
    }
    owned.push(geometry, material);
  }
  addAbout({ solid: wires.solid, glow: wires.glow.filter((_, i) => i % 2), other: wires.glow.filter((_, i) => i % 2 === 0) }, 'Lights');

  // The last of the survey was on Floor 9. Whoever lives here has marked the edge of it for themselves since.
  const isTheirs = ['holding', 'booked'].includes(dungeon.theme.look);
  const tape = isTheirs ? buntingLine(world) : { solid: [], glow: [] };
  if (!isTheirs) survey(world, land, tape);
  addAbout(tape, 'SurveyLine');
  for (const bridge of world.bridges) add(bridgeParts(bridge), `Bridge:${bridge.id}`);
  for (const { id, kind, x, z, facing = 0 } of world.sights) {
    const parts = SIGHTS[kind]();
    for (const part of [...parts.solid, ...parts.glow]) part.rotateY(facing).translate(x, 0, z);
    add(parts, `Sight:${id}`);
  }

  // Chalk round each region: where the Curtain will be.
  const chalk = dungeon.doors.filter(({ edge }) => edge).flatMap(({ x, z, width, orientation }) => (
    Array.from({ length: Math.max(1, Math.round(width / 1)) }, (_, i, n = Math.max(1, Math.round(width / 1))) => {
      const along = ((i + 0.5) / n - 0.5) * width;
      return orientation === 'vertical'
        ? box(0xe6dcc0, [0.09, 0.012, (width / n) * 0.62], [x, 0.004, z + along]) : box(0xe6dcc0, [(width / n) * 0.62, 0.012, 0.09], [x + along, 0.004, z]);
    })));
  addAbout({ solid: chalk }, 'Chalk');

  // Fireflies, always about as many round whoever is there.
  const flyShape = new THREE.OctahedronGeometry(0.035);
  const flyPaint = new THREE.MeshBasicMaterial({ color: 0xd8ff9a, toneMapped: false });
  const flies = new THREE.InstancedMesh(flyShape, flyPaint, FLIES);
  flies.frustumCulled = false;
  flies.name = 'Fireflies';
  group.add(flies);
  owned.push(flyShape, flyPaint, flies);
  const at = { x: 0, z: 0 };
  const [hue, late] = [new THREE.Color(), new THREE.Color()];
  const AREA = 26;
  const wrap = (value, middle) => middle - AREA / 2 + (((value - middle + AREA / 2) % AREA) + AREA) % AREA;

  /** The lamps that belong to no room. */
  const lamps = dungeon.props.filter(({ light }) => light).map(({ x, z, light }) => ({ x, z, ...light }));
  return {
    group,
    lamps,
    view: land.view,
    look(x, z, dt, { snap = false } = {}) {
      Object.assign(at, { x, z });
      for (const each of thinning) each.look(x, z, dt, snap);
      backdrop.look((x - land.view.x) / land.view.width, (z - land.view.z) / land.view.depth);
    },
    /** How late it is, from 0 to 1, on a floor whose sky turns into another. */
    setHour(share) {
      if (!sky.later) return;
      backdrop.turn(share);
      land.setMist(hue.set(sky.mist).lerp(late.set(SKIES[sky.later].mist), share));
    },
    animate(time) {
      land.tick(time);
      const glint = 0.5 + 0.5 * Math.sin(time * 2.4);
      paints.glow.color.setScalar(0.82 + 0.3 * glint);
      paints.other.color.setScalar(1.12 - 0.3 * glint);
      for (const { beam, turn } of beams) beam.rotation.y = turn + Math.sin(time * 0.17 + turn) * 0.9;
      for (let i = 0; i < FLIES; i += 1) {
        const [a, b] = [i * 2.399, i * 1.17];
        const x = wrap(i * 5.31 + Math.sin(time * 0.31 + a) * 1.6, at.x);
        const z = wrap(i * 8.77 + Math.cos(time * 0.27 + b) * 1.6, at.z);
        const lit = land.isGrass(x, z) ? Math.max(0, Math.sin(time * 1.3 + a * 3)) : 0;
        dummy.position.set(x, 0.7 + 0.45 * Math.sin(time * 0.7 + b), z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(lit);
        dummy.updateMatrix();
        flies.setMatrixAt(i, dummy.matrix);
      }
      flies.instanceMatrix.needsUpdate = true;
    },
    getInfo: () => ({
      grown: Object.fromEntries(Object.entries(grown).map(([kind, places]) => [kind, places.length])),
      thinned: thinning.filter(({ show }) => show.value < 1).map(({ group: { name } }) => name),
    }),
    dispose() {
      land.dispose();
      backdrop.dispose();
      for (const each of [...thinning, ...owned]) each.dispose();
      for (const material of Object.values(paints)) material.dispose();
    },
  };
}
