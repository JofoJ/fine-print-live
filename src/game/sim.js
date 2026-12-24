// The whole game with nothing drawn: every rule is assembled here, so a floor
// runs in Node as well as in the browser. The shell in `main.js` creates a sim,
// draws what it holds and writes the local contestant's Intent.

import { clearIntent, normalizeMove } from '../core/intent.js';
import { RNG, deriveSeed } from '../core/rng.js';
import { CollisionWorld } from '../world/collision.js';
import { floorAtWorld, generateDungeon, roomAtWorld } from '../world/dungeon.js';
import { layoutFixtureRoom, layoutFloor } from '../world/floorLayout.js';
import { buildOffice } from '../world/office.js';
import { NavGrid } from '../world/navigation.js';
import { AIController } from './ai.js';
import { AudienceSystem, createAudience } from './audience.js';
import { installBeatTracker } from './beats.js';
import { cancelCast, clearCasting, updateCasting } from './casting.js';
import { CombatSystem } from './combat.js';
import { ContestantBody } from './contestantBody.js';
import { createContestant } from './contestants.js';
import { EnemySystem } from './enemies.js';
import { FieldSystem } from './fields.js';
import { Game } from './game.js';
import { InteractableSystem } from './interactables.js';
import { fullLook } from './looks.js';
import { LootSystem } from './loot.js';
import { PickupSystem } from './pickups.js';
import { RoomSystem } from './rooms.js';
import { raceById, startingStats } from './races.js';
import { SKILLS } from './skills.js';
import { TrapSystem } from './traps.js';
import { checkContestantName, checkLook, checkRace } from './validation.js';

const LOCAL_ID = 'c1';
const STAIRS_HOLD_SECONDS = 0.5;
const DEATH_CARD_SECONDS = 4;
const SANDBOX_MP_PER_SECOND = 6;
const SANDBOX_LOADOUT = Object.freeze(['budget-fireball', 'localized-weather', 'secondhand-lightning', 'pointy-end']);

const DUMMY_HP = 600;
const DUMMY_RADIUS = 0.42;
const DUMMY_RESPAWN_SECONDS = 3;
const DUMMY_APART = DUMMY_RADIUS * 2; // Nearer than this, two stand in each other.
/**
 * How far a dummy stands from the start and from the others, and how near to the rest of
 * its group. Where a floor has no such spot, the next line of wishes is tried.
 */
const DUMMY_WISHES = Object.freeze([
  { fromStart: 3, spacing: 1.4, groupReach: 2.5 },
  { fromStart: 3, spacing: 1.4, groupReach: Infinity },
  { fromStart: 3, spacing: DUMMY_APART, groupReach: Infinity },
  { fromStart: DUMMY_APART, spacing: DUMMY_APART, groupReach: Infinity },
]);
/**
 * The dummies of a sandbox. `dx` and `dz` are where each would like to stand,
 * from the start. Those in the group stand close enough for a chain or a combo to
 * jump between them.
 */
const SANDBOX_DUMMIES = Object.freeze([
  { name: 'PLAIN', dx: -3.2, dz: -0.4 },
  { name: 'WEAK TO FIRE', weak: ['fire'], dx: -1.2, dz: -3.2 },
  { name: 'WEAK TO SHOCK', weak: ['shock'], dx: 3.1, dz: -0.9, group: true },
  { name: 'RESISTS SHARP', resist: ['sharp'], dx: 2.3, dz: -2.7, group: true },
  { name: 'PLAIN', dx: 4.4, dz: -2.5, group: true },
]);
// Many small steps do not add up exactly.
const EPSILON = 1e-6;

function buildNavGrid(collision, bounds, dungeon) {
  const navGrid = new NavGrid({ bounds, cellSize: 0.5, collision, clearance: 0.32 });
  navGrid.buildFromCollision();
  if (!dungeon) return navGrid;
  for (let iz = 0; iz < navGrid.rows; iz += 1) {
    for (let ix = 0; ix < navGrid.cols; ix += 1) {
      const center = navGrid.cellToWorld(ix, iz);
      if (!floorAtWorld(dungeon, center.x, center.z)) navGrid.setBlocked(ix, iz, true);
    }
  }
  return navGrid;
}

