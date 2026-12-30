// Attract-mode AI. It reads simulation state and writes only Intent fields, so
// every movement, attack, dodge, item, and interaction runs through the same
// contestant body, physics, collision, and combat rules as a human player.

import { deriveSeed, RNG } from '../core/rng.js';
import { roomAtWorld } from '../world/dungeon.js';
import { suitsRace } from './arms.js';
import { PLAYERS, PersonHabits, SWAP } from './botPerson.js';
import { errandCommand, errandGoal } from './botErrands.js';
import { insideOf, pickAddendum, pickDoor, starOf, wantsEncore } from './botSeason.js';
import { movingDanger, safeSpot } from './botSense.js';
import { chooseSkill } from './botSkills.js';
import { lampWorth } from './botLamp.js';
import { placeToPlay } from './botBill.js';
import { coverWorth } from './botCook.js';
import { PIECE_STOP, pieceWorth } from './botPlate.js';
import { PROP_STOP, hugOf, openOnes, propWorth } from './botShow.js';
import { switchWorth } from './botSwitch.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { itemById } from './items.js';
import { countOf } from './pack.js';
import { dodgeCost } from './stats.js';
import { PLAYS } from './plays/index.js';
import { covers, telegraphOf } from './telegraph.js';
import { shutUnder } from './tide.js';
import { greenAt, isManned } from './holding.js';
import { adviceOn } from './turf.js';

export const AI_CONFIG = Object.freeze({
  watchdogSeconds: 6,
  gain: 0.5, // This much less of the way left than ever before is progress.
  progressDecay: 0,
  targetLockSeconds: 0.55,
  attackInterval: 0.15,
  meleeRange: 1.22,
  threatRadius: 4.8,
  healSafeDistance: 2.3,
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
  waveDodge: 1.1, // It rolls when the edge of a wave is this near.
  trapAvoidMargin: 0.7,
  doorReach: 1.35, // It opens a shut door this near, as any on its way will be.
});

/** How far off its line a foe may stand for a shot to be worth following with another. */
const SHOT_HALF = 0.35;
const PROGRESS_EVENTS = [
  'hit',
  'kill',
  'guardBroken',
  'coinCollected',
  'itemPicked',
  'itemUsed',
  'keyCollected',
  'chestOpened',
  'doorOpened',
  'doorUnlocked',
  'stairsReached',
  'floorChanged',
  'chamberChanged',
  'runStarted',
  'enemySwing',
  'torchRecoil',
  'segmentStarted',
  'segmentOn',
  'markHit',
  'markMissed',
];

/** Whether an item gives its user Health, and this contestant can use it. */
function heals({ derived }, itemId) {
  const item = itemById(itemId);
  return item?.use === 'restorative' && item.effects.some(({ kind, hp }) => kind === 'restore' && hp > 0)
    && !(item.needs && derived.stats[item.needs.stat] < item.needs.min);
}

/** Whether the belt has something on it that would. */
function canHeal(contestant) {
  const { belt, items } = contestant.sheet;
  if (contestant.body.house?.healing === false) return false;
  return countOf(items, belt.restorative) > 0 && heals(contestant, belt.restorative);
}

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

/** Whether a fight has the doors barred. The way in to a season's room is shut behind whoever came by it, for good, and says nothing. */
const isShutIn = ({ interactables }) => Boolean(interactables?.doors?.some(({ barred, way }) => barred && way !== 'in'));

export class AIController {
  constructor({
    game,
    getFloor,
    pickups = null,
    collision = null,
    fields = null,
    enabled = () => true,
    seed = null,
    person = null, // Which of the PLAYERS of botPerson.js it plays as, if any.
  }) {
    this.game = game;
    this.getFloor = getFloor;
    this.pickups = pickups;
    this.collision = collision;
    this.fields = fields;
    this.enabled = typeof enabled === 'function' ? enabled : () => Boolean(enabled);
    this.rng = new RNG(seed ?? deriveSeed(game.runSeed, 'ai'));
    /** On a floor that gangs hold, the names of the blocks it takes, in that order, before it goes for the tower. */
    this.blockOrder = null;
    /** How it plays a gravity switch: botSwitch.js. */
    this.switchWay = 'weigh';
    /** What it does about the lamps of a room that is grown over: 'use', or 'never'. botLamp.js. */
    this.lampWay = 'use';
    this.plantKinds = null; // for a test, those that are to count as plants
    /** What it does when the Cook is heard: 'hide', or 'never'. botCook.js. */
    this.cookWay = 'hide';
    /** Which place it plays next where two shows have booked them: 'near', 'race' or 'away'. botBill.js. */
    this.billWay = 'near';
    /** What it does about the pieces of a pie: 'clear', or 'never'. botPlate.js. */
    this.plateWay = 'clear';
    /** What it does about what flies, lies and turns on Floor 15: 'play', or 'never'. botShow.js. */
    this.showWay = 'play';
    /** What it does about a Notice of Possession: 'weigh' goes to the green that the neighbours cannot hold, 'always' to the nearer, and 'never' to neither. */
    this.noticeWay = 'weigh';
    this.person = person ? new PersonHabits(new RNG(deriveSeed(game.runSeed, 'person')), PLAYERS[person]) : null;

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
    this.wayLeft = {}; // By goal key, the least there has been of the way there since it last got anything done.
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
    this.stuckAnchor = this.#bodyPosition();
    this.stuckEvents = 0;
    this.stuckBurst = 0;
    this.oscillationEvents = 0;
    this.repaths = 0;
    this.attackPresses = 0;
    this.attackStarts = 0;
    this.comboQueues = 0;
    this.itemPresses = 0;
    this.dodgePresses = 0;
    this.trapAvoids = 0;
    this.healRetreats = 0;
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
    this.skillUses = {}; // slot -> when the bot last pressed it
    this.lastProgressEvent = null;
    this.lastWatchdogGoal = null;
    this.lastOscillation = null;
    this.lastGoalHistory = [];

    this.lastPos = this.#bodyPosition();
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
      this.person?.restart(new RNG(deriveSeed(this.game.runSeed, 'person')));
      this.watchdogTriggers = 0;
      this.stuckEvents = 0;
      this.oscillationEvents = 0;
      this.repaths = 0;
      this.attackPresses = 0;
      this.attackStarts = 0;
      this.comboQueues = 0;
      this.itemPresses = 0;
      this.dodgePresses = 0;
      this.trapAvoids = 0;
      this.healRetreats = 0;
      this.guardBrokenSeen = 0;
      this.goalSwitches = 0;
      this.maxProgressAge = 0;
      this.#resetFloor(false);
      this.skillUses = {};
      this._onProgress(event?.type ?? 'runStarted');
    };
    this._onRunSeed = () => {
      this.rng = new RNG(deriveSeed(this.game.runSeed, 'ai'));
    };

