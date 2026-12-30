// The small harmless life of a floor. It is drawn and no more: no rule knows of it, it stops
// nobody, and it keeps out of any room there could be a fight in. The office has cleaning robots,
// whose round grows with what has been won, and paper that nobody files. The ship has gulls on
// its rails, and a crew on the deck below, more of whom come out as more of it is won. Undertow
// has small crabs, and a roof that has never been seen to. Low Orbit has round things with one eye
// that were sent to help the crew, and those of its socks that Sock Recovery has not found. The lanes of
// Holding Over and Double Booked have hens and sheep, which are villageLife.js's. The Glasshouse drips, and has motes that shine: glasshouseLife.js.
// The Giant's Kitchen has steam, and flour in the light: kitchenLife.js.

import * as THREE from 'three';
import { RNG, deriveSeed } from '../core/rng.js';
import { tileKey } from '../world/dungeon.js';
import { ball, box, cone, glowMaterial, merged, paint, rod, solidMaterial } from './paint.js';
import { gardenLife } from './glasshouseLife.js';
import { kitchenLife } from './kitchenLife.js';
import { LOWER_DECK } from './shipOutside.js';
import { tallyOf } from './boardView.js';
import { villageLife } from './villageLife.js';

const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const smooth = (t) => t * t * (3 - 2 * t);
const middle = ({ x, z, width, depth }) => ({ x: x + width / 2, z: z + depth / 2 });

// ---- The cleaning robots ----------------------------------------------------------

const ROBOT_SPEED = 0.95;
const POLITE = 1.5; // metres it keeps from whoever is about
const HANGS = new Set(['progressBoard', 'lift', 'poster']);

/** The tiles something stands on: 'x,z' keys. What hangs on a wall takes up none. */
export function takenTiles(dungeon) {
  const taken = new Set();
  const props = [...(dungeon.halls?.props ?? []), ...[...dungeon.plans.values()].flatMap((plan) => plan.props)];
  for (const { type, x, z, width = 1, depth = 1 } of props) {
    if (HANGS.has(type)) continue;
    for (let dz = 0; dz < depth; dz += 1) for (let dx = 0; dx < width; dx += 1) taken.add(tileKey(Math.floor(x - width / 2 + dx), Math.floor(z - depth / 2 + dz)));
  }
  const spots = [
    ...dungeon.speakers.filter(({ kind }) => kind === 'person'), ...[...dungeon.plans.values()].flatMap(({ stations, chestSlots, trapSlots, stairsSlot }) => (
      [...stations, ...chestSlots, ...trapSlots, ...(stairsSlot ? [stairsSlot] : [])])),
  ];
  for (const { x, z } of spots) taken.add(tileKey(Math.floor(x), Math.floor(z)));
  return taken;
}

/**
 * Everywhere there is a way to from a tile by halls, open gates and rooms that have been won:
 * `tiles`, nearest first, and `wayTo(tile)`, the tiles of the way to one of them.
 */
export function roundOf({ dungeon, rooms, shortcuts, doors, taken }, from) {
  const isOpen = new Map(shortcuts.flatMap(({ open, doors: gates }) => gates.map(({ corridorId }) => [corridorId, open])));
  const allowed = ({ type, id }) => (type === 'corridor' ? isOpen.get(id) !== false : ['cleared', 'safe'].includes(rooms[id].state));
  const shut = doors.filter(({ collider }) => collider);
  const passes = (a, b, x, z) => a.type === b.type || !shut.some((door) => Math.hypot(door.x - x, door.z - z) < 1.2);
  const cameFrom = new Map([[tileKey(...from), null]]);
  const queue = [from];
  for (const at of queue) {
    const here = dungeon.floorMap.get(tileKey(...at));
    for (const [dx, dz] of WAYS) {
      const next = [at[0] + dx, at[1] + dz];
      const key = tileKey(...next);
      const tile = dungeon.floorMap.get(key);
      if (!tile || cameFrom.has(key) || taken.has(key) || !allowed(tile)) continue;
      if (!passes(here, tile, at[0] + 0.5 + dx / 2, at[1] + 0.5 + dz / 2)) continue;
      cameFrom.set(key, at);
      queue.push(next);
    }
  }
  const wayTo = (tile) => {
    const way = [];
    for (let step = tile; step; step = cameFrom.get(tileKey(...step))) way.unshift(step);
    return way;
  };
  return { tiles: queue, wayTo };
}

