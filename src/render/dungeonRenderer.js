import * as THREE from 'three';
import { RNG, deriveSeed } from '../core/rng.js';
import { tileKey } from '../world/dungeon.js';
import { summarizePlan } from '../world/templates.js';
import { buildCountryside } from './countryside.js';
import { WallCutaway } from './cutaway.js';
import { lookOf, styleOf } from './floorLooks.js';
import { housePieces } from './house.js';
import { FURNITURE, TURNING, furnish } from './furniture.js';
import { StaticMeshBuilder } from './geometry.js';
import { buildCovers } from './kitchenCovers.js';
import { edgePieces } from './openEdges.js';
import { LightPools, poolMaterial } from './lightPools.js';
import { glowMaterial, merged, solidMaterial } from './paint.js';
import { glassMesh, paneFrames, paneTiles } from './panes.js';
import { byPlot } from './plots.js';
import { RoomLight } from './roomLight.js';
import { LOWER_DECK, shipOutside } from './shipOutside.js';
import { tracesOf } from './traces.js';
import {
  addBanner,
  addBarrel,
  addBones,
  addBrazier,
  addCellBars,
  addCobweb,
  addCrate,
  addPillar,
  addPuddle,
  addRubble,
} from './props.js';

/** The painted light of a lamp in the open: there are more of them than there are real lights to lend. */
const OUTDOORS = Object.freeze({ y: 2.1, pool: 6.4 });

function shrinkRange(min, max, shrink) {
  if (max - min > shrink * 2 + 0.5) return [min + shrink, max - shrink];
  return [(min + max) / 2, (min + max) / 2];
}

/** A wall is made of what the room beside it is, or else of what corridors are. */
function wallStyle(wall, floorMap, styles, corridorStyle) {
  let found = null;
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const tile = floorMap.get(tileKey(wall.x + dx, wall.z + dz));
      if (tile?.type !== 'room') continue;
      if (dx === 0 || dz === 0) return styles[tile.id];
      found = styles[tile.id];
    }
  }
  return found ?? corridorStyle;
}

/** Towers whose tops are all below the floor, on blocks `BLOCK` metres apart. */
function addTowers(builder, { wall, roof }, y, { minX, maxX, minZ, maxZ }, margin) {
  const BLOCK = 7;
  const rng = new RNG('towers');
  for (let z = minZ - margin; z < maxZ + margin; z += BLOCK) {
    for (let x = minX - margin; x < maxX + margin; x += BLOCK) {
      const [width, depth, height] = [rng.float(3.6, 5.6), rng.float(3.6, 5.6), rng.float(3, -y - 2.5)];
      const at = [x + rng.float(-0.6, 0.6), y + height / 2, z + rng.float(-0.6, 0.6)];
      builder.addBox(wall, [width, height, depth], at, { uvScale: [1, Math.round(height) / 4], castShadow: false });
      builder.addBox(roof, [width + 0.2, 0.2, depth + 0.2], [at[0], y + height + 0.1, at[2]], { castShadow: false });
    }
  }
}

/** The night outside, as far as the camera can see past the last room. */
function addSurroundings(builder, { material, y, towers, across = 6 }, bounds) {
  const { minX, maxX, minZ, maxZ } = bounds;
  const margin = 24 - y; // the lower it is, the more of it is in view
  if (towers) addTowers(builder, towers, y, bounds, margin);
  const width = maxX - minX + margin * 2;
  const depth = maxZ - minZ + margin * 2;
  builder.addPlane(material, width, depth, [(minX + maxX) / 2, y, (minZ + maxZ) / 2], {
    rotation: [-Math.PI / 2, 0, 0], uvScale: [width / across, depth / across], castShadow: false, receiveShadow: true,
  });
}

/**
 * The light of a lamp, painted: real ones cost every surface on the screen, and a floor may have dozens.
 * `pool` is how wide it is on the ground, and `y` how high its glow in the air is, if it has one. `own` is
 * the paint of the floor's lamps, for one that has none of its own.
 */