/** The floors a sim can be asked for: one made from the seed, or the drawn office. */
const MAPS = Object.freeze({ generated: generateDungeon, office: buildOffice });

/** Block the free cells around a point; returns them so they can be freed. */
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

/** Where each sandbox dummy stands: the free spot nearest the one it would like. One with none is left out. */
function placeDummies({ start, collision, navGrid }) {
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const cells = [];
  for (let iz = 0; iz < navGrid.rows; iz += 1) {
    for (let ix = 0; ix < navGrid.cols; ix += 1) cells.push(navGrid.cellToWorld(ix, iz));
  }
  const isFree = ({ x, z }) => {
    const { ix, iz } = navGrid.worldToCell(x, z);
    return !navGrid.isBlocked(ix, iz) && collision.isFree(x, z, DUMMY_RADIUS);
  };

  const placed = [];
  const nearestSpot = (wish, group, { fromStart, spacing, groupReach }) => {
    let best = null;
    for (const spot of [wish, ...cells]) {
      if (best && gap(spot, wish) >= gap(best, wish)) continue;
      if (gap(spot, start) < fromStart) continue;
      if (placed.some((other) => gap(spot, other) < spacing)) continue;
      if (group && placed.some((other) => other.group && gap(spot, other) > groupReach)) continue;
      if (isFree(spot)) best = spot;
    }
    return best;
  };
  for (const { dx, dz, group = false, ...dummy } of SANDBOX_DUMMIES) {
    const wish = { x: start.x + dx, z: start.z + dz };
    let spot = null;
    for (const wishes of DUMMY_WISHES) spot ??= nearestSpot(wish, group, wishes);
    if (spot) placed.push({ ...dummy, group, x: spot.x, z: spot.z });
  }
  return placed;
}

/**
 * What the picked contestant adds to the local body and to its entry. It may come
 * from outside, so it is checked first. A null race is a guest's.
 */
function contestantOptions(picked) {
  if (picked === null) return { body: {}, entry: {} };
  const { name, race, look } = picked;
  const problem = checkContestantName(name) ?? (race === null ? null : checkRace(race)) ?? checkLook(look);
  if (problem) throw new TypeError(problem);
  const { weak, resist, immune, dodgeDiscount } = raceById(race)?.perk ?? {};
  return {
    body: { stats: startingStats(race), weak, resist, immune, dodgeDiscount },
    entry: { name: name.trim(), race, look: fullLook(look) },
  };
}

/**
 * Assemble a game and load its floor.
 *
 * `seed` is required and read as text, so 12345 and '12345' are the same run.
 * `map` is 'generated' or 'office'. `fixture` loads the hand-built test room. `ai` lets the bot play; to change
 * that later, replace `sim.ai.enabled`. In a `sandbox` MP refills by itself, every
 * skill is known, and five dummies stand about to be hit. `contestant` is the
 * { name, race, look } a player picked, for the local contestant.
 */
