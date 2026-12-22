import * as THREE from 'three';
import { normalizeMove } from './core/intent.js';
import { createAccumulator } from './core/loop.js';
import { deriveSeed, randomSeed } from './core/rng.js';
import { CombatSystem } from './game/combat.js';
import { Game } from './game/game.js';
import { COMBO_STEPS, DODGE, HURT, POTION, HeroController } from './game/heroController.js';
import { BOSS_CONFIGS, EnemySystem, bossKindForDepth } from './game/enemies.js';
import { InteractableSystem } from './game/interactables.js';
import { LootSystem } from './game/loot.js';
import { ProgressionSystem } from './game/progression.js';
import { PickupSystem } from './game/pickups.js';
import { TrapSystem } from './game/traps.js';
import { CameraFollow } from './render/cameraFollow.js';
import { CombatView } from './render/combatView.js';
import { EnemyView } from './render/enemyView.js';
import { buildDungeonWorld } from './render/dungeonRenderer.js';
import { HeroRig } from './render/heroRig.js';
import { InteractableView } from './render/interactableView.js';
import { LightingRig } from './render/lighting.js';
import { createMaterialLibrary } from './render/materials.js';
import { RenderPipeline } from './render/pipeline.js';
import { TrapView } from './render/trapView.js';
import { VfxSystem } from './render/vfx.js';
import { createTestRoom } from './render/testRoom.js';
import { createTextureLibrary } from './render/textures.js';
import { installTestApi } from './test/api.js';
import { CollisionWorld } from './world/collision.js';
import {
  activeRoomsAt,
  corridorAtWorld,
  floorAtWorld,
  generateDungeon,
  roomAtWorld,
  summarizeDungeon,
} from './world/dungeon.js';
import { NavGrid } from './world/navigation.js';

const params = new URLSearchParams(window.location.search);
const fixtureMode = params.get('fixture') === 'test-room';