function addHalo(builder, { x, z, halo }, own = 'lampGlow') {
  const { y = null, pool = 5.4, glow = own, ground = 0 } = halo;
  const painted = { kind: 'basic', castShadow: false, receiveShadow: false, renderOrder: 1 };
  builder.addPlane(glow, pool, pool, [x, ground + 0.014, z], { ...painted, rotation: [-Math.PI / 2, 0, 0] });
  if (y === null) return;
  const facing = new THREE.PlaneGeometry(2.6, 2.6).lookAt(new THREE.Vector3(12, 16, 12)); // the camera
  builder.add(glow, facing, { ...painted, position: [x + 0.3, y + 0.4, z + 0.3] });
}

/** The deck below the rooms and the side of the ship under it, down to the sea. */
function addShip(builder, { size, halos }, { deck, side, y }) {
  const { minX, maxX, minZ, maxZ } = size;
  const [width, depth, tall] = [maxX - minX, maxZ - minZ, LOWER_DECK - y];
  const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  builder.addPlane(deck, width, depth, [x, LOWER_DECK, z], { rotation: [-Math.PI / 2, 0, 0], uvScale: [width / 4, depth / 4], castShadow: false });
  builder.addPlane(side, width, tall, [x, y + tall / 2, maxZ], { uvScale: [width / 4, 1], castShadow: false });
  builder.addPlane(side, depth, tall, [maxX, y + tall / 2, z], { rotation: [0, Math.PI / 2, 0], uvScale: [depth / 4, 1], castShadow: false });
  for (const at of halos) addHalo(builder, { ...at, halo: { ground: LOWER_DECK + 0.5, pool: 6 } });
}

/** The floor of a room as far as its walls and no further, row by row of tiles, with its picture lying where it would on the whole. */
function addFittedFloor(builder, material, room, floorMap) {
  const isIts = (x, z) => { const tile = floorMap.get(tileKey(x, z)); return tile?.type === 'room' && tile.id === room.id; };
  for (let z = room.z; z < room.z + room.depth; z += 1) {
    for (let x = room.x; x < room.x + room.width; x += 1) {
      if (!isIts(x, z) || isIts(x - 1, z)) continue;
      let width = 1;
      while (isIts(x + width, z)) width += 1;
      const strip = new THREE.PlaneGeometry(width, 1);
      const uv = strip.getAttribute('uv');
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (x + uv.getX(i) * width) / 4, (uv.getY(i) - z) / 4);
      builder.add(material, strip, { position: [x + width / 2, 0, z + 0.5], rotation: [-Math.PI / 2, 0, 0], castShadow: false, receiveShadow: true });
    }
  }
}

function addWallGeometry(builder, wall, palette) {
  // Every wall has a low, always-visible base. The tall extension on far walls
  // belongs to the cut-away controller.
  const cx = wall.x + 0.5;
  const cz = wall.z + 0.5;

  builder.addBox(palette.wall, [1, 0.8, 1], [cx, 0.4, cz], {
    uvScale: [0.5, 0.4],
    castShadow: true,
    receiveShadow: true,
  });
  builder.addBox(palette.cap, [1.05, 0.1, 1.05], [cx, 0.85, cz], {
    castShadow: false,
    receiveShadow: true,
  });
}

/**
 * Build the visible floor, walls, props and brazier lights for a generated
 * dungeon from its floor layout. What belongs to rooms alone is in a group of
 * its own, not drawn until `setRoomLook` says that one of them is to be.
 */
