import * as THREE from 'three';
import { clearIntent, normalizeMove } from './core/intent.js';
import { createAccumulator } from './core/loop.js';
import { deriveSeed, randomSeed } from './core/rng.js';
import { AIController } from './game/ai.js';
import { installBeatTracker } from './game/beats.js';
import { AudioSystem } from './audio/audio.js';
import { InputController } from './game/input.js';
import { CombatSystem } from './game/combat.js';
import { BOSS_CONFIGS, EnemySystem, bossKindForDepth } from './game/enemies.js';
import { Game } from './game/game.js';
import { COMBO_STEPS, DODGE, HURT, POTION, HeroController } from './game/heroController.js';
import { InteractableSystem } from './game/interactables.js';
import { LootSystem } from './game/loot.js';
import { PickupSystem } from './game/pickups.js';
import { ProgressionSystem } from './game/progression.js';
import { TrapSystem } from './game/traps.js';
import { CameraFollow } from './render/cameraFollow.js';
import { CombatView } from './render/combatView.js';
import { buildDungeonWorld } from './render/dungeonRenderer.js';
import { EnemyView } from './render/enemyView.js';
import { HeroRig } from './render/heroRig.js';
import { InteractableView } from './render/interactableView.js';
import { LightingRig } from './render/lighting.js';
import { createMaterialLibrary } from './render/materials.js';
import { RenderPipeline } from './render/pipeline.js';
import { Hud } from './render/hud.js';
import { createTestRoom } from './render/testRoom.js';
import { createTextureLibrary } from './render/textures.js';
import { TrapView } from './render/trapView.js';
import { VfxSystem } from './render/vfx.js';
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

const lighting = new LightingRig({
  scene: pipeline.scene,
  materials,
  textures: textureLibrary.textures,
});
const heroRig = new HeroRig(materials);
pipeline.scene.add(heroRig.group);
lighting.attachTorchTo(heroRig.getTorchAnchor());

const collision = new CollisionWorld();
const combat = new CombatSystem({ events: game.events, game, collision });
const combatView = new CombatView({ combat, materials, scene: pipeline.scene });
const heroController = new HeroController({
  rig: heroRig,
  collision,
  combat,
  events: game.events,
  x: 0,
  z: 0,
  facing: heroRig.facing,
});
heroRig.swordTier = 0;

const pickups = new PickupSystem({
  events: game.events,
  game,
  seed: deriveSeed(game.runSeed, 'pickups'),
});
const loot = new LootSystem({
  events: game.events,
  pickups,
  seed: deriveSeed(game.runSeed, 'loot'),
});
const vfx = new VfxSystem({
  scene: pipeline.scene,
  materials,
  textures: textureLibrary.textures,
  combat,
  pickups,
  heroController,
  events: game.events,
  seed: deriveSeed(game.runSeed, 'vfx'),
});
const progression = new ProgressionSystem({
  heroController,
  game,
  lighting,
  events: game.events,
});
const enemyView = new EnemyView({
  enemies: null,
  combat,
  materials,
  textures: textureLibrary.textures,
  scene: pipeline.scene,
});
const cameraFollow = new CameraFollow(pipeline.isoCamera, {
  smoothTime: 0.22,
  lookAheadSmoothTime: 0.16,
  maxLookAhead: 0.85,
  targetHeight: 0.8,
});

let floor = null;
let interactableView = null;
let trapView = null;

const perf = {
  frames: 0,
  avgFrameMs: 0,
  maxFrameMs: 0,
  lowFpsTime: 0,
  adaptiveLevel: 0,
  budget: { drawCalls: 240, triangles: 120000 },
};

const heroDemo = {
  override: false,
  action: 'idle',
  speed: 0,
  facing: heroRig.facing,
  startTime: 0,
  moveX: 0,
  moveZ: 0,
};

installBeatTracker(game);
let aiEnabled = params.get('ai') !== '0';
const ai = new AIController({
  game,
  hero: heroController,
  getFloor: () => floor,
  pickups,
  progression,
  collision,
  enabled: () => aiEnabled,
  seed: deriveSeed(game.runSeed, 'ai'),
});
const input = new InputController({ game, ai });
const hud = new Hud({ canvas: hudCanvas, game });
const audio = new AudioSystem({ game });
const soundHintButton = document.getElementById('sound-hint');
soundHintButton?.addEventListener('click', () => {
  audio.enable('sound-hint');
  if (game.mode === 'attract' && game.gameState === 'playing') input.takeOver('sound-hint');
});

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