function initialSeed() {
  const seed = params.get('seed');
  return seed === null || seed === '' ? randomSeed() : seed;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const game = new Game({ seed: initialSeed() });
installTestApi(game);

const canvas = document.getElementById('game');
const hudCanvas = document.getElementById('hud');
const pipeline = new RenderPipeline({ canvas, hudCanvas });
const textureLibrary = createTextureLibrary();
const materials = createMaterialLibrary(textureLibrary);

// ---- World setup: fixture test room or generated dungeon floor -----------
let dungeon = null;
let worldGroup;
let worldColliders;
let walkableBounds;
let cameraBounds;
let roomScreenBounds;
let startPosition;
let lightsByRoom;
let activeRoomIdsFor;
let worldStats;
let cutaway = null;
let plansByRoom = null;

if (fixtureMode) {
  const room = createTestRoom(materials);
  worldGroup = room;
  worldColliders = room.userData.colliders;
  walkableBounds = room.userData.walkable;
  cameraBounds = room.userData.cameraBounds;
  roomScreenBounds = room.userData.bounds;
  startPosition = { x: 0, z: 0 };
  lightsByRoom = new Map([['test-room', {
    flameSlots: room.userData.flameSlots,
    coldAccents: room.userData.coldAccents,
  }]]);
  activeRoomIdsFor = () => ['test-room'];
  worldStats = {
    staticMeshes: room.userData.staticMeshes,
    staticTriangles: room.userData.staticTriangles,
    propCount: room.userData.propCount,
    colliders: room.userData.colliders.length,
  };
} else {
  const floorSeed = deriveSeed(game.runSeed, 'floor', game.depth);
  game.floorSeed = floorSeed;
  dungeon = generateDungeon({ seed: floorSeed, depth: game.depth });
  const built = buildDungeonWorld({ dungeon, materials });
  worldGroup = built.group;
  worldColliders = built.colliders;
  walkableBounds = built.bounds;
  cameraBounds = built.cameraBounds;
  roomScreenBounds = { ...dungeon.bounds, floorY: 0, wallTop: 2.72 };
  startPosition = built.start;
  lightsByRoom = built.lightsByRoom;
  activeRoomIdsFor = (x, z) => activeRoomsAt(dungeon, x, z);
  worldStats = {
    staticMeshes: built.staticMeshes,
    staticTriangles: built.staticTriangles,
    propCount: built.propCount,
    colliders: built.colliders.length,
    planSummaries: built.planSummaries,
  };
  cutaway = built.cutaway;
  plansByRoom = built.plans;
}
pipeline.scene.add(worldGroup);

const lighting = new LightingRig({
  scene: pipeline.scene,
  materials,
  textures: textureLibrary.textures,
});
for (const [roomId, lights] of lightsByRoom) lighting.addRoom(roomId, lights);
const initialActiveRoomIds = activeRoomIdsFor(startPosition.x, startPosition.z);
lighting.setActiveRooms(initialActiveRoomIds);
let lastActiveRoomKey = initialActiveRoomIds.join(',');
lighting.setPointScale(pipeline.targetHeight / pipeline.isoCamera.viewHeight);

const heroRig = new HeroRig(materials);
pipeline.scene.add(heroRig.group);
lighting.attachTorchTo(heroRig.getTorchAnchor());

const collision = new CollisionWorld({ bounds: walkableBounds });
collision.addMany(worldColliders);

const navGrid = new NavGrid({ bounds: walkableBounds, cellSize: 0.5, collision, clearance: 0.32 });
navGrid.buildFromCollision();
if (dungeon) {
  for (let iz = 0; iz < navGrid.rows; iz += 1) {
    for (let ix = 0; ix < navGrid.cols; ix += 1) {
      const center = navGrid.cellToWorld(ix, iz);
      if (!floorAtWorld(dungeon, center.x, center.z)) navGrid.setBlocked(ix, iz, true);
    }
  }
}

const combat = new CombatSystem({ events: game.events, game, collision });
const combatView = new CombatView({ combat, materials, scene: pipeline.scene });

const heroController = new HeroController({
  rig: heroRig,
  collision,
  combat,
  events: game.events,
  x: startPosition.x,
  z: startPosition.z,
  facing: heroRig.facing,
});

const interactables = new InteractableSystem({
  dungeon,
  collision,
  events: game.events,
  plans: plansByRoom,
});
const interactableView = new InteractableView({
  system: interactables,
  materials,
  scene: pipeline.scene,
});

const pickups = new PickupSystem({
  events: game.events,
  game,
  seed: deriveSeed(game.runSeed, 'pickups', game.depth),
});
const loot = new LootSystem({
  events: game.events,
  pickups,
  seed: deriveSeed(game.runSeed, 'loot', game.depth),
});
const vfx = new VfxSystem({
  scene: pipeline.scene,
  materials,
  textures: textureLibrary.textures,
  combat,
  pickups,
  heroController,
  events: game.events,
  seed: deriveSeed(game.runSeed, 'vfx', game.depth),
});

const enemies = new EnemySystem({
  collision,
  navGrid,
  combat,
  heroController,
  events: game.events,
  game,
  dungeon,
  plans: plansByRoom,
  seed: deriveSeed(game.runSeed, 'enemies', game.depth),
});
if (dungeon) enemies.populateFloor();
heroController.onTorchSweep = (payload) => enemies.applyTorchRecoil(payload);
const enemyView = new EnemyView({
  enemies,
  combat,
  materials,
  textures: textureLibrary.textures,
  scene: pipeline.scene,
});

const traps = new TrapSystem({
  dungeon,
  plans: plansByRoom,
  navGrid,
  combat,
  heroController,
  events: game.events,
  game,
  seed: deriveSeed(game.runSeed, 'traps', game.depth),
});
const trapView = new TrapView({ traps, materials, scene: pipeline.scene });

const progression = new ProgressionSystem({
  heroController,
  game,
  lighting,
  events: game.events,
});

const cameraFollow = new CameraFollow(pipeline.isoCamera, {
  smoothTime: 0.22,
  lookAheadSmoothTime: 0.16,
  maxLookAhead: 0.85,
  targetHeight: 0.8,
});
cameraFollow.setBounds(cameraBounds);
cameraFollow.snapTo(heroController.x, heroController.z);
cutaway?.update(startPosition.x, startPosition.z, 0, { snap: true });

const heroDemo = {
  override: false,
  action: 'idle',
  speed: 0,
  facing: heroRig.facing,
  startTime: 0,
  moveX: 0,
  moveZ: 0,
};

function syncGameHero() {
  game.hero.x = heroController.x;
  game.hero.z = heroController.z;
  game.hero.vx = heroController.vx;
  game.hero.vz = heroController.vz;
  game.hero.facing = heroController.facing;
  game.hero.action = heroController.action;
  game.hero.hp = heroController.hp;
  game.hero.maxHp = heroController.maxHp;
  game.hero.torchTier = heroController.torchTier;
  game.hero.torchRadius = heroController.getTorchRecoilRadius();
  game.hero.dead = heroController.dead;
}

syncGameHero();

game.addSystem((dt, time) => {
  if (heroDemo.override) {
    game.intent.attackPressed = false;
    game.intent.dodgePressed = false;
    return;
  }
  heroController.potions = game.hero.potions;
  heroController.update(dt, time, game.intent);
  game.hero.potions = heroController.potions;
  syncGameHero();
  game.intent.attackPressed = false;
  game.intent.dodgePressed = false;
  game.intent.potionPressed = false;
});

game.addSystem((dt, time) => {
  combat.update(dt, time);
});

game.addSystem((dt, time) => {
  enemies.update(dt, time);
  game.boss = enemies.getBossInfo();
});

game.addSystem((dt, time) => {
  traps.update(dt, time);
  syncGameHero();
});

game.addSystem((dt, time) => {
  pickups.update(dt, time, { x: heroController.x, z: heroController.z });
});

game.addSystem((dt, time) => {
  vfx.update(dt, time, heroController);
});

game.addSystem((dt) => {
  interactables.update(
    dt,
    { x: heroController.x, z: heroController.z },
    game.intent,
    { hasKey: game.hasKey },
  );
  game.intent.interactPressed = false;
});

function updateActiveLighting() {
  const ids = activeRoomIdsFor(heroController.x, heroController.z);
  const key = ids.join(',');
  if (key !== lastActiveRoomKey) {
    lastActiveRoomKey = key;
    lighting.setActiveRooms(ids);
  }
}

function projectPoint(x, y, z) {
  pipeline.camera.updateMatrixWorld();
  const projected = new THREE.Vector3(x, y, z).project(pipeline.camera);
  return { x: projected.x * 0.5 + 0.5, y: projected.y * 0.5 + 0.5 };
}

function heroScreenInfo() {
  const { x, z } = heroRig.group.position;
  const base = projectPoint(x, 0, z);
  const top = projectPoint(x, heroRig.height, z);
  const center = projectPoint(x, heroRig.height * 0.5, z);
  return {
    x: center.x,
    y: center.y,
    baseY: base.y,
    topY: top.y,
    heightFraction: Math.abs(top.y - base.y),
  };
}

function roomScreenInfo() {
  const bounds = roomScreenBounds;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const x of [bounds.minX, bounds.maxX]) {
    for (const y of [bounds.floorY ?? 0, bounds.wallTop ?? 2.72]) {
      for (const z of [bounds.minZ, bounds.maxZ]) {
        const p = projectPoint(x, y, z);
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
    }
  }
  const width = maxX - minX;
  const height = maxY - minY;
  return {
    x0: minX,
    y0: minY,
    x1: maxX,
    y1: maxY,
    width,
    height,
    coverageWidth: Math.min(1, width),
    coverageHeight: Math.min(1, height),
  };
}

function heroTelemetry() {
  const { x, z } = heroRig.group.position;
  const torch = lighting.getTorchPosition();
  const screen = heroScreenInfo();
  return {
    x,
    z,
    bodyHeight: heroRig.height,
    projectedHeightFraction: screen.heightFraction,
    screen,
    torch: {
      x: Number(torch.x.toFixed(4)),
      y: Number(torch.y.toFixed(4)),
      z: Number(torch.z.toFixed(4)),
    },
    anim: heroRig.getInfo(),
  };
}

function cameraTelemetry() {
  const heroScreen = heroScreenInfo();
  return {
    viewHeight: pipeline.isoCamera.viewHeight,
    projection: pipeline.isoCamera.info().projection,
    target: pipeline.isoCamera.target.toArray(),
    follow: cameraFollow.getInfo(),
    heroHeightFraction: heroScreen.heightFraction,
    heroScreen: { x: heroScreen.x, y: heroScreen.y },
    roomScreen: roomScreenInfo(),
  };
}

function worldTelemetry() {
  const activeRooms = lighting.getInfo().activeRooms;
  if (!dungeon) {
    return {
      fixture: true,
      floorSeed: game.floorSeed,
      theme: 'fixture',
      activeRooms,
      currentRoom: 0,
      currentCorridor: null,
      dungeon: null,
      roomPlans: null,
      cutaway: null,
    };
  }
  const currentRoom = roomAtWorld(dungeon, heroController.x, heroController.z);
  const currentCorridor = corridorAtWorld(dungeon, heroController.x, heroController.z);
  return {
    fixture: false,
    floorSeed: game.floorSeed,
    theme: dungeon.theme.id,
    activeRooms,
    currentRoom: currentRoom ? currentRoom.id : null,
    currentCorridor: currentCorridor ? currentCorridor.id : null,
    dungeon: summarizeDungeon(dungeon),
    roomPlans: worldStats.planSummaries ?? null,
    cutaway: cutaway ? cutaway.getInfo() : null,
  };
}

game.setTelemetryProvider(() => ({
  render: pipeline.getInfo(),
  assets: {
    textures: Object.keys(textureLibrary.textures).length,
    materials: materials.size,
  },
  room: {
    staticMeshes: worldStats.staticMeshes,
    staticTriangles: worldStats.staticTriangles,
    propCount: worldStats.propCount,
    colliders: worldStats.colliders,
  },
  lighting: lighting.getInfo(),
  hero: heroTelemetry(),
  camera: cameraTelemetry(),
  movement: heroController.getInfo(),
  intent: { ...game.intent },
  navigation: navGrid.getInfo(),
  world: worldTelemetry(),
  interactables: interactables.getInfo(),
  combat: combat.getInfo(),
  pickups: pickups.getInfo(),
  vfx: vfx.getInfo(),
  enemies: enemies.getInfo(),
  traps: traps.getInfo(),
  loot: loot.getInfo(),
  progression: progression.getInfo(),
  feel: {
    combo: COMBO_STEPS,
    dodge: DODGE,
    hurt: HURT,
    potion: POTION,
    torchRecoil: {
      baseRadius: 1.55,
      perTier: 0.35,
      currentRadius: Number(heroController.getTorchRecoilRadius().toFixed(4)),
      tier: heroController.torchTier,
    },
  },
}));

function clearIntentMovement() {
  game.intent.moveX = 0;
  game.intent.moveZ = 0;
}

// Test helpers for movement and presentation. Combat state is untouched.
game.registerAction('move', ({ x = 0, z = 0 } = {}) => {
  const mx = Number(x);
  const mz = Number(z);
  if (!Number.isFinite(mx) || !Number.isFinite(mz)) throw new TypeError('move requires finite x and z');
  const move = normalizeMove(mx, mz);
  heroDemo.override = false;
  game.intent.moveX = move.x;
  game.intent.moveZ = move.z;
  return { moveX: move.x, moveZ: move.z };
});
game.registerAction('releaseMove', () => {
  clearIntentMovement();
  return { moveX: 0, moveZ: 0 };
});
game.registerAction('interact', () => {
  game.intent.interactPressed = true;
  return { interactPressed: true };
});
game.registerAction('attack', () => {
  heroDemo.override = false;
  game.intent.attackPressed = true;
  return { attackPressed: true };
});
game.registerAction('dodge', () => {
  heroDemo.override = false;
  game.intent.dodgePressed = true;
  return { dodgePressed: true };
});
game.registerAction('potion', () => {
  heroDemo.override = false;
  game.intent.potionPressed = true;
  return { potionPressed: true };
});
game.registerAction('testSpawnDummy', ({ x = 0, z = 0, hp = 6 } = {}) => combat.spawnDummy({ x, z, hp }));
game.registerAction('testClearDummies', () => {
  combat.clearDummies();
  return { targetCount: combat.targets.size };
});
game.registerAction('testSpawnCoins', ({ x, z, count = 4 } = {}) => pickups.spawnCoins(Number(x), Number(z), Number(count)));
game.registerAction('testSpawnPotion', ({ x, z } = {}) => pickups.spawnPotion(Number(x), Number(z)));
game.registerAction('testClearPickups', () => {
  pickups.clear();
  return pickups.getInfo();
});
game.registerAction('testSpawnDebris', ({ kind = 'bone', x = heroController.x, z = heroController.z, count = 6 } = {}) => {
  vfx.spawnDebris(kind, Number(x), Number(z), Number(count));
  return vfx.getInfo();
});
game.registerAction('testSpawnEnemy', ({ kind = 'skeleton', x = 0, z = 0, hp, attackCooldown, roomId = null, facing = 0 } = {}) => {
  const info = enemies.spawnEnemy(kind, {
    x: Number(x),
    z: Number(z),
    hp,
    attackCooldown,
    roomId,
    facing,
  });
  game.boss = enemies.getBossInfo();
  return info;
});
game.registerAction('testBossForDepth', ({ depth = 1 } = {}) => {
  const kind = bossKindForDepth(Number(depth));
  return { depth: Number(depth), kind, name: kind ? BOSS_CONFIGS[kind].name : null };
});
game.registerAction('testSetEnemyHp', ({ id = null, index = 0, hp = 1 } = {}) => {
  const list = [...enemies.enemies.values()];
  const target = id ? enemies.enemies.get(id) : list[Number(index) || 0];
  if (!target) throw new RangeError('no enemy at that id/index');
  target.hp = Math.max(0, Number(hp));
  if (target.hp <= 0) target.alive = false;
  game.boss = enemies.getBossInfo();
  return enemies.enemyInfo(target);
});
game.registerAction('testClearEnemies', () => {
  enemies.clearEnemies();
  return enemies.getInfo();
});
game.registerAction('testPointFree', ({ x, z, r = 0.42 } = {}) => collision.isFree(Number(x), Number(z), Number(r)));
game.registerAction('buy', ({ track } = {}) => {
  const result = progression.buy(track, { source: 'api' });
  syncGameHero();
  return result;
});
game.registerAction('testSetGold', ({ gold = 0 } = {}) => {
  const value = Number(gold);
  if (!Number.isFinite(value)) throw new TypeError('gold must be finite');
  game.gold = Math.max(0, Math.floor(value));
  return { gold: game.gold };
});
game.registerAction('testSetTorchTier', ({ tier = 0 } = {}) => {
  const radius = heroController.setTorchTier(tier);
  syncGameHero();
  return { tier: heroController.torchTier, radius };
});
game.registerAction('testTriggerTrap', ({ index = 0 } = {}) => {
  const trap = traps.traps[Number(index) || 0];
  if (!trap) throw new RangeError('no trap at that index');
  const result = traps.triggerTrap(trap);
  syncGameHero();
  return { result, trap: traps.getInfo().traps.find((entry) => entry.id === trap.id), info: traps.getInfo() };
});
game.registerAction('testSetHeroHp', ({ hp = 1 } = {}) => {
  const value = Math.max(0, Math.min(heroController.maxHp, Number(hp)));
  if (!Number.isFinite(value)) throw new TypeError('hp must be finite');
  heroController.hp = value;
  heroController.dead = value <= 0;
  if (value > 0) {
    heroController.action = 'idle';
    heroController.flinchTime = 0;
    heroController.hurtInvuln = 0;
  } else {
    heroController.action = 'dead';
  }
  syncGameHero();
  return { hp: heroController.hp, dead: heroController.dead };
});
game.registerAction('testDamageHero', ({ amount = 1, fromX, fromZ } = {}) => {
  const applied = heroController.takeDamage(
    Number(amount),
    Number.isFinite(Number(fromX)) ? Number(fromX) : heroController.x,
    Number.isFinite(Number(fromZ)) ? Number(fromZ) : heroController.z - 1,
  );
  syncGameHero();
  return {
    applied,
    hp: heroController.hp,
    maxHp: heroController.maxHp,
    dead: heroController.dead,
    invulnerable: heroController.isInvulnerable(),
  };
});
game.registerAction('testGiveKey', ({ hasKey = true } = {}) => {
  game.hasKey = Boolean(hasKey);
  return { hasKey: game.hasKey };
});
game.registerAction('testOpenAllDoors', () => interactables.openAllDoors());
game.registerAction('testPlaceHero', ({ x, z, facing, snapCutaway = true } = {}) => {
  const px = Number(x);
  const pz = Number(z);
  if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('testPlaceHero requires finite x and z');
  heroDemo.override = false;
  heroDemo.action = 'idle';
  clearIntentMovement();
  const nextFacing = Number.isFinite(Number(facing)) ? Number(facing) : heroController.facing;
  const info = heroController.setPosition(px, pz, nextFacing);
  cameraFollow.snapTo(heroController.x, heroController.z);
  syncGameHero();
  updateActiveLighting();
  if (cutaway) cutaway.update(heroController.x, heroController.z, 0, { snap: snapCutaway !== false });
  return info;
});
game.registerAction('testMoveTorch', ({ x, z } = {}) => {
  const tx = Number(x);
  const tz = Number(z);
  if (!Number.isFinite(tx) || !Number.isFinite(tz)) {
    throw new TypeError('testMoveTorch requires finite x and z');
  }
  const current = lighting.getTorchPosition();
  const nextX = heroController.x + (tx - current.x);
  const nextZ = heroController.z + (tz - current.z);
  heroDemo.override = false;
  heroDemo.action = 'idle';
  clearIntentMovement();
  heroController.setPosition(nextX, nextZ, heroController.facing);
  cameraFollow.snapTo(heroController.x, heroController.z);
  syncGameHero();
  updateActiveLighting();
  if (cutaway) cutaway.update(heroController.x, heroController.z, 0, { snap: true });
  return lighting.getTorchPosition();
});
game.registerAction('testFindPath', ({ from, to, allowPartial = false, smooth = true, allowHazards = false } = {}) => {
  if (!from || !to || !Number.isFinite(from.x) || !Number.isFinite(from.z) || !Number.isFinite(to.x) || !Number.isFinite(to.z)) {
    throw new TypeError('testFindPath requires finite from {x,z} and to {x,z}');
  }
  return navGrid.findPath(from, to, {
    allowPartial: Boolean(allowPartial),
    smooth: Boolean(smooth),
    allowHazards: Boolean(allowHazards),
  });
});
game.registerAction('testCheckPath', ({ points, clearance = 0.3 } = {}) => {
  if (!Array.isArray(points) || points.length < 2) throw new TypeError('testCheckPath requires at least two points');
  const free = points.map((point) => collision.isFree(Number(point.x), Number(point.z), clearance));
  const segments = [];
  for (let i = 1; i < points.length; i += 1) {
    segments.push(navGrid.lineOfSight(points[i - 1], points[i], { allowHazards: true, clearance }));
  }
  return {
    free,
    segments,
    allFree: free.every(Boolean),
    allSegments: segments.every(Boolean),
  };
});
game.registerAction('testTallWalls', () => (cutaway ? cutaway.getTallWalls() : []));
game.registerAction('testWorldAt', ({ x, z } = {}) => {
  const px = Number(x);
  const pz = Number(z);
  if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('testWorldAt requires finite x and z');
  if (!dungeon) {
    return { fixture: true, floor: { type: 'room', id: 0 }, room: 0, corridor: null, activeRooms: ['test-room'] };
  }
  const floor = floorAtWorld(dungeon, px, pz);
  const room = roomAtWorld(dungeon, px, pz);
  const corridor = corridorAtWorld(dungeon, px, pz);
  return {
    fixture: false,
    floor: floor ? { ...floor } : null,
    room: room ? room.id : null,
    corridor: corridor ? corridor.id : null,
    activeRooms: activeRoomsAt(dungeon, px, pz),
  };
});
game.registerAction('testNavCell', ({ x, z, ix, iz } = {}) => {
  let cell;
  if (Number.isInteger(ix) && Number.isInteger(iz)) {
    cell = { ix, iz };
  } else {
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('testNavCell requires finite x and z or ix and iz');
    cell = navGrid.worldToCell(px, pz);
  }
  const center = navGrid.cellToWorld(cell.ix, cell.iz);
  return {
    ix: cell.ix,
    iz: cell.iz,
    center,
    blocked: navGrid.isBlocked(cell.ix, cell.iz),
    hazard: navGrid.isHazard(cell.ix, cell.iz),
    free: collision.isFree(center.x, center.z, navGrid.clearance),
    floor: dungeon ? Boolean(floorAtWorld(dungeon, center.x, center.z)) : true,
  };
});
game.registerAction('testAuditFloor', () => {
  if (!dungeon) return { fixture: true, allReachable: true, rooms: [] };
  const start = dungeon.rooms[dungeon.startRoomId];
  const rooms = dungeon.rooms.map((room) => {
    const path = navGrid.findPath({ x: start.cx, z: start.cz }, { x: room.cx, z: room.cz });
    return { roomId: room.id, role: room.role, reached: path.reached, length: Number(path.length.toFixed(3)) };
  });
  return { fixture: false, allReachable: rooms.every((room) => room.reached), rooms };
});
game.registerAction('testSetActiveRoom', ({ roomId = null } = {}) => lighting.setActiveRoom(roomId));
game.registerAction('testSetPost', (options = {}) => pipeline.setPostTuning(options));
game.registerAction('testSetHeroAnim', ({
  action = 'idle',
  speed = 1,
  facing,
  x,
  z,
  moveX,
  moveZ,
} = {}) => {
  const allowed = ['idle', 'walk', 'roll', 'flinch', 'auto'];
  if (!allowed.includes(action)) throw new RangeError(`unknown hero animation: ${action}`);
  if (Number.isFinite(Number(facing))) heroDemo.facing = Number(facing);

  if (action === 'auto') {
    heroDemo.override = false;
    heroDemo.action = 'idle';
    heroController.setPosition(heroRig.group.position.x, heroRig.group.position.z, heroDemo.facing);
    cameraFollow.snapTo(heroController.x, heroController.z);
    syncGameHero();
    updateActiveLighting();
    if (cutaway) cutaway.update(heroRig.group.position.x, heroRig.group.position.z, 0, { snap: true });
    return { action: 'auto', speed: 0, facing: heroDemo.facing, moveX: 0, moveZ: 0 };
  }

  if (Number.isFinite(Number(x))) heroRig.group.position.x = Number(x);
  if (Number.isFinite(Number(z))) heroRig.group.position.z = Number(z);
  heroController.setPosition(heroRig.group.position.x, heroRig.group.position.z, heroDemo.facing);
  syncGameHero();
  updateActiveLighting();
  if (cutaway) cutaway.update(heroRig.group.position.x, heroRig.group.position.z, 0, { snap: true });
  heroDemo.override = true;
  heroDemo.action = action;
  heroDemo.speed = action === 'walk' ? clamp(Number(speed) || 0, 0, 1) : 0;
  heroDemo.moveX = Number.isFinite(Number(moveX)) ? clamp(Number(moveX), -1, 1) : 0;
  heroDemo.moveZ = Number.isFinite(Number(moveZ)) ? clamp(Number(moveZ), -1, 1) : 0;
  heroDemo.startTime = performance.now() / 1000;
  return {
    action: heroDemo.action,
    speed: heroDemo.speed,
    facing: heroDemo.facing,
    moveX: heroDemo.moveX,
    moveZ: heroDemo.moveZ,
  };
});

function handleResize() {
  pipeline.resize();
  lighting.setPointScale(pipeline.targetHeight / pipeline.isoCamera.viewHeight);
}

window.addEventListener('resize', handleResize);

const accumulator = createAccumulator();
let lastTime = performance.now();

function frame(now) {
  const deltaSeconds = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
  const seconds = now / 1000;

  accumulator.advance(deltaSeconds, () => game.step());
  interactableView.sync();
  combatView.sync();
  enemyView.sync(seconds);
  trapView.sync(seconds);

  // Test/demo pose override for model screenshots. Normal movement and pose
  // are driven by the fixed-step HeroController system above.
  if (heroDemo.override) {
    let heroAnim;
    const elapsed = Math.max(0, seconds - heroDemo.startTime);
    if (heroDemo.action === 'walk') {
      heroAnim = { speed: heroDemo.speed, action: 'walk', facing: heroDemo.facing };
    } else if (heroDemo.action === 'roll') {
      heroAnim = {
        speed: 0,
        action: 'roll',
        actionTime: elapsed % 0.42,
        rollDuration: 0.42,
        facing: heroDemo.facing,
      };
    } else if (heroDemo.action === 'flinch') {
      heroAnim = {
        speed: 0,
        action: 'flinch',
        actionTime: elapsed % 0.3,
        flinchDuration: 0.3,
        facing: heroDemo.facing,
      };
    } else {
      heroAnim = { speed: 0, action: 'idle', facing: heroDemo.facing };
    }
    heroRig.update(dt, seconds, heroAnim);
  }

  updateActiveLighting();
  if (cutaway) cutaway.update(heroRig.group.position.x, heroRig.group.position.z, dt);

  const lookX = heroDemo.override ? heroDemo.moveX : game.intent.moveX;
  const lookZ = heroDemo.override ? heroDemo.moveZ : game.intent.moveZ;
  cameraFollow.update(dt, heroRig.group.position.x, heroRig.group.position.z, lookX, lookZ);
  pipeline.setFocusScreenY(heroScreenInfo().y);
  const shake = combat.getShakeOffset(seconds);
  pipeline.camera.position.x += shake.x;
  pipeline.camera.position.y += shake.y;
  combat.decayShake(dt);

  lighting.update(seconds, dt);
  pipeline.render(seconds);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  // Do not simulate a hidden tab's wall time when it becomes visible again.
  accumulator.reset();
  lastTime = performance.now();
});

requestAnimationFrame(frame);