export function buildDungeonWorld({ dungeon, layout, materials }) {
  const halls = dungeon.halls?.props ?? [];
  const parts = new Map(); // 'room ids' -> { rooms, builder }; no ids for what is always drawn
  const builderFor = (rooms) => {
    const key = rooms.join();
    if (!parts.has(key)) parts.set(key, { rooms, builder: new StaticMeshBuilder(materials) });
    return parts.get(key).builder;
  };
  const lightsByRoom = new Map();
  const { plans, walls, tallWalls, bounds } = layout;
  const palette = lookOf(dungeon.theme);
  const styles = dungeon.rooms.map((room) => styleOf(palette, room));
  const drop = palette.drop ?? 1.3; // how far down the side of the floor goes
  /** The two sides the camera can see of what is below a piece of floor. */
  const addSkirt = (builder, width, depth, x, z) => {
    const side = (wide, from, at, turn) => {
      const plane = new THREE.PlaneGeometry(wide, drop);
      const uv = plane.getAttribute('uv');
      // By where it is, so that the picture runs on from one piece to the next.
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (from + uv.getX(i) * wide) / 4, (uv.getY(i) * drop) / 4);
      builder.add(palette.skirt, plane, { position: at, rotation: [0, turn, 0], castShadow: false });
    };
    const y = -0.5 - drop / 2;
    side(width, x - width / 2, [x, y, z + depth / 2], 0);
    side(depth, -(z + depth / 2), [x + width / 2, y, z], Math.PI / 2);
  };
  const corridorStyle = styleOf(palette);
  const styleOfWall = (wall) => {
    if (wall.roomId !== null && dungeon.world) return styles[wall.roomId];
    const style = wallStyle(wall, dungeon.floorMap, styles, corridorStyle);
    if (!style.openSides) return style;
    const isOpen = dungeon.rooms.some(({ x, z, width, depth }) => (style.openSides.includes('south') && wall.z === z + depth && wall.x >= x)
      || (style.openSides.includes('east') && wall.x === x + width && wall.z >= z));
    return isOpen ? style : { ...style, edge: 'wall' };
  };

  // A world has land of its own, and only what is indoors has a floor and walls.
  const { world = null } = dungeon;
  const country = world ? buildCountryside({ dungeon, materials }) : null;
  const drawnWalls = world ? walls.filter(({ roomId }) => roomId !== null) : walls;

  // Floor slabs for every room and corridor.
  for (const room of world ? dungeon.rooms.filter(({ indoors }) => indoors) : dungeon.rooms) {
    if (palette.fitted) {
      addFittedFloor(builderFor([room.id]), styles[room.id].floor, room, dungeon.floorMap);
      continue;
    }
    builderFor([room.id]).addBox(styles[room.id].floor, [room.width, 0.5, room.depth], [room.cx, -0.25, room.cz], {
      uvScale: [room.width / 4, room.depth / 4],
      castShadow: false,
      receiveShadow: true,
    });
    const { rug } = styles[room.id];
    if (rug) {
      const [width, depth] = [room.width - rug.by * 2, room.depth - rug.by * 2];
      builderFor([room.id]).addPlane(rug.material, width, depth, [room.cx, 0.008, room.cz], {
        rotation: [-Math.PI / 2, 0, 0], uvScale: [width / 4, depth / 4], castShadow: false, receiveShadow: true,
      });
    }
  }
  for (const corridor of world ? [] : dungeon.corridors) {
    builderFor([]).addBox(palette.corridor, [corridor.width, 0.5, corridor.depth], [
      corridor.x + corridor.width / 2,
      -0.25,
      corridor.z + corridor.depth / 2,
    ], {
      uvScale: [corridor.width / 4, corridor.depth / 4],
      castShadow: false,
      receiveShadow: true,
    });
    if (palette.skirt) {
      const { x, z, width, depth } = corridor;
      addSkirt(builderFor([]), width, depth, x + width / 2, z + depth / 2);
    }
  }

  const open = []; // the walls that are a rail or a fence instead
  for (const wall of drawnWalls) {
    const style = styleOfWall(wall);
    if (style.edge === 'wall') addWallGeometry(builderFor(wall.rooms), wall, style);
    else {
      open.push({ ...wall, edge: style.edge });
      builderFor(wall.rooms).addBox(style.floor, [1, 0.5, 1], [wall.x + 0.5, -0.25, wall.z + 0.5], {
        uvScale: [0.25, 0.25], castShadow: false, receiveShadow: true,
      });
    }
    const showsSide = [[1, 0], [0, 1]].some(([dx, dz]) => !dungeon.wallSet.has(tileKey(wall.x + dx, wall.z + dz)));
    if (palette.skirt && showsSide) addSkirt(builderFor(wall.rooms), 1, 1, wall.x + 0.5, wall.z + 0.5);
  }
  if (palette.around && !world) addSurroundings(builderFor([]), palette.around, bounds);
  const ship = palette.around?.ship ? shipOutside(dungeon, bounds) : null;
  if (ship) addShip(builderFor([]), ship, { ...palette.around.ship, y: palette.around.y });

  // Per-room template plans become props and lights.
  for (const room of dungeon.rooms) {
    const builder = builderFor([room.id]);
    const plan = plans.get(room.id);
    const rng = new RNG(deriveSeed(dungeon.seed, 'room-props', dungeon.depth, room.id));
    const flameSlots = [];
    const coldAccents = [];
    const lamps = [];

    for (let i = 0; i < plan.torchSpots.length; i += 1) {
      const spot = plan.torchSpots[i];
      const brazier = addBrazier(builder, spot.x, spot.z, {
        height: 0.95,
        rotation: 0.4 + room.id * 0.7 + i * 1.3,
      });
      flameSlots.push({ ...brazier.flame, scale: brazier.flame.scale * (spot.scale ?? 1) });
    }

    if (plan.coldAccent) {
      const accent = plan.coldAccent;
      builder.addCircle('rune', 0.62, 24, [accent.x, 0.022, accent.z], {
        kind: 'basic',
        rotation: [-Math.PI / 2, 0, 0],
        castShadow: false,
        receiveShadow: false,
        renderOrder: 2,
      });
      coldAccents.push({ ...accent });
    }

    for (const prop of plan.props) {
      switch (prop.type) {
        case 'pillar':
          addPillar(builder, prop.x, prop.z, {
            height: prop.height ?? 2.6,
            size: prop.size ?? 0.8,
            material: palette.wall,
            capMaterial: palette.cap,
          });
          break;
        case 'crate':
          addCrate(builder, prop.x, prop.z, {
            size: prop.size ?? 1,
            rotation: prop.rotation ?? 0,
          });
          break;
        case 'barrel':
          addBarrel(builder, prop.x, prop.z, {
            scale: prop.size ?? 1,
            rotation: prop.rotation ?? 0,
          });
          break;
        case 'cell':
          addCellBars(builder, prop.x, prop.z, {
            width: prop.width,
            height: prop.height,
            rotationY: prop.rotationY ?? 0,
            material: palette.wall,
          });
          break;
        case 'banner':
          addBanner(builder, prop.x, prop.y, prop.z, {
            width: prop.width,
            height: prop.height,
            rotationY: prop.rotationY ?? 0,
          });
          break;
        case 'cobweb':
          addCobweb(builder, prop.x, prop.y, prop.z, {
            size: prop.size,
            rotationY: prop.rotationY ?? 0,
          });
          break;
        case 'puddle':
          addPuddle(builder, prop.x, prop.z, {
            radius: prop.radius,
            scaleX: prop.scaleX,
            scaleZ: prop.scaleZ,
            rotation: prop.rotation ?? 0,
          });
          break;
        case 'bones':
          addBones(builder, prop.x, prop.z, {
            rng,
            rotationY: prop.rotationY ?? 0,
          });
          break;
        case 'rubble':
          addRubble(builder, prop.x, prop.z, {
            rng,
            count: prop.count ?? 7,
            radius: prop.radius ?? 0.6,
            materials: palette.rubble,
          });
          break;
        default:
          break;
      }
    }

    for (const prop of plan.props) {
      if (prop.light) lamps.push({ x: prop.x, z: prop.z, ...prop.light });
      if (prop.halo) addHalo(builder, prop, palette.glow);
      else if (world && !room.indoors && prop.light) addHalo(builder, { ...prop, halo: OUTDOORS });
    }
    lightsByRoom.set(room.id, { flameSlots, coldAccents, lamps });
  }

  if (country) {
    for (const prop of dungeon.props) if (prop.light) addHalo(builderFor([]), { ...prop, halo: OUTDOORS });
    lightsByRoom.set('country', { flameSlots: [], coldAccents: [], lamps: country.lamps });
  }
  for (const prop of halls) if (prop.halo) addHalo(builderFor([]), prop, palette.glow);

  const drifting = palette.around?.drifts ? materials.get(palette.around.material).map : null;
  const sway = 0.12 / (palette.around?.across ?? 6); // of a picture, which is as far on any floor
  const root = new THREE.Group();
  root.name = 'DungeonWorld';
  const meshes = [];
  let propCount = 0;
  const seenRooms = new Set();
  const roomParts = []; // { rooms, group }
  const furniture = []; // { rooms, casting }, of the rooms and of the halls: the meshes that cast a shadow. In a `shut` look, its walls too
  const roomLight = new RoomLight();
  const casts = ({ castShadow }) => castShadow;
  for (const { rooms, builder } of parts.values()) {
    const built = builder.build(root, `DungeonStatic:${rooms.join()}`);
    meshes.push(...built.meshes);
    propCount += builder.addedCount;
    if (palette.shut) furniture.push({ rooms, casting: built.meshes.filter(casts) });
    if (rooms.length === 0) continue;
    if (rooms.length === 1) roomLight.take(rooms[0], built.meshes);
    built.group.visible = false;
    roomParts.push({ rooms, group: built.group });
  }
  // Painted furniture, one or two meshes for each room, and one or two for the corridors.
  const paints = { solid: solidMaterial(), glow: glowMaterial() };
  const turning = []; // { mesh, speed }
  const addPainted = (group, shapes, [x, z] = [0, 0]) => {
    for (const [paintName, geometry] of Object.entries(shapes)) {
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry.toNonIndexed(), paints[paintName]);
      geometry.dispose();
      mesh.position.set(x, 0, z);
      mesh.castShadow = paintName === 'solid';
      mesh.receiveShadow = mesh.castShadow;
      group.add(mesh);
      meshes.push(mesh);
    }
    return group.children;
  };
  if (ship) {
    const group = new THREE.Group();
    group.name = 'LowerDeck';
    addPainted(group, { solid: merged(ship.solid), glow: merged(ship.glow) });
    root.add(group);
  }
  if (palette.around?.house) {
    const group = new THREE.Group();
    group.name = 'House';
    const { solid, glow } = housePieces(bounds);
    addPainted(group, { solid: merged(solid), glow: merged(glow) });
    for (const mesh of group.children) mesh.castShadow = false;
    root.add(group);
  }
  const glazed = paneTiles(dungeon, (wall) => styleOfWall(wall).edge === 'wall');
  const isFurniture = ({ type }) => FURNITURE.includes(type);
  const edgesOf = (rooms) => open.filter((wall) => wall.rooms.join() === rooms.join());
  const places = [
    // The halls run all over the floor and a street along all of it, so what is in them is drawn plot by plot, and only where one looks.
    ...[...plans.values()].flatMap(({ roomId, props }) => {
      const lists = { pieces: props.filter(isFurniture), edges: edgesOf([roomId]) };
      return (dungeon.rooms[roomId].kind === 'street' || styles[roomId].byPlot ? byPlot(lists) : [lists]).map((plot) => ({ rooms: [roomId], ...plot }));
    }),
    // What is far bigger than the floor is a mesh of its own, and throws no shadow on it.
    ...halls.filter(({ giant }) => giant).map((prop) => ({ rooms: [], pieces: [prop], edges: [], giant: true })),
    ...byPlot({ pieces: halls.filter((prop) => isFurniture(prop) && !prop.giant), edges: edgesOf([]), panes: glazed }).map((plot) => ({ rooms: [], ...plot })),
  ];
  for (const { rooms, pieces, edges, panes = [], giant = false } of places) {
    if (pieces.length + edges.length + panes.length === 0) continue;
    const shapes = edgePieces(edges, dungeon);
    shapes.solid.push(...paneFrames(panes, glazed));
    const group = new THREE.Group();
    group.name = `Furniture:${rooms.join()}`;
    addPainted(group, furnish(pieces.filter(({ type }) => !TURNING[type]), shapes));
    for (const piece of pieces.filter(({ type }) => TURNING[type])) {
      const own = new THREE.Group();
      group.add(own);
      for (const mesh of addPainted(own, furnish([{ ...piece, x: 0, z: 0 }]), [piece.x, piece.z])) {
        turning.push({ mesh, speed: TURNING[piece.type] });
      }
    }
    propCount += pieces.length;
    if (giant) for (const mesh of group.children) mesh.castShadow = false;
    root.add(group);
    const casting = [];
    group.traverse((mesh) => { if (mesh.castShadow) casting.push(mesh); });
    furniture.push({ rooms, casting });
    if (rooms.length === 0) continue;
    if (rooms.length === 1) roomLight.take(rooms[0], group.children.filter(({ isMesh }) => isMesh));
    group.visible = false;
    roomParts.push({ rooms, group });
  }
  // What one can get under: each is on its own, for whoever it is that makes it see-through.
  const covers = buildCovers(dungeon);
  for (const cover of covers.values()) {
    meshes.push(cover.mesh);
    furniture.push({ rooms: [cover.roomId], casting: [cover.mesh] });
    root.add(cover.group);
    roomParts.push({ rooms: [cover.roomId], group: cover.group });
  }
  const glass = glassMesh(glazed);
  if (glass) {
    meshes.push(glass);
    root.add(glass);
  }
  // What a room is before it is cleared, and what it is from then on.
  const overhead = poolMaterial(materials, 0.24);
  const changes = new Map(); // room id -> { before, after, pools }
  for (const room of dungeon.drawn ? dungeon.rooms : []) {
    const traces = tracesOf(room, plans.get(room.id), dungeon.seed, dungeon.theme?.look);
    if (!traces) continue;
    const [before, after] = ['before', 'after'].map((when) => {
      const { solid, glow } = traces[when];
      const group = new THREE.Group();
      group.name = `Traces:${when}:${room.id}`;
      group.visible = false;
      addPainted(group, { solid: solid.length ? merged(solid) : null, glow: glow.length ? merged(glow) : null });
      root.add(group);
      return group;
    });
    // Small things all of them, and a shadow is one more draw.
    for (const mesh of [...before.children, ...after.children]) mesh.castShadow = false;
    roomLight.take(room.id, [...before.children, ...after.children]);
    const pools = new LightPools({ parent: after, material: overhead, spots: traces.lights, name: `Overhead:${room.id}` });
    changes.set(room.id, { before, after, pools });
  }
  const looks = new Map(); // room id -> { look, since, snap, done }
  const cutaway = new WallCutaway({
    tallWalls: tallWalls.flatMap((wall) => {
      const { edge, wall: plain, upper, every, cap } = styleOfWall(wall);
      if (edge !== 'wall') return [];
      return [{ ...wall, wall: (wall.x + wall.z) % every === 0 ? upper : plain, cap }];
    }),
    materials,
    parent: root,
  });
  // Where each room has walls of its own, those of one that is out of sight are not drawn, nor do they cast.
  for (const { walls: own, extensions, caps } of palette.shut ? cutaway.sets : []) {
    const round = new THREE.Box3().setFromPoints(own.map(({ x, z }) => new THREE.Vector3(x, 1.7, z))).expandByScalar(1.1).getBoundingSphere(new THREE.Sphere());
    for (const mesh of [extensions, caps]) Object.assign(mesh, { boundingSphere: round.clone(), frustumCulled: true });
    furniture.push({ rooms: [...new Set(own.flatMap(({ rooms }) => rooms))], casting: [extensions] });
  }
  if (country) {
    root.add(country.group);
    // Houses and canvas give way to whoever is behind them when the walls do.
    const lower = cutaway.update.bind(cutaway);
    cutaway.update = (x, z, dt = 0, options = {}) => {
      country.look(x, z, dt, options);
      return lower(x, z, dt, options);
    };
  }

  let staticTriangles = 0;
  for (const mesh of meshes) staticTriangles += mesh.geometry.getAttribute('position').count / 3;

  const [camMinX, camMaxX] = shrinkRange(bounds.minX, bounds.maxX, 2.5);
  const [camMinZ, camMaxZ] = shrinkRange(bounds.minZ, bounds.maxZ, 2);

  return {
    group: root,
    country,
    lightsByRoom,
    cutaway,
    stations: [...plans.values()].flatMap(({ roomId, stations }) => stations.map((station) => ({ ...station, roomId }))),
    planSummaries: [...plans.values()].map(summarizePlan),
    cameraBounds: { minX: camMinX, maxX: camMaxX, minZ: camMinZ, maxZ: camMaxZ },
    staticMeshes: meshes.length,
    staticTriangles,
    propCount,
    onDeck: ship?.taken,
    covers,
    /**
     * Draw a room as it now is: null for not at all, or a look of `lookOfRoom` (glimpse.js). The change comes
     * over it bit by bit, or with `snap` at once, as for one that was won before the floor was loaded.
     */
    setRoomLook(roomId, look, { snap = false } = {}) {
      if ((looks.get(roomId)?.look ?? null) === look) return;
      if (look) looks.set(roomId, { look, since: null, snap, done: false });
      else looks.delete(roomId);
      if (look) seenRooms.add(roomId);
      else seenRooms.delete(roomId);
      for (const { rooms, group } of roomParts) group.visible = rooms.some((id) => seenRooms.has(id));
      const change = changes.get(roomId);
      if (change) {
        change.before.visible = look === 'glimpsed' || look === 'seen';
        change.after.visible = look === 'cleared' || look === 'played';
        if (look === 'played') change.pools.levels.forEach((_, i) => change.pools.set(i, 0));
      }
      roomLight.aim(roomId, look, snap);
      cutaway.setRoomSeen(roomId, look !== null);
    },
    /**
     * The room that is lit by the lantern alone, or null. The lantern draws all that casts a shadow six times over,
     * so where a floor is `fitted`, what stands outside this one casts none meanwhile. Walls still do, unless it is `shut`.
     */
    setDarkRoom(roomId) {
      if (!palette.fitted) return;
      for (const { rooms, casting } of furniture) {
        for (const mesh of casting) mesh.castShadow = roomId === null || rooms.includes(roomId);
      }
    },
    /** What moves by itself: the sea, the carousel, and the lights of a room that has just been cleared. */
    animate(time) {
      roomLight.animate(time);
      for (const [roomId, now] of looks) {
        const pools = changes.get(roomId)?.pools;
        if (now.look !== 'cleared' || now.done || !pools) continue;
        now.since ??= time;
        // One after another, each with a stutter as it catches.
        pools.levels.forEach((_, i) => {
          const on = now.snap ? 1 : Math.min(1, Math.max(0, (time - now.since - 0.35 - i * 0.2) / 0.5));
          pools.set(i, on > 0 && on < 1 && Math.sin(on * 40) < -0.2 ? on * 0.2 : on);
        });
        now.done = pools.levels.every((level) => level === 1);
      }
      for (const { mesh, speed } of turning) mesh.rotation.y = time * speed;
      country?.animate(time);
      drifting?.offset.set((time * 0.012) % 1, Math.sin(time * 0.35) * sway);
    },
    hiddenRooms: () => dungeon.rooms.map(({ id }) => id).filter((id) => !seenRooms.has(id)),
    dispose() {
      for (const mesh of meshes) mesh.geometry.dispose();
      country?.dispose();
      cutaway.dispose();
      roomLight.dispose();
      for (const { pools } of changes.values()) pools.dispose();
      overhead.dispose();
      glass?.material.dispose();
      for (const { material } of covers.values()) material.dispose();
      for (const material of Object.values(paints)) material.dispose();
    },
  };
}