function clearFloorObjects() {
  if (!floor) return;
  if (floor.worldGroup) pipeline.scene.remove(floor.worldGroup);
  interactableView?.dispose();
  interactableView = null;
  trapView?.dispose();
  trapView = null;
  floor.enemies?.dispose();
  enemyView.enemies = null;
  lighting.resetRooms();
  pickups.clear();
  vfx.resetFloor();
  combat.targets.clear();
  collision.clear();
  game.hitPause = 0;
  floor = null;
}

function resetHeroForFloor(start) {
  heroController.dead = false;
  heroController.hp = heroController.maxHp;
  heroController.potions = game.hero.potions;
  heroController.drink = null;
  heroController.hurtInvuln = 0;
  heroController.flinchTime = 0;
  clearIntent(game.intent);
  heroController.setPosition(start.x, start.z, heroRig.facing);
  cameraFollow.snapTo(heroController.x, heroController.z);
  syncGameHero();
}

function buildNavGridForDungeon(dungeon, bounds) {
  const navGrid = new NavGrid({ bounds, cellSize: 0.5, collision, clearance: 0.32 });
  navGrid.buildFromCollision();
  for (let iz = 0; iz < navGrid.rows; iz += 1) {
    for (let ix = 0; ix < navGrid.cols; ix += 1) {
      const center = navGrid.cellToWorld(ix, iz);
      if (!floorAtWorld(dungeon, center.x, center.z)) navGrid.setBlocked(ix, iz, true);
    }
  }
  return navGrid;
}

function blockNavCircle(navGrid, x, z, radius) {
  const blocked = [];
  const reach = radius + navGrid.clearance + 0.06;
  const minIx = Math.floor((x - reach - navGrid.minX) / navGrid.cellSize);
  const maxIx = Math.floor((x + reach - navGrid.minX) / navGrid.cellSize);
  const minIz = Math.floor((z - reach - navGrid.minZ) / navGrid.cellSize);
  const maxIz = Math.floor((z + reach - navGrid.minZ) / navGrid.cellSize);
  for (let iz = minIz; iz <= maxIz; iz += 1) {
    for (let ix = minIx; ix <= maxIx; ix += 1) {
      if (!navGrid.inBounds(ix, iz)) continue;
      const center = navGrid.cellToWorld(ix, iz);
      if (Math.hypot(center.x - x, center.z - z) > reach) continue;
      if (navGrid.isBlocked(ix, iz)) continue;
      navGrid.setBlocked(ix, iz, true);
      blocked.push({ ix, iz });
    }
  }
  return blocked;
}

function loadFixtureFloor() {
  clearFloorObjects();
  const room = createTestRoom(materials);
  pipeline.scene.add(room);
  const { colliders, walkable, cameraBounds, bounds, flameSlots, coldAccents } = room.userData;
  collision.setBounds(walkable);
  collision.addMany(colliders);
  const navGrid = new NavGrid({ bounds: walkable, cellSize: 0.5, collision, clearance: 0.32 });
  navGrid.buildFromCollision();
  lighting.addRoom('test-room', { flameSlots, coldAccents });
  lighting.setDepthMood({ darker: 0, colder: 0 });
  lighting.setActiveRooms(['test-room']);
  lighting.setPointScale(pipeline.targetHeight / pipeline.isoCamera.viewHeight);

  const interactables = new InteractableSystem({ dungeon: null, collision, events: game.events, plans: null });
  interactableView = new InteractableView({ system: interactables, materials, scene: pipeline.scene });
  const enemies = new EnemySystem({
    collision, navGrid, combat, heroController, events: game.events, game, dungeon: null, plans: null,
  });
  heroController.onTorchSweep = (payload) => enemies.applyTorchRecoil(payload);
  enemyView.enemies = enemies;
  const traps = new TrapSystem({ dungeon: null, plans: null, navGrid, combat, heroController, events: game.events, game });

  floor = {
    fixture: true,
    depth: 1,
    dungeon: null,
    plans: null,
    worldGroup: room,
    cutaway: null,
    roomScreenBounds: bounds,
    navGrid,
    interactables,
    enemies,
    traps,
    lightsByRoom: null,
    activeRoomIdsFor: () => ['test-room'],
    lastActiveRoomKey: 'test-room',
    stairsHold: 0,
    chestNavBlocked: null,
    worldStats: {
      staticMeshes: room.userData.staticMeshes,
      staticTriangles: room.userData.staticTriangles,
      propCount: room.userData.propCount,
      colliders: room.userData.colliders.length,
      planSummaries: null,
    },
  };
  game.depth = 1;
  game.floorSeed = null;
  game.hasKey = false;
  game.boss = null;
  cameraFollow.setBounds(cameraBounds);
  resetHeroForFloor({ x: 0, z: 0 });
  floor.lastActiveRoomKey = 'test-room';
  game.events.emit('floorChanged', { depth: 1, fixture: true });
}