class Robots {
  constructor({ group, dungeon, rng, solid, glow }) {
    this.dungeon = dungeon;
    this.rng = rng;
    this.taken = takenTiles(dungeon);
    const body = merged([
      rod(0xd8dcd8, 0.27, 0.13, [0, 0.11, 0]), rod(0x3a4250, 0.285, 0.05, [0, 0.07, 0]), rod(0x59636b, 0.1, 0.04, [0, 0.19, -0.06]),
      box(0x3a4250, [0.3, 0.05, 0.06], [0, 0.12, 0.25]), ...[-0.18, 0.18].map((x) => rod(0xc99a3e, 0.07, 0.02, [x, 0.02, 0.2])),
    ]);
    const eyes = merged([-0.07, 0.07].map((x) => box(0x7df0ff, [0.05, 0.03, 0.02], [x, 0.14, 0.265])));
    this.robots = this.#homes().map((tile) => {
      const root = new THREE.Group();
      root.name = 'Robot';
      const shell = new THREE.Mesh(body, solid);
      shell.castShadow = true;
      root.add(shell, new THREE.Mesh(eyes, glow));
      root.position.set(tile[0] + 0.5, 0, tile[1] + 0.5);
      group.add(root);
      return { root, home: tile, way: [], rest: rng.float(0, 2) };
    });
  }

  /** One in the first hall there is, and one in the hall with the most floor. */
  #homes() {
    const halls = this.dungeon.corridors.filter(({ width, depth, gate }) => !gate && Math.min(width, depth) > 2);
    const first = halls.filter(({ rooms }) => rooms.includes(this.dungeon.startRoomId) && rooms.length > 1);
    const size = ({ width, depth }) => width * depth;
    return [first, halls].flatMap((list) => {
      const [hall] = [...list].sort((a, b) => size(b) - size(a));
      if (!hall) return [];
      const { x, z } = middle(hall);
      const tile = [Math.floor(x), Math.floor(z)];
      return this.taken.has(tileKey(...tile)) ? [] : [tile];
    }).filter((tile, i, all) => all.findIndex((other) => other[0] === tile[0] && other[1] === tile[1]) === i);
  }

  sync({ rooms, shortcuts, doors, bodies }, dt) {
    const floor = { dungeon: this.dungeon, rooms, shortcuts, doors, taken: this.taken };
    for (const robot of this.robots) {
      const { position } = robot.root;
      const at = [Math.floor(position.x), Math.floor(position.z)];
      const here = this.dungeon.floorMap.get(tileKey(...at));
      if (here?.type === 'room' && rooms[here.id].state === 'live') {
        // Somebody wants the room again. It goes home, and is not seen to.
        position.set(robot.home[0] + 0.5, 0, robot.home[1] + 0.5);
        robot.way = [];
        continue;
      }
      if (robot.rest > 0) {
        robot.rest -= dt;
        robot.root.rotation.y += dt * 1.6;
        continue;
      }
      if (robot.way.length === 0) {
        const { tiles, wayTo } = roundOf(floor, at);
        robot.way = wayTo(tiles[Math.floor(this.rng.float(0.35, 1) * (tiles.length - 1))]).slice(1);
        if (robot.way.length === 0) robot.rest = 2;
        continue;
      }
      const [tx, tz] = robot.way[0];
      const [dx, dz] = [tx + 0.5 - position.x, tz + 0.5 - position.z];
      const far = Math.hypot(dx, dz);
      const wish = Math.atan2(dx, dz);
      const off = Math.atan2(Math.sin(wish - robot.root.rotation.y), Math.cos(wish - robot.root.rotation.y));
      robot.root.rotation.y += Math.sign(off) * Math.min(Math.abs(off), dt * 5);
      // After you.
      if (Math.abs(off) > 0.6 || bodies.some((body) => Math.hypot(body.x - position.x - dx * 0.5, body.z - position.z - dz * 0.5) < POLITE)) continue;
      const step = Math.min(far, ROBOT_SPEED * dt);
      if (far > 0) position.set(position.x + (dx / far) * step, 0, position.z + (dz / far) * step);
      if (far - step < 0.02) robot.way.shift();
      if (robot.way.length === 0) robot.rest = this.rng.float(1, 3.5);
    }
  }
}

