// Attract-mode AI. It reads simulation state and writes only Intent fields, so
// every movement, attack, dodge, potion, and interaction runs through the same
// hero controller, physics, collision, and combat rules as a human player.

import { deriveSeed, RNG } from '../core/rng.js';
import { roomAtWorld } from '../world/dungeon.js';
import { COMBO_STEPS } from './heroController.js';

export const AI_CONFIG = Object.freeze({
  watchdogSeconds: 6,
  progressDecay: 0,
  targetLockSeconds: 0.55,
  attackInterval: 0.15,
  meleeRange: 1.22,
  threatRadius: 4.8,
  potionSafeDistance: 2.3,
  lootRadius: 5.2,
  stuckLimit: 0.6,
  blacklistSeconds: 4,
  pathRefreshEnemy: 0.25,
  pathRefreshStatic: 1.2,
  dodgeInterval: 0.16,
  retreatDistance: 3.0,
  enemyTelegraphDodge: 0.55,
  bossTelegraphDodge: 0.68,
  bossChargeDodge: 0.72,
  trapAvoidMargin: 0.7,
});

const PROGRESS_EVENTS = [
  'hit',
  'kill',
  'guardBroken',
  'coinCollected',
  'potionCollected',
  'potionHealed',
  'keyCollected',
  'chestOpened',
  'doorOpened',
  'doorUnlocked',
  'upgradePurchased',
  'shrineReached',
  'stairsReached',
  'floorChanged',
  'runStarted',
  'enemySwing',
  'torchRecoil',
];

function distance(ax, az, bx, bz) {
  return Math.hypot(bx - ax, bz - az);
}

function normalize(x, z) {
  const length = Math.hypot(x, z);
  if (length < 1e-6) return { x: 0, z: 0, length: 0 };
  return { x: x / length, z: z / length, length };
}

function clampMagnitude(x, z, max = 1) {
  const length = Math.hypot(x, z);
  if (length <= max || length < 1e-6) return { x, z };
  return { x: (x / length) * max, z: (z / length) * max };
}

function angleDelta(current, target) {
  return Math.atan2(Math.sin(target - current), Math.cos(target - current));
}

function rotateDir(dir, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: dir.x * c - dir.z * s, z: dir.x * s + dir.z * c };
}

export class AIController {
  constructor({
    game,
    hero,
    getFloor,
    pickups = null,
    progression = null,
    collision = null,
    enabled = () => true,
    seed = null,
  }) {
    this.game = game;
    this.hero = hero;
    this.getFloor = getFloor;
    this.pickups = pickups;
    this.progression = progression;
    this.collision = collision;
    this.enabled = typeof enabled === 'function' ? enabled : () => Boolean(enabled);
    this.rng = new RNG(seed ?? deriveSeed(game.runSeed, 'ai'));

    this.goal = 'idle';
    this.goalReason = 'boot';
    this.goalKey = 'idle';
    this.goalChangedAt = 0;
    this.target = null;
    this.targetLockUntil = 0;
    this.path = null;
    this.pathIndex = 0;
    this.pathKey = null;
    this.pathReached = false;
    this.repathTimer = 0;
    this.attackCooldown = 0;
    this.dodgeCooldown = 0;
    this.avoidTimer = 0;
    this.avoidDir = null;
    this.blacklist = new Map();
    this.visitedRooms = new Set();
    this.currentRoomId = null;
    this.currentCorridorId = null;

    this.progressAge = 0;
    this.maxProgressAge = 0;
    this.watchdogTriggers = 0;
    this.stuckTime = 0;
    this.stuckTimer = 0;
    this.stuckAnchor = { x: hero?.x ?? 0, z: hero?.z ?? 0 };
    this.stuckEvents = 0;
    this.stuckBurst = 0;
    this.oscillationEvents = 0;
    this.repaths = 0;
    this.attackPresses = 0;
    this.attackStarts = 0;
    this.comboQueues = 0;
    this.potionPresses = 0;
    this.dodgePresses = 0;
    this.trapAvoids = 0;
    this.potionsRetreats = 0;
    this.guardBrokenSeen = 0;
    this.lastDodgeReason = null;
    this.lastDodgeAt = -99;
    this.lastHealReason = null;
    this.healCooldownUntil = 0;
    this.lastBranch = 'boot';
    this.lastIntent = { moveX: 0, moveZ: 0, attack: false, interact: false };
    this.lastCombatDebug = null;
    this.wasAvoidingTrap = false;
    this.retreatTime = 0;
    this.holdTimer = 0;
    this.holdEnemyId = null;
    this.goalSwitches = 0;
    this.lastProgressEvent = null;
    this.lastWatchdogGoal = null;
    this.lastOscillation = null;
    this.lastGoalHistory = [];

    this.lastPos = { x: hero?.x ?? 0, z: hero?.z ?? 0 };
    this.lastPosTime = 0;
    this.recentGoalKeys = [];

    this._onProgress = (event) => {
      this.progressAge = 0;
      if (this.game) this.game.progressAge = 0;
      this.lastProgressEvent = event;
    };
    this._onGuardBroken = () => {
      this.guardBrokenSeen += 1;
    };
    this._onFloorChanged = (event) => {
      this.#resetFloor(false);
      this._onProgress(event?.type ?? 'floorChanged');
    };
    this._onRunStarted = (event) => {
      this.rng = new RNG(deriveSeed(this.game.runSeed, 'ai'));
      this.watchdogTriggers = 0;
      this.stuckEvents = 0;
      this.oscillationEvents = 0;
      this.repaths = 0;
      this.attackPresses = 0;
      this.attackStarts = 0;
      this.comboQueues = 0;
      this.potionPresses = 0;
      this.dodgePresses = 0;
      this.trapAvoids = 0;
      this.potionsRetreats = 0;
      this.guardBrokenSeen = 0;
      this.goalSwitches = 0;
      this.maxProgressAge = 0;
      this.#resetFloor(false);
      this._onProgress(event?.type ?? 'runStarted');
    };
    this._onRunSeed = () => {
      this.rng = new RNG(deriveSeed(this.game.runSeed, 'ai'));
    };

    if (game?.events) {
      for (const type of PROGRESS_EVENTS) {
        game.events.on(type, () => this._onProgress(type));
      }
      game.events.on('floorChanged', (payload) => this._onFloorChanged({ type: 'floorChanged', ...payload }));
      game.events.on('runStarted', (payload) => this._onRunStarted({ type: 'runStarted', ...payload }));
      game.events.on('guardBroken', () => this._onGuardBroken());
    }
  }

