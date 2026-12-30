// The map of a world floor: the country itself, painted once in ink and lamplight, with what is
// not in the lease hatched over. floorMap.js lays the rooms on it, and how each stands.

import { ISO_DIRECTION } from '../camera.js';
import { RNG } from '../../core/rng.js';
import { GROUND, isLeased } from '../../world/worldFloor.js';

const DIAGONAL = Math.SQRT1_2;
const STEEP = ISO_DIRECTION.y / Math.hypot(ISO_DIRECTION.x, ISO_DIRECTION.y, ISO_DIRECTION.z);
const SCALE = 12; // dots to the metre
const ROUND = 14; // metres of what is not leased round what is
const HIGH = 0.72; // how far up the map a metre of height goes
const INK = '#0c0b11';
const PATCHES = Object.freeze({ field: '#5b5230', green: '#3f7a52', sawdust: '#8d6c42', dirt: '#5f4f45' });
const ROADS = Object.freeze({ dirt: '#a08664', cobble: '#a9a4b4' });
const ROOFS = Object.freeze({
  inn: '#8c4a42', shop: '#4c628e', stone: '#b8b2aa', cottage: '#76503f', pavilion: '#7a64c0', aid: '#58b08c', barn: '#a23c38',
  estateWall: '#e6ddcc', gateTower: '#e6ddcc', wizardHouse: '#5a4a9c', clubhouse: '#4c5e54', office: '#5a6080', chapel: '#5a5468', shack: '#8a8f98',
  flats: '#c49a4c', cases: '#4c5a78', rig: '#a85444', gantry: '#8a6a48', keepHouse: '#6a3a9c', softShip: '#f07ab4',
});
/** The roof of an indoor room, by its style, and how far it goes up to a ridge. */
const COVERS = Object.freeze({ funhouse: ['#7a64c0', 0], castle: ['#cfc4b0', 0], crypt: ['#7c8078', 0], hall: ['#6a3a9c', 3], wing: ['#fff0ea', 0] });
const FLAT = Object.freeze(['stone', 'estateWall', 'gateTower', 'office', 'shack', 'cases', 'gantry', 'softShip']);