// ---- Paper --------------------------------------------------------------------------

const SHEETS = 22;

class Papers {
  constructor({ group, dungeon, rng, solid }) {
    const halls = [...dungeon.floorMap].filter(([, { type }]) => type === 'corridor').map(([key]) => key.split(',').map(Number));
    this.sheets = Array.from({ length: SHEETS }, () => {
      const [x, z] = rng.pick(halls);
      return { x: x + rng.float(0.2, 0.8), z: z + rng.float(0.2, 0.8), turn: rng.float(0, 6.28), at: rng.float(0, 40), lift: 0, pushX: 0, pushZ: 0 };
    });
    this.mesh = new THREE.InstancedMesh(merged([box(0xf1ead8, [0.22, 0.006, 0.3], [0, 0, 0])]), solid, SHEETS);
    this.mesh.name = 'Papers';
    this.mesh.frustumCulled = false;
    group.add(this.mesh);
    this.at = new THREE.Object3D();
  }

  /** Each lies still, stirs in a draught now and then, and flies up from under whoever runs by. */
  sync({ bodies }, dt, time) {
    this.sheets.forEach((sheet, i) => {
      for (const { x, z } of bodies) {
        const [dx, dz] = [sheet.x + sheet.pushX - x, sheet.z + sheet.pushZ - z];
        const far = Math.hypot(dx, dz);
        if (far > 0.9 || sheet.lift > 0.5) continue;
        sheet.lift = 1;
        [sheet.wayX, sheet.wayZ] = [dx / (far || 1), dz / (far || 1)];
      }
      sheet.lift = Math.max(0, sheet.lift - dt * 0.75);
      const reach = Math.hypot(sheet.pushX, sheet.pushZ) < 0.7 ? 1 : 0.1; // so that none ends up in a wall
      if (sheet.lift > 0) {
        sheet.pushX += (sheet.wayX ?? 0) * sheet.lift * reach * dt;
        sheet.pushZ += (sheet.wayZ ?? 0) * sheet.lift * reach * dt;
      }
      const draught = Math.max(0, Math.sin(time * 0.35 + sheet.at) - 0.7) * 1.6;
      const up = Math.sin(sheet.lift * Math.PI) * 0.55 + draught * 0.22;
      this.at.position.set(sheet.x + sheet.pushX + draught * 0.3, 0.02 + up, sheet.z + sheet.pushZ + draught * 0.12);
      this.at.rotation.set(up * 1.4 * Math.sin(time * 3 + sheet.at), sheet.turn + up * 2, up * 1.2);
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---- Gulls --------------------------------------------------------------------------

const GULLS = 9;
const SHY = 3.6; // metres
const AWAY = 2.6; // seconds it takes to be gone, and to come back
const GONE = 12;

/** Where one could sit: the rail of a walk, with nothing beyond it. `[x, z]` of the wall tile. */
export function perchesOf({ walls, floorMap }) {
  return walls.filter(({ x, z }) => {
    const beside = WAYS.map(([dx, dz]) => floorMap.get(tileKey(x + dx, z + dz))).filter(Boolean);
    return beside.length === 1 && beside[0].type === 'corridor';
  }).map(({ x, z }) => [x, z]);
}

class Gulls {
  constructor({ group, dungeon, rng, solid }) {
    const perches = perchesOf(dungeon);
    const picked = [];
    for (let tries = 0; perches.length && picked.length < GULLS && tries < 200; tries += 1) {
      const [x, z] = rng.pick(perches);
      if (picked.every((other) => Math.hypot(other[0] - x, other[1] - z) > 5)) picked.push([x, z]);
    }
    const body = merged([
      ball(0xf6f4ee, 0.12, [0, 0.16, 0], [0.8, 0.8, 1.5]), ball(0xf6f4ee, 0.075, [0, 0.29, 0.14]), cone(0xf2a02e, 0.025, 0.1, [0, 0.28, 0.24], [Math.PI / 2, 0, 0]),
      box(0x3a4250, [0.09, 0.03, 0.14], [0, 0.17, -0.2]), ...[-0.03, 0.03].map((x) => rod(0xf2a02e, 0.01, 0.08, [x, 0.04, 0])),
    ]);
    const wing = (side) => merged([box(0xb8c2c8, [0.3, 0.015, 0.17], [side * 0.16, 0, 0]), box(0x3a4250, [0.09, 0.016, 0.11], [side * 0.34, 0, -0.02])]);
    const wings = [wing(-1), wing(1)];
    this.gulls = picked.map(([x, z]) => {
      const root = new THREE.Group();
      root.name = 'Gull';
      root.add(new THREE.Mesh(body, solid));
      const flaps = wings.map((geometry, i) => {
        const mesh = new THREE.Mesh(geometry, solid);
        mesh.position.set(i ? 0.07 : -0.07, 0.21, 0);
        root.add(mesh);
        return mesh;
      });
      root.children[0].castShadow = true;
      group.add(root);
      return { root, flaps, x: x + 0.5, z: z + 0.5, facing: rng.float(0, 6.28), at: rng.float(0, 20), state: 'sits', since: 0, way: 0 };
    });
  }

  sync({ bodies }, dt, time) {
    for (const gull of this.gulls) {
      const near = bodies.reduce((least, { x, z }) => Math.min(least, Math.hypot(x - gull.x, z - gull.z)), Infinity);
      gull.since += dt;
      const next = (state) => Object.assign(gull, { state, since: 0 });
      if (gull.state === 'sits' && near < SHY) {
        const [{ x, z }] = bodies;
        gull.way = Math.atan2(gull.x - x, gull.z - z) + 0.5 * Math.sin(gull.at);
        next('leaves');
      } else if (gull.state === 'leaves' && gull.since > AWAY) next('gone');
      else if (gull.state === 'gone' && gull.since > GONE + gull.at && near > 9) next('returns');
      else if (gull.state === 'returns' && gull.since > AWAY) next('sits');
      const flying = gull.state === 'leaves' ? Math.min(1, gull.since / AWAY) : gull.state === 'returns' ? 1 - Math.min(1, gull.since / AWAY) : 0;
      gull.root.visible = gull.state !== 'gone';
      const out = flying ** 1.4 * 13;
      gull.root.position.set(gull.x + Math.sin(gull.way) * out, 1.04 + smooth(flying) * 6, gull.z + Math.cos(gull.way) * out);
      const looks = gull.facing + 0.5 * Math.sin(time * 0.4 + gull.at) * (Math.sin(time * 0.13 + gull.at) > 0 ? 1 : 0);
      gull.root.rotation.y = flying > 0 ? gull.way + (gull.state === 'returns' ? Math.PI : 0) : looks;
      const flap = flying > 0 ? Math.sin(time * 15 + gull.at) * 0.8 : 0;
      gull.flaps.forEach((mesh, i) => {
        const side = i ? 1 : -1;
        mesh.rotation.set(0, flying > 0 ? 0 : side * 1.25, side * flap);
        mesh.scale.x = flying > 0 ? 1.25 : 0.8;
      });
    }
  }
}

// ---- The crew, on the deck below ------------------------------------------------------

const CREW = 12;
const AT_FIRST = 2;
const BEAT = 8; // tiles of a round, at least

/** The straight ways along the lower deck with nothing on them: `{ x, z, dx, dz, long }`. */
export function beatsOf({ floorMap, wallSet, bounds }, onDeck) {
  const free = (x, z) => ![floorMap, wallSet, onDeck].some((tiles) => tiles.has(tileKey(x, z)));
  const beats = [];
  const along = (from, to, lines, tile, way) => {
    for (const line of lines) {
      let start = null;
      for (let i = from; i <= to + 1; i += 1) {
        const isFree = i <= to && free(...tile(i, line));
        if (isFree) start ??= i;
        else if (start !== null) {
          if (i - start >= BEAT) {
            const [x, z] = tile(start, line);
            beats.push({ x, z, ...way, long: i - start - 1 });
          }
          start = null;
        }
      }
    }
  };
  const range = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
  const [minX, maxX, minZ, maxZ] = [bounds.minX - 1, bounds.maxX + 1, bounds.minZ - 1, bounds.maxZ + 1].map(Math.round);
  along(minX, maxX, range(minZ, maxZ), (i, line) => [i, line], { dx: 1, dz: 0 });
  along(minZ, maxZ, range(minX, maxX), (i, line) => [line, i], { dx: 0, dz: 1 });
  return beats;
}

class Crew {
  constructor({ group, dungeon, rng, solid, glow, onDeck }) {
    const beats = beatsOf(dungeon, onDeck);
    this.crew = Array.from({ length: beats.length ? CREW : 0 }, () => ({ ...rng.pick(beats), at: rng.float(0, 60), pace: rng.float(0.7, 1.1) }));
    const dark = 0x1c2a3c;
    const figure = merged([
      box(dark, [0.36, 0.62, 0.24], [0, 0.98, 0]), box(0x141c28, [0.3, 0.66, 0.2], [0, 0.35, 0]), ball(0x6a5040, 0.14, [0, 1.44, 0]),
      rod(0xd8d8d0, 0.15, 0.07, [0, 1.56, 0]), box(dark, [0.1, 0.4, 0.12], [0.23, 0.95, 0.08], [-0.5, 0, 0]),
    ]);
    this.figures = new THREE.InstancedMesh(figure, solid, Math.max(1, this.crew.length));
    this.lanterns = new THREE.InstancedMesh(merged([ball(0xffd890, 0.09, [0.23, 0.68, 0.24])]), glow, Math.max(1, this.crew.length));
    for (const mesh of [this.figures, this.lanterns]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      group.add(mesh);
    }
    this.at = new THREE.Object3D();
  }

  sync({ tally }, dt, time) {
    const out = Math.min(this.crew.length, AT_FIRST + tally.won);
    for (let i = 0; i < out; i += 1) {
      const { x, z, dx, dz, long, at, pace } = this.crew[i];
      const round = (time * pace + at) % (long * 2);
      const [along, way] = round < long ? [round, 1] : [long * 2 - round, -1];
      this.at.position.set(x + 0.5 + dx * along, LOWER_DECK + 0.02 + Math.abs(Math.sin(time * pace * 5 + at)) * 0.05, z + 0.5 + dz * along);
      this.at.rotation.y = Math.atan2(dx * way, dz * way);
      this.at.updateMatrix();
      for (const mesh of [this.figures, this.lanterns]) mesh.setMatrixAt(i, this.at.matrix);
    }
    for (const mesh of [this.figures, this.lanterns]) {
      mesh.count = out;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

// ---- Crabs, and the wet -----------------------------------------------------------------

const CRABS = 16;
const FRIGHT = 1.5; // metres
const DRIPS = 24;
const FALLS_FROM = 4.2;

/** The tiles of the halls that the tide does not come into. */
function dryTiles({ floorMap, tidal = [] }) {
  const isLow = (x, z) => tidal.some((low) => Math.abs(x + 0.5 - low.x) < low.width / 2 && Math.abs(z + 0.5 - low.z) < low.depth / 2);
  return [...floorMap].filter(([, { type }]) => type === 'corridor').map(([key]) => key.split(',').map(Number)).filter(([x, z]) => !isLow(x, z));
}

class Crabs {
  constructor({ group, dungeon, rng, solid }) {
    const tiles = dryTiles(dungeon);
    this.crabs = Array.from({ length: tiles.length ? CRABS : 0 }, () => {
      const [x, z] = rng.pick(tiles);
      return { x: x + 0.5, z: z + 0.5, turn: rng.float(0, 6.28), at: rng.float(0, 40), size: rng.float(0.7, 1.15), hid: 0 };
    });
    const shell = 0xc8684a;
    const crab = merged([
      ball(shell, 0.1, [0, 0.07, 0], [1.25, 0.6, 0.95]), ...[-1, 1].flatMap((side) => [
        ball(shell, 0.045, [side * 0.11, 0.06, 0.1], [0.9, 0.7, 1.3]), ...[-0.05, 0.02].map((z) => box(shell, [0.1, 0.015, 0.02], [side * 0.15, 0.04, z], [0, 0, side * -0.4])), ball(0x1a1c1e, 0.014, [side * 0.035, 0.14, 0.07]),
      ]),
    ]);
    this.mesh = new THREE.InstancedMesh(crab, solid, Math.max(1, this.crabs.length));
    this.mesh.name = 'Crabs';
    this.mesh.count = this.crabs.length;
    this.mesh.frustumCulled = false;
    group.add(this.mesh);
    this.at = new THREE.Object3D();
  }

  /** Each goes a little way sideways and back, and lies flat while there is somebody by. */
  sync({ bodies }, dt, time) {
    for (let i = 0; i < this.crabs.length; i += 1) {
      const crab = this.crabs[i];
      let near = false;
      for (const { x, z } of bodies) near ||= Math.hypot(crab.x - x, crab.z - z) < FRIGHT;
      crab.hid = Math.max(0, Math.min(1, crab.hid + (near ? dt * 6 : -dt * 0.7)));
      crab.at += dt * (1 - crab.hid);
      const pace = Math.sin(crab.at * 0.6);
      const along = 0.3 * pace * Math.abs(pace);
      this.at.position.set(crab.x + Math.cos(crab.turn) * along, 0.01 + 0.012 * Math.abs(Math.sin(crab.at * 9)) * (1 - crab.hid), crab.z - Math.sin(crab.turn) * along);
      this.at.rotation.set(0, crab.turn, 0);
      this.at.scale.set(crab.size, crab.size * (1 - 0.6 * crab.hid), crab.size);
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

class Drips {
  constructor({ group, dungeon, rng, glow }) {
    const tiles = dryTiles(dungeon);
    this.drips = Array.from({ length: tiles.length ? DRIPS : 0 }, () => {
      const [x, z] = rng.pick(tiles);
      return { x: x + rng.float(0.2, 0.8), z: z + rng.float(0.2, 0.8), at: rng.float(0, 9), every: rng.float(2.4, 6) };
    });
    this.mesh = new THREE.InstancedMesh(merged([ball(0x8ac8bc, 0.03, [0, 0, 0])]), glow, Math.max(1, this.drips.length));
    this.mesh.name = 'Drips';
    this.mesh.count = this.drips.length;
    this.mesh.frustumCulled = false;
    group.add(this.mesh);
    this.at = new THREE.Object3D();
  }

  /** A drop falls, and for a moment lies flat where it fell. */
  sync(now, dt, time) {
    for (let i = 0; i < this.drips.length; i += 1) {
      const { x, z, at, every } = this.drips[i];
      const since = (time + at) % every;
      const y = FALLS_FROM - 6 * since * since;
      const lying = y > 0 ? 0 : Math.max(0, 1 - (since - Math.sqrt(FALLS_FROM / 6)) / 0.3);
      this.at.position.set(x, Math.max(0.02, y), z);
      if (y > 0) this.at.scale.set(0.5, 2.6, 0.5);
      else this.at.scale.set(4 * lying * (1.4 - lying), 0.12 * lying, 4 * lying * (1.4 - lying));
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---- Helpers, and socks -----------------------------------------------------------------

const HELPERS = 9;
const CURIOUS = 4.5; // metres
const SOCKS = 14;
const SOCK_PACE = 0.55; // times a second it draws itself up

class Helpers {
  constructor({ group, dungeon, rng, solid }) {
    // They have been told to keep out of the way of the count.
    const boards = dungeon.halls?.props.filter(({ type }) => type === 'spindle') ?? [];
    const tiles = dryTiles(dungeon).filter(([x, z]) => boards.every((board) => Math.hypot(board.x - x, board.z - z) > 4));
    this.helpers = Array.from({ length: tiles.length ? HELPERS : 0 }, () => {
      const [x, z] = rng.pick(tiles);
      return { x: x + 0.5, z: z + 0.5, back: 0, turn: rng.float(0, 6.28), at: rng.float(0, 9), high: rng.float(1.7, 2.3) };
    });
    const orange = 0xe0702a;
    const helper = merged([
      ball(0xe6e0d0, 0.15, [0, 0, 0]), paint(new THREE.TorusGeometry(0.155, 0.022, 6, 16), orange, [0, 0, 0], [Math.PI / 2, 0, 0]), ball(0x15171d, 0.085, [0, 0.02, 0.1], [1, 1, 0.7]), ball(0x8ae8ff, 0.04, [0, 0.03, 0.155]),
      ...[-1, 1].map((side) => box(orange, [0.05, 0.1, 0.1], [side * 0.17, 0, 0])), rod(0x7c7a74, 0.008, 0.16, [0.05, 0.2, -0.04]), ball(orange, 0.02, [0.05, 0.28, -0.04]),
    ]);
    this.mesh = new THREE.InstancedMesh(helper, solid, Math.max(1, this.helpers.length));
    this.mesh.name = 'Helpers';
    this.mesh.count = this.helpers.length;
    this.mesh.frustumCulled = false;
    group.add(this.mesh);
    this.at = new THREE.Object3D();
  }

  /** Each hangs over its place, and turns to whoever comes by, and draws back to get all of them in. */
  sync({ bodies }, dt, time) {
    for (let i = 0; i < this.helpers.length; i += 1) {
      const helper = this.helpers[i];
      let near = CURIOUS;
      let to = helper.turn + dt * 0.25;
      for (const { x, z } of bodies) {
        const far = Math.hypot(x - helper.x, z - helper.z);
        if (far >= near) continue;
        near = far;
        to = Math.atan2(x - helper.x, z - helper.z);
      }
      helper.turn += Math.atan2(Math.sin(to - helper.turn), Math.cos(to - helper.turn)) * Math.min(1, dt * 5);
      helper.back += ((near < CURIOUS ? 0.35 * (1 - near / CURIOUS) : 0) - helper.back) * Math.min(1, dt * 3);
      this.at.position.set(helper.x - Math.sin(helper.turn) * helper.back, helper.high + Math.sin(time * 0.9 + helper.at) * 0.08, helper.z - Math.cos(helper.turn) * helper.back);
      this.at.rotation.set(near < CURIOUS ? 0.35 : 0, helper.turn, Math.sin(time * 0.6 + helper.at) * 0.12, 'YXZ');
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

class Socks {
  constructor({ group, dungeon, rng, solid }) {
    const tiles = dryTiles(dungeon);
    const colors = [0xb84a4a, 0x4a78a8, 0xd8b03c, 0x6a9a62, 0xe0dccc, 0x8a5a96];
    this.socks = Array.from({ length: tiles.length ? SOCKS : 0 }, () => {
      const [x, z] = rng.pick(tiles);
      return { x: x + 0.5, z: z + 0.5, turn: rng.float(0, 6.28), at: rng.float(0, 60) };
    });
    const sock = merged([box(0xffffff, [0.1, 0.045, 0.2], [0, 0.025, -0.05]), ball(0xffffff, 0.055, [0, 0.03, 0.06], [1, 0.7, 1]), box(0xffffff, [0.09, 0.045, 0.12], [0.05, 0.025, 0.08], [0, 0.9, 0]), box(0x8a8a8a, [0.105, 0.05, 0.03], [0, 0.025, -0.14])]);
    this.mesh = new THREE.InstancedMesh(sock, solid, Math.max(1, this.socks.length));
    this.mesh.name = 'Socks';
    this.mesh.count = this.socks.length;
    this.mesh.frustumCulled = false;
    this.socks.forEach((_, i) => this.mesh.setColorAt(i, new THREE.Color(rng.pick(colors))));
    group.add(this.mesh);
    this.at = new THREE.Object3D();
  }

  /** It gets along as a caterpillar does, a hand's breadth out and the same back, unless it is seen. */
  sync({ bodies }, dt) {
    for (let i = 0; i < this.socks.length; i += 1) {
      const sock = this.socks[i];
      let seen = false;
      for (const { x, z } of bodies) seen ||= Math.hypot(sock.x - x, sock.z - z) < 2.2;
      if (!seen) sock.at += dt;
      const step = (sock.at * SOCK_PACE) % 1;
      const gone = Math.floor(sock.at * SOCK_PACE) + smooth(step);
      const along = 0.35 * Math.sin(gone * 0.45);
      const drawn = Math.sin(step * Math.PI);
      this.at.position.set(sock.x + Math.sin(sock.turn) * along, 0.008, sock.z + Math.cos(sock.turn) * along);
      this.at.rotation.set(0, sock.turn + (Math.cos(gone * 0.45) < 0 ? Math.PI : 0), 0);
      this.at.scale.set(1, 1 + drawn * 1.4, 1 - drawn * 0.35);
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---- All of it ------------------------------------------------------------------------

/** What lives on each look of floor. */
const LIFE = { office: [Robots, Papers], lido: [Gulls, Crew], undertow: [Crabs, Drips], orbit: [Helpers, Socks], holding: villageLife(takenTiles), booked: villageLife(takenTiles), glasshouse: [Drips, ...gardenLife], kitchen: kitchenLife };

export class FloorLife {
  /** `onDeck` is the tiles of a ship's lower deck that something stands on. */
  constructor({ scene, dungeon, onDeck = new Set() }) {
    this.group = new THREE.Group();
    this.group.name = 'FloorLife';
    scene.add(this.group);
    this.solid = solidMaterial();
    this.glow = glowMaterial();
    this.kinds = (LIFE[dungeon?.theme.look] ?? []).map((Kind, i) => new Kind({
      group: this.group, dungeon, rng: new RNG(deriveSeed(dungeon.seed, 'life', i)), solid: this.solid, glow: this.glow, onDeck,
    }));
  }

  /** `rooms`, `shortcuts` and `doors` are the rules' own, to be read, and `bodies` who is about. */
  sync({ rooms, shortcuts, doors, bodies }, time, dt) {
    const now = { rooms, shortcuts, doors, bodies, tally: tallyOf(rooms) };
    for (const kind of this.kinds) kind.sync(now, Math.min(dt, 0.1), time);
  }

  dispose() {
    this.group.removeFromParent();
    const geometries = new Set();
    this.group.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.isInstancedMesh) object.dispose();
    });
    for (const geometry of geometries) geometry.dispose();
    this.solid.dispose();
    this.glow.dispose();
  }
}