function loadDungeonFloor(depth) {
  clearFloorObjects();
  const floorSeed = deriveSeed(game.runSeed, 'floor', depth);
  const dungeon = generateDungeon({ seed: floorSeed, depth });
  const built = buildDungeonWorld({ dungeon, materials });
  pipeline.scene.add(built.group);

  collision.setBounds(built.bounds);
  collision.addMany(built.colliders);
  const navGrid = buildNavGridForDungeon(dungeon, built.bounds);

  for (const [roomId, lights] of built.lightsByRoom) lighting.addRoom(roomId, lights);
  lighting.setDepthMood({
    darker: Math.min(0.22, (depth - 1) * 0.008) + (dungeon.theme.darker ?? 0),
    colder: Math.min(0.2, (depth - 1) * 0.006) + (dungeon.theme.colder ?? 0),
    ambientTint: dungeon.theme.ambientTint,
    ambientScale: dungeon.theme.ambientScale,
  });
  lighting.setPointScale(pipeline.targetHeight / pipeline.isoCamera.viewHeight);

  const interactables = new InteractableSystem({
    dungeon, collision, events: game.events, plans: built.plans,
  });
  const chestNavBlocked = new Map();
  for (const chest of interactables.chests) {
    chestNavBlocked.set(chest.id, blockNavCircle(navGrid, chest.x, chest.z, 0.55));
  }
  if (interactables.shrine) blockNavCircle(navGrid, interactables.shrine.x, interactables.shrine.z, 0.5);
  interactableView = new InteractableView({ system: interactables, materials, scene: pipeline.scene });

  const enemies = new EnemySystem({
    collision,
    navGrid,
    combat,
    heroController,
    events: game.events,
    game,
    dungeon,
    plans: built.plans,
    seed: deriveSeed(game.runSeed, 'enemies', depth),
  });
  enemies.populateFloor();
  enemyView.enemies = enemies;
  heroController.onTorchSweep = (payload) => enemies.applyTorchRecoil(payload);

  const traps = new TrapSystem({
    dungeon,
    plans: built.plans,
    navGrid,
    combat,
    heroController,
    events: game.events,
    game,
    seed: deriveSeed(game.runSeed, 'traps', depth),
  });
  trapView = new TrapView({ traps, materials, scene: pipeline.scene });

  game.depth = depth;
  game.floorSeed = floorSeed;
  game.hasKey = false;
  game.boss = enemies.getBossInfo();

  floor = {
    fixture: false,
    depth,
    dungeon,
    plans: built.plans,
    worldGroup: built.group,
    cutaway: built.cutaway,
    roomScreenBounds: { ...dungeon.bounds, floorY: 0, wallTop: 2.72 },
    navGrid,
    interactables,
    enemies,
    traps,
    lightsByRoom: built.lightsByRoom,
    activeRoomIdsFor: (x, z) => activeRoomsAt(dungeon, x, z),
    lastActiveRoomKey: '',
    stairsHold: 0,
    chestNavBlocked,
    worldStats: {
      staticMeshes: built.staticMeshes,
      staticTriangles: built.staticTriangles,
      propCount: built.propCount,
      colliders: built.colliders.length,
      planSummaries: built.planSummaries,
    },
  };

  const start = built.start;
  cameraFollow.setBounds(built.cameraBounds);
  resetHeroForFloor(start);
  built.cutaway.update(start.x, start.z, 0, { snap: true });
  const active = activeRoomsAt(dungeon, start.x, start.z);
  lighting.setActiveRooms(active);
  floor.lastActiveRoomKey = active.join(',');
  game.events.emit('floorChanged', {
    depth,
    floorSeed,
    theme: dungeon.theme.id,
    boss: game.boss ? game.boss.name : null,
  });
}

function descendFloor() {
  if (!floor || floor.fixture) return { ok: false, reason: 'no-stairs' };
  const nextDepth = game.depth + 1;
  loadDungeonFloor(nextDepth);
  return { ok: true, depth: game.depth, floorSeed: game.floorSeed };
}

