// Floor 1, "Orientation": an abandoned office, drawn by hand. It gives the same
// structure the generator gives, with a plan for each room besides.
//
//   #  wall             d  desk        f  filing cabinet    *  a monster's post
//   .  room floor       t  table       k  copier            X  a crate
//   ,  corridor floor   c  partition   p  plant             B  a swinging blade
//                       w  water cooler                     S  a spike plate
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor.

import { RNG, deriveSeed, normalizeSeed } from '../core/rng.js';
import { buildWalls, computeBounds, tileKey } from './dungeon.js';
import { STATION_SIZE, WAKE_AHEAD } from './templates.js';
import { OFFICE_THEME } from './themes.js';

const ROWS = Object.freeze([
  '##################################################################',
  '#.T.$.L..1.wp####p...p...p...w####X..........p.#######p........p##',
  '#............####..cc.cc.cc...####..cc.cc.cc...#######..c....c..##',
  '#b...........####..dd.dd.dd...####..dd.dd.dd...#######..........##',
  '#.......dD...####....*....*...####....*....*...#######.....*....##',
  '#.......d....,,2,.............,,,,.............,,,,,3,......*...##',
  '#............,,,,......*......,,,,......*......,,,,,,,..........##',
  '#p...........####...*.........####...*.....*...##,,###.....*....##',
  '#...dd..dd...####..dd.dd.dd...####..dd.dd.dd...##,,###..c....c..##',
  '#p..........X####..cc.cc.cc..p####..cc.cc.cc..p##,,###..........##',
  '#################.............####w............##,,###p.......Xp##',
  '#################################################,,###############',
  '#################################################,,###############',
  '#################################################,,###############',
  '#########p..........p#####.kk..kk....w####p............w##########',
  '#########............#####............####..............##########',
  '#########............#####...*....*...####.dd........dd.##########',
  '#########...*tttt*...#####............####.dd........dd.##########',
  '#########....tttt....,,,,,............,,,,....*....*....##########',
  '#########....tttt....,,,,,............,,,,......*.......##########',
  '#########...*....*...#,,##.....B......#,H#....*....*....##########',
  '#########............#,,##..*......*..####.dd........dd.##########',
  '#########............#,,##ff..........####.dd..*..*..dd.##########',
  '#########X..........w#,,##X....kk...p.####..............##########',
  '######################,,##################w............p##########',
  '######################,,##########################################',
  '######################,,##########################################',
  '##.b.T.$.L.V.#########,,###########p....ttt....p####p..........p##',
  '##...........#########,,###########.............####..dd....dd..##',
  '##...........#########,,###########.d.......d...####............##',
  '##..tt.......#########,,###########.d..*....d...####....*...*...##',
  '##...........,,4,,,,,,,,,,,,,,,,,5,.............,,,,............##',
  '##...........,,,,,,,,,,,,,,,,,,,,,,......S......,,,,............##',
  '##..tt...tt..#########,,###########.......*.....####..*.....*...##',
  '##...........#########,,###########...*.....*...####............##',
  '##...........#########,,###########.d...S...d...####.dd......dd.##',
  '##w.........p####p..........p######.d.......d..X####............##',
  '#################............######w...........p####p..........w##',
  '#################.ff......ff.############################,,#######',
  '#################............############################,,,M#####',
  '#################.ff.*..*.ff.##p....p...p....p###########,,#######',
  '#################............##...............#####p............p#',
  '#################.ff.*..*.ff.##..E............#####..............#',
  '#################............##...............#####..............#',
  '#################.ff......ff.##...d...*.......#####..c........c..#',
  '#################..........X.##...d..*........,,,,,..c........c..#',
  '###############################...d..*........,,,,,......*..*....#',
  '###############################...d...*.......#####..............#',
  '###############################...............#####.......*......#',
  '###############################...............#####..c........c..#',
  '###############################.X.............#####..............#',
  '###############################p....p...p....w#####p............p#',
  '##################################################################',
  '##################################################################',

]);