  #resetFloor(resetCounters = false) {
    this.goal = 'idle';
    this.goalReason = 'floor-reset';
    this.goalKey = 'idle';
    this.goalChangedAt = this.game?.time ?? 0;
    this.target = null;
    this.targetLockUntil = 0;
    this.path = null;
    this.pathIndex = 0;
    this.pathKey = null;
    this.pathReached = false;
    this.repathTimer = 0;
    this.attackCooldown = 0;
    this.dodgeCooldown = 0;
    this.avoidTimer = 0;
    this.avoidDir = null;
    this.blacklist.clear();
    this.visitedRooms = new Set();
    this.currentRoomId = null;
    this.currentCorridorId = null;
    this.progressAge = 0;
    this.stuckTime = 0;
    this.stuckTimer = 0;
    this.stuckAnchor = { x: this.hero?.x ?? 0, z: this.hero?.z ?? 0 };
    this.stuckBurst = 0;
    this.recentGoalKeys = [];
    this.lastWatchdogGoal = null;
    this.lastPos = { x: this.hero?.x ?? 0, z: this.hero?.z ?? 0 };
    this.lastPosTime = this.game?.time ?? 0;
    if (this.game) {
      this.game.progressAge = 0;
      this.game.goal = 'idle';
    }
    if (resetCounters) {
      this.watchdogTriggers = 0;
      this.stuckEvents = 0;
      this.oscillationEvents = 0;
      this.repaths = 0;
      this.attackPresses = 0;
      this.potionPresses = 0;
      this.dodgePresses = 0;
      this.goalSwitches = 0;
      this.maxProgressAge = 0;
    }
  }

  #blacklist(key, until) {
    if (!key || key === 'idle') return;
    this.blacklist.set(key, Math.max(this.blacklist.get(key) ?? 0, until));
  }

  #isBlacklisted(key, time) {
    const until = this.blacklist.get(key);
    if (until === undefined) return false;
    if (until <= time) {
      this.blacklist.delete(key);
      return false;
    }
    return true;
  }

  #pruneBlacklist(time) {
    for (const [key, until] of this.blacklist) {
      if (until <= time) this.blacklist.delete(key);
    }
  }

  #onProgress(event) {
    this.lastProgressEvent = event;
    this.progressAge = 0;
    if (this.game) this.game.progressAge = 0;
    this.stuckBurst = 0;
  }

  #recordGoal(goal, reason, key, time) {
    if (key !== this.goalKey || goal !== this.goal) {
      if (this.goalKey !== 'idle') this.goalSwitches += 1;
      const previousKey = this.goalKey;
      const last = this.recentGoalKeys[this.recentGoalKeys.length - 1];
      const twoBack = this.recentGoalKeys[this.recentGoalKeys.length - 2];
      const healingSwitch = previousKey === 'heal' || key === 'heal';
      if (!healingSwitch && twoBack && twoBack.key === key && last && time - last.time < 1.2) {
        // A -> B -> A within 1.2s is real oscillation. Blacklist the middle
        // target briefly instead of penalising rapid legitimate pickups.
        this.oscillationEvents += 1;
        this.lastOscillation = { from: previousKey, to: key, time: Number(time.toFixed(3)) };
        this.#blacklist(previousKey, time + 2.2);
        this.recentGoalKeys = [{ key, time }];
      } else {
        this.recentGoalKeys.push({ key, time });
        if (this.recentGoalKeys.length > 8) this.recentGoalKeys.shift();
      }
      this.goalChangedAt = time;
      this.goal = goal;
      this.goalReason = reason;
      this.goalKey = key;
    }
  }

  #triggerWatchdog(floor, time) {
    this.watchdogTriggers += 1;
    this.lastWatchdogGoal = this.goal;
    const previousKey = this.goalKey;
    if (previousKey && previousKey !== 'idle') this.#blacklist(previousKey, time + AI_CONFIG.blacklistSeconds);
    if (this.target?.kind === 'enemy' && this.target.enemyId !== undefined) {
      this.#blacklist(`enemy:${this.target.enemyId}`, time + AI_CONFIG.blacklistSeconds);
    }
    this.path = null;
    this.pathIndex = 0;
    this.pathKey = null;
    this.pathReached = false;
    this.target = null;
    this.targetLockUntil = 0;
    this.attackCooldown = 0;
    this.progressAge = 0;
    if (this.game) this.game.progressAge = 0;
    this.stuckBurst = 0;
    this.stuckTime = 0;
    // If the same goal key was blacklisted, the next decision will pick an
    // alternative. Seed a fallback immediately so state.goal changes this step.
    if (floor?.fixture) {
      this.#recordGoal('idle', 'watchdog', 'idle', time);
    } else if (this.goal === 'clear') {
      this.#recordGoal('explore', 'watchdog', 'watchdog-explore', time);
    } else {
      this.#recordGoal('explore', 'watchdog', 'watchdog-explore', time);
    }
  }

  #enemyScore(enemy, hero) {
    const dist = distance(hero.x, hero.z, enemy.x, enemy.z);
    let score = dist;
    if (enemy.boss) score -= 2.2;
    if (enemy.keyGuardian) score -= 1.8;
    if (enemy.kind === 'skeleton') {
      if (enemy.guardBrokenTimer > 0) score -= 1.4;
      else if (enemy.state === 'recover') score -= 1.0;
      else if (enemy.state === 'windup' || enemy.state === 'swing') score += 0.7;
      else score += 0.55;
    } else if (enemy.kind === 'slime') {
      if (enemy.size === 'small') score -= 1.2;
      else if (enemy.splitDone) score -= 0.2;
      else score -= 0.1;
    } else if (enemy.kind === 'rat') {
      if (enemy.cowerTimer > 0 || enemy.state === 'stagger') score -= 0.9;
      else if (enemy.state === 'windup' || enemy.state === 'swing') score += 0.2;
      else if (enemy.state === 'retreat') score += 0.4;
      else score -= 0.45;
    }
    if (enemy.aggro) score -= 0.3;
    score -= (1 - enemy.hp / Math.max(1, enemy.maxHp)) * 0.7;
    return score;
  }

  #pickEnemy(enemies, hero, { preferKey = false } = {}) {
    if (enemies.length === 0) return null;
    if (preferKey) {
      const keyed = enemies.find((enemy) => enemy.keyGuardian || enemy.boss);
      if (keyed) return keyed;
    }
    return [...enemies].sort((a, b) => this.#enemyScore(a, hero) - this.#enemyScore(b, hero))[0];
  }

  #roomHasAlive(roomId, enemies) {
    return enemies.some((enemy) => enemy.roomId === roomId);
  }

  #canAffordUpgrade() {
    if (!this.progression || !this.game) return false;
    const info = this.progression.getInfo();
    for (const [track, cost] of Object.entries(info.nextCosts)) {
      if (info.levels[track] < info.maxLevels[track] && this.game.gold >= cost) return true;
    }
    return false;
  }

  #decide(floor, hero, enemies, time) {
    const game = this.game;
    const px = hero.x;
    const pz = hero.z;
    const dist = (x, z) => distance(px, pz, x, z);
    const inter = floor.interactables;
    const pickups = this.pickups?.getInfo?.() ?? { key: null, potions: [], coins: [] };
    const dungeon = floor.dungeon;
    const currentRoom = dungeon ? roomAtWorld(dungeon, px, pz) : null;
    const fixture = Boolean(floor.fixture);
    const threatRadius = fixture ? Infinity : AI_CONFIG.threatRadius;
    const exitDoorBlocked = Boolean(dungeon
      && inter?.doors?.some((door) => door.roomId === dungeon.exitRoomId
        && (door.locked || door.state !== 'open')));
    const accessibleEnemies = exitDoorBlocked
      ? enemies.filter((enemy) => enemy.roomId !== dungeon.exitRoomId)
      : enemies;

    const threats = accessibleEnemies.filter((enemy) => {
      const d = dist(enemy.x, enemy.z);
      return fixture || enemy.aggro || d < threatRadius || (currentRoom && enemy.roomId === currentRoom.id);
    });
    const nearestThreat = threats.length > 0
      ? [...threats].sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z))[0]
      : null;

    // Low health: retreat from the nearest threat, then drink when safe.
    const potions = game?.hero?.potions ?? hero.potions ?? 0;
    if (!hero.drink && hero.hp <= Math.max(1, hero.maxHp - 1) && potions > 0
      && time >= this.healCooldownUntil) {
      const retreat = nearestThreat && dist(nearestThreat.x, nearestThreat.z) < AI_CONFIG.potionSafeDistance;
      return {
        goal: 'heal',
        reason: retreat ? 'retreat' : 'low-hp',
        key: 'heal',
        target: null,
        retreatFrom: retreat ? { x: nearestThreat.x, z: nearestThreat.z, id: nearestThreat.id } : null,
      };
    }

    if (threats.length > 0) {
      const candidates = threats.filter((enemy) => {
        const key = `enemy:${enemy.id}`;
        return !this.#isBlacklisted(key, time)
          || (enemy.aggro && dist(enemy.x, enemy.z) < 1.6);
      });
      if (candidates.length === 0) {
        // Every nearby threat is blacklisted after a watchdog/stuck event:
        // reposition to open space instead of grinding against an obstacle.
        const dir = this.#chooseRetreatDir(floor, hero, threats);
        return {
          goal: 'explore',
          reason: 'reposition',
          key: 'reposition',
          target: {
            kind: 'room',
            x: hero.x + dir.x * 2.2,
            z: hero.z + dir.z * 2.2,
            stop: 0.35,
          },
        };
      }

      // Keep the current enemy target briefly so small distance changes do not
      // make the hero oscillate between two nearby monsters.
      let enemy = null;
      if (this.target?.kind === 'enemy' && this.target.enemyId !== undefined && time < this.targetLockUntil) {
        const locked = candidates.find((candidate) => candidate.id === this.target.enemyId);
        if (locked) enemy = locked;
      }
      if (!enemy) enemy = this.#pickEnemy(candidates, hero);
      if (enemy) {
        this.targetLockUntil = time + AI_CONFIG.targetLockSeconds;
        return {
          goal: 'clear',
          reason: enemy.keyGuardian || enemy.boss ? 'key-guardian' : 'threat',
          key: `enemy:${enemy.id}`,
          target: {
            kind: 'enemy',
            enemyId: enemy.id,
            enemy,
            x: enemy.x,
            z: enemy.z,
            stop: AI_CONFIG.meleeRange,
          },
        };
      }
    }

    // Fixture room: fight spawned enemies, otherwise stay put.
    if (fixture) {
      return { goal: 'idle', reason: 'fixture-idle', key: 'idle', target: null };
    }

    if (!dungeon) return { goal: 'idle', reason: 'no-dungeon', key: 'idle', target: null };

    const keyRoom = dungeon.rooms.find((room) => room.id === dungeon.keyRoomId) ?? null;

    // Floor-one showcase: open one chest before hunting the key so the hero
    // has a potion for the guardian fight and the first minute stays compact.
    if (game.depth === 1 && game.beats?.chest === undefined && inter?.chests?.length) {
      const chests = inter.chests.filter((chest) => !chest.opened
        && !this.#isBlacklisted(`chest:${chest.id}`, time));
      if (chests.length > 0) {
        const chest = [...chests].sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z))[0];
        const roomEnemies = accessibleEnemies.filter((enemy) => enemy.roomId === chest.roomId);
        if (roomEnemies.length > 0) {
          const enemy = this.#pickEnemy(roomEnemies, hero);
          this.targetLockUntil = time + AI_CONFIG.targetLockSeconds;
          return {
            goal: 'clear',
            reason: 'showcase-chest-room',
            key: `enemy:${enemy.id}`,
            target: {
              kind: 'enemy',
              enemyId: enemy.id,
              enemy,
              x: enemy.x,
              z: enemy.z,
              stop: AI_CONFIG.meleeRange,
            },
          };
        }
        return {
          goal: 'loot',
          reason: 'chest',
          key: `chest:${chest.id}`,
          target: { kind: 'chest', id: chest.id, x: chest.x, z: chest.z, stop: 1.42, interact: true },
        };
      }
    }

    // ---- Key and locked exit flow ------------------------------------------
    if (!game.hasKey) {
      if (pickups.key) {
        return {
          goal: 'loot',
          reason: 'key-pickup',
          key: 'key',
          target: { kind: 'key', x: pickups.key.x, z: pickups.key.z, stop: 0.12, pickup: true },
        };
      }
      if (keyRoom) {
        const keyEnemies = accessibleEnemies.filter((enemy) => enemy.roomId === keyRoom.id);
        if (keyEnemies.length > 0) {
          const keyTarget = keyEnemies.find((enemy) => enemy.keyGuardian || enemy.boss) ?? keyEnemies[0];
          if (!this.#isBlacklisted(`enemy:${keyTarget.id}`, time)) {
            this.targetLockUntil = time + AI_CONFIG.targetLockSeconds;
            return {
              goal: 'clear',
              reason: 'key-guardian',
              key: `enemy:${keyTarget.id}`,
              target: {
                kind: 'enemy',
                enemyId: keyTarget.id,
                enemy: keyTarget,
                x: keyTarget.x,
                z: keyTarget.z,
                stop: AI_CONFIG.meleeRange,
              },
            };
          }
        }
        if ((!this.visitedRooms.has(keyRoom.id) || !game.hasKey)
          && !this.#isBlacklisted(`room:${keyRoom.id}`, time)) {
          return {
            goal: 'explore',
            reason: 'key-room',
            key: `room:${keyRoom.id}`,
            target: { kind: 'room', id: keyRoom.id, x: keyRoom.cx, z: keyRoom.cz, stop: 0.3 },
          };
        }
      }
    }

    // ---- Nearby pickups -----------------------------------------------------
    if (game.hero.potions < 3 && pickups.potions?.length) {
      const currentPotionId = this.target?.kind === 'potion' ? this.target.id : null;
      const potionPool = pickups.potions.filter((entry) => !this.#isBlacklisted(`potion:${entry.id}`, time));
      const potion = potionPool.find((entry) => entry.id === currentPotionId)
        ?? [...potionPool].sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z))[0];
      if (potion && dist(potion.x, potion.z) < AI_CONFIG.lootRadius) {
        return {
          goal: 'loot',
          reason: 'potion',
          key: `potion:${potion.id}`,
          target: { kind: 'potion', id: potion.id, x: potion.x, z: potion.z, stop: 0.22, pickup: true },
        };
      }
    }
    if (pickups.coins?.length) {
      const currentCoinId = this.target?.kind === 'coin' ? this.target.id : null;
      const coinPool = pickups.coins.filter((entry) => !this.#isBlacklisted(`coin:${entry.id}`, time));
      const coin = coinPool.find((entry) => entry.id === currentCoinId)
        ?? [...coinPool].sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z))[0];
      if (coin && dist(coin.x, coin.z) < AI_CONFIG.lootRadius) {
        return {
          goal: 'loot',
          reason: 'coin',
          key: `coin:${coin.id}`,
          target: { kind: 'coin', id: coin.id, x: coin.x, z: coin.z, stop: 0.22, pickup: true },
        };
      }
    }

    // ---- Chests in cleared rooms -------------------------------------------
    if (inter?.chests?.length) {
      const compactFloor = game.depth === 1;
      const chests = inter.chests.filter((chest) => {
        if (chest.opened) return false;
        if (compactFloor && game.beats?.chest !== undefined) return false;
        if (this.#isBlacklisted(`chest:${chest.id}`, time)) return false;
        if (this.#roomHasAlive(chest.roomId, accessibleEnemies)) return false;
        return true;
      });
      if (chests.length > 0) {
        const chest = [...chests].sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z))[0];
        return {
          goal: 'loot',
          reason: 'chest',
          key: `chest:${chest.id}`,
          target: { kind: 'chest', id: chest.id, x: chest.x, z: chest.z, stop: 1.42, interact: true },
        };
      }
    }

    // ---- Exit flow once the key is held ------------------------------------
    if (game.hasKey) {
      const compactFloor = game.depth === 1;
      const chestRooms = new Set(compactFloor && game.beats?.chest !== undefined
        ? []
        : (inter?.chests ?? [])
          .filter((chest) => !chest.opened && !this.#isBlacklisted(`chest:${chest.id}`, time))
          .map((chest) => chest.roomId));
      const pendingRooms = dungeon.rooms.filter((room) => {
        if (room.role === 'exit') return false;
        const needsVisit = !this.visitedRooms.has(room.id) || this.#roomHasAlive(room.id, accessibleEnemies);
        if (!needsVisit) return false;
        return compactFloor ? chestRooms.has(room.id) : true;
      });
      if (pendingRooms.length > 0) {
        const available = pendingRooms.filter((room) => !this.#isBlacklisted(`room:${room.id}`, time));
        const pool = available.length > 0 ? available : pendingRooms;
        const room = [...pool].sort((a, b) => dist(a.cx, a.cz) - dist(b.cx, b.cz))[0];
        const roomEnemies = accessibleEnemies.filter((enemy) => enemy.roomId === room.id);
        if (roomEnemies.length > 0) {
          const enemy = this.#pickEnemy(roomEnemies, hero);
          this.targetLockUntil = time + AI_CONFIG.targetLockSeconds;
          return {
            goal: 'clear',
            reason: 'room-clear',
            key: `enemy:${enemy.id}`,
            target: {
              kind: 'enemy',
              enemyId: enemy.id,
              enemy,
              x: enemy.x,
              z: enemy.z,
              stop: AI_CONFIG.meleeRange,
            },
          };
        }
        return {
          goal: 'explore',
          reason: 'explore-room',
          key: `room:${room.id}`,
          target: { kind: 'room', id: room.id, x: room.cx, z: room.cz, stop: 0.3 },
        };
      }

      const lockedDoor = inter?.doors?.find((door) => door.locked);
      if (lockedDoor) {
        if (!this.#isBlacklisted(`door:${lockedDoor.id}`, time)) {
          return {
            goal: 'unlock',
            reason: 'exit-door',
            key: `door:${lockedDoor.id}`,
            target: {
              kind: 'door',
              id: lockedDoor.id,
              x: lockedDoor.x,
              z: lockedDoor.z,
              stop: 1.12,
              unlock: true,
            },
          };
        }
      }

      if (inter?.shrine && this.#canAffordUpgrade() && !this.#isBlacklisted('shrine', time)) {
        return {
          goal: 'shrine',
          reason: 'upgrade',
          key: 'shrine',
          target: { kind: 'shrine', x: inter.shrine.x, z: inter.shrine.z, stop: 1.62, interact: true },
        };
      }

      if (inter?.stairs && !this.#isBlacklisted('stairs', time)) {
        return {
          goal: 'descend',
          reason: 'stairs',
          key: 'stairs',
          target: { kind: 'stairs', x: inter.stairs.x, z: inter.stairs.z, stop: 0.16 },
        };
      }
    }

    // ---- Explore unvisited rooms -------------------------------------------
    const unvisited = dungeon.rooms.filter((room) => room.role !== 'exit'
      && !this.visitedRooms.has(room.id)
      && !this.#isBlacklisted(`room:${room.id}`, time));
    if (unvisited.length > 0) {
      const room = [...unvisited].sort((a, b) => dist(a.cx, a.cz) - dist(b.cx, b.cz))[0];
      return {
        goal: 'explore',
        reason: 'unvisited-room',
        key: `room:${room.id}`,
        target: { kind: 'room', id: room.id, x: room.cx, z: room.cz, stop: 0.3 },
      };
    }

    if (accessibleEnemies.length > 0) {
      const dir = this.#chooseRetreatDir(floor, hero, accessibleEnemies);
      return {
        goal: 'explore',
        reason: 'reposition',
        key: 'reposition',
        target: {
          kind: 'room',
          x: hero.x + dir.x * 2.2,
          z: hero.z + dir.z * 2.2,
          stop: 0.35,
        },
      };
    }
    return { goal: 'idle', reason: 'nothing-left', key: 'idle', target: null };
  }

  #chooseUpgradeTrack() {
    if (!this.progression || !this.game) return null;
    const info = this.progression.getInfo();
    const gold = this.game.gold;
    const can = (track) => info.levels[track] < info.maxLevels[track] && gold >= info.nextCosts[track];
    const order = [];
    if (this.hero && this.hero.hp < this.hero.maxHp) order.push('vitality');
    if ((info.levels.blade ?? 0) <= (info.levels.torch ?? 0)) order.push('blade', 'torch');
    else order.push('torch', 'blade');
    order.push('vitality');
    return order.find(can) ?? null;
  }

  #nearestEnemy(hero, enemies) {
    let best = null;
    let bestDistance = Infinity;
    for (const enemy of enemies) {
      const d = distance(hero.x, hero.z, enemy.x, enemy.z);
      if (d < bestDistance) {
        bestDistance = d;
        best = enemy;
      }
    }
    return best;
  }

  #canDodge(hero) {
    if (this.dodgeCooldown > 0 || hero.dodgeCooldown > 0) return false;
    if (hero.dead || hero.action === 'dodge' || hero.action === 'drink' || hero.action === 'flinch') return false;
    if (typeof hero.isInvulnerable === 'function' && hero.isInvulnerable()) return false;
    if (hero.action === 'attack' && hero.attack) {
      const def = COMBO_STEPS[hero.attack.step] ?? COMBO_STEPS[0];
      if (hero.attack.time < def.windup + def.active - 1e-6) return false;
    }
    return true;
  }

  #trapDanger(trap) {
    return trap.kind === 'blade' ? 2.15 : 1.1;
  }

  #pointSafe(floor, hero, x, z, extraTrapMargin = 0.05) {
    const collision = this.collision ?? floor.collision;
    if (collision && !collision.isFree(x, z, hero.radius ?? 0.26)) return false;
    const traps = floor.traps?.traps ?? [];
    for (const trap of traps) {
      if (distance(x, z, trap.x, trap.z) < this.#trapDanger(trap) + extraTrapMargin) return false;
    }
    return true;
  }

  #chooseDodgeDir(floor, hero, enemy, reason) {
    const away = normalize(hero.x - enemy.x, hero.z - enemy.z);
    if (away.length < 1e-6) {
      const fx = Math.sin(enemy.facing ?? 0);
      const fz = Math.cos(enemy.facing ?? 0);
      away.x = -fx;
      away.z = -fz;
      away.length = 1;
    }
    const perpA = { x: -away.z, z: away.x };
    const perpB = { x: away.z, z: -away.x };
    let candidates;
    if (enemy.boss && enemy.attackType === 'charge') {
      const fx = Math.sin(enemy.facing ?? 0);
      const fz = Math.cos(enemy.facing ?? 0);
      candidates = [{ x: -fz, z: fx }, { x: fz, z: -fx }];
    } else if (enemy.boss) {
      candidates = [away, perpA, perpB];
    } else if (enemy.kind === 'skeleton') {
      // Roll through/flank the skeleton so the locked swing misses and the
      // hero ends close enough to punish the recovery.
      const toward = normalize(enemy.x - hero.x, enemy.z - hero.z);
      const throughA = rotateDir(toward, 0.38);
      const throughB = rotateDir(toward, -0.38);
      candidates = [throughA, throughB, perpA, perpB, away];
    } else if (reason === 'pack') {
      candidates = [away, perpA, perpB];
    } else {
      candidates = [away, perpA, perpB];
    }
    for (const dir of candidates) {
      const length = Math.hypot(dir.x, dir.z);
      if (length < 1e-6) continue;
      const nx = dir.x / length;
      const nz = dir.z / length;
      if (this.#pointSafe(floor, hero, hero.x + nx * 1.15, hero.z + nz * 1.15)) {
        return { x: nx, z: nz };
      }
    }
    const fallback = candidates[0];
    return normalize(fallback.x, fallback.z);
  }

  #detectDodgeThreat(floor, hero, enemies) {
    let best = null;
    const consider = (enemy, reason, priority) => {
      if (!enemy) return;
      if (!best || priority > best.priority) best = { enemy, reason, priority };
    };
    for (const enemy of enemies) {
      const dist = distance(hero.x, hero.z, enemy.x, enemy.z);
      if (dist > 5.4) continue;
      if (enemy.boss) {
        if (enemy.state === 'windup') {
          const threshold = enemy.attackType === 'charge' ? AI_CONFIG.bossChargeDodge : AI_CONFIG.bossTelegraphDodge;
          if ((enemy.telegraph ?? 0) >= threshold) {
            const reach = (enemy.telegraphRadius ?? 3) + (hero.radius ?? 0.26)
              + (enemy.attackType === 'charge' ? 1.5 : 0.7);
            if (dist <= reach) consider(enemy, `boss-${enemy.attackType ?? 'attack'}`, 6);
          }
        }
      } else if (enemy.state === 'windup' && (enemy.telegraph ?? 0) >= AI_CONFIG.enemyTelegraphDodge) {
        if (enemy.kind === 'skeleton' && dist <= 1.95) consider(enemy, 'skeleton-windup', 5);
        else if (enemy.kind === 'slime' && dist <= 2.05) consider(enemy, 'slime-windup', 4);
        else if (enemy.kind === 'rat' && dist > 1.72 && dist <= 2.7) consider(enemy, 'rat-windup', 4);
      } else if (enemy.kind === 'rat' && enemy.state === 'swing' && dist <= 1.55) {
        consider(enemy, 'rat-dash', 4);
      }
    }
    return best;
  }

  #startAIDodge(floor, hero, enemy, reason, intent, time) {
    const dir = this.#chooseDodgeDir(floor, hero, enemy, reason);
    intent.moveX = dir.x;
    intent.moveZ = dir.z;
    intent.dodgePressed = true;
    this.dodgePresses += 1;
    this.dodgeCooldown = AI_CONFIG.dodgeInterval;
    this.lastDodgeReason = reason;
    this.lastDodgeAt = time;
    this.avoidTimer = 0;
    return dir;
  }

  #chooseRetreatDir(floor, hero, enemies) {
    let dx = 0;
    let dz = 0;
    for (const enemy of enemies) {
      const d = distance(hero.x, hero.z, enemy.x, enemy.z);
      if (d < 4.8 && d > 1e-4) {
        const weight = Math.pow((4.8 - d) / 4.8, 1.4);
        dx += ((hero.x - enemy.x) / d) * weight;
        dz += ((hero.z - enemy.z) / d) * weight;
      }
    }
    if (Math.hypot(dx, dz) < 1e-5) {
      dx = -Math.sin(hero.facing ?? 0);
      dz = -Math.cos(hero.facing ?? 0);
    }
    const base = normalize(dx, dz);
    const offsets = [0, 0.55, -0.55, 1.1, -1.1, 1.7, -1.7, 2.5, -2.5];
    for (const offset of offsets) {
      const dir = rotateDir(base, offset);
      const length = Math.hypot(dir.x, dir.z);
      if (length < 1e-6) continue;
      const nx = dir.x / length;
      const nz = dir.z / length;
      if (this.#pointSafe(floor, hero, hero.x + nx * 1.15, hero.z + nz * 1.15)) {
        return { x: nx, z: nz };
      }
    }
    return { x: base.x, z: base.z };
  }

  #avoidTraps(floor, hero, moveX, moveZ) {
    const traps = floor.traps?.traps ?? [];
    const dangerous = traps.filter((trap) => trap.kind === 'spikes'
      && (trap.state === 'warning' || trap.state === 'active'));
    if (dangerous.length === 0) {
      this.wasAvoidingTrap = false;
      return { x: moveX, z: moveZ };
    }
    const collision = this.collision ?? floor.collision;
    const radius = hero.radius ?? 0.26;
    const dangerRadius = 1.32;
    const stepDist = 0.45;
    const clearanceAt = (x, z) => {
      if (collision && !collision.isFree(x, z, radius)) return -Infinity;
      let clearance = Infinity;
      for (const trap of dangerous) {
        clearance = Math.min(clearance, distance(x, z, trap.x, trap.z) - dangerRadius);
      }
      return clearance;
    };
    const heroClear = clearanceAt(hero.x, hero.z);
    const nextClear = clearanceAt(hero.x + moveX * stepDist, hero.z + moveZ * stepDist);
    if (heroClear >= 0 && nextClear >= 0) {
      this.wasAvoidingTrap = false;
      return { x: moveX, z: moveZ };
    }

    let ax = 0;
    let az = 0;
    for (const trap of dangerous) {
      const dx = hero.x - trap.x;
      const dz = hero.z - trap.z;
      const d = Math.hypot(dx, dz);
      if (d < dangerRadius + 0.8 && d > 1e-4) {
        const weight = (dangerRadius + 0.8 - d) / (dangerRadius + 0.8);
        ax += (dx / d) * weight;
        az += (dz / d) * weight;
      }
    }
    const desired = normalize(moveX, moveZ);
    const away = normalize(ax, az);
    const reference = desired.length > 1e-4 ? desired : away;
    const candidates = [];
    if (desired.length > 1e-4) candidates.push(desired);
    if (away.length > 1e-4) candidates.push(away);
    for (const angle of [0.55, -0.55, 1.1, -1.1, 1.6, -1.6, 2.4, -2.4]) {
      const dir = rotateDir(reference, angle);
      candidates.push(normalize(dir.x, dir.z));
    }
    let bestSafe = null;
    let bestSafeAlign = -Infinity;
    for (const dir of candidates) {
      if (dir.length < 1e-4) continue;
      const nx = hero.x + dir.x * stepDist;
      const nz = hero.z + dir.z * stepDist;
      if (clearanceAt(nx, nz) >= 0) {
        const align = dir.x * desired.x + dir.z * desired.z;
        if (align > bestSafeAlign) {
          bestSafeAlign = align;
          bestSafe = dir;
        }
      }
    }
    if (bestSafe && (bestSafeAlign > 0.15 || heroClear < 0)) {
      if (!this.wasAvoidingTrap) this.trapAvoids += 1;
      this.wasAvoidingTrap = true;
      return { x: bestSafe.x, z: bestSafe.z };
    }
    if (heroClear < 0) {
      // Standing in a firing plate: escape along the clearest direction.
      let best = null;
      let bestClear = -Infinity;
      for (const dir of candidates) {
        if (dir.length < 1e-4) continue;
        const nx = hero.x + dir.x * stepDist;
        const nz = hero.z + dir.z * stepDist;
        if (collision && !collision.isFree(nx, nz, radius)) continue;
        const clear = clearanceAt(nx, nz);
        if (clear > bestClear) {
          bestClear = clear;
          best = dir;
        }
      }
      if (best) {
        if (!this.wasAvoidingTrap) this.trapAvoids += 1;
        this.wasAvoidingTrap = true;
        return { x: best.x, z: best.z };
      }
    }
    // No safe progress right now: hold position until the spikes retract.
    this.wasAvoidingTrap = true;
    return { x: 0, z: 0 };
  }

  #refreshPath(floor, hero, target, time) {
    const nav = floor.navGrid;
    if (!nav || !target) {
      this.path = null;
      return;
    }
    const result = nav.findPath(
      { x: hero.x, z: hero.z },
      { x: target.x, z: target.z },
      { allowPartial: true, smooth: true },
    );
    this.repaths += 1;
    this.path = result.points ?? [];
    this.pathIndex = 0;
    this.pathReached = Boolean(result.reached);
    this.pathKey = this.goalKey;
    this.repathTimer = target.kind === 'enemy' ? AI_CONFIG.pathRefreshEnemy : AI_CONFIG.pathRefreshStatic;
  }

  #followTarget(floor, hero, target, time, dt) {
    const nav = floor.navGrid;
    const dx = target.x - hero.x;
    const dz = target.z - hero.z;
    const distanceToTarget = Math.hypot(dx, dz);
    const stop = target.stop ?? 0.35;
    if (distanceToTarget <= stop) return { moveX: 0, moveZ: 0, inRange: true };

    const directKinds = new Set(['enemy', 'key', 'potion', 'coin', 'stairs', 'room', 'keyRoom']);
    const direct = directKinds.has(target.kind) && nav
      && nav.lineOfSight({ x: hero.x, z: hero.z }, { x: target.x, z: target.z }, { allowHazards: false });
    if (direct) {
      const dir = normalize(dx, dz);
      return { moveX: dir.x, moveZ: dir.z, inRange: false };
    }

    if (!this.path || this.pathKey !== this.goalKey || this.repathTimer <= 0 || !this.path.length) {
      this.#refreshPath(floor, hero, target, time);
    }
    if (!this.path || this.path.length === 0) {
      return { moveX: 0, moveZ: 0, inRange: false };
    }
    if (!this.pathReached && target.kind !== 'enemy') {
      // Static target has no walkable route (e.g. chest boxed in by props):
      // skip it for a long while instead of grinding against the obstacle.
      this.#blacklist(this.goalKey, time + 60);
      this.path = null;
      this.pathIndex = 0;
      this.pathKey = null;
      return { moveX: 0, moveZ: 0, inRange: false };
    }
    while (this.pathIndex < this.path.length - 1) {
      const point = this.path[this.pathIndex];
      if (distance(hero.x, hero.z, point.x, point.z) < 0.3) this.pathIndex += 1;
      else break;
    }
    let point = this.path[this.pathIndex] ?? this.path[this.path.length - 1];
    if (distance(hero.x, hero.z, point.x, point.z) < 0.12 && this.pathIndex < this.path.length - 1) {
      this.pathIndex += 1;
      point = this.path[this.pathIndex];
    }
    const dir = normalize(point.x - hero.x, point.z - hero.z);
    return { moveX: dir.x, moveZ: dir.z, inRange: false };
  }

  update(dt, time) {
    if (!this.enabled()) return;
    const game = this.game;
    const hero = this.hero;
    if (!game || !hero) return;
    if (game.gameState !== 'playing' || game.mode !== 'attract') return;
    const floor = this.getFloor?.();
    if (!floor) return;

    this.#pruneBlacklist(time);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.repathTimer = Math.max(0, this.repathTimer - dt);
    this.avoidTimer = Math.max(0, this.avoidTimer - dt);

    const intent = game.intent;
    intent.moveX = 0;
    intent.moveZ = 0;
    intent.preferredUpgrade = null;

    if (hero.dead) {
      this.#recordGoal('idle', 'dead', 'idle', time);
      game.goal = this.goal;
      return;
    }

    // Track room/corridor entry as meaningful exploration progress.
    if (floor.dungeon) {
      const room = roomAtWorld(floor.dungeon, hero.x, hero.z);
      if (room && room.id !== this.currentRoomId) {
        this.currentRoomId = room.id;
        this.visitedRooms.add(room.id);
        this.#onProgress('room');
      }
    }

    const enemies = floor.enemies
      ? [...floor.enemies.enemies.values()].filter((enemy) => enemy.alive)
      : [];

    let decision = this.#decide(floor, hero, enemies, time);
    if (decision.goal === 'idle') {
      this.progressAge = 0;
      game.progressAge = 0;
    } else {
      this.progressAge += dt;
      if (this.progressAge > this.maxProgressAge) this.maxProgressAge = this.progressAge;
      game.progressAge = this.progressAge;
      if (this.progressAge >= AI_CONFIG.watchdogSeconds) {
        this.#triggerWatchdog(floor, time);
        decision = this.#decide(floor, hero, enemies, time);
      }
    }
    this.#recordGoal(decision.goal, decision.reason, decision.key, time);
    game.goal = this.goal;
    this.target = decision.target;
    let target = decision.target;

    if (decision.goal !== 'heal') this.retreatTime = 0;
    if (hero.drink) {
      this.lastBranch = 'drink';
      this.#recordGoal('heal', 'drinking', 'heal', time);
      game.goal = this.goal;
      this.target = null;
      return;
    }

    if (decision.goal === 'heal') {
      this.lastBranch = 'heal';
      const nearest = this.#nearestEnemy(hero, enemies);
      const nearestDist = nearest ? distance(hero.x, hero.z, nearest.x, nearest.z) : Infinity;
      if (nearestDist < AI_CONFIG.potionSafeDistance) {
        if (this.lastHealReason !== 'retreat') {
          this.potionsRetreats += 1;
          this.lastHealReason = 'retreat';
        }
        const dodgeThreat = this.#detectDodgeThreat(floor, hero, enemies);
        if (dodgeThreat && this.#canDodge(hero)) {
          this.#startAIDodge(floor, hero, dodgeThreat.enemy, `heal-${dodgeThreat.reason}`, intent, time);
          return;
        }
        const dir = this.#chooseRetreatDir(floor, hero, enemies);
        const avoided = this.#avoidTraps(floor, hero, dir.x, dir.z);
        const norm = clampMagnitude(avoided.x, avoided.z, 1);
        intent.moveX = norm.x;
        intent.moveZ = norm.z;
        this.retreatTime += dt;
        if (this.retreatTime > 1.5) {
          // Cornered/surrounded: stop kiting forever and fight for breathing room.
          this.healCooldownUntil = time + 2.5;
          this.retreatTime = 0;
          this.lastHealReason = 'gave-up';
        }
        this.lastPos.x = hero.x;
        this.lastPos.z = hero.z;
        return;
      }
      this.retreatTime = 0;
      if (this.attackCooldown <= 0 && (game.hero.potions ?? hero.potions) > 0
        && (hero.action === 'idle' || hero.action === 'walk')) {
        intent.potionPressed = true;
        this.potionPresses += 1;
        this.lastHealReason = 'drink';
        this.attackCooldown = 0.12;
      }
      this.lastPos.x = hero.x;
      this.lastPos.z = hero.z;
      return;
    }

    if (!target) {
      this.lastBranch = 'no-target';
      this.lastPos.x = hero.x;
      this.lastPos.z = hero.z;
      return;
    }

    // Resolve moving enemy targets to their live position.
    if (target.kind === 'enemy') {
      const live = floor.enemies?.enemies?.get(target.enemyId);
      if (!live || !live.alive) {
        this.lastBranch = 'dead-target';
        this.path = null;
        this.targetLockUntil = 0;
        return;
      }
      target = { ...target, enemy: live, x: live.x, z: live.z };
      this.target = target;
      if (live.kind !== 'skeleton' || live.state !== 'chase') {
        this.holdTimer = 0;
        this.holdEnemyId = null;
      }
    }

    // Reactive dodge: late enough that telegraphs cannot re-aim, early enough
    // for the roll i-frames to cover the swing. On the first floor the demo
    // deliberately eats one telegraphed hit while healthy and holding a potion
    // so the showcase includes damage, retreat, and potion use before turning
    // fully evasive.
    const showcaseTakeHit = game.depth === 1 && game.beats?.damage === undefined
      && hero.hp > Math.max(1, hero.maxHp - 2)
      && (game.hero.potions ?? hero.potions ?? 0) > 0;
    if (enemies.length > 0) {
      const dodgeThreat = this.#detectDodgeThreat(floor, hero, enemies);
      if (dodgeThreat && showcaseTakeHit) {
        const dir = normalize(dodgeThreat.enemy.x - hero.x, dodgeThreat.enemy.z - hero.z);
        intent.moveX = dir.x * 0.7;
        intent.moveZ = dir.z * 0.7;
        this.lastBranch = 'showcase-hit';
        this.lastIntent = {
          moveX: Number(intent.moveX.toFixed(3)),
          moveZ: Number(intent.moveZ.toFixed(3)),
          attack: false,
          interact: false,
        };
        return;
      }
      if (dodgeThreat && this.#canDodge(hero)) {
        this.lastBranch = `dodge:${dodgeThreat.reason}`;
        this.#startAIDodge(floor, hero, dodgeThreat.enemy, dodgeThreat.reason, intent, time);
        return;
      }
    }

    const dx = target.x - hero.x;
    const dz = target.z - hero.z;
    const dist = Math.hypot(dx, dz);
    const stop = target.stop ?? 0.35;
    const inRange = dist <= stop;

    let moveX = 0;
    let moveZ = 0;
    let wantAttack = false;
    let wantInteract = false;

    if (target.kind === 'enemy') {
      const enemy = target.enemy;
      this.lastBranch = `enemy:${enemy.kind}:${enemy.state}:${enemy.guarding ? 'guard' : 'open'}`;
      const enemyDx = enemy.x - hero.x;
      const enemyDz = enemy.z - hero.z;
      const enemyDist = Math.hypot(enemyDx, enemyDz);
      const toEnemy = normalize(enemyDx, enemyDz);
      let debugGuarding = null;
      let debugFacingErr = null;
      const hasLos = floor.navGrid
        ? floor.navGrid.lineOfSight({ x: hero.x, z: hero.z }, { x: enemy.x, z: enemy.z }, { allowHazards: false })
        : true;
      const chase = () => {
        if (hasLos) {
          moveX = toEnemy.x;
          moveZ = toEnemy.z;
        } else {
          const follow = this.#followTarget(floor, hero, {
            kind: 'enemy',
            x: enemy.x,
            z: enemy.z,
            stop: 0.2,
          }, time, dt);
          moveX = follow.moveX;
          moveZ = follow.moveZ;
        }
      };
      let allowAttack = true;

      if (enemy.boss) {
        if (enemy.state === 'windup' || enemy.state === 'swing') {
          allowAttack = false;
          const away = normalize(hero.x - enemy.x, hero.z - enemy.z);
          const keepOut = (enemy.telegraphRadius ?? 3) + 0.8;
          if (enemyDist < keepOut) {
            moveX = away.x;
            moveZ = away.z;
          }
        } else if (enemyDist > stop) {
          chase();
        } else {
          moveX = toEnemy.x * 0.18;
          moveZ = toEnemy.z * 0.18;
        }
      } else if (enemy.kind === 'skeleton') {
        const toHeroAngle = Math.atan2(hero.x - enemy.x, hero.z - enemy.z);
        const facingErr = Math.abs(angleDelta(enemy.facing, toHeroAngle));
        const guarding = enemy.guarding && enemy.guardBrokenTimer <= 0
          && enemy.state !== 'recover' && enemy.state !== 'windup' && enemy.state !== 'swing';
        debugGuarding = guarding;
        debugFacingErr = facingErr;
        if (enemy.state === 'windup' || enemy.state === 'swing') {
          allowAttack = false;
          if (showcaseTakeHit) {
            moveX = toEnemy.x;
            moveZ = toEnemy.z;
          } else {
            const away = normalize(hero.x - enemy.x, hero.z - enemy.z);
            if (enemyDist < 1.9) {
              moveX = away.x;
              moveZ = away.z;
            }
          }
        } else if (enemy.state === 'recover' || enemy.stagger > 0 || enemy.guardBrokenTimer > 0 || !guarding) {
          allowAttack = true;
          this.holdTimer = 0;
          if (enemyDist > stop) {
            chase();
          } else {
            moveX = toEnemy.x * 0.18;
            moveZ = toEnemy.z * 0.18;
          }
        } else if (!hasLos) {
          // Walk around cover instead of waiting on the wrong side of a wall.
          allowAttack = false;
          this.holdTimer = 0;
          chase();
        } else if (facingErr > 1.72 && enemyDist <= 1.7) {
          allowAttack = true;
          this.holdTimer = 0;
          if (enemyDist > stop) {
            chase();
          } else {
            moveX = toEnemy.x * 0.18;
            moveZ = toEnemy.z * 0.18;
          }
        } else if (enemy.attackCooldown > 0.12 && enemyDist <= 1.75) {
          // Guard-break combo window: chain into the heavy finisher.
          allowAttack = true;
          this.holdTimer = 0;
          if (enemyDist > stop) {
            chase();
          } else {
            moveX = toEnemy.x * 0.18;
            moveZ = toEnemy.z * 0.18;
          }
        } else if (enemyDist > 1.55) {
          allowAttack = false;
          this.holdTimer = 0;
          chase();
        } else if (enemyDist < 1.28) {
          allowAttack = false;
          this.holdTimer = 0;
          const away = normalize(hero.x - enemy.x, hero.z - enemy.z);
          moveX = away.x;
          moveZ = away.z;
        } else {
          // Bait the wind-up; if it never comes (blocked/cornered), break the
          // deadlock with a guard-break combo after a short beat.
          allowAttack = false;
          if (this.holdEnemyId !== enemy.id) {
            this.holdEnemyId = enemy.id;
            this.holdTimer = 0;
          }
          this.holdTimer += dt;
          if (this.holdTimer > 0.45) {
            allowAttack = true;
            this.holdTimer = 0;
            moveX = toEnemy.x * 0.18;
            moveZ = toEnemy.z * 0.18;
          } else {
            moveX = 0;
            moveZ = 0;
          }
        }
      } else {
        // Rats and slimes: chase into range and swing; dodges cover wind-ups.
        allowAttack = true;
        if (enemyDist > stop) {
          chase();
        } else {
          moveX = toEnemy.x * 0.18;
          moveZ = toEnemy.z * 0.18;
        }
      }

      this.lastCombatDebug = {
        hasLos,
        enemyDist: Number(enemyDist.toFixed(3)),
        enemyState: enemy.state,
        guarding: debugGuarding,
        facingErr: debugFacingErr === null ? null : Number(debugFacingErr.toFixed(3)),
        holdTimer: Number(this.holdTimer.toFixed(3)),
        allowAttack,
        moveX: Number(moveX.toFixed(3)),
        moveZ: Number(moveZ.toFixed(3)),
      };
      if (allowAttack && this.attackCooldown <= 0) {
        if (hero.action === 'attack' && hero.attack) {
          if (!hero.attack.queued) {
            const nextStep = (hero.attack.step + 1) % COMBO_STEPS.length;
            const nextDef = COMBO_STEPS[nextStep];
            const angleErr = Math.abs(angleDelta(
              hero.attack.facing,
              Math.atan2(enemy.x - hero.x, enemy.z - hero.z),
            ));
            if (enemyDist <= nextDef.range + enemy.radius + 0.06 && angleErr <= nextDef.arcHalf * 0.92) {
              wantAttack = true;
              this.comboQueues += 1;
              this.attackCooldown = 0.07;
            }
          }
        } else if ((hero.action === 'idle' || hero.action === 'walk')
          && enemyDist <= COMBO_STEPS[0].range + enemy.radius + 0.03) {
          wantAttack = true;
          this.attackStarts += 1;
          this.attackCooldown = 0.07;
        }
      }
      if (wantAttack) this.attackPresses += 1;
    } else if (inRange) {
      this.lastBranch = `nav:${target.kind}`;
      if (target.interact && !target.unlock) wantInteract = true;
      if (target.unlock) wantInteract = true;
      if (target.kind === 'shrine') intent.preferredUpgrade = this.#chooseUpgradeTrack();
    } else {
      this.lastBranch = `nav:${target.kind}`;
      const follow = this.#followTarget(floor, hero, target, time, dt);
      moveX = follow.moveX;
      moveZ = follow.moveZ;
    }

    // Local avoidance: steer around nearby non-target monsters when travelling.
    if (target.kind !== 'enemy' && (moveX !== 0 || moveZ !== 0)) {
      let avoidX = 0;
      let avoidZ = 0;
      for (const enemy of enemies) {
        const ex = hero.x - enemy.x;
        const ez = hero.z - enemy.z;
        const ed = Math.hypot(ex, ez);
        if (ed > 0.001 && ed < 0.95) {
          const strength = (0.95 - ed) / 0.95;
          avoidX += (ex / ed) * strength;
          avoidZ += (ez / ed) * strength;
        }
      }
      if (avoidX !== 0 || avoidZ !== 0) {
        moveX += avoidX * 0.75;
        moveZ += avoidZ * 0.75;
      }
    }

    const trapAdjusted = this.#avoidTraps(floor, hero, moveX, moveZ);
    moveX = trapAdjusted.x;
    moveZ = trapAdjusted.z;

    // Stuck detection: compare displacement against an anchor over a short
    // window so micro-oscillation against a prop/trap still counts as stuck.
    const desired = Math.hypot(moveX, moveZ);
    const moved = distance(this.lastPos.x, this.lastPos.z, hero.x, hero.z);
    this.lastPos.x = hero.x;
    this.lastPos.z = hero.z;
    const canStuck = desired > 0.1 && hero.action !== 'attack' && hero.action !== 'dodge' && hero.action !== 'drink';
    if (canStuck) {
      const anchorDist = distance(this.stuckAnchor.x, this.stuckAnchor.z, hero.x, hero.z);
      if (anchorDist > 0.2) {
        this.stuckAnchor = { x: hero.x, z: hero.z };
        this.stuckTimer = 0;
      } else {
        this.stuckTimer += dt;
      }
      if (this.stuckTimer >= AI_CONFIG.stuckLimit) {
        this.stuckTimer = 0;
        this.stuckAnchor = { x: hero.x, z: hero.z };
        this.stuckEvents += 1;
        this.stuckBurst += 1;
        const dir = normalize(moveX, moveZ);
        const side = this.rng.chance(0.5) ? 1 : -1;
        this.avoidDir = { x: -dir.z * side, z: dir.x * side };
        this.avoidTimer = 0.42;
        this.path = null;
        this.pathKey = null;
        this.repathTimer = 0;
        if (this.stuckBurst >= 2) {
          this.#blacklist(this.goalKey, time + 2.5);
          this.stuckBurst = 0;
        }
      }
    } else {
      this.stuckTimer = 0;
      this.stuckAnchor = { x: hero.x, z: hero.z };
    }
    this.stuckTime = this.stuckTimer;
    if (this.avoidTimer > 0 && this.avoidDir) {
      moveX = this.avoidDir.x;
      moveZ = this.avoidDir.z;
    }

    const clamped = clampMagnitude(moveX, moveZ, 1);
    intent.moveX = clamped.x;
    intent.moveZ = clamped.z;
    if (wantAttack) intent.attackPressed = true;
    if (wantInteract) intent.interactPressed = true;
    this.lastIntent = {
      moveX: Number(intent.moveX.toFixed(3)),
      moveZ: Number(intent.moveZ.toFixed(3)),
      attack: Boolean(intent.attackPressed),
      interact: Boolean(intent.interactPressed),
    };
  }

  /** Drop the current plan/path so the AI re-plans from the hero's position. */
  resetPlan() {
    this.goal = 'idle';
    this.goalReason = 'handover';
    this.goalKey = 'idle';
    this.target = null;
    this.targetLockUntil = 0;
    this.path = null;
    this.pathIndex = 0;
    this.pathKey = null;
    this.pathReached = false;
    this.repathTimer = 0;
    this.attackCooldown = 0;
    this.dodgeCooldown = 0;
    this.avoidTimer = 0;
    this.avoidDir = null;
    this.stuckTimer = 0;
    this.stuckAnchor = { x: this.hero?.x ?? 0, z: this.hero?.z ?? 0 };
    this.progressAge = 0;
    this.recentGoalKeys = [];
    this.blacklist.clear();
    this.lastBranch = 'handover';
    if (this.game) {
      this.game.progressAge = 0;
      this.game.goal = 'idle';
    }
  }

  getInfo() {
    const floor = this.getFloor?.();
    const target = this.target;
    let liveTarget = null;
    if (target) {
      if (target.kind === 'enemy' && target.enemyId !== undefined) {
        const live = floor?.enemies?.enemies?.get(target.enemyId);
        if (live) {
          liveTarget = {
            kind: 'enemy',
            enemyId: target.enemyId,
            enemyKind: live.kind,
            x: Number(live.x.toFixed(3)),
            z: Number(live.z.toFixed(3)),
          };
        }
      } else {
        liveTarget = {
          kind: target.kind,
          id: target.id ?? null,
          x: Number((target.x ?? 0).toFixed(3)),
          z: Number((target.z ?? 0).toFixed(3)),
        };
      }
    }
    return {
      enabled: Boolean(this.enabled()),
      active: Boolean(this.enabled()) && this.game?.mode === 'attract' && this.game?.gameState === 'playing',
      goal: this.goal,
      goalReason: this.goalReason,
      goalKey: this.goalKey,
      target: liveTarget,
      progressAge: Number(this.progressAge.toFixed(4)),
      maxProgressAge: Number(this.maxProgressAge.toFixed(4)),
      watchdogTriggers: this.watchdogTriggers,
      stuckEvents: this.stuckEvents,
      oscillationEvents: this.oscillationEvents,
      goalSwitches: this.goalSwitches,
      repaths: this.repaths,
      pathPoints: this.path ? this.path.length : 0,
      pathIndex: this.pathIndex,
      pathReached: this.pathReached,
      blacklist: [...this.blacklist.entries()].map(([key, until]) => ({
        key,
        secondsLeft: Number(Math.max(0, until - (this.game?.time ?? 0)).toFixed(2)),
      })),
      visitedRooms: [...this.visitedRooms],
      currentRoom: this.currentRoomId,
      lastProgressEvent: this.lastProgressEvent,
      lastWatchdogGoal: this.lastWatchdogGoal,
      lastOscillation: this.lastOscillation,
      lastBranch: this.lastBranch,
      preferredUpgrade: this.#chooseUpgradeTrack(),
      lastCombatDebug: this.lastCombatDebug,
      lastIntent: { ...this.lastIntent },
      attackPresses: this.attackPresses,
      attackStarts: this.attackStarts,
      comboQueues: this.comboQueues,
      potionPresses: this.potionPresses,
      dodgePresses: this.dodgePresses,
      trapAvoids: this.trapAvoids,
      potionsRetreats: this.potionsRetreats,
      guardBrokenSeen: this.guardBrokenSeen,
      lastDodgeReason: this.lastDodgeReason,
      lastDodgeAt: this.lastDodgeAt,
      lastHealReason: this.lastHealReason,
      retreatTime: Number(this.retreatTime.toFixed(3)),
      dodgeCooldown: Number(this.dodgeCooldown.toFixed(3)),
      stuckTime: Number(this.stuckTime.toFixed(3)),
      avoidTimer: Number(this.avoidTimer.toFixed(3)),
      targetLockUntil: Number(this.targetLockUntil.toFixed(3)),
    };
  }
}