function startNewRun() {
  let nextSeed = randomSeed();
  if (nextSeed === game.runSeed) nextSeed = deriveSeed(nextSeed, 'reroll', game.tick, game.time);
  game.runSeed = nextSeed;
  game.slain = 0;
  game.gold = 0;
  game.depth = 1;
  game.hasKey = false;
  game.boss = null;
  game.hero.potions = 0;
  game.hero.dead = false;
  game.deathCard = null;
  game.gameState = 'playing';
  game.mode = 'attract';
  game.controlIdleSeconds = 0;
  game.hitPause = 0;
  heroDemo.override = false;
  heroDemo.action = 'idle';
  clearIntent(game.intent);
  progression.reset();
  pickups.clear();
  vfx.resetFloor();
  combat.shake = 0;
  combat.hitCount = 0;
  combat.killCount = 0;
  combat.blockedCount = 0;
  combat.comboCounts = [0, 0, 0];
  combat.lastHit = null;
  if (fixtureMode) loadFixtureFloor();
  else loadDungeonFloor(1);
  syncGameHero();
  game.events.emit('runStarted', { seed: game.runSeed });
}

function updateActiveLighting(force = false) {
  if (!floor) return;
  const ids = floor.activeRoomIdsFor(heroController.x, heroController.z);
  const key = ids.join(',');
  if (force || key !== floor.lastActiveRoomKey) {
    floor.lastActiveRoomKey = key;
    lighting.setActiveRooms(ids);
  }
}

// ---- Persistent events -----------------------------------------------------
game.events.on('kill', (kill) => {
  if (kill.kind !== 'dummy') game.slain += 1;
});
game.events.on('chestOpened', ({ chestId }) => {
  if (!floor?.navGrid) return;
  const cells = floor.chestNavBlocked?.get(chestId) ?? [];
  for (const cell of cells) floor.navGrid.setBlocked(cell.ix, cell.iz, false);
  floor.chestNavBlocked?.delete(chestId);
});
game.events.on('keyDropped', ({ x, z }) => {
  if (floor && !game.hasKey && !pickups.key) pickups.spawnKey(x, z);
});
game.events.on('heroDied', () => {
  if (game.gameState !== 'playing') return;
  game.gameState = 'deathCard';
  game.mode = 'attract';
  game.controlIdleSeconds = 0;
  game.deathCard = { depth: game.depth, slain: game.slain, timeLeft: 4.0, total: 4.0 };
  heroDemo.override = false;
  clearIntent(game.intent);
});

// ---- Persistent fixed-step systems ----------------------------------------
game.addSystem((dt, time) => {
  if (!aiEnabled) return;
  if (game.mode !== 'attract' || game.gameState !== 'playing' || heroDemo.override) return;
  ai.update(dt, time);
});

game.addSystem((dt, time) => {
  input.update(dt, time);
});