    if (game?.events) {
      for (const type of PROGRESS_EVENTS) {
        game.events.on(type, () => this._onProgress(type));
      }
      for (const type of ['floorChanged', 'chamberChanged']) game.events.on(type, (payload) => this._onFloorChanged({ type, ...payload }));
      game.events.on('runStarted', (payload) => this._onRunStarted({ type: 'runStarted', ...payload }));
      game.events.on('guardBroken', () => this._onGuardBroken());
    }
  }

  /** The bot plays the local contestant. */
  #bodyPosition() {
    const { x = 0, z = 0 } = this.game?.local()?.body ?? {};
    return { x, z };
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
    this.wayLeft = {};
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
    this.stuckAnchor = this.#bodyPosition();
    this.stuckBurst = 0;
    this.recentGoalKeys = [];
    this.lastWatchdogGoal = null;
    this.lastPos = this.#bodyPosition();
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
      this.itemPresses = 0;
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
    this.wayLeft = {};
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
    this.wayLeft = {};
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

  #enemyScore(enemy, body) {
    const dist = distance(body.x, body.z, enemy.x, enemy.z);
    let score = dist;
    if (enemy.boss) score -= 2.2;
    if (enemy.unpaid) score -= 3.4; // Whoever a boss sends in goes first.
    if (enemy.keyGuardian) score -= 1.8;
    if (enemy.beat !== undefined) score -= 2.4; // Whoever counts the rest in, first.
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

  #pickEnemy(enemies, body, { preferKey = false } = {}) {
    if (enemies.length === 0) return null;
    if (preferKey) {
      const keyed = enemies.find((enemy) => enemy.keyGuardian || enemy.boss);
      if (keyed) return keyed;
    }
    return [...enemies].sort((a, b) => this.#enemyScore(a, body) - this.#enemyScore(b, body))[0];
  }

  #roomHasAlive(roomId, enemies) {
    return enemies.some((enemy) => enemy.roomId === roomId);
  }

  #decide(floor, body, enemies, time) {
    const game = this.game;
    const px = body.x;
    const pz = body.z;
    const dist = (x, z) => distance(px, pz, x, z);
    const inter = floor.interactables;
    const pickups = this.pickups?.getInfo?.() ?? { key: null, items: [], coins: [] };
    const dungeon = floor.dungeon;
    const currentRoom = dungeon ? roomAtWorld(dungeon, px, pz) : null;
    const fixture = Boolean(floor.fixture);
    const threatRadius = fixture ? Infinity : AI_CONFIG.threatRadius;
    // Barred in, it fights what is in with it; otherwise a locked exit is out of reach.
    const barredIn = Boolean(currentRoom
      && inter?.doors?.some((door) => door.roomId === currentRoom.id && door.barred));
    const exitLocked = Boolean(dungeon
      && inter?.doors?.some((door) => door.roomId === dungeon.exitRoomId && door.locked));
    // Nor is there a way to what has a barrier round it.
    const isShut = (roomId) => Boolean(game.rooms?.find(({ id }) => id === roomId)?.shut);
    const isBeyond = (roomId) => isShut(roomId) || (exitLocked && roomId === dungeon.exitRoomId);
    // Where gangs hold the blocks it goes to one at a time, whoever it can hear through the walls of the rest.
    const block = game.turf && !game.turf.over ? this.#blockToTake(game, dungeon, body) : dungeon?.rooms[placeToPlay(game.billing, dungeon, body, { way: this.billWay, bound: this.target?.kind === 'room' ? this.target.id : null })] ?? null;
    const accessibleEnemies = enemies.filter((enemy) => (barredIn
      ? enemy.roomId === currentRoom.id
      : !isBeyond(enemy.roomId) && (!(game.turf || block) || !enemy.held || enemy.roomId === block?.id)));

    const threats = openOnes(floor.enemies, accessibleEnemies).filter((enemy) => {
      const d = dist(enemy.x, enemy.z);
      return fixture || enemy.aggro || d < threatRadius || (currentRoom && enemy.roomId === currentRoom.id);
    });
    const nearestThreat = threats.length > 0
      ? [...threats].sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z))[0]
      : null;

    // Low health: retreat from the nearest threat, then use an item when safe.
    if (!game.local().cast?.itemId && body.hp <= body.maxHp * (this.person ? this.person.drinksAt() : 0.75) && canHeal(game.local())
      && time >= this.healCooldownUntil) {
      const retreat = nearestThreat && dist(nearestThreat.x, nearestThreat.z) < AI_CONFIG.healSafeDistance;
      return {
        goal: 'heal',
        reason: retreat ? 'retreat' : 'low-hp',
        key: 'heal',
        target: null,
        retreatFrom: retreat ? { x: nearestThreat.x, z: nearestThreat.z, id: nearestThreat.id } : null,
      };
    }

    const wanted = this.#segmentGoal(game.segment, body, nearestThreat);
    if (wanted) return wanted;

    const cover = game.cook && coverWorth(game.cook, currentRoom?.id ?? null, body, { way: this.cookWay, isOff: this.goalKey.startsWith('cover:') });
    if (cover) {
      return {
        goal: 'clear', reason: 'cook', key: `cover:${cover.id}`, target: { kind: 'cover', id: cover.id, x: cover.x, z: cover.z, stop: cover.radius * 0.5 },
      };
    }

    const piece = currentRoom && pieceWorth(game.cook, currentRoom.id, body, [...(floor.enemies?.enemies.values() ?? [])], this.plateWay);
    if (piece && !this.#isBlacklisted(`piece:${piece.id}`, time)) {
      return { goal: 'clear', reason: 'plate', key: `piece:${piece.id}`, target: { kind: 'piece', id: piece.id, x: piece.x, z: piece.z, stop: PIECE_STOP } };
    }

    const prop = propWorth(currentRoom?.id ?? null, body, [...(floor.enemies?.enemies.values() ?? [])], this.showWay);
    if (prop && !this.#isBlacklisted(`piece:${prop.id}`, time)) {
      return { goal: 'clear', reason: 'show', key: `piece:${prop.id}`, target: { kind: 'piece', id: prop.id, x: prop.x, z: prop.z, stop: PROP_STOP } };
    }

    const lever = currentRoom && switchWorth(game.gravity, currentRoom.id, body, accessibleEnemies.filter(({ roomId, held }) => roomId === currentRoom.id && !held), this.switchWay);
    if (lever && !this.#isBlacklisted(`switch:${lever.id}`, time)) {
      return {
        goal: 'clear', reason: 'gravity', key: `switch:${lever.id}`,
        target: { kind: 'switch', id: lever.id, x: lever.x, z: lever.z, stop: 1.7, interact: true },
      };
    }

    const lamp = currentRoom && lampWorth(game.growth, currentRoom.id, body, accessibleEnemies.filter(({ roomId, held }) => roomId === currentRoom.id && !held), this.lampWay, this.plantKinds);
    if (lamp && !this.#isBlacklisted(`lamp:${lamp.id}`, time)) {
      return {
        goal: 'clear', reason: 'growth', key: `lamp:${lamp.id}`,
        target: { kind: 'lamp', id: lamp.id, x: lamp.x, z: lamp.z, stop: 1.7, interact: true },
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
        const dir = this.#chooseRetreatDir(floor, body, threats);
        return {
          goal: 'explore',
          reason: 'reposition',
          key: 'reposition',
          target: {
            kind: 'room',
            x: body.x + dir.x * 2.2,
            z: body.z + dir.z * 2.2,
            stop: 0.35,
          },
        };
      }

      // Keep the current enemy target briefly so small distance changes do not
      // make the bot oscillate between two nearby monsters.
      let enemy = null;
      if (this.target?.kind === 'enemy' && this.target.enemyId !== undefined && time < this.targetLockUntil) {
        const locked = candidates.find((candidate) => candidate.id === this.target.enemyId);
        if (locked) enemy = locked;
      }
      if (game.season) enemy = starOf(candidates) ?? enemy;
      if (!enemy) enemy = this.#pickEnemy(candidates, body);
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

    const green = this.#greenToStandOn(game, dungeon, body);
    if (green) {
      const isThere = currentRoom?.id === green.id;
      return isThere ? { goal: 'idle', reason: 'notice', key: 'idle', target: null } : {
        goal: 'explore', reason: 'notice', key: `notice:${green.id}`, target: { kind: 'room', id: green.id, x: green.cx, z: green.cz, stop: 0.3 },
      };
    }

    // Whoever it is shut in with is out with the tide, or under in its bed, or about to be a second helping, and has left nobody: it will be back.
    if (currentRoom && [...floor.enemies.enemies.values()].some((enemy) => enemy.ebbed && enemy.roomId === currentRoom.id)) {
      return { goal: 'idle', reason: 'ebbed', key: 'idle', target: null };
    }

    // Fixture room: fight spawned enemies, otherwise stay put.
    if (fixture) {
      return { goal: 'idle', reason: 'fixture-idle', key: 'idle', target: null };
    }

    if (!dungeon) return { goal: 'idle', reason: 'no-dungeon', key: 'idle', target: null };

    if (this.person && !(game.season && inter.stations.length > 0)) { // What a season's safe room is for is below.
      const goal = this.person.nextGoal({
        contestant: game.local(), floor, cleared: game.clearedRooms ?? [], pickups, blocked: (key) => this.#isBlacklisted(key, time), floorNumber: game.floorNumber, runSeed: game.runSeed, time, alone: game.contestants.length === 1, atWar: Boolean(game.turf || game.billing), block,
      });
      if (goal) return goal;
    }

    const keyRoom = dungeon.rooms.find((room) => room.id === dungeon.keyRoomId && !isShut(room.id)) ?? null;

    // A weapon to choose comes before anything else that does not bite.
    const open = (inter?.offers ?? []).filter((offer) => inter.mayTake(offer.roomId, body.id) && !this.#isBlacklisted(`offer:${offer.id}`, time));
    if (open.length > 0) {
      const offer = pickAddendum(open, game.local().sheet) ?? open.find(({ gearId }) => gearId && suitsRace(gearId, game.local().sheet.race)) ?? open[0];
      return {
        goal: 'loot',
        reason: 'offer',
        key: `offer:${offer.id}`,
        target: { kind: 'offer', id: offer.id, x: offer.x, z: offer.z, stop: 0.5, interact: !offer.desk, desk: offer.desk },
      };
    }

    // Showcase: open one chest before hunting the key so the bot
    // has an item for the guardian fight and the first minute stays compact.
    if (!this.person && !game.turf && !block && game.beats?.chest === undefined && inter?.chests?.length) {
      const chests = inter.chests.filter((chest) => !chest.opened && !isBeyond(chest.roomId)
        && !this.#isBlacklisted(`chest:${chest.id}`, time));
      if (chests.length > 0) {
        const chest = [...chests].sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z))[0];
        const roomEnemies = accessibleEnemies.filter((enemy) => enemy.roomId === chest.roomId);
        if (roomEnemies.length > 0) {
          const enemy = this.#pickEnemy(roomEnemies, body);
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

    if (block && !this.#isBlacklisted(`room:${block.id}`, time)) {
      return {
        goal: 'explore',
        reason: game.turf?.raid ? 'raid' : 'block',
        key: `room:${block.id}`,
        target: { kind: 'room', id: block.id, ...(game.turf ? this.#wayInto(block, dungeon, inter, body) : { x: block.cx, z: block.cz }), stop: 0.3 },
      };
    }

    // ---- Key and locked exit flow ------------------------------------------
    if (!game.hasKey && !game.turf) {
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
    if (pickups.items?.length) {
      const currentItemId = this.target?.kind === 'item' ? this.target.id : null;
      const itemPool = pickups.items.filter((entry) => !this.#isBlacklisted(`item:${entry.id}`, time));
      const item = itemPool.find((entry) => entry.id === currentItemId)
        ?? [...itemPool].sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z))[0];
      // One it has set out for stays its goal, though the way there leads further off at first.
      if (item && (item.id === currentItemId || dist(item.x, item.z) < AI_CONFIG.lootRadius)) {
        return {
          goal: 'loot',
          reason: 'item',
          key: `item:${item.id}`,
          target: { kind: 'item', id: item.id, x: item.x, z: item.z, stop: 0.22, pickup: true },
        };
      }
    }
    if (pickups.coins?.length) {
      const currentCoinId = this.target?.kind === 'coin' ? this.target.id : null;
      const coinPool = pickups.coins.filter((entry) => !this.#isBlacklisted(`coin:${entry.id}`, time));
      const coin = coinPool.find((entry) => entry.id === currentCoinId)
        ?? [...coinPool].sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z))[0];
      if (coin && (coin.id === currentCoinId || dist(coin.x, coin.z) < AI_CONFIG.lootRadius)) {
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
      const chests = inter.chests.filter((chest) => {
        if (chest.opened || isBeyond(chest.roomId)) return false;
        if (game.beats?.chest !== undefined) return false;
        if (this.#isBlacklisted(`chest:${chest.id}`, time)) return false;
        if (game.turf && game.rooms[chest.roomId]?.state !== 'cleared') return false; // Whoever has it is not told of above.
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

    // ---- The way out of a season's chamber ----------------------------------
    const errand = game.season && errandGoal(game, inter.stations, game.local(), (key) => this.#isBlacklisted(key, time));
    if (errand) return errand;
    const wayOut = game.season && pickDoor(inter.doors, game.season, game.local());
    if (wayOut) {
      return {
        goal: 'exit',
        reason: 'way-out',
        key: `door:${wayOut.id}`,
        target: { kind: 'door', id: wayOut.id, ...insideOf(wayOut), stop: 0.5, interact: true },
      };
    }

    // ---- Exit flow once the key is held, or the tower is unsealed -----------
    if (game.hasKey || game.turf?.unsealed) {
      const chestRooms = new Set(game.beats?.chest !== undefined
        ? []
        : (inter?.chests ?? [])
          .filter((chest) => !chest.opened && !this.#isBlacklisted(`chest:${chest.id}`, time))
          .map((chest) => chest.roomId));
      const pendingRooms = dungeon.rooms.filter((room) => {
        if (room.role === 'exit') return false;
        const needsVisit = !this.visitedRooms.has(room.id) || this.#roomHasAlive(room.id, accessibleEnemies);
        return needsVisit && chestRooms.has(room.id);
      });
      if (pendingRooms.length > 0) {
        const available = pendingRooms.filter((room) => !this.#isBlacklisted(`room:${room.id}`, time));
        const pool = available.length > 0 ? available : pendingRooms;
        const room = [...pool].sort((a, b) => dist(a.cx, a.cz) - dist(b.cx, b.cz))[0];
        const roomEnemies = accessibleEnemies.filter((enemy) => enemy.roomId === room.id);
        if (roomEnemies.length > 0) {
          const enemy = this.#pickEnemy(roomEnemies, body);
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

      if (inter?.stairs?.inside) return { goal: 'done', reason: 'stairs', key: 'done', target: null };
      if (inter?.stairs && !this.#isBlacklisted('stairs', time)) {
        return {
          goal: 'exit',
          reason: 'stairs',
          key: 'stairs',
          target: { kind: 'stairs', x: inter.stairs.x, z: inter.stairs.z, stop: 0.16 },
        };
      }
    }

    // ---- Explore unvisited rooms -------------------------------------------
    const unvisited = dungeon.rooms.filter((room) => room.role !== 'exit' && !isShut(room.id)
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
      const dir = this.#chooseRetreatDir(floor, body, accessibleEnemies);
      return {
        goal: 'explore',
        reason: 'reposition',
        key: 'reposition',
        target: {
          kind: 'room',
          x: body.x + dir.x * 2.2,
          z: body.z + dir.z * 2.2,
          stop: 0.35,
        },
      };
    }
    return { goal: 'idle', reason: 'nothing-left', key: 'idle', target: null };
  }

  /**
   * The room of a turf war to go to next: a block that is disputed, then those of its order, or the nearest until the tower is
   * unsealed: of those it is advised to take, if it is, and with a person's habits of those rated for one.
   */
  #blockToTake(game, { rooms, exitRoomId }, body) {
    const { turf } = game;
    if (turf.raid) return rooms[turf.raid.roomId];
    const open = turf.blocks.filter(({ holder }) => holder === 'gang').map(({ roomId }) => rooms[roomId]);
    if (this.blockOrder) {
      const name = this.blockOrder.find((wanted) => open.some((room) => room.name === wanted));
      if (name) return open.find((room) => room.name === name);
    }
    const advised = adviceOn(game, exitRoomId)?.blocks;
    if ((turf.unsealed && !advised) || open.length === 0) return null;
    const isFirst = ({ id, rank = 0 }) => (advised ? advised.includes(id) : !this.person || rank <= this.person.who.bravest);
    const first = open.filter(isFirst);
    const gap = ({ cx, cz }) => distance(body.x, body.z, cx, cz);
    return (first.length > 0 ? first : open).reduce((a, b) => (gap(a) <= gap(b) ? a : b));
  }

  /**
   * The green to go and stand on for a notice, or null: none while there is a fight on. Two contestants
   * go to one each, if there are two to go to, the first of them to the one that is nearer to it.
   */
  #greenToStandOn(game, dungeon, body) {
    const notice = game.holding?.notice;
    if (!notice || this.noticeWay === 'never' || game.rooms.some(({ state }) => state === 'live')) return null;
    if (notice.at !== null) return dungeon.rooms[notice.at];
    const wanted = notice.greens.filter((roomId) => this.noticeWay === 'always' || !isManned(game.holding, greenAt(game.holding, roomId))).map((roomId) => dungeon.rooms[roomId]);
    if (wanted.length < 2) return wanted[0] ?? null;
    const up = game.contestants.filter((contestant) => contestant.body.alive);
    const first = up[0]?.body ?? body;
    const gap = ({ cx, cz }) => distance(first.x, first.z, cx, cz);
    const [near, far] = gap(wanted[0]) <= gap(wanted[1]) ? wanted : [...wanted].reverse();
    return up.findIndex((contestant) => contestant.body === body) % 2 === 1 ? far : near;
  }

  /** Up to a block's door on the street, and then into the middle of it: the shortest way there may be through somebody else's. */
  #wayInto(room, { rooms }, inter, body) {
    const street = rooms.find(({ role }) => role === 'street');
    const doorOf = (id) => inter.doors.filter(({ roomId }) => roomId === id).reduce((a, b) => (Math.abs(a.x - street.cx) <= Math.abs(b.x - street.cx) ? a : b));
    const outside = ({ x, z }) => ({ x: x + (street.cx > x ? 1.5 : -1.5), z });
    const here = rooms.find(({ id }) => id === this.currentRoomId);
    // Out by the street too: the alley of a block it holds may lead through one it has not come for.
    if (here?.gang && here.id !== room.id) {
      const { x, z } = doorOf(here.id);
      return { x: street.cx > x ? street.x + 1.5 : street.x + street.width - 1.5, z };
    }
    const door = doorOf(room.id);
    const isThere = distance(body.x, body.z, door.x, door.z) < 2.4 || here?.id === room.id;
    return isThere ? { x: room.cx, z: room.cz } : outside(door);
  }

  /** Where a segment wants somebody to stand: on the lit mark, or in the light while nobody is on top of it. */
  #segmentGoal(segment, body, threat) {
    const spot = segment?.mark ?? segment?.spot ?? null;
    const aim = segment?.phase === 'on' ? PLAYS[segment.id]?.aim(segment, { id: body.id, body }, { collision: this.collision }) : null;
    if (aim) {
      const { turn = 0, ...where } = aim; // A new turn is a new way to go, not the end of the last one.
      return { goal: 'explore', reason: segment.id, key: `segment:${segment.id}:${turn}`, target: { kind: 'mark', ...where } };
    }
    if (!spot) return null;
    const goal = (stop) => ({
      goal: 'explore', reason: segment.id, key: `segment:${segment.id}`, target: { kind: 'mark', x: spot.x, z: spot.z, stop },
    });
    if (segment.mark) return goal(spot.radius * 0.5);
    const off = distance(body.x, body.z, spot.x, spot.z);
    if (threat && distance(threat.x, threat.z, body.x, body.z) < (off > spot.radius ? 1.5 : spot.radius + 1.5)) return null;
    return goal(spot.radius * 0.5);
  }

  #nearestEnemy(body, enemies) {
    let best = null;
    let bestDistance = Infinity;
    for (const enemy of enemies) {
      const d = distance(body.x, body.z, enemy.x, enemy.z);
      if (d < bestDistance) {
        bestDistance = d;
        best = enemy;
      }
    }
    return best;
  }

  #canDodge(body) {
    if (this.dodgeCooldown > 0 || body.dodgeCooldown > 0) return false;
    if (body.stamina < body.dodgePrice()) return false;
    if (body.dead || body.action === 'dodge' || body.action === 'flinch') return false;
    if (typeof body.isInvulnerable === 'function' && body.isInvulnerable()) return false;
    if (body.action === 'attack' && body.attack) {
      const def = body.attack.record;
      if (body.attack.time < def.windup + def.active - 1e-6) return false;
    }
    return true;
  }

  #trapDanger(trap) {
    return trap.kind === 'blade' ? 2.15 : 1.1;
  }

  #pointSafe(floor, body, x, z, extraTrapMargin = 0.05) {
    const collision = this.collision ?? floor.collision;
    if (collision && !collision.isFree(x, z, body.radius ?? 0.26, { as: 'contestant' })) return false;
    const traps = floor.traps?.traps ?? [];
    for (const trap of traps) {
      if (distance(x, z, trap.x, trap.z) < this.#trapDanger(trap) + extraTrapMargin) return false;
    }
    return true;
  }

  #chooseDodgeDir(floor, body, enemy, reason) {
    const away = normalize(body.x - enemy.x, body.z - enemy.z);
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
    const wave = reason === 'wave';
    if (enemy.dirs) candidates = enemy.dirs;
    else if (wave || LIVE_MONSTERS[enemy.kind]) {
      // Through a wave; across a strip; out of anything else.
      const toward = { x: -away.x, z: -away.z };
      const across = telegraphOf(enemy).some(({ kind }) => kind === 'strip');
      if (wave) candidates = [toward, perpA, perpB];
      else candidates = across ? [perpA, perpB, away] : [away, perpA, perpB];
    } else if (enemy.boss && enemy.attackType === 'charge') {
      const fx = Math.sin(enemy.facing ?? 0);
      const fz = Math.cos(enemy.facing ?? 0);
      candidates = [{ x: -fz, z: fx }, { x: fz, z: -fx }];
    } else if (enemy.boss) {
      candidates = [away, perpA, perpB];
    } else if (enemy.kind === 'skeleton') {
      // Roll through/flank the skeleton so the locked swing misses and the
      // bot ends close enough to punish the recovery.
      const toward = normalize(enemy.x - body.x, enemy.z - body.z);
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
      if (this.#pointSafe(floor, body, body.x + nx * 1.15, body.z + nz * 1.15)) {
        return { x: nx, z: nz };
      }
    }
    const fallback = candidates[0];
    return normalize(fallback.x, fallback.z);
  }

  #detectDodgeThreat(floor, body, enemies, time) {
    let best = null;
    const consider = (enemy, reason, priority, key = reason, warned = null) => {
      if (!enemy || (this.person && !this.person.reacts(key, time, warned))) return;
      if (!best || priority > best.priority) best = { enemy, reason, priority };
    };
    for (const field of this.fields?.waves ?? []) {
      const gap = distance(body.x, body.z, field.x, field.z) - field.radius;
      if (field.side !== body.side && !field.struck.includes(body.id) && gap > 0 && gap < AI_CONFIG.waveDodge) {
        consider(field, 'wave', 7);
      }
    }
    for (const zone of this.fields?.zones ?? []) {
      const left = zone.delay - zone.time;
      if (zone.side !== body.side && left < 0.3 && covers({ ...zone, kind: 'disc' }, body)) consider(zone, 'zone', 5);
    }
    const hug = hugOf(floor.enemies, body);
    if (hug) consider(hug, 'hug', 9, `hug:${hug.id}`);
    const moving = movingDanger(body, enemies, this.fields);
    if (moving) consider(moving, 'moving', 8);
    const spot = safeSpot(body, enemies, this.fields);
    for (const enemy of enemies) {
      if (LIVE_MONSTERS[enemy.kind]) {
        const warned = enemy.telegraph >= (this.person ? 1e-3 : AI_CONFIG.enemyTelegraphDodge)
          && telegraphOf(enemy).some((area) => !area.helps && covers(area, body));
        const inward = spot && normalize(spot.x - body.x, spot.z - body.z);
        if (warned) consider(inward ? { x: enemy.x, z: enemy.z, dirs: [inward] } : enemy, 'telegraph', enemy.boss ? 6 : 5, spot ? 'spot' : `${enemy.id}:${enemy.move}`, enemy.telegraph);
        continue;
      }
      const dist = distance(body.x, body.z, enemy.x, enemy.z);
      if (dist > 5.4) continue;
      if (enemy.boss) {
        if (enemy.state === 'windup') {
          const threshold = enemy.attackType === 'charge' ? AI_CONFIG.bossChargeDodge : AI_CONFIG.bossTelegraphDodge;
          if ((enemy.telegraph ?? 0) >= threshold) {
            const reach = (enemy.telegraphRadius ?? 3) + (body.radius ?? 0.26)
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

  #startAIDodge(floor, body, enemy, reason, intent, time) {
    const dir = this.#chooseDodgeDir(floor, body, enemy, reason);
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

  #chooseRetreatDir(floor, body, enemies) {
    let dx = 0;
    let dz = 0;
    for (const enemy of enemies) {
      const d = distance(body.x, body.z, enemy.x, enemy.z);
      if (d < 4.8 && d > 1e-4) {
        const weight = Math.pow((4.8 - d) / 4.8, 1.4);
        dx += ((body.x - enemy.x) / d) * weight;
        dz += ((body.z - enemy.z) / d) * weight;
      }
    }
    if (Math.hypot(dx, dz) < 1e-5) {
      dx = -Math.sin(body.facing ?? 0);
      dz = -Math.cos(body.facing ?? 0);
    }
    const base = normalize(dx, dz);
    const offsets = [0, 0.55, -0.55, 1.1, -1.1, 1.7, -1.7, 2.5, -2.5];
    for (const offset of offsets) {
      const dir = rotateDir(base, offset);
      const length = Math.hypot(dir.x, dir.z);
      if (length < 1e-6) continue;
      const nx = dir.x / length;
      const nz = dir.z / length;
      if (this.#pointSafe(floor, body, body.x + nx * 1.15, body.z + nz * 1.15)) {
        return { x: nx, z: nz };
      }
    }
    return { x: base.x, z: base.z };
  }

  #avoidTraps(floor, body, moveX, moveZ) {
    const traps = floor.traps?.traps ?? [];
    const dangerous = traps.filter((trap) => trap.kind === 'spikes'
      && (trap.state === 'warning' || trap.state === 'active'));
    if (dangerous.length === 0) {
      this.wasAvoidingTrap = false;
      return { x: moveX, z: moveZ };
    }
    const collision = this.collision ?? floor.collision;
    const radius = body.radius ?? 0.26;
    const dangerRadius = 1.32;
    const stepDist = 0.45;
    const clearanceAt = (x, z) => {
      if (collision && !collision.isFree(x, z, radius, { as: 'contestant' })) return -Infinity;
      let clearance = Infinity;
      for (const trap of dangerous) {
        clearance = Math.min(clearance, distance(x, z, trap.x, trap.z) - dangerRadius);
      }
      return clearance;
    };
    const ownClear = clearanceAt(body.x, body.z);
    const nextClear = clearanceAt(body.x + moveX * stepDist, body.z + moveZ * stepDist);
    if (ownClear >= 0 && nextClear >= 0) {
      this.wasAvoidingTrap = false;
      return { x: moveX, z: moveZ };
    }

    let ax = 0;
    let az = 0;
    for (const trap of dangerous) {
      const dx = body.x - trap.x;
      const dz = body.z - trap.z;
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
      const nx = body.x + dir.x * stepDist;
      const nz = body.z + dir.z * stepDist;
      if (clearanceAt(nx, nz) >= 0) {
        const align = dir.x * desired.x + dir.z * desired.z;
        if (align > bestSafeAlign) {
          bestSafeAlign = align;
          bestSafe = dir;
        }
      }
    }
    if (bestSafe && (bestSafeAlign > 0.15 || ownClear < 0)) {
      if (!this.wasAvoidingTrap) this.trapAvoids += 1;
      this.wasAvoidingTrap = true;
      return { x: bestSafe.x, z: bestSafe.z };
    }
    if (ownClear < 0) {
      // Standing in a firing plate: escape along the clearest direction.
      let best = null;
      let bestClear = -Infinity;
      for (const dir of candidates) {
        if (dir.length < 1e-4) continue;
        const nx = body.x + dir.x * stepDist;
        const nz = body.z + dir.z * stepDist;
        if (collision && !collision.isFree(nx, nz, radius, { as: 'contestant' })) continue;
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

  /** The room it is in, if that has been barred round it. */
  #shutIn({ interactables }) {
    return interactables?.doors?.some(({ roomId, barred }) => barred && roomId === this.currentRoomId) ? this.currentRoomId : null;
  }

  #refreshPath(floor, body, target, time) {
    const nav = floor.navGrid;
    if (!nav || !target) {
      this.path = null;
      return;
    }
    let result = nav.findPath(
      { x: body.x, z: body.z },
      { x: target.x, z: target.z },
      { allowPartial: true, smooth: true, within: this.#shutIn(floor) },
    );
    // A body fits where the grid says none does, and may have been knocked there.
    if (!result.reached && target.kind !== 'enemy') result = nav.pathOutOf(body, target, body.radius) ?? result;
    this.repaths += 1;
    this.path = result.points ?? [];
    this.pathIndex = 0;
    this.pathReached = Boolean(result.reached);
    this.pathKey = this.goalKey;
    this.repathTimer = target.kind === 'enemy' ? AI_CONFIG.pathRefreshEnemy : AI_CONFIG.pathRefreshStatic;
  }

  #followTarget(floor, body, target, time, dt) {
    const nav = floor.navGrid;
    const dx = target.x - body.x;
    const dz = target.z - body.z;
    const distanceToTarget = Math.hypot(dx, dz);
    const stop = target.stop ?? 0.35;
    if (distanceToTarget <= stop) return { moveX: 0, moveZ: 0, inRange: true };

    // In a causeway as the water comes: out by the dry end, and on from there by the long way.
    const { flow } = shutUnder(this.game.tide, floor.dungeon?.tidal ?? [], body) ?? {};
    if (flow) {
      this.path = null;
      const { x, z } = normalize(flow.x, flow.z);
      return { moveX: x, moveZ: z, inRange: false };
    }

    const directKinds = new Set(['enemy', 'key', 'item', 'coin', 'stairs', 'room', 'keyRoom']);
    const direct = directKinds.has(target.kind) && nav
      && nav.lineOfSight({ x: body.x, z: body.z }, { x: target.x, z: target.z }, { allowHazards: false, within: this.#shutIn(floor) });
    if (direct) {
      this.#gainOn(distanceToTarget);
      const dir = normalize(dx, dz);
      return { moveX: dir.x, moveZ: dir.z, inRange: false };
    }

    if (!this.path || this.pathKey !== this.goalKey || this.repathTimer <= 0 || !this.path.length) {
      this.#refreshPath(floor, body, target, time);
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
      if (distance(body.x, body.z, point.x, point.z) < 0.3) this.pathIndex += 1;
      else break;
    }
    let point = this.path[this.pathIndex] ?? this.path[this.path.length - 1];
    if (distance(body.x, body.z, point.x, point.z) < 0.12 && this.pathIndex < this.path.length - 1) {
      this.pathIndex += 1;
      point = this.path[this.pathIndex];
    }
    let left = 0;
    let from = body;
    for (const next of [...this.path.slice(this.pathIndex), target]) {
      left += distance(from.x, from.z, next.x, next.z);
      from = next;
    }
    this.#gainOn(left);
    const dir = normalize(point.x - body.x, point.z - body.z);
    return { moveX: dir.x, moveZ: dir.z, inRange: false };
  }

  /**
   * To get nearer than ever is progress, however long the way: the watchdog is for one who does not. To and fro is worth
   * nothing, nor are two goals that take turns, as each is held to the least there has been of its own way.
   */
  #gainOn(left) {
    const least = this.wayLeft[this.goalKey];
    if (least !== undefined && left > least - AI_CONFIG.gain) return;
    this.wayLeft[this.goalKey] = left;
    if (least === undefined) return;
    this.progressAge = 0;
    this.game.progressAge = 0;
  }

  /** With nothing on the belt to heal with, put on what the pack has. No belt changes in a fight. */
  #fillBelt(floor, contestant) {
    const { body, sheet, cast, intent } = contestant;
    if (body.dead || cast || canHeal(contestant) || isShutIn(floor)) return;
    const itemId = Object.keys(sheet.items).find((id) => heals(contestant, id));
    if (itemId) intent.command = { type: 'setBelt', restorative: itemId, gadget: sheet.belt.gadget };
  }

  /** Between fights, a person sees to its gear, its points and its shopping, and in a season so does a bot. */
  #prepare(floor, contestant) {
    if (contestant.intent.command || contestant.cast || isShutIn(floor)) return;
    const { game } = this;
    const stations = floor.interactables?.stations ?? [];
    const errand = game.season ? errandCommand(game, stations, contestant) : null;
    // In a season the shop and the mail slot are the errand's.
    contestant.intent.command = errand ?? this.person?.prepare(contestant, { stations: game.season ? [] : stations, floorNumber: game.floorNumber, runSeed: game.runSeed, turf: game.turf }) ?? null;
  }

  update(dt, time) {
    if (!this.enabled()) return;
    const game = this.game;
    const contestant = game?.local();
    if (!contestant) return;
    const { body, intent } = contestant;
    if (game.gameState !== 'playing' || game.mode !== 'attract') return;
    const floor = this.getFloor?.();
    if (!floor) return;

    this.#pruneBlacklist(time);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.repathTimer = Math.max(0, this.repathTimer - dt);
    this.avoidTimer = Math.max(0, this.avoidTimer - dt);

    intent.moveX = 0;
    intent.moveZ = 0;
    if (!contestant.cast) intent.hasAim = false; // It aims skills only; a swing goes where it walks.

    this.person?.feel(body);
    this.#fillBelt(floor, contestant);
    if ((this.person || this.game.season) && !body.dead) this.#prepare(floor, contestant);

    if (body.dead) {
      this.wayLeft = {}; // It starts out again from somewhere else.
      this.#recordGoal('idle', 'dead', 'idle', time);
      game.goal = this.goal;
      return;
    }

    // Track room/corridor entry as meaningful exploration progress.
    if (floor.dungeon) {
      const room = roomAtWorld(floor.dungeon, body.x, body.z);
      if (room && room.id !== this.currentRoomId) {
        this.currentRoomId = room.id;
        this.visitedRooms.add(room.id);
        this.#onProgress('room');
      }
    }

    const enemies = floor.enemies
      ? [...floor.enemies.enemies.values()].filter((enemy) => enemy.alive && !enemy.ebbed)
      : [];

    let decision = this.#decide(floor, body, enemies, time);
    if (decision.goal === 'idle' || decision.goal === 'done') {
      this.progressAge = 0;
      game.progressAge = 0;
    } else {
      this.progressAge += dt;
      if (this.progressAge > this.maxProgressAge) this.maxProgressAge = this.progressAge;
      game.progressAge = this.progressAge;
      if (this.progressAge >= (this.person ? this.person.who.watchdogSeconds : AI_CONFIG.watchdogSeconds)) {
        this.#triggerWatchdog(floor, time);
        decision = this.#decide(floor, body, enemies, time);
      }
    }
    this.#recordGoal(decision.goal, decision.reason, decision.key, time);
    game.goal = this.goal;
    this.target = decision.target;
    let target = decision.target;

    if (decision.goal !== 'heal') this.retreatTime = 0;
    if (contestant.cast?.itemId) {
      this.lastBranch = 'item';
      this.#recordGoal('heal', 'using', 'heal', time);
      game.goal = this.goal;
      this.target = null;
      return;
    }

    if (decision.goal === 'heal') {
      this.lastBranch = 'heal';
      const nearest = this.#nearestEnemy(body, enemies);
      const nearestDist = nearest ? distance(body.x, body.z, nearest.x, nearest.z) : Infinity;
      if (nearestDist < AI_CONFIG.healSafeDistance) {
        if (this.lastHealReason !== 'retreat') {
          this.healRetreats += 1;
          this.lastHealReason = 'retreat';
        }
        const dodgeThreat = this.#detectDodgeThreat(floor, body, enemies, time);
        if (dodgeThreat && this.#canDodge(body)) {
          this.#startAIDodge(floor, body, dodgeThreat.enemy, `heal-${dodgeThreat.reason}`, intent, time);
          return;
        }
        const dir = this.#chooseRetreatDir(floor, body, enemies);
        const avoided = this.#avoidTraps(floor, body, dir.x, dir.z);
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
        this.lastPos.x = body.x;
        this.lastPos.z = body.z;
        return;
      }
      this.retreatTime = 0;
      // Nobody can roll out of a drink. A person who sees a blow coming lets it come first.
      if (this.person) {
        const dodgeThreat = this.#detectDodgeThreat(floor, body, enemies, time);
        if (dodgeThreat && this.#canDodge(body)) {
          this.#startAIDodge(floor, body, dodgeThreat.enemy, `heal-${dodgeThreat.reason}`, intent, time);
          return;
        }
      }
      if (this.attackCooldown <= 0 && canHeal(contestant) && !this.person?.isWary(time)
        && (body.action === 'idle' || body.action === 'walk')) {
        intent.restorativePressed = true;
        this.itemPresses += 1;
        this.lastHealReason = 'item';
        this.attackCooldown = 0.12;
      }
      this.lastPos.x = body.x;
      this.lastPos.z = body.z;
      return;
    }

    if (!target) {
      this.lastBranch = 'no-target';
      this.lastPos.x = body.x;
      this.lastPos.z = body.z;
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
    // for the roll i-frames to cover the swing. The demo
    // deliberately eats one telegraphed hit while healthy and holding something to heal with
    // so the showcase includes damage, retreat, and item use before turning
    // fully evasive.
    const showcaseTakeHit = !this.person && game.beats?.damage === undefined
      && body.hp > body.maxHp * 0.5
      && canHeal(contestant);
    if (enemies.length > 0) {
      const dodgeThreat = this.#detectDodgeThreat(floor, body, enemies, time);
      if (dodgeThreat && showcaseTakeHit) {
        const dir = normalize(dodgeThreat.enemy.x - body.x, dodgeThreat.enemy.z - body.z);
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
      // On its way under something it rolls there, and once it is there it stays.
      const toCover = target.kind === 'cover' ? normalize(target.x - body.x, target.z - body.z) : null;
      const isUnder = toCover && distance(body.x, body.z, target.x, target.z) < target.stop * 1.6;
      if (dodgeThreat && !isUnder && this.#canDodge(body)) {
        this.lastBranch = `dodge:${dodgeThreat.reason}`;
        this.#startAIDodge(floor, body, dodgeThreat.enemy, dodgeThreat.reason, intent, time);
        if (toCover) Object.assign(intent, { moveX: toCover.x, moveZ: toCover.z });
        return;
      }
    }

    const spot = safeSpot(body, enemies, this.fields);
    if (spot && (!this.person || this.person.reacts('spot', time, 1))) {
      const dir = normalize(spot.x - body.x, spot.z - body.z);
      this.lastBranch = 'safe-spot';
      if (!spot.inside || dir.length > 0.5) Object.assign(intent, { moveX: dir.x, moveZ: dir.z });
      return;
    }

    const dx = target.x - body.x;
    const dz = target.z - body.z;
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
      const enemyDx = enemy.x - body.x;
      const enemyDz = enemy.z - body.z;
      const enemyDist = Math.hypot(enemyDx, enemyDz);
      const toEnemy = normalize(enemyDx, enemyDz);
      let debugGuarding = null;
      let debugFacingErr = null;
      const hasLos = floor.navGrid
        ? floor.navGrid.lineOfSight({ x: body.x, z: body.z }, { x: enemy.x, z: enemy.z }, { allowHazards: false })
        : true;
      const chase = () => {
        if (hasLos) {
          this.#gainOn(enemyDist);
          moveX = toEnemy.x;
          moveZ = toEnemy.z;
        } else {
          const follow = this.#followTarget(floor, body, {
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

      if (enemy.held) {
        // Nothing reaches it from out here: walk in.
        allowAttack = false;
        chase();
      } else if (enemy.boss && !LIVE_MONSTERS[enemy.kind]) {
        if (enemy.state === 'windup' || enemy.state === 'swing') {
          allowAttack = false;
          const away = normalize(body.x - enemy.x, body.z - enemy.z);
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
        const toBodyAngle = Math.atan2(body.x - enemy.x, body.z - enemy.z);
        const facingErr = Math.abs(angleDelta(enemy.facing, toBodyAngle));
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
            const away = normalize(body.x - enemy.x, body.z - enemy.z);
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
          const away = normalize(body.x - enemy.x, body.z - enemy.z);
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
        // Everything else: chase into range and swing; dodges cover wind-ups.
        allowAttack = true;
        if (enemyDist > stop) {
          chase();
        } else {
          moveX = toEnemy.x * 0.18;
          moveZ = toEnemy.z * 0.18;
        }
      }

      // A shot goes the way it is begun, so it is begun at the target and not along the way to it.
      const { shape } = body.swings[0];
      // One it cannot see is no target at any distance: a swing holds the feet, and it would never walk round.
      if (shape.kind === 'projectile' && allowAttack) {
        allowAttack = hasLos;
        if (hasLos && enemyDist <= shape.range) [moveX, moveZ] = [toEnemy.x, toEnemy.z];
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
        if (body.action === 'attack' && body.attack) {
          if (!body.attack.queued) {
            const nextStep = (body.attack.step + 1) % body.swings.length;
            const nextDef = body.swings[nextStep];
            const angleErr = Math.abs(angleDelta(
              body.attack.facing,
              Math.atan2(enemy.x - body.x, enemy.z - body.z),
            ));
            if (enemyDist <= nextDef.shape.range + enemy.radius + 0.06 && angleErr <= (nextDef.shape.arcHalf ?? SHOT_HALF) * 0.92) {
              wantAttack = true;
              this.comboQueues += 1;
              this.attackCooldown = 0.07;
            }
          }
        } else if ((body.action === 'idle' || body.action === 'walk')
          && enemyDist <= body.swings[0].shape.range + enemy.radius + 0.03) {
          wantAttack = true;
          this.attackStarts += 1;
          this.attackCooldown = 0.07;
        }
      }
      const free = body.action === 'idle' || body.action === 'walk';
      const slot = this.person && hasLos && !enemy.held && (free || body.action === 'attack')
        ? this.person.skillFor(contestant, enemyDist - enemy.radius, time, free) : -1;
      // With a skill to use it swings no more until the one it is in is over.
      if (slot >= 0 && !free) wantAttack = false;
      if (slot === SWAP) intent.swapPressed = true;
      if (slot >= 0 && free) {
        intent.skillPressed[slot] = true;
        wantAttack = false;
        moveX = toEnemy.x;
        moveZ = toEnemy.z;
      }
      if (wantAttack && this.person) this.attackCooldown = Math.max(this.attackCooldown, this.person.who.swingPause);
      if (wantAttack) this.attackPresses += 1;
    } else if (inRange && target.kind === 'piece') {
      // A swing goes where it walks.
      this.lastBranch = 'plate';
      moveX = dx / Math.max(1e-6, dist);
      moveZ = dz / Math.max(1e-6, dist);
      if (this.attackCooldown <= 0 && !body.busy) {
        wantAttack = true;
        this.attackCooldown = this.person?.who.swingPause ?? 0.07;
      }
    } else if (inRange) {
      this.lastBranch = `nav:${target.kind}`;
      // A press goes to whatever is nearest: with a sign beside what it came for, it has to come nearer.
      const nearer = target.interact && !target.unlock ? floor.interactables?.thingInReach?.(body) : null;
      if (target.desk) intent.command = { type: 'takeOffer', offerId: target.id };
      else if (nearer && Math.hypot(nearer.x - target.x, nearer.z - target.z) > 0.1 && dist > 0.1) {
        moveX = dx / dist;
        moveZ = dz / dist;
      } else if (target.interact || target.unlock) wantInteract = true;
    } else {
      this.lastBranch = `nav:${target.kind}`;
      const follow = this.#followTarget(floor, body, target, time, dt);
      moveX = follow.moveX;
      moveZ = follow.moveZ;
    }

    // Local avoidance: steer around nearby non-target monsters when travelling.
    if (target.kind !== 'enemy' && (moveX !== 0 || moveZ !== 0)) {
      let avoidX = 0;
      let avoidZ = 0;
      for (const enemy of enemies) {
        const ex = body.x - enemy.x;
        const ez = body.z - enemy.z;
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

    const trapAdjusted = this.#avoidTraps(floor, body, moveX, moveZ);
    moveX = trapAdjusted.x;
    moveZ = trapAdjusted.z;

    // Stuck detection: compare displacement against an anchor over a short
    // window so micro-oscillation against a prop/trap still counts as stuck.
    const desired = Math.hypot(moveX, moveZ);
    const moved = distance(this.lastPos.x, this.lastPos.z, body.x, body.z);
    this.lastPos.x = body.x;
    this.lastPos.z = body.z;
    const canStuck = desired > 0.1 && body.action !== 'attack' && body.action !== 'dodge';
    if (canStuck) {
      const anchorDist = distance(this.stuckAnchor.x, this.stuckAnchor.z, body.x, body.z);
      if (anchorDist > 0.2) {
        this.stuckAnchor = { x: body.x, z: body.z };
        this.stuckTimer = 0;
      } else {
        this.stuckTimer += dt;
      }
      if (this.stuckTimer >= AI_CONFIG.stuckLimit) {
        this.stuckTimer = 0;
        this.stuckAnchor = { x: body.x, z: body.z };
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
      this.stuckAnchor = { x: body.x, z: body.z };
    }
    this.stuckTime = this.stuckTimer;
    if (this.avoidTimer > 0 && this.avoidDir) {
      moveX = this.avoidDir.x;
      moveZ = this.avoidDir.z;
    }

    const clamped = clampMagnitude(moveX, moveZ, 1);
    intent.moveX = clamped.x;
    intent.moveZ = clamped.z;
    // A skill in reach comes before the next swing: the combo is let end for it. A person chose its own above, in its own time.
    const seen = target.kind === 'enemy' && target.enemy.held !== true
      ? enemies.filter((enemy) => !enemy.held && (!floor.navGrid
        || floor.navGrid.lineOfSight({ x: body.x, z: body.z }, { x: enemy.x, z: enemy.z }, { allowHazards: true })))
      : [];
    const skill = this.person ? null : chooseSkill(contestant, seen, this.skillUses);
    if (skill?.swap) {
      intent.swapPressed = true;
    } else if (skill) {
      wantAttack = false;
      if (!body.busy) {
        intent.skillPressed[skill.slot] = true;
        this.skillUses[skill.slot] = time;
        intent.aimX = skill.x;
        intent.aimZ = skill.z;
        intent.hasAim = true;
      }
    }
    if (wantAttack) intent.attackPressed = true;
    if (floor.enemies && wantsEncore(contestant, enemies)) intent.encorePressed = true;
    if (wantInteract || this.#atShutDoor(floor, body)) intent.interactPressed = true;
    this.lastIntent = {
      moveX: Number(intent.moveX.toFixed(3)),
      moveZ: Number(intent.moveZ.toFixed(3)),
      attack: Boolean(intent.attackPressed),
      interact: Boolean(intent.interactPressed),
    };
  }

  /** Whether a door that would open is in the way, or beside it. A contract is only signed on purpose. */
  #atShutDoor(floor, body) {
    return Boolean(floor.interactables?.doors?.some((door) => door.collider && !door.barred && door.way !== 'out'
      && (!door.locked || this.game.hasKey)
      && distance(body.x, body.z, door.x, door.z) < AI_CONFIG.doorReach));
  }

  /** Drop the current plan/path so the AI re-plans from its contestant's position. */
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
    this.wayLeft = {};
    this.repathTimer = 0;
    this.attackCooldown = 0;
    this.dodgeCooldown = 0;
    this.avoidTimer = 0;
    this.avoidDir = null;
    this.stuckTimer = 0;
    this.stuckAnchor = this.#bodyPosition();
    this.progressAge = 0;
    this.recentGoalKeys = [];
    this.blacklist.clear();
    this.lastBranch = 'handover';
    if (this.game) {
      this.game.progressAge = 0;
      this.game.goal = 'idle';
    }
  }

  /** The bot's whole plan as plain data. A monster it targets is kept by id. */
  snapshot() {
    const {
      game, getFloor, pickups, collision, fields, _onProgress, _onGuardBroken, _onFloorChanged, _onRunStarted, _onRunSeed, cookWay, billWay, plateWay, showWay,
      enabled, rng, target, blacklist, visitedRooms, ...state
    } = this;
    const { enemy, ...plainTarget } = target ?? {};
    return structuredClone({
      ...state,
      enabled: Boolean(enabled()),
      rng: rng.snapshot(),
      target: target ? plainTarget : null,
      blacklist: [...blacklist],
      visitedRooms: [...visitedRooms],
    });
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
      lastCombatDebug: this.lastCombatDebug,
      lastIntent: { ...this.lastIntent },
      attackPresses: this.attackPresses,
      attackStarts: this.attackStarts,
      comboQueues: this.comboQueues,
      itemPresses: this.itemPresses,
      dodgePresses: this.dodgePresses,
      trapAvoids: this.trapAvoids,
      healRetreats: this.healRetreats,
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