/** Each room: where it is in ROWS, who is in it, and what its crate holds. A room's id is its place here. */
const ROOMS = Object.freeze([
  {
    name: 'Entrance Lobby', x: 1, z: 1, width: 12, depth: 9, role: 'start',
    loot: { gold: 10, items: { healing_potion: 1, throwing_knife: 1, bottled_puddle: 1 } },
  },
  { name: 'Cubicle Farm, Row A', x: 17, z: 1, width: 13, depth: 10, monsters: ['intern', 'intern', 'intern'] },
  {
    name: 'Cubicle Farm, Row B', x: 34, z: 1, width: 13, depth: 10, monsters: ['intern', 'intern', 'intern', 'poster'],
    loot: { gold: 25, items: { focus_tonic: 1, gumption_elixir: 1, hate_mail: 1, explosive_rune: 1 } },
  },
  {
    name: 'Suggestions', x: 54, z: 1, width: 10, depth: 10, rank: 1, monsters: ['suggestion_box'],
    loot: { gold: 15, items: { healing_potion: 1, warding_chalk: 1 } },
  },
  {
    name: 'Open Plan', x: 42, z: 14, width: 14, depth: 11,
    monsters: ['reply_all', 'reply_all', 'intern', 'intern', 'poster'],
  },
  {
    name: 'Copy Room', x: 26, z: 14, width: 12, depth: 10, monsters: ['shredder', 'chair'],
    loot: { gold: 15, items: { toner_cartridge: 1 } },
  },
  {
    name: 'Conference Room B', x: 9, z: 14, width: 12, depth: 10, rank: 1,
    monsters: ['icebreaker', 'fun_coordinator', 'icebreaker'],
    loot: { gold: 20, items: { focus_tonic: 1, gumption_elixir: 1 } },
  },
  { name: 'Break Room', x: 2, z: 27, width: 11, depth: 10, role: 'safe' },
  {
    name: 'Records, Sub-Level', x: 17, z: 36, width: 12, depth: 10, rank: 2, dark: true,
    monsters: ['discrepancy', 'auditor', 'discrepancy'],
    loot: { gold: 35, items: { panacea: 1, decoy_hologram: 1, fruit_basket: 1 } },
  },
  {
    name: 'Executive Wing, South', x: 35, z: 27, width: 13, depth: 11, monsters: ['shredder', 'chair', 'toner_wraith'],
    loot: { gold: 40, items: { smoke_pellet: 1, panacea: 1, explosive_rune: 1 } },
  },
  {
    name: 'Executive Wing, North', x: 52, z: 27, width: 12, depth: 11,
    monsters: ['toner_wraith', 'reply_all', 'reply_all'],
  },
  {
    name: 'The Performance Review', x: 51, z: 41, width: 14, depth: 11, role: 'key',
    monsters: ['performance_review'],
  },
  {
    name: 'The Corner Office', x: 31, z: 40, width: 15, depth: 12, role: 'exit',
    monsters: ['executive_assistant', 'regional_manager', 'executive_assistant'],
    loot: { gold: 60, items: {} },
  },
]);

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  E: { kind: 'stairs' },
  1: {
    kind: 'sign', id: 'sign_lobby', name: 'Notice',
    lines: [
      'ORIENTATION. Attendance is mandatory and has already been taken.',
      'Bank, shop and locker are on the wall behind you. Use them. Clause enjoys it when you do not.',
    ],
  },
  2: {
    kind: 'sign', id: 'sign_farm', name: 'Notice',
    lines: ['CUBICLE FARM. Interns are provided for your convenience. Do not feed them hope.'],
  },
  3: {
    kind: 'sign', id: 'sign_rated', name: 'Notice',
    lines: [
      'RATED DOORS. Entry is optional. The Show has rated what is behind each one and accepts no liability.',
      'The pay matches the rating. So does the damage. The door shuts behind you either way.',
    ],
  },
  4: {
    kind: 'sign', id: 'sign_break', name: 'Notice',
    lines: ['BREAK ROOM, WEST. Breaks are a privilege and are being recorded.'],
  },
  5: {
    kind: 'sign', id: 'sign_exec', name: 'Notice',
    lines: ['EXECUTIVE WING, EAST. Your review is scheduled. You were not consulted.'],
  },
  D: {
    kind: 'person', id: 'dot', name: 'Dot from Onboarding', facing: Math.PI,
    lines: [
      'I have been processing arrivals since before this building had floors. Do try to look surprised.',
      'Gold you carry is forfeited when you die. Gold in the bank is not. The window is behind you.',
      'Nothing out there moves until you walk through a door. After that, everything does.',
    ],
  },
  H: {
    kind: 'person', id: 'desmond', name: 'Desmond, in Hiding', facing: Math.PI,
    lines: [
      'I was promised college credit. I have since been promised a lot of things. None of them were credit.',
      'The posters cannot stand fire. Or scissors. Do not tell them I said so.',
      'The paper trimmer in the copy room has not stopped since the layoffs. Mind where it swings.',
    ],
  },
  V: {
    kind: 'person', id: 'vending', name: 'The Vending Machine', facing: 0,
    lines: [
      'I am out of everything, and I would like it noted that I am proud of that.',
      "The shop counter along the wall is open. Its approvals came through. Mine are still in somebody's tray.",
    ],
  },
  M: {
    kind: 'person', id: 'temp', name: 'A Temp', facing: -Math.PI / 2,
    lines: [
      'The Review hates heat. Fire, I mean. I have a lighter, but I am not authorized to offer it.',
      'The Manager does not take criticism well. Emotional damage works. Bring plenty.',
      'Bank your gold first. I am told the Manager has a non-refundable approach to the contents of your pockets.',
    ],
  },
});