export function createSim({
  seed, map = 'generated', fixture = false, ai: aiEnabled = false, sandbox = fixture, contestant = null,
} = {}) {
  if (seed === undefined || seed === null || seed === '') throw new TypeError('createSim requires a seed');
  if (!Object.hasOwn(MAPS, map)) throw new TypeError(`No such map: ${map}`);

  const game = new Game({ seed: String(seed) });
  game.sandbox = Boolean(sandbox);
  const { events } = game;
  const collision = new CollisionWorld();
  const combat = new CombatSystem({ events, game, collision });
  const fields = new FieldSystem({ combat, collision, events });
  const rooms = new RoomSystem({ game, combat, collision, events });
  /** What an attack needs to resolve. The same object goes to everything that attacks. */
  const ctx = { game, combat, events, collision, fields, rooms };
  const picked = contestantOptions(contestant);
  const me = game.addContestant(createContestant({
    id: LOCAL_ID,
    body: new ContestantBody({ id: LOCAL_ID, collision, ctx, events, ...picked.body }),
    ...picked.entry,
  }));
  if (game.sandbox) Object.assign(me, { known: Object.keys(SKILLS), loadout: [...SANDBOX_LOADOUT] });
  game.localId = LOCAL_ID;

  const pickupSeed = deriveSeed(game.runSeed, 'pickups');
  const lootSeed = deriveSeed(game.runSeed, 'loot');
  const pickups = new PickupSystem({ events, game, seed: pickupSeed });
  const loot = new LootSystem({ events, pickups, seed: lootSeed });
  installBeatTracker(game);
  const audience = new AudienceSystem({ game, rooms, events });

  let floor = null;
  const ai = new AIController({
    game,
    getFloor: () => floor,
    pickups,
    collision,
    fields,
    enabled: () => aiEnabled,
    seed: deriveSeed(game.runSeed, 'ai'),
  });
  const startingMode = () => (ai.enabled() ? 'attract' : 'player');
  game.mode = startingMode();

  // ---- Floors ----------------------------------------------------------------
  function disposeFloor() {
    if (!floor) return;
    floor.enemies.dispose();
    pickups.clear();
    fields.clear();
    combat.targets.clear();
    collision.clear();
    game.hitPause = 0;
    floor = null;
  }

  function placeContestants({ x, z }, facing) {
    for (const contestant of game.contestants) {
      const { body, intent } = contestant;
      cancelCast(contestant);
      body.dead = false;
      body.refreshBars({ fill: true });
      clearIntent(intent);
      body.setPosition(x, z, facing);
    }
  }

  /** Set the sandbox's dummies up; returns the id and the spot of each. */
  function spawnDummies(start, navGrid) {
    return placeDummies({ start, collision, navGrid }).map(({ x, z, name, weak, resist }) => {
      const { id } = combat.spawnDummy({ x, z, hp: DUMMY_HP, radius: DUMMY_RADIUS, name, weak, resist });
      return { id, x, z };
    });
  }

  /** Stand a dummy that has been dead long enough up again on its spot. */
  function respawnDummies() {
    for (const { id, x, z } of floor.dummies) {
      const dummy = combat.byId(id);
      if (dummy && !dummy.alive && dummy.deadTimer >= DUMMY_RESPAWN_SECONDS - EPSILON) combat.revive(dummy, { x, z });
    }
  }

  function loadFloor() {
    disposeFloor();
    const floorSeed = fixture ? null : deriveSeed(game.runSeed, 'floor');
    const dungeon = fixture ? null : MAPS[map]({ seed: floorSeed });
    const layout = fixture ? layoutFixtureRoom() : layoutFloor(dungeon);
    const plans = layout.plans ?? null;

    collision.setBounds(layout.bounds);
    collision.addMany(layout.colliders);
    const navGrid = buildNavGrid(collision, layout.bounds, dungeon);

    const interactables = new InteractableSystem({ dungeon, collision, events, plans });
    const chestCells = new Map();
    for (const chest of interactables.chests) {
      chestCells.set(chest.id, blockNavCircle(navGrid, chest.x, chest.z, 0.55));
    }

    const enemies = new EnemySystem({
      collision,
      navGrid,
      combat,
      contestants: game.contestants,
      events,
      game,
      dungeon,
      plans,
      seed: deriveSeed(game.runSeed, 'enemies'),
      ctx,
    });
    enemies.populateFloor();
    for (const { body } of game.contestants) {
      body.onTorchSweep = (payload) => enemies.applyTorchRecoil(payload);
    }

    const traps = new TrapSystem({
      dungeon,
      plans,
      navGrid,
      combat,
      contestants: game.contestants,
      events,
      game,
      seed: deriveSeed(game.runSeed, 'traps'),
    });

    game.floorSeed = floorSeed;
    game.hasKey = false;
    game.boss = enemies.getBossInfo();
    floor = {
      fixture,
      dungeon,
      layout,
      navGrid,
      interactables,
      enemies,
      traps,
      chestCells, // chest id -> nav cells to free when it opens
      time: 0, // seconds since this floor loaded
      stairsHold: 0, // seconds spent on the stairs so far
      dummies: game.sandbox ? spawnDummies(layout.start, navGrid) : [], // { id, x, z } of each sandbox dummy
    };
    rooms.load({ dungeon, interactables, enemies });
    placeContestants(layout.start, 0);
    events.emit('floorChanged', fixture ? { fixture: true } : { floorSeed, theme: dungeon.theme.id });
  }

  /** Start the run again on the same floor, with the same drops. */
  function restartFloor() {
    disposeFloor();
    game.slain = 0;
    game.gold = 0;
    game.deathCard = null;
    game.gameState = 'playing';
    game.mode = startingMode();
    game.controlIdleSeconds = 0;
    for (const contestant of game.contestants) {
      const { body } = contestant;
      clearCasting(contestant);
      contestant.audience = createAudience();
      body.potions = 0;
      combat.clearStatuses(body);
      body.setTorchTier(0);
    }
    pickups.rng = new RNG(pickupSeed);
    loot.rng = new RNG(lootSeed);
    combat.shake = 0;
    combat.hitCount = 0;
    combat.killCount = 0;
    combat.blockedCount = 0;
    combat.comboCounts = [0, 0, 0];
    combat.lastHit = null;
    loadFloor();
    events.emit('runStarted', { seed: game.runSeed });
  }

  // ---- Events that change state ----------------------------------------------
  events.on('kill', (kill) => {
    if (kill.kind !== 'dummy') game.slain += 1;
  });
  events.on('chestOpened', ({ chestId }) => {
    for (const { ix, iz } of floor.chestCells.get(chestId) ?? []) floor.navGrid.setBlocked(ix, iz, false);
    floor.chestCells.delete(chestId);
  });
  events.on('keyDropped', ({ x, z }) => {
    if (!game.hasKey && !pickups.key) pickups.spawnKey(x, z);
  });
  events.on('contestantDied', ({ id }) => {
    cancelCast(game.contestants.find((contestant) => contestant.id === id));
    if (game.gameState !== 'playing' || game.contestants.some(({ body }) => !body.dead)) return;
    game.gameState = 'deathCard';
    game.mode = startingMode();
    game.controlIdleSeconds = 0;
    game.deathCard = { slain: game.slain, timeLeft: DEATH_CARD_SECONDS, total: DEATH_CARD_SECONDS };
    for (const { intent } of game.contestants) clearIntent(intent);
  });

  // ---- Fixed-step systems, in the order they run -----------------------------
  const beforeStep = [];
  game.addSystem((dt, time) => {
    for (const fn of beforeStep) fn(dt, time);
  });

  game.addSystem((dt, time) => {
    if (!ai.enabled() || game.mode !== 'attract' || game.gameState !== 'playing') return;
    ai.update(dt, time);
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    updateCasting(ctx, game.contestants, dt);
  });

  game.addSystem((dt, time) => {
    if (game.gameState !== 'playing') return;
    for (const { body, intent } of game.contestants) {
      body.update(dt, time, intent);
      if (game.sandbox && body.alive) body.mp = Math.min(body.maxMp, body.mp + SANDBOX_MP_PER_SECOND * dt);
    }
  });

  game.addSystem(() => {
    if (game.gameState !== 'playing') return;
    rooms.updateCrossings(game.contestants);
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    fields.update(dt, ctx);
  });

  game.addSystem((dt, time) => {
    combat.update(dt, time);
    respawnDummies();
  });

  game.addSystem((dt, time) => {
    if (game.gameState !== 'playing') return;
    floor.enemies.update(dt, time);
    game.boss = floor.enemies.getBossInfo();
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    combat.updateStatuses(dt);
    game.boss = floor.enemies.getBossInfo();
  });

  game.addSystem(() => {
    game.enemiesAlive = [...floor.enemies.enemies.values()].filter(({ alive }) => alive).length;
    if (floor.dungeon) {
      const body = game.local()?.body;
      const room = body ? roomAtWorld(floor.dungeon, body.x, body.z) : null;
      game.currentRoom = room ? room.id : null;
    } else {
      game.currentRoom = 0;
    }
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    floor.time += dt;
    floor.traps.update(dt, floor.time);
  });

  // After everything that can kill a monster, so a room clears on that step.
  game.addSystem(() => {
    if (game.gameState === 'playing') rooms.updateClears(game.contestants);
    // The rooms with nothing in them to fight, safe ones included.
    game.clearedRooms = rooms.rooms
      .filter(({ state }) => state === 'safe' || state === 'cleared')
      .map(({ id }) => id);
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    audience.update(dt);
  });

  // Only while playing: gold is final once floorCleared has reported it.
  game.addSystem((dt, time) => {
    if (game.gameState !== 'playing') return;
    pickups.update(dt, time, game.contestants);
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    floor.interactables.update(dt, game.contestants, {
      hasKey: game.hasKey,
      stairsOpen: rooms.byId(floor.dungeon?.exitRoomId)?.state === 'cleared',
    });

    // Standing on the stairs ends the floor after a short, readable beat.
    if (floor.interactables.stairs?.inside) {
      floor.stairsHold += dt;
      if (floor.stairsHold >= STAIRS_HOLD_SECONDS) {
        game.gameState = 'results';
        for (const { intent } of game.contestants) clearIntent(intent);
        events.emit('floorCleared', { floorSeed: game.floorSeed, gold: game.gold, slain: game.slain });
      }
    } else {
      floor.stairsHold = 0;
    }
  });

  // The results card waits for anyone to press interact. The press that is held
  // as the floor ends does not count: the system above has just cleared it.
  game.addSystem(() => {
    if (game.gameState !== 'results') return;
    if (game.contestants.some(({ intent }) => intent.interactPressed)) restartFloor();
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'deathCard' || !game.deathCard) return;
    game.deathCard.timeLeft = Math.max(0, game.deathCard.timeLeft - dt);
    if (game.deathCard.timeLeft <= 0) restartFloor();
  });

  // ---- Play actions ----------------------------------------------------------
  game.registerAction('move', ({ x = 0, z = 0 } = {}) => {
    const mx = Number(x);
    const mz = Number(z);
    if (!Number.isFinite(mx) || !Number.isFinite(mz)) throw new TypeError('move requires finite x and z');
    const move = normalizeMove(mx, mz);
    const { intent } = game.local();
    intent.moveX = move.x;
    intent.moveZ = move.z;
    return { moveX: move.x, moveZ: move.z };
  });
  game.registerAction('releaseMove', () => {
    const { intent } = game.local();
    intent.moveX = 0;
    intent.moveZ = 0;
    return { moveX: 0, moveZ: 0 };
  });
  game.registerAction('aim', ({ x, z } = {}) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new TypeError('aim requires finite x and z');
    Object.assign(game.local().intent, { aimX: x, aimZ: z, hasAim: true });
    return { aimX: x, aimZ: z };
  });
  game.registerAction('skill', ({ slot } = {}) => {
    const { skillPressed } = game.local().intent;
    if (!Number.isInteger(slot) || slot < 0 || slot >= skillPressed.length) {
      throw new RangeError(`skill requires a slot from 0 to ${skillPressed.length - 1}`);
    }
    skillPressed[slot] = true;
    return { slot };
  });
  const registerPress = (name, field) => {
    game.registerAction(name, () => {
      game.local().intent[field] = true;
      return { [field]: true };
    });
  };
  registerPress('attack', 'attackPressed');
  registerPress('dodge', 'dodgePressed');
  registerPress('potion', 'restorativePressed');
  registerPress('interact', 'interactPressed');

  loadFloor();

  return {
    game,
    collision,
    combat,
    fields,
    rooms,
    pickups,
    loot,
    ai,
    get floor() {
      return floor;
    },
    loadFloor,
    restartFloor,
    /** Run fn(dt, time) first in every step the game is not frozen by a hit. */
    onBeforeStep(fn) {
      if (typeof fn !== 'function') throw new TypeError('onBeforeStep requires a function');
      beforeStep.push(fn);
    },
  };
}