game.addSystem((dt, time) => {
  if (game.gameState !== 'playing') {
    game.intent.attackPressed = false;
    game.intent.dodgePressed = false;
    game.intent.potionPressed = false;
    game.intent.interactPressed = false;
    return;
  }
  if (heroDemo.override) {
    game.intent.attackPressed = false;
    game.intent.dodgePressed = false;
    game.intent.potionPressed = false;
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
  if (!floor || game.gameState !== 'playing') return;
  floor.enemies.update(dt, time);
  game.boss = floor.enemies.getBossInfo();
});

game.addSystem(() => {
  if (!floor) return;
  let alive = 0;
  const aliveByRoom = new Set();
  for (const enemy of floor.enemies.enemies.values()) {
    if (!enemy.alive) continue;
    alive += 1;
    if (enemy.roomId !== null && enemy.roomId !== undefined) aliveByRoom.add(enemy.roomId);
  }
  game.enemiesAlive = alive;
  if (floor.dungeon) {
    const room = roomAtWorld(floor.dungeon, heroController.x, heroController.z);
    game.currentRoom = room ? room.id : null;
    game.clearedRooms = floor.dungeon.rooms
      .filter((roomEntry) => !aliveByRoom.has(roomEntry.id))
      .map((roomEntry) => roomEntry.id);
  } else {
    game.currentRoom = 0;
    game.clearedRooms = [];
  }
});

game.addSystem((dt, time) => {
  if (!floor || game.gameState !== 'playing') return;
  floor.traps.update(dt, time);
  syncGameHero();
});

game.addSystem((dt, time) => {
  pickups.update(dt, time, { x: heroController.x, z: heroController.z });
});

game.addSystem((dt, time) => {
  vfx.update(dt, time, heroController);
});

game.addSystem((dt) => {
  if (!floor || game.gameState !== 'playing') return;
  floor.interactables.update(
    dt,
    { x: heroController.x, z: heroController.z },
    game.intent,
    { hasKey: game.hasKey },
  );
  game.intent.interactPressed = false;
  game.intent.preferredUpgrade = null;

  // Standing on the stairs descends after a short, readable beat.
  if (floor.interactables.stairs?.inside && !heroController.dead) {
    floor.stairsHold += dt;
    if (floor.stairsHold >= 0.5) {
      floor.stairsHold = 0;
      descendFloor();
    }
  } else {
    floor.stairsHold = 0;
  }
});

game.addSystem((dt) => {
  if (game.gameState !== 'deathCard' || !game.deathCard) return;
  game.deathCard.timeLeft = Math.max(0, game.deathCard.timeLeft - dt);
  if (game.deathCard.timeLeft <= 0) startNewRun();
});

// ---- Telemetry -------------------------------------------------------------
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
  const bounds = floor.roomScreenBounds;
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
    x0: minX, y0: minY, x1: maxX, y1: maxY, width, height,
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
  if (!floor || floor.fixture) {
    return {
      fixture: true,
      floorSeed: game.floorSeed,
      theme: 'fixture',
      themeData: null,
      activeRooms,
      currentRoom: 0,
      currentCorridor: null,
      dungeon: null,
      roomPlans: null,
      cutaway: null,
    };
  }
  const currentRoom = roomAtWorld(floor.dungeon, heroController.x, heroController.z);
  const currentCorridor = corridorAtWorld(floor.dungeon, heroController.x, heroController.z);
  return {
    fixture: false,
    floorSeed: game.floorSeed,
    theme: floor.dungeon.theme.id,
    themeData: {
      id: floor.dungeon.theme.id,
      name: floor.dungeon.theme.name,
      cycle: floor.dungeon.theme.cycle,
      darker: floor.dungeon.theme.darker,
      colder: floor.dungeon.theme.colder,
      crowded: floor.dungeon.theme.crowded,
      ambientTint: floor.dungeon.theme.ambientTint,
      ambientScale: floor.dungeon.theme.ambientScale,
      flameTint: floor.dungeon.theme.flameTint,
      coldTint: floor.dungeon.theme.coldTint,
      coldKind: floor.dungeon.theme.coldKind,
      dressing: floor.dungeon.theme.dressing,
    },
    activeRooms,
    currentRoom: currentRoom ? currentRoom.id : null,
    currentCorridor: currentCorridor ? currentCorridor.id : null,
    dungeon: summarizeDungeon(floor.dungeon),
    roomPlans: floor.worldStats.planSummaries ?? null,
    cutaway: floor.cutaway ? floor.cutaway.getInfo() : null,
  };
}