/** The land under the map, as { canvas, scale, x, y }: a point `p` of `toMap` is at `p * scale + { x, y }` on it. */
export function paintWorldMap(dungeon) {
  const { world } = dungeon;
  const { width, depth, plot, leases, floor, ground } = world;
  const plots = leases.flatMap((row, j) => [...row].flatMap((mark, i) => (isLeased(world, floor, i * plot, j * plot) ? [{ x: i * plot, z: j * plot }] : [])));
  const [x0, z0] = [Math.min(...plots.map(({ x }) => x)) - ROUND, Math.min(...plots.map(({ z }) => z)) - ROUND];
  const [x1, z1] = [Math.max(...plots.map(({ x }) => x)) + plot + ROUND, Math.max(...plots.map(({ z }) => z)) + plot + ROUND];
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((x1 - x0 + z1 - z0) * DIAGONAL * SCALE);
  canvas.height = Math.ceil((x1 - x0 + z1 - z0) * DIAGONAL * STEEP * SCALE);
  const ctx = canvas.getContext('2d');
  const at = { x: (z1 - x0) * DIAGONAL * SCALE, y: -(x0 + z0) * DIAGONAL * STEEP * SCALE };
  // From here on everything is drawn in metres of the world, and the canvas turns it.
  const [a, b] = [DIAGONAL * SCALE, DIAGONAL * STEEP * SCALE];
  ctx.setTransform(a, b, -a, b, at.x, at.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const rng = new RNG('world-map');

  ctx.fillStyle = '#23423c';
  ctx.fillRect(x0, z0, x1 - x0, z1 - z0);
  for (let i = 0; i < 2600; i += 1) {
    ctx.fillStyle = i % 2 ? 'rgba(74, 122, 92, 0.35)' : 'rgba(16, 34, 38, 0.4)';
    ctx.fillRect(rng.float(x0, x1), rng.float(z0, z1), rng.float(0.2, 0.9), 0.25);
  }
  for (const { kind, x, z, width: wide, depth: deep, rx, rz, rings } of world.patches) {
    ctx.fillStyle = PATCHES[kind];
    ctx.beginPath();
    if (rings) {
      [ctx.strokeStyle, ctx.lineWidth] = [PATCHES[kind], wide];
      for (let from = wide / 2; from < rings; from += wide * 2) {
        ctx.moveTo(x + from, z);
        ctx.ellipse(x, z, from, from, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
      continue;
    }
    if (rx) ctx.ellipse(x, z, rx, rz, 0, 0, Math.PI * 2);
    else ctx.roundRect(x, z, wide, deep, 1);
    ctx.fill();
    if (kind !== 'field') continue;
    ctx.fillStyle = '#7f7340';
    for (let i = 0.4; i < wide; i += 1) ctx.fillRect(x + i, z + 0.3, 0.35, deep - 0.6);
  }
  const stroke = (points, wide, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    points.forEach(({ x, z }, i) => ctx[i ? 'lineTo' : 'moveTo'](x, z));
    ctx.stroke();
  };
  for (const { points, half } of world.roads) stroke(points, half * 2 + 0.7, 'rgba(12, 11, 17, 0.55)');
  for (const { points, half, kind } of world.roads) stroke(points, half * 2 - 0.3, ROADS[kind]);
  for (const { points, half } of world.rivers) {
    stroke(points, half * 2 + 0.9, '#122033');
    stroke(points, half * 2, '#2f6288');
    for (const aside of [-1.1, 0.2, 1.3]) stroke(points.map(({ x, z }) => ({ x, z: z + aside })), 0.2, 'rgba(150, 200, 226, 0.5)');
  }
  for (const { decks } of world.bridges) {
    for (const { x, z, width: wide, depth: deep } of decks) {
      ctx.fillStyle = '#c09a68';
      ctx.fillRect(x, z, wide, deep);
      ctx.fillStyle = '#6a4c32';
      for (let i = 0; i < deep; i += 0.5) ctx.fillRect(x, z + i, wide, 0.12);
    }
  }

  /** Draw something that stands up at a point: the drawing is in metres across and up. */
  const standing = (x, z, draw) => {
    ctx.save();
    ctx.setTransform(SCALE, 0, 0, SCALE, (x - z) * a + at.x, (x + z) * b + at.y);
    draw();
    ctx.restore();
  };
  // Woods and rock, from the back to the front, so that each stands before what is behind it.
  const grown = [];
  for (let z = Math.max(0, z0); z < Math.min(depth, z1); z += 1.5) {
    for (let x = Math.max(0, x0); x < Math.min(width, x1); x += 1.5) {
      const [px, pz] = [x + rng.float(0, 1.2), z + rng.float(0, 1.2)];
      const kind = ground[Math.min(depth - 1, Math.floor(pz)) * width + Math.min(width - 1, Math.floor(px))];
      if (kind === GROUND.wood || kind === GROUND.rock) grown.push({ x: px, z: pz, kind, size: rng.float(0.8, 1.15) });
    }
  }
  const drawGrown = ({ x, z, kind, size }) => standing(x, z, () => {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0.3, 0.1, size, size * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const peak = kind === GROUND.wood ? 2.3 * size : 1.5 * size;
    for (const [color, half, from] of kind === GROUND.wood ? [['#16302f', 0.95, 0], ['#2f6350', 0.72, 0.35]] : [['#3a3f50', 1.1, 0], ['#6d7388', 0.7, 0.25]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-half * size, -from);
      ctx.lineTo(from ? -0.12 : 0, -peak);
      ctx.lineTo(from ? 0.1 * size : half * size, -from);
      ctx.fill();
    }
  });

  /** A house on the map: its two near walls and its roof, `tall` metres high. */
  const house = ({ x, z, width: wide, depth: deep, height: tall }, roof, ridge) => {
    const up = (px, pz, high) => [(px - pz) * a + at.x, (px + pz) * b + at.y - high * HIGH * SCALE];
    const side = (color, ...corners) => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.beginPath();
      corners.forEach((corner, i) => ctx[i ? 'lineTo' : 'moveTo'](...corner));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    const [x2, z2, mid] = [x + wide, z + deep, z + deep / 2];
    side('#d8c49c', up(x, z2, 0), up(x2, z2, 0), up(x2, z2, tall), up(x, z2, tall));
    side('#a8926e', up(x2, z2, 0), up(x2, z, 0), up(x2, z, tall), ...(ridge ? [up(x2, mid, tall + ridge)] : []), up(x2, z2, tall));
    if (!ridge) side(roof, up(x, z, tall), up(x2, z, tall), up(x2, z2, tall), up(x, z2, tall));
    else {
      side(roof, up(x, z, tall), up(x2, z, tall), up(x2, mid, tall + ridge), up(x, mid, tall + ridge));
      side(roof, up(x, z2, tall), up(x2, z2, tall), up(x2, mid, tall + ridge), up(x, mid, tall + ridge));
    }
  };
  /** The big top, in stripes up to its pole. */
  const canvasTent = ({ x, z, width: wide, depth: deep }) => {
    const rim = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2)
      .map((turn) => ({ x: x + wide / 2 + (Math.cos(turn) * wide) / 1.9, z: z + deep / 2 + (Math.sin(turn) * deep) / 1.9 }));
    const point = ({ x: px, z: pz }, high) => [(px - pz) * a + at.x, (px + pz) * b + at.y - high * HIGH * SCALE];
    const top = point({ x: x + wide / 2, z: z + deep / 2 }, 8);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    const wedges = rim.map((from, i) => [from, rim[(i + 1) % 24], i]).sort((p, q) => p[0].x + p[0].z - q[0].x - q[0].z);
    for (const [from, to, i] of wedges) {
      for (const corners of [[point(from, 0), point(to, 0), point(to, 2.6), point(from, 2.6)], [point(from, 2.6), point(to, 2.6), top]]) {
        ctx.fillStyle = (i % 2) === (corners.length === 3 ? 1 : 0) ? '#efe2c4' : '#c23a46';
        ctx.beginPath();
        corners.forEach((corner, k) => ctx[k ? 'lineTo' : 'moveTo'](...corner));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  const indoors = dungeon.rooms.filter((room) => room.indoors);
  const things = [
    ...grown.map((each) => ({ near: each.x + each.z, draw: () => drawGrown(each) })),
    ...world.buildings.map((each) => ({
      near: each.x + each.width / 2 + each.z + each.depth / 2, draw: () => house(each, ROOFS[each.style], FLAT.includes(each.style) ? 0 : 1.4),
    })),
    ...indoors.map((room) => ({ near: room.cx + room.cz, draw: () => (room.style === 'bigTop' ? canvasTent(room) : house({ ...room, height: 2.6 }, ...(COVERS[room.style] ?? COVERS.funhouse))) })),
  ];
  for (const { draw } of things.sort((one, other) => one.near - other.near)) draw();

  // What stands lit at night, on the road and off it.
  const lamps = [...dungeon.props, ...[...dungeon.plans.values()].flatMap(({ props }) => props)].filter(({ light }) => light);
  for (const { x, z } of lamps) {
    standing(x, z, () => {
      const glow = ctx.createRadialGradient(0, -0.6, 0, 0, -0.6, 2.6);
      glow.addColorStop(0, 'rgba(255, 206, 120, 0.55)');
      glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-3, -3.6, 6, 6);
      ctx.fillStyle = '#ffe7a8';
      ctx.fillRect(-0.16, -0.8, 0.32, 0.32);
    });
  }

  // Everything that is not leased, hatched over; and the line round what is.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, z0, x1 - x0, z1 - z0);
  for (const { x, z } of plots) ctx.rect(x, z, plot, plot);
  ctx.clip('evenodd');
  ctx.fillStyle = 'rgba(14, 15, 26, 0.74)';
  ctx.fillRect(x0, z0, x1 - x0, z1 - z0);
  ctx.strokeStyle = 'rgba(150, 150, 190, 0.34)';
  ctx.lineWidth = 0.28;
  ctx.beginPath();
  // Straight up the map, which nothing on the ground is.
  for (let i = x0 - z1; i < x1 - z0; i += 2.4) {
    ctx.moveTo(i + z0, z0);
    ctx.lineTo(i + z1, z1);
  }
  ctx.stroke();
  ctx.restore();
  const isIn = (x, z) => isLeased(world, floor, x, z);
  ctx.beginPath();
  for (const { x, z } of plots) {
    for (const [nx, nz, from, to] of [
      [x + 1, z - 1, [x, z], [x + plot, z]], [x + 1, z + plot + 1, [x, z + plot], [x + plot, z + plot]],
      [x - 1, z + 1, [x, z], [x, z + plot]], [x + plot + 1, z + 1, [x + plot, z], [x + plot, z + plot]],
    ]) {
      if (isIn(nx, nz)) continue;
      ctx.moveTo(...from);
      ctx.lineTo(...to);
    }
  }
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.setLineDash([1.6, 1.3]);
  ctx.lineWidth = 0.42;
  ctx.strokeStyle = '#ffc13a';
  ctx.stroke();
  return { canvas, scale: SCALE, x: at.x, y: at.y };
}

/** The outside of some tiles, as one path in metres of the world for each piece of them and each hole. */
export function outlineOf(tiles) {
  const has = new Set(tiles.map(({ x, z }) => `${x},${z}`));
  const next = new Map(); // corner -> the corners it goes on to, with the tiles always on the same hand
  const side = (from, to) => next.set(from.join(), [...(next.get(from.join()) ?? []), to]);
  for (const { x, z } of tiles) {
    if (!has.has(`${x},${z - 1}`)) side([x, z], [x + 1, z]);
    if (!has.has(`${x + 1},${z}`)) side([x + 1, z], [x + 1, z + 1]);
    if (!has.has(`${x},${z + 1}`)) side([x + 1, z + 1], [x, z + 1]);
    if (!has.has(`${x - 1},${z}`)) side([x, z + 1], [x, z]);
  }
  const loops = [];
  for (const key of [...next.keys()]) {
    while (next.get(key)?.length) {
      const loop = [];
      for (let at = key; next.get(at)?.length;) {
        const to = next.get(at).pop();
        loop.push({ x: to[0], z: to[1] });
        at = to.join();
      }
      loops.push(loop);
    }
  }
  return loops;
}