const FURNITURE = Object.freeze({
  d: 'desk', t: 'table', c: 'partition', p: 'plant', w: 'cooler', f: 'cabinet', k: 'copier',
});
const HAZARDS = Object.freeze({ B: 'blade', S: 'spikes' });
const SIDES = Object.freeze({
  west: { x: -1, z: 0 }, east: { x: 1, z: 0 }, north: { x: 0, z: -1 }, south: { x: 0, z: 1 },
});

const markAt = (x, z) => ROWS[z]?.[x] ?? '#';

function buildRooms() {
  return ROOMS.map(({ loot, role = 'combat', monsters = [], rank = null, dark = false, ...room }, id) => ({
    ...room,
    id,
    role,
    kind: role === 'start' || role === 'safe' ? 'safe' : 'sealed',
    template: 'office',
    rank,
    dark,
    monsters: [...monsters],
    cx: room.x + room.width / 2,
    cz: room.z + room.depth / 2,
    connections: [],
    corridorIds: [],
  }));
}

/** Every tile of floor: a room's inside its rectangle, a corridor's everywhere else that is no wall. */
function buildFloorMap(rooms) {
  const floorMap = new Map();
  ROWS.forEach((row, z) => [...row].forEach((mark, x) => {
    if (mark === '#') return;
    const room = rooms.find((r) => x >= r.x && x < r.x + r.width && z >= r.z && z < r.z + r.depth);
    floorMap.set(tileKey(x, z), room ? { type: 'room', id: room.id } : { type: 'corridor', id: null });
  }));
  return floorMap;
}

/** Cut the corridor tiles into rectangles, each as wide and then as deep as it goes. */
function buildCorridors(floorMap) {
  const free = (x, z) => floorMap.get(tileKey(x, z))?.id === null;
  const corridors = [];
  for (let z = 0; z < ROWS.length; z += 1) {
    for (let x = 0; x < ROWS[z].length; x += 1) {
      if (!free(x, z)) continue;
      const id = corridors.length;
      let width = 1;
      while (free(x + width, z)) width += 1;
      let depth = 1;
      const rowFree = (tz) => Array.from({ length: width }, (_, i) => x + i).every((tx) => free(tx, tz));
      while (rowFree(z + depth)) depth += 1;
      for (let tz = z; tz < z + depth; tz += 1) {
        for (let tx = x; tx < x + width; tx += 1) floorMap.set(tileKey(tx, tz), { type: 'corridor', id });
      }
      corridors.push({ id, x, z, width, depth, orientation: width >= depth ? 'horizontal' : 'vertical', rooms: [] });
    }
  }
  return corridors;
}