game.setTelemetryProvider(() => ({
  render: pipeline.getInfo(),
  assets: {
    textures: Object.keys(textureLibrary.textures).length,
    materials: materials.size,
  },
  room: floor ? {
    staticMeshes: floor.worldStats.staticMeshes,
    staticTriangles: floor.worldStats.staticTriangles,
    propCount: floor.worldStats.propCount,
    colliders: floor.worldStats.colliders,
  } : null,
  lighting: lighting.getInfo(),
  hero: heroTelemetry(),
  camera: cameraTelemetry(),
  movement: heroController.getInfo(),
  intent: { ...game.intent },
  navigation: floor ? floor.navGrid.getInfo() : null,
  world: worldTelemetry(),
  interactables: floor ? floor.interactables.getInfo() : null,
  combat: combat.getInfo(),
  pickups: pickups.getInfo(),
  vfx: vfx.getInfo(),
  enemies: floor ? floor.enemies.getInfo() : null,
  traps: floor ? floor.traps.getInfo() : null,
  loot: loot.getInfo(),
  progression: progression.getInfo(),
  ai: ai.getInfo(),
  input: input.getInfo(),
  hud: hud.getInfo(),
  audio: audio.getInfo(),
  perf: {
    frames: perf.frames,
    avgFrameMs: Number(perf.avgFrameMs.toFixed(2)),
    fps: perf.avgFrameMs > 0 ? Number((1000 / perf.avgFrameMs).toFixed(1)) : 0,
    maxFrameMs: Number(perf.maxFrameMs.toFixed(2)),
    adaptiveLevel: perf.adaptiveLevel,
    lowFpsTime: Number(perf.lowFpsTime.toFixed(3)),
    budget: { ...perf.budget },
  },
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

// ---- Test / command API ----------------------------------------------------
function clearIntentMovement() {
  game.intent.moveX = 0;
  game.intent.moveZ = 0;
}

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
game.registerAction('descend', () => {
  if (!floor?.interactables?.stairs?.inside) return { ok: false, reason: 'not-at-stairs' };
  return descendFloor();
});
game.registerAction('testGiveKey', ({ hasKey = true } = {}) => {
  game.hasKey = Boolean(hasKey);
  return { hasKey: game.hasKey };
});
game.registerAction('testOpenAllDoors', () => floor.interactables.openAllDoors());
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
  if (floor.cutaway) floor.cutaway.update(heroController.x, heroController.z, 0, { snap: snapCutaway !== false });
  return info;
});
game.registerAction('testMoveTorch', ({ x, z } = {}) => {
  const tx = Number(x);
  const tz = Number(z);
  if (!Number.isFinite(tx) || !Number.isFinite(tz)) throw new TypeError('testMoveTorch requires finite x and z');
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
  if (floor.cutaway) floor.cutaway.update(heroController.x, heroController.z, 0, { snap: true });
  return lighting.getTorchPosition();
});
game.registerAction('testFindPath', ({ from, to, allowPartial = false, smooth = true, allowHazards = false } = {}) => {
  if (!from || !to || !Number.isFinite(from.x) || !Number.isFinite(from.z) || !Number.isFinite(to.x) || !Number.isFinite(to.z)) {
    throw new TypeError('testFindPath requires finite from {x,z} and to {x,z}');
  }
  return floor.navGrid.findPath(from, to, {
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
    segments.push(floor.navGrid.lineOfSight(points[i - 1], points[i], { allowHazards: true, clearance }));
  }
  return { free, segments, allFree: free.every(Boolean), allSegments: segments.every(Boolean) };
});
game.registerAction('testWorldAt', ({ x, z } = {}) => {
  const px = Number(x);
  const pz = Number(z);
  if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('testWorldAt requires finite x and z');
  if (!floor.dungeon) {
    return { fixture: true, floor: { type: 'room', id: 0 }, room: 0, corridor: null, activeRooms: ['test-room'] };
  }
  const floorEntry = floorAtWorld(floor.dungeon, px, pz);
  const room = roomAtWorld(floor.dungeon, px, pz);
  const corridor = corridorAtWorld(floor.dungeon, px, pz);
  return {
    fixture: false,
    floor: floorEntry ? { ...floorEntry } : null,
    room: room ? room.id : null,
    corridor: corridor ? corridor.id : null,
    activeRooms: activeRoomsAt(floor.dungeon, px, pz),
  };
});
game.registerAction('testTallWalls', () => (floor.cutaway ? floor.cutaway.getTallWalls() : []));
game.registerAction('testNavCell', ({ x, z, ix, iz } = {}) => {
  let cell;
  if (Number.isInteger(ix) && Number.isInteger(iz)) {
    cell = { ix, iz };
  } else {
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('testNavCell requires finite x and z or ix and iz');
    cell = floor.navGrid.worldToCell(px, pz);
  }
  const center = floor.navGrid.cellToWorld(cell.ix, cell.iz);
  return {
    ix: cell.ix,
    iz: cell.iz,
    center,
    blocked: floor.navGrid.isBlocked(cell.ix, cell.iz),
    hazard: floor.navGrid.isHazard(cell.ix, cell.iz),
    free: collision.isFree(center.x, center.z, floor.navGrid.clearance),
    floor: floor.dungeon ? Boolean(floorAtWorld(floor.dungeon, center.x, center.z)) : true,
  };
});
game.registerAction('testAuditFloor', () => {
  if (!floor.dungeon) return { fixture: true, allReachable: true, rooms: [] };
  const start = floor.dungeon.rooms[floor.dungeon.startRoomId];
  const rooms = floor.dungeon.rooms.map((room) => {
    const path = floor.navGrid.findPath({ x: start.cx, z: start.cz }, { x: room.cx, z: room.cz });
    return { roomId: room.id, role: room.role, reached: path.reached, length: Number(path.length.toFixed(3)) };
  });
  return { fixture: false, allReachable: rooms.every((room) => room.reached), rooms };
});
game.registerAction('testFloorPacing', () => {
  if (!floor?.dungeon) return { fixture: true };
  const dungeon = floor.dungeon;
  const start = dungeon.rooms[dungeon.startRoomId];
  const key = dungeon.rooms[dungeon.keyRoomId];
  const exit = dungeon.rooms[dungeon.exitRoomId];
  const toKey = floor.navGrid.findPath({ x: start.cx, z: start.cz }, { x: key.cx, z: key.cz });
  const toExit = floor.navGrid.findPath({ x: key.cx, z: key.cz }, { x: exit.cx, z: exit.cz });
  const routeLength = toKey.length + toExit.length;
  const enemyInfo = floor.enemies.getInfo();
  const enemiesAlive = enemyInfo.aliveCount;
  const corridorPacks = enemyInfo.enemies.filter((enemy) => enemy.roomId === null && enemy.alive).length;
  const travelSeconds = (routeLength / 3.8) * 1.25;
  const combatSeconds = enemiesAlive * 2.15;
  const overhead = 6;
  return {
    fixture: false,
    depth: dungeon.depth,
    routeLength: Number(routeLength.toFixed(2)),
    travelSeconds: Number(travelSeconds.toFixed(1)),
    enemiesAlive,
    corridorPacks,
    combatSeconds: Number(combatSeconds.toFixed(1)),
    estimatedSeconds: Number((travelSeconds + combatSeconds + overhead).toFixed(1)),
  };
});
game.registerAction('takeOver', () => ({
  mode: input.takeOver('api') ? 'player' : game.mode,
  idleSeconds: game.controlIdleSeconds,
}));
game.registerAction('releaseControl', () => ({
  mode: input.releaseControl('api') ? 'attract' : game.mode,
  goal: game.goal,
}));
game.registerAction('testSetAIEnabled', ({ enabled = true } = {}) => {
  aiEnabled = Boolean(enabled);
  if (!aiEnabled) {
    game.goal = 'idle';
    game.intent.moveX = 0;
    game.intent.moveZ = 0;
  }
  return { enabled: aiEnabled };
});
game.registerAction('testSetActiveRoom', ({ roomId = null } = {}) => lighting.setActiveRoom(roomId));
game.registerAction('testSetPost', (options = {}) => pipeline.setPostTuning(options));
game.registerAction('testSetHeroAnim', ({
  action = 'idle', speed = 1, facing, x, z, moveX, moveZ,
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
    if (floor.cutaway) floor.cutaway.update(heroRig.group.position.x, heroRig.group.position.z, 0, { snap: true });
    return { action: 'auto', speed: 0, facing: heroDemo.facing, moveX: 0, moveZ: 0 };
  }

  if (Number.isFinite(Number(x))) heroRig.group.position.x = Number(x);
  if (Number.isFinite(Number(z))) heroRig.group.position.z = Number(z);
  heroController.setPosition(heroRig.group.position.x, heroRig.group.position.z, heroDemo.facing);
  syncGameHero();
  updateActiveLighting();
  if (floor.cutaway) floor.cutaway.update(heroRig.group.position.x, heroRig.group.position.z, 0, { snap: true });
  heroDemo.override = true;
  heroDemo.action = action;
  heroDemo.speed = action === 'walk' ? clamp(Number(speed) || 0, 0, 1) : 0;
  heroDemo.moveX = Number.isFinite(Number(moveX)) ? clamp(Number(moveX), -1, 1) : 0;
  heroDemo.moveZ = Number.isFinite(Number(moveZ)) ? clamp(Number(moveZ), -1, 1) : 0;
  heroDemo.startTime = performance.now() / 1000;
  return { action: heroDemo.action, speed: heroDemo.speed, facing: heroDemo.facing, moveX: heroDemo.moveX, moveZ: heroDemo.moveZ };
});
game.registerAction('testSpawnDummy', ({ x = 0, z = 0, hp = 6 } = {}) => combat.spawnDummy({ x, z, hp }));
game.registerAction('testClearDummies', () => {
  combat.clearDummies();
  return { targetCount: combat.targets.size };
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
game.registerAction('testSetTrapsEnabled', ({ enabled = true } = {}) => {
  floor.traps.enabled = Boolean(enabled);
  return { enabled: floor.traps.enabled };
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
game.registerAction('testSetGold', ({ gold = 0 } = {}) => {
  const value = Number(gold);
  if (!Number.isFinite(value)) throw new TypeError('gold must be finite');
  game.gold = Math.max(0, Math.floor(value));
  return { gold: game.gold };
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
  const info = floor.enemies.spawnEnemy(kind, {
    x: Number(x), z: Number(z), hp, attackCooldown, roomId, facing,
  });
  game.boss = floor.enemies.getBossInfo();
  return info;
});
game.registerAction('testSetEnemyHp', ({ id = null, index = 0, hp = 1 } = {}) => {
  const list = [...floor.enemies.enemies.values()];
  const target = id ? floor.enemies.enemies.get(id) : list[Number(index) || 0];
  if (!target) throw new RangeError('no enemy at that id/index');
  target.hp = Math.max(0, Number(hp));
  if (target.hp <= 0) target.alive = false;
  game.boss = floor.enemies.getBossInfo();
  return floor.enemies.enemyInfo(target);
});
game.registerAction('testClearEnemies', () => {
  floor.enemies.clearEnemies();
  game.boss = null;
  return floor.enemies.getInfo();
});
game.registerAction('testRemoveEnemy', ({ id } = {}) => {
  const removed = floor.enemies.enemies.delete(id);
  combat.targets.delete(id);
  game.boss = floor.enemies.getBossInfo();
  return { removed, id };
});
game.registerAction('testSetEnemyCooldown', ({ id, cooldown = 99 } = {}) => {
  const target = floor.enemies.enemies.get(id);
  if (!target) throw new RangeError('no enemy with that id');
  target.attackCooldown = Math.max(0, Number(cooldown) || 0);
  return { id, attackCooldown: target.attackCooldown };
});
game.registerAction('testPointFree', ({ x, z, r = 0.42 } = {}) => collision.isFree(Number(x), Number(z), Number(r)));
game.registerAction('testBossForDepth', ({ depth = 1 } = {}) => {
  const kind = bossKindForDepth(Number(depth));
  return { depth: Number(depth), kind, name: kind ? BOSS_CONFIGS[kind].name : null };
});
game.registerAction('testSetTorchTier', ({ tier = 0 } = {}) => {
  const radius = heroController.setTorchTier(tier);
  lighting.setTorchPower(heroController.torchTier);
  syncGameHero();
  return { tier: heroController.torchTier, radius };
});
game.registerAction('testTriggerTrap', ({ index = 0 } = {}) => {
  const trap = floor.traps.traps[Number(index) || 0];
  if (!trap) throw new RangeError('no trap at that index');
  const result = floor.traps.triggerTrap(trap);
  syncGameHero();
  return { result, trap: floor.traps.getInfo().traps.find((entry) => entry.id === trap.id), info: floor.traps.getInfo() };
});
game.registerAction('buy', ({ track } = {}) => {
  const result = progression.buy(track, { source: 'api' });
  syncGameHero();
  return result;
});

function handleResize() {
  pipeline.resize();
  lighting.setPointScale(pipeline.targetHeight / pipeline.isoCamera.viewHeight);
}
window.addEventListener('resize', handleResize);

// ---- Boot the first floor and start the render loop ------------------------
if (fixtureMode) loadFixtureFloor();
else loadDungeonFloor(1);

const accumulator = createAccumulator();
let lastTime = performance.now();

function frame(now) {
  const deltaSeconds = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
  const seconds = now / 1000;

  // Real frame-time monitor with a conservative adaptive fallback. Tests and
  // short interactions stay on the full-quality path; sustained slow frames on
  // a weak/software GPU trim non-primary lights and shadow resolution while
  // keeping the half-resolution target, sharp hero band, and dither intact.
  const frameMs = Math.min(250, Math.max(0, deltaSeconds * 1000));
  perf.frames += 1;
  perf.avgFrameMs = perf.frames === 1 ? frameMs : perf.avgFrameMs * 0.92 + frameMs * 0.08;
  perf.maxFrameMs = Math.max(perf.maxFrameMs * 0.998, frameMs);
  if (perf.frames > 20 && floor && !floor.fixture) {
    if (perf.avgFrameMs > 22) perf.lowFpsTime += deltaSeconds;
    else perf.lowFpsTime = Math.max(0, perf.lowFpsTime - deltaSeconds);
    if (perf.lowFpsTime >= 0.9 && perf.adaptiveLevel < 2) {
      perf.adaptiveLevel += 1;
      perf.lowFpsTime = 0;
      lighting.setAdaptiveLevel(perf.adaptiveLevel);
    }
  }

  accumulator.advance(deltaSeconds, () => game.step());
  interactableView?.sync();
  combatView.sync();
  enemyView.sync(seconds);
  trapView?.sync(seconds);

  if (heroDemo.override) {
    let heroAnim;
    const elapsed = Math.max(0, seconds - heroDemo.startTime);
    if (heroDemo.action === 'walk') {
      heroAnim = { speed: heroDemo.speed, action: 'walk', facing: heroDemo.facing };
    } else if (heroDemo.action === 'roll') {
      heroAnim = { speed: 0, action: 'roll', actionTime: elapsed % 0.42, rollDuration: 0.42, facing: heroDemo.facing };
    } else if (heroDemo.action === 'flinch') {
      heroAnim = { speed: 0, action: 'flinch', actionTime: elapsed % 0.3, flinchDuration: 0.3, facing: heroDemo.facing };
    } else {
      heroAnim = { speed: 0, action: 'idle', facing: heroDemo.facing };
    }
    heroRig.update(dt, seconds, heroAnim);
  }

  updateActiveLighting();
  if (floor?.cutaway) floor.cutaway.update(heroRig.group.position.x, heroRig.group.position.z, dt);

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
  hud.render();
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  accumulator.reset();
  lastTime = performance.now();
});

requestAnimationFrame(frame);