/** A door wherever a corridor meets a room; `side` is the way from the corridor to the room. */
function buildDoors(rooms, corridors, floorMap) {
  const doors = [];
  for (const corridor of corridors) {
    for (const [side, step] of Object.entries(SIDES)) {
      const vertical = step.x !== 0;
      const length = vertical ? corridor.depth : corridor.width;
      const edge = Array.from({ length }, (_, i) => (vertical
        ? { x: step.x < 0 ? corridor.x : corridor.x + corridor.width - 1, z: corridor.z + i }
        : { x: corridor.x + i, z: step.z < 0 ? corridor.z : corridor.z + corridor.depth - 1 }));
      const open = edge.filter(({ x, z }) => floorMap.get(tileKey(x + step.x, z + step.z))?.type === 'room');
      if (open.length === 0) continue;
      const { x, z } = open[0];
      const roomId = floorMap.get(tileKey(x + step.x, z + step.z)).id;
      doors.push({
        id: doors.length,
        corridorId: corridor.id,
        roomId,
        side,
        x: vertical ? x + (step.x > 0 ? 1 : 0) : x + open.length / 2,
        z: vertical ? z + open.length / 2 : z + (step.z > 0 ? 1 : 0),
        orientation: vertical ? 'vertical' : 'horizontal',
        width: open.length,
      });
      rooms[roomId].corridorIds.push(corridor.id);
    }
  }
  return doors;
}

/** Tell each corridor which rooms its whole branching length leads to, and each room which others it does. */
function joinRooms(rooms, corridors, doors, floorMap) {
  const touching = (corridor) => {
    const ids = new Set();
    for (let z = corridor.z - 1; z <= corridor.z + corridor.depth; z += 1) {
      for (let x = corridor.x - 1; x <= corridor.x + corridor.width; x += 1) {
        const across = x < corridor.x || x >= corridor.x + corridor.width;
        const along = z < corridor.z || z >= corridor.z + corridor.depth;
        const tile = across && along ? null : floorMap.get(tileKey(x, z)); // Not round a corner.
        if (tile?.type === 'corridor') ids.add(tile.id);
      }
    }
    return ids;
  };
  const done = new Set();
  for (const { id: first } of corridors) {
    if (done.has(first)) continue;
    const joined = new Set([first]);
    for (const id of joined) for (const next of touching(corridors[id])) joined.add(next);
    const roomIds = [...new Set(doors.filter(({ corridorId }) => joined.has(corridorId)).map(({ roomId }) => roomId))]
      .sort((a, b) => a - b);
    for (const id of joined) {
      done.add(id);
      corridors[id].rooms = [...roomIds];
    }
    for (const id of roomIds) {
      const others = roomIds.filter((other) => other !== id && !rooms[id].connections.includes(other));
      rooms[id].connections.push(...others);
    }
  }
}

/** Where a station stands on its tile: with its back to the first wall found, facing away from it. */
function placeStation(station, x, z) {
  const back = STATION_SIZE.depth / 2;
  const [side] = Object.entries({ north: SIDES.north, west: SIDES.west, east: SIDES.east, south: SIDES.south })
    .find(([, step]) => markAt(x + step.x, z + step.z) === '#');
  const spot = {
    north: { x: x + 0.5, z: z + back, facing: 0 },
    west: { x: x + back, z: z + 0.5, facing: Math.PI / 2 },
    east: { x: x + 1 - back, z: z + 0.5, facing: -Math.PI / 2 },
    south: { x: x + 0.5, z: z + 1 - back, facing: Math.PI },
  }[side];
  if (station !== 'cot') return { kind: station, ...spot };
  const wake = { x: spot.x + Math.sin(spot.facing) * WAKE_AHEAD, z: spot.z + Math.cos(spot.facing) * WAKE_AHEAD };
  return { kind: station, ...spot, wake };
}

/** Which way a partition runs: along the row of them it is in, or the column. */
function partitionRuns(x, z) {
  const same = (dx, dz) => markAt(x + dx, z + dz) === 'c';
  return !same(-1, 0) && !same(1, 0) && (same(0, -1) || same(0, 1)) ? 'z' : 'x';
}

function planRoom(room, doors, seed) {
  const plan = {
    roomId: room.id,
    template: room.template,
    torchSpots: [],
    coldAccent: null,
    props: [],
    spawnSlots: [],
    chestSlots: [],
    trapSlots: [],
    stairsSlot: null,
    keySlot: null,
    stations: [],
    doorPoints: doors.filter(({ roomId }) => roomId === room.id).map(({ x, z }) => ({ x, z })),
  };
  for (let z = room.z; z < room.z + room.depth; z += 1) {
    for (let x = room.x; x < room.x + room.width; x += 1) {
      const mark = markAt(x, z);
      const at = { x: x + 0.5, z: z + 0.5 };
      if (FURNITURE[mark]) {
        const prop = { type: FURNITURE[mark], ...at };
        if (mark === 'c') prop.runs = partitionRuns(x, z);
        plan.props.push(prop);
      } else if (mark === '*') plan.spawnSlots.push(at);
      else if (mark === 'X') plan.chestSlots.push({ ...at, rotation: 0, loot: structuredClone(ROOMS[room.id].loot) });
      else if (HAZARDS[mark]) plan.trapSlots.push({ ...at, type: HAZARDS[mark], rotation: 0, damageType: 'sharp' });
      else if (OBJECTS[mark]?.kind === 'station') plan.stations.push(placeStation(OBJECTS[mark].station, x, z));
      else if (OBJECTS[mark]?.kind === 'stairs') plan.stairsSlot = at;
    }
  }
  // The seed says which posts are taken: the first ones, one for each monster.
  plan.spawnSlots = new RNG(deriveSeed(seed, 'posts', room.id)).shuffle(plan.spawnSlots);
  return plan;
}

/** The people and the signs, in rooms and corridors alike. A sign hangs on the wall north of its tile. */
function placeSpeakers(floorMap) {
  return ROWS.flatMap((row, z) => [...row].flatMap((mark, x) => {
    const object = OBJECTS[mark];
    if (object?.kind !== 'person' && object?.kind !== 'sign') return [];
    const tile = floorMap.get(tileKey(x, z));
    return [{
      facing: 0,
      ...object,
      lines: [...object.lines],
      roomId: tile.type === 'room' ? tile.id : null,
      x: x + 0.5,
      z: object.kind === 'sign' ? z + 0.1 : z + 0.5,
    }];
  }));
}

/** The whole floor. The seed only says which posts the monsters start at. */
export function buildOffice({ seed }) {
  const baseSeed = normalizeSeed(seed);
  const rooms = buildRooms();
  const floorMap = buildFloorMap(rooms);
  const corridors = buildCorridors(floorMap);
  const doors = buildDoors(rooms, corridors, floorMap);
  joinRooms(rooms, corridors, doors, floorMap);
  const { wallSet, walls } = buildWalls(floorMap);
  const idOf = (role) => rooms.find((room) => room.role === role).id;
  return {
    seed: baseSeed,
    depth: 1,
    drawn: true,
    theme: OFFICE_THEME,
    attempts: 1,
    rooms,
    corridors,
    doors,
    walls,
    bounds: computeBounds(rooms, corridors),
    floorMap,
    wallSet,
    plans: new Map(rooms.map((room) => [room.id, planRoom(room, doors, baseSeed)])),
    speakers: placeSpeakers(floorMap),
    startRoomId: idOf('start'),
    safeRoomId: idOf('safe'),
    keyRoomId: idOf('key'),
    exitRoomId: idOf('exit'),
  };
}
