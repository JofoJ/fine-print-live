// Enemy simulation: shared base fields, room spawning, navigation steering,
// separation, and the skeleton guard fighter. Later tasks add rat packs,
// slimes, and bosses on the same target/combat contract.

import { RNG, deriveSeed } from '../core/rng.js';
import { GUEST_HEALTH } from './content/live/clauses.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { RIDER_TUNING } from './content/live/riders.js';
import { decoysOf } from './decoyTargets.js';
import { actOf, stepAct, waveOff } from './doubleAct.js';
import { fallIn, helpingsOf, stepFallen, stepHelpings } from './helpings.js';
import { larderOf, stepLarder, turnAside } from './larder.js';
import { updateMonster } from './monsterBrain.js';
import { installTraits } from './monsterTraits.js';
import { goUnder, holdFast, makeRoom, rootsOf, stepUnder, waitInBed } from './perennial.js';
import { propsOf, stepCrew } from './noStrings.js';
import { showOf, stepShow } from './otherHost.js';
import { goesHome, stepPossession } from './possession.js';
import { giveBack, mannersOf, soughtBy, stepManners } from './removers.js';
import { paceOf, strikePaceOf } from './pace.js';
import { hasStatus } from './statuses.js';
import { canReach, inArc, inCircle, travel } from './shapes.js';
import { healthFactor } from './party.js';
import { mightOf } from './season.js';
import { installRiders, ridersOf, updateRider } from './riders.js';
import { fetchStrays } from './strays.js';
import { pickTarget } from './targeting.js';
import { crewFor } from './billing.js';
import { comersTo } from './holding.js';
import { crewOf } from './turf.js';

const TAU = Math.PI * 2;

export const SKELETON_CONFIG = Object.freeze({
  kind: 'skeleton',
  radius: 0.42,
  hp: 30,
  speed: 1.65,
  turnRate: 4.0,
  attackRange: 1.25,
  attackArcHalf: Math.PI * 0.42,
  windup: 0.55,
  swing: 0.16,
  recover: 0.55,
  damage: 12,
  attackCooldown: 0.55,
  detectionRadius: 6.8,
  guardArcHalf: Math.PI * 0.6,
  guardBrokenDuration: 1.2,
});

export const RAT_CONFIG = Object.freeze({
  kind: 'rat',
  radius: 0.27,
  hp: 10,
  speed: 3.4,
  turnRate: 9.0,
  attackRange: 0.92,
  attackArcHalf: Math.PI * 0.36,
  windup: 0.28,
  swing: 0.16,
  recover: 0.1,
  damage: 12,
  attackCooldown: 0.55,
  detectionRadius: 7.5,
  orbitSpeed: 2.5,
  orbitRadiusMin: 1.75,
  orbitRadiusMax: 2.35,
  retreatSpeed: 3.3,
  retreatDuration: 0.5,
  dashSpeed: 8.0,
});

export const SLIME_CONFIG = Object.freeze({
  kind: 'slime',
  big: {
    radius: 0.4,
    hp: 30,
    speed: 1.2,
    hopSpeed: 3.2,
    hopDuration: 0.35,
    hopInterval: 0.8,
    turnRate: 3.5,
    attackRange: 0.9,
    attackArcHalf: Math.PI * 0.42,
    windup: 0.45,
    swing: 0.14,
    recover: 0.55,
    damage: 12,
    attackCooldown: 0.65,
    detectionRadius: 6.4,
  },
  small: {
    radius: 0.25,
    hp: 10,
    speed: 1.5,
    hopSpeed: 3.8,
    hopDuration: 0.28,
    hopInterval: 0.6,
    turnRate: 5.0,
    attackRange: 0.68,
    attackArcHalf: Math.PI * 0.46,
    windup: 0.34,
    swing: 0.12,
    recover: 0.42,
    damage: 12,
    attackCooldown: 0.6,
    detectionRadius: 6.4,
  },
});

export const BOSS_CONFIGS = Object.freeze({
  'bone-colossus': {
    name: 'Bone Colossus',
    radius: 0.78,
    hp: 160,
    speed: 1.25,
    turnRate: 2.6,
    detectionRadius: 12,
    cooldown: 1.0,
    scale: 1.5,
    color: 0xffa04a,
    attacks: [
      { name: 'slam', type: 'radial', range: 2.5, windup: 0.85, swing: 0.3, recover: 0.75, damage: 24, cooldown: 1.0 },
      { name: 'cleave', type: 'cone', range: 3.1, arcHalf: Math.PI * 0.34, windup: 0.7, swing: 0.28, recover: 0.7, damage: 24, cooldown: 1.0 },
      { name: 'quake', type: 'radial', range: 3.3, windup: 1.0, swing: 0.32, recover: 0.9, damage: 12, cooldown: 1.2 },
    ],
  },
  'flood-warden': {
    name: 'Flood Warden',
    radius: 0.72,
    hp: 200,
    speed: 1.35,
    turnRate: 2.8,
    detectionRadius: 12,
    cooldown: 1.0,
    scale: 1.45,
    color: 0x5fb7ff,
    attacks: [
      { name: 'thrust', type: 'cone', range: 3.7, arcHalf: Math.PI * 0.14, windup: 0.65, swing: 0.24, recover: 0.65, damage: 24, cooldown: 0.9 },
      { name: 'whirl', type: 'radial', range: 2.6, windup: 0.8, swing: 0.34, recover: 0.8, damage: 24, cooldown: 1.05 },
      { name: 'tide-slam', type: 'radial', range: 2.3, windup: 0.75, swing: 0.28, recover: 0.75, damage: 12, cooldown: 1.0, summon: 'slime' },
    ],
  },
  'forge-tyrant': {
    name: 'Forge Tyrant',
    radius: 0.82,
    hp: 240,
    speed: 1.15,
    turnRate: 2.2,
    detectionRadius: 12,
    cooldown: 1.1,
    scale: 1.6,
    color: 0xff7a2a,
    attacks: [
      { name: 'hammer', type: 'radial', range: 2.4, windup: 0.85, swing: 0.3, recover: 0.8, damage: 24, cooldown: 1.05 },
      { name: 'charge', type: 'charge', range: 4.2, arcHalf: Math.PI * 0.22, windup: 0.65, swing: 0.4, recover: 0.85, damage: 24, cooldown: 1.15, lunge: 2.8 },
      { name: 'ember-fan', type: 'cone', range: 3.2, arcHalf: Math.PI * 0.36, windup: 0.75, swing: 0.26, recover: 0.75, damage: 12, cooldown: 1.0 },
    ],
  },
});

const INTERRUPT_COOLDOWN = 1;
const LIGHT_STAGGER = 0.24;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function clampStep(dt) {
  return Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
}

function angleDelta(current, target) {
  return Math.atan2(Math.sin(target - current), Math.cos(target - current));
}

function approachAngle(current, target, response, dt) {
  return current + angleDelta(current, target) * (1 - Math.exp(-response * dt));
}

/** Cancel the attack a monster is winding up for, and hold the next one back a second. */
export function interruptWindup(target) {
  if (!target.isEnemy || !target.alive || target.state !== 'windup') return;
  target.state = 'idle';
  target.stateTime = 0;
  target.attack = null;
  target.telegraph = 0;
  target.telegraphRadius = 0;
  target.attackCooldown = Math.max(target.attackCooldown, INTERRUPT_COOLDOWN);
}

export class EnemySystem {
  constructor({
    collision,
    navGrid,
    combat,
    contestants = [],
    events = null,
    game = null,
    dungeon = null,
    plans = null,
    seed = 'enemies',
    ctx = null,
  }) {
    this.collision = collision;
    this.navGrid = navGrid;
    this.combat = combat;
    this.contestants = contestants;
    this.events = events;
    this.game = game;
    this.dungeon = dungeon;
    this.plans = plans;
    this.rng = new RNG(seed);
    this.ctx = ctx; // What an attack needs to resolve.
    this.enemies = new Map();
    this.nextId = 1;
    this.time = 0;
    this.pendingSpawns = [];
    this.lastSkills = {}; // contestant id -> the skill it cast last
    /** What the live monsters' brain needs of this system. */
    this.den = {
      ctx,
      rng: this.rng,
      enemies: this.enemies,
      contestants,
      lastSkills: this.lastSkills,
      moveToward: (...args) => this.#moveToward(...args),
      sendIn: (enemy, kind, side) => this.#sendIn(enemy, kind, side),
      sendBack: (enemy, fallen) => this.#sendBack(enemy, fallen),
      leave: (enemy) => this.#leave(enemy),
      sendTo: (enemy, kind, spot, more) => this.#sendTo(enemy, kind, spot, more),
      beds: () => this.dungeon?.beds ?? [],
    };
    this.eventCounts = {
      enemyAggro: 0,
      enemyWindup: 0,
      enemySwing: 0,
      enemyAttackHit: 0,
      blocked: 0,
      guardBroken: 0,
      enemyKilled: 0,
      slimeSplit: 0,
      torchRecoil: 0,
      bossPhase: 0,
    };

    if (events) {
      this.onBlocked = (hit) => {
        if (hit.kind !== 'dummy') this.eventCounts.blocked += 1;
      };
      this.onKill = (kill) => {
        if (kill.kind === 'dummy') return;
        this.eventCounts.enemyKilled += 1;
        const target = this.enemies.get(kill.targetId);
        if (target && (target.keyGuardian || (target.boss && !LIVE_MONSTERS[target.kind]))) {
          this.events?.emit('keyDropped', {
            x: kill.x,
            z: kill.z,
            enemyId: target.id,
            source: target.boss ? 'boss' : 'guardian',
          });
        }
      };
      events.on('blocked', this.onBlocked);
      events.on('kill', this.onKill);
      if (ctx) {
        this.dropTraits = installTraits({
          events, enemies: this.enemies, interrupt: interruptWindup, lastSkills: this.lastSkills, ctx,
        });
        this.dropRiders = installRiders({
          events, enemies: this.enemies, sendIn: (...args) => this.#sendIn(...args), ctx,
        });
      }
    }
  }

  dispose() {
    if (this.events) {
      if (this.onBlocked) this.events.off('blocked', this.onBlocked);
      if (this.onKill) this.events.off('kill', this.onKill);
      this.dropTraits?.();
      this.dropRiders?.();
    }
    this.clearEnemies();
    this.pendingSpawns.length = 0;
  }

  spawnEnemy(kind = 'skeleton', {
    x = 0,
    z = 0,
    hp = null,
    roomId = null,
    facing = 0,
    attackCooldown = null,
    packId = null,
    circleDir = null,
    size = null,
    damage = null,
    unpaid = false,
    rider = null,
    post = null,
    rng = this.rng,
  } = {}) {
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('Enemy position must be finite');
    const live = LIVE_MONSTERS[kind] ?? null;
    const isBossKind = live ? live.boss : Boolean(BOSS_CONFIGS[kind]);
    const enemyKind = live || isBossKind ? kind : kind === 'rat' ? 'rat' : kind === 'slime' ? 'slime' : 'skeleton';
    const slimeSize = enemyKind === 'slime' && size === 'small' ? 'small' : 'big';
    const bossCfg = isBossKind && !live ? BOSS_CONFIGS[enemyKind] : null;
    const cfg = live ?? bossCfg
      ?? (enemyKind === 'rat' ? RAT_CONFIG : enemyKind === 'slime' ? SLIME_CONFIG[slimeSize] : SKELETON_CONFIG);
    const hasHp = hp !== null && hp !== undefined && Number.isFinite(Number(hp));
    const might = mightOf(this.game?.season, isBossKind);
    const maxHp = Math.max(1, hasHp ? Number(hp)
      : Math.round(Math.round(cfg.hp * (rider ? RIDER_TUNING.health : 1)) * healthFactor(this.contestants.length, enemyKind) * might.health));
    const id = `${enemyKind}-${this.nextId}`;
    this.nextId += 1;
    // Never spawn inside a prop or wall: resolve the spawn point first.
    const spawn = this.collision
      ? this.collision.resolveCircle(px, pz, cfg.radius, { as: 'monster' })
      : { x: px, z: pz };

    const target = {
      id,
      kind: enemyKind,
      isEnemy: true,
      side: 'monster',
      might: might.hits,
      x: spawn.x,
      z: spawn.z,
      radius: cfg.radius,
      hp: maxHp,
      maxHp,
      alive: true,
      vx: 0,
      vz: 0,
      hitFlash: 0,
      stagger: 0,
      deadTimer: 0,
      lastHitBy: null,
      statuses: {},
      slowed: 0,
      regen: null,
      weak: [...(live?.weak ?? [])],
      resist: [...(live?.resist ?? [])],
      immune: [],
      facing,
      state: 'idle',
      stateTime: 0,
      attackCooldown: Number.isFinite(Number(attackCooldown))
        ? Number(attackCooldown)
        : rng.float(0.25, 0.8),
      aggro: false,
      held: false, // Its room is not live yet: it does nothing, and nothing is done to it.
      guarding: false,
      guardBrokenTimer: 0,
      attackHitDone: false,
      homeX: spawn.x,
      homeZ: spawn.z,
      roomId,
      footing: null, // Where it last stood on its room's own ground, once that is live: strays.js.
      strayed: 0, // How long it has been off it.
      speed: cfg.speed,
      moveSpeed: 0,
      walkPhase: 0,
      // Null for a boss: each of its attacks has its own.
      windupDuration: cfg.windup ?? null,
      swingDuration: cfg.swing ?? null,
      recoverDuration: cfg.recover ?? null,
      attackRange: cfg.attackRange ?? null,
      attackArcHalf: cfg.attackArcHalf ?? null,
      damage: Number.isFinite(Number(damage)) && damage !== null ? Number(damage) : cfg.damage ?? null,
      detectionRadius: cfg.detectionRadius,
      telegraph: 0,
      swingProgress: 0,
      path: null,
      pathIndex: 0,
      repathTimer: 0,
      direct: true,
      lastTargetX: spawn.x,
      lastTargetZ: spawn.z,
      boss: isBossKind,
      keyGuardian: false,
      bossName: isBossKind ? cfg.name : null,
      bossColor: isBossKind ? cfg.color : 0xffa04a,
      bossScale: isBossKind ? cfg.scale : 1,
      phase: 1,
      enraged: false,
      attack: null,
      patternIndex: 0,
      telegraphRadius: 0,
      telegraphType: 'radial',
      chargeDone: false,
      summonedThisAttack: false,
      packId,
      circleDir: enemyKind === 'rat' || live ? (circleDir ?? (this.nextId % 2 === 0 ? 1 : -1)) : 0,
      orbitRadius: rng.float(RAT_CONFIG.orbitRadiusMin, RAT_CONFIG.orbitRadiusMax),
      circleTimer: rng.float(0.15, 0.55),
      retreatDirX: 0,
      retreatDirZ: 0,
      retreatTimer: 0,
      cowerTimer: 0,
      size: enemyKind === 'slime' ? slimeSize : null,
      canSplit: enemyKind === 'slime' && slimeSize === 'big',
      splitDone: false,
      hopTime: 0,
      hopTimer: rng.float(0.1, 0.45),
      hopDuration: enemyKind === 'slime' ? cfg.hopDuration : 0,
      hopInterval: enemyKind === 'slime' ? cfg.hopInterval : 0,
      hopSpeed: enemyKind === 'slime' ? cfg.hopSpeed : 0,
    };

    if (live) {
      Object.assign(target, {
        name: live.name,
        level: live.level,
        stats: { ...live.stats },
        unpaid, // Sent in or split off: it is worth nothing.
        size: size ?? 'big',
        canSplit: live.splits && size !== 'small',
        move: null, // The id of the move it is making, or made last.
        lastMove: null,
        cooldowns: {}, // move id -> seconds
        aimX: spawn.x,
        aimZ: spawn.z,
        allyId: null,
        lie: null,
        struck: [],
        charge: null,
        sentIn: 0,
        sweep: null,
        queued: live.opens ? { move: live.opens, wait: 1.2, near: false } : null, // The move it has promised to make.
        follows: false,
        braced: false, // A light hit does not stop its next wind-up.
        borrowed: null, // The shape of somebody else's skill, for the move it is making.
        fit: null,
        breakAt: null,
        errand: null, // The stops it has left to make: see #giveErrand.
        fallen: [], // Whom it is about to have back on their feet, as { kind, x, z, left }.
        rematch: false, // Whether it is the one a contestant has a Rematch with.
        favorite: 0, // The gold that the crowd has put on it.
        spent: false, // It ended itself with a move, and leaves nothing behind.
        hushed: 0, // Seconds in which it can make no move.
        hastened: 0,
        watched: false,
        folded: Boolean(live.folds) && !unpaid,
        foldedFor: 0,
        kit: null, // The bosses whose props it has out, once it has looked: propKit.js.
        rider, // The id of the terms the show has attached to it, or null.
        coverIn: 0,
        renewIn: 0,
        taken: 0, // Gold it has off contestants.
        risen: !live.rises || unpaid, // It has got up already, or never does.
        downFor: 0, // Seconds it still lies where it fell. Any hit then is its last.
        slipIn: 0,
      });
      if (live.ebbs) Object.assign(target, { ebbed: false, met: false, cameIn: 0, outs: 0, stays: false }); // Whether it is out with the tide, whether it has been in yet, its Health as it came in, how often it has left others behind, and whether it goes no more.
      Object.assign(target, mannersOf(live), rootsOf(live, spawn), larderOf(live), helpingsOf(live), propsOf(live), actOf(live), showOf(live, spawn));
      if (post) target.post = post; // The lot it minds, and for whom: possession.js.
      if (live.possesses) Object.assign(target, { lots: null, billIn: 0, claimIn: live.possesses.every });
      if (live.rises) target.onLethal = () => this.#goDown(target, live.rises);
      if (live.perennial) target.onLethal = () => goUnder(this.den, target);
      if (live.helpings) target.onLethal = () => fallIn(this.den, target);
      if (live.deflects) target.onIncomingHit = (hit) => turnAside(this.den, target, hit);
      if (live.act) target.onIncomingHit = () => waveOff(this.den, target);
    }

    if (enemyKind === 'skeleton' || live?.armoured) {
      target.onIncomingHit = (hit) => this.#resolveSkeletonHit(target, hit);
    } else if (enemyKind === 'slime' && slimeSize === 'big') {
      // The first strike always pops a full slime, whatever it deals.
      target.onIncomingHit = () => ({ lethal: true });
      target.onDeath = () => this.#splitSlime(target);
    }
    this.combat.targets.set(id, target);
    this.enemies.set(id, target);
    this.events?.emit('enemySpawned', { enemyId: id, kind: enemyKind, x: spawn.x, z: spawn.z, roomId });
    return this.enemyInfo(target);
  }

  /** Spawn one encounter in every sealed room; safe rooms and corridors stay empty. */
  populateFloor() {
    if (!this.dungeon || !this.plans) return [];
    return this.dungeon.rooms.flatMap(({ id }) => this.populateRoom(id));
  }

  /** Fall down in place of dying, once. False for one that has been up again already. */
  #goDown(enemy, { seconds }) {
    if (enemy.risen) return false;
    Object.assign(enemy, {
      risen: true, downFor: seconds, state: 'down', stateTime: 0, telegraph: 0, swingProgress: 0, attack: null, charge: null, sweep: null, queued: null, guarding: false, moveSpeed: 0,
    });
    this.combat.clearStatuses(enemy);
    this.events?.emit('wentDown', { enemyId: enemy.id, kind: enemy.kind, seconds, x: enemy.x, z: enemy.z });
    return true;
  }

  /** One step of lying there. At the end of it, up it gets with a share of its Health. */
  #lie(enemy, step) {
    enemy.downFor = Math.max(0, enemy.downFor - step);
    Object.assign(enemy, { state: 'down', stateTime: enemy.stateTime + step, guarding: false, moveSpeed: 0, stagger: 0 });
    if (enemy.downFor > 0) return;
    enemy.hp = Math.max(1, Math.round(enemy.maxHp * LIVE_MONSTERS[enemy.kind].rises.share));
    Object.assign(enemy, { state: 'chase', stateTime: 0, attackCooldown: 0.8 });
    this.events?.emit('gotUp', { enemyId: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z });
  }

  /** Fill one sealed room with held monsters. Each call gives the same ones at the same posts. */
  populateRoom(roomId) {
    const room = this.dungeon?.rooms[roomId];
    const slots = this.plans?.get(roomId)?.spawnSlots;
    if (room?.kind !== 'sealed' || !slots?.length) return [];
    const { season } = this.game;
    const rng = new RNG(deriveSeed(this.game.runSeed, 'posts', ...(season ? ['season', season.run, season.stop] : [roomId])));
    if (room.monsters) {
      const comers = comersTo(this.game.holding, roomId);
      const crew = crewFor(this.game.billing, roomId) ?? comers?.kinds ?? crewOf(this.game.turf, room);
      // In a season it is the doors that say what is different about a fight.
      const riding = season ? null : ridersOf(this.game.runSeed, this.game.floorNumber, this.dungeon.rooms).get(roomId);
      return crew.map((kind, i) => {
        const rider = riding?.post === i ? riding.rider : null;
        const info = this.spawnEnemy(kind, { ...slots[comers?.posts?.[i] ?? i], roomId, attackCooldown: rng.float(0.5, 1.6), rider, rng });
        const enemy = this.enemies.get(info.id);
        enemy.held = true;
        enemy.rematch = Boolean(season?.contract.rematch) && kind === season.rematch && room.monsters.indexOf(kind) === i;
        enemy.keyGuardian = room.role === 'key' && i === 0; // The first on its list has the key.
        this.#giveErrand(enemy);
        if (kind === room.guest) enemy.hp = enemy.maxHp = Math.round(enemy.maxHp * GUEST_HEALTH);
        return info;
      });
    }
    const spawned = [];
    const packId = `pack-${room.id}`;

    const guardInfo = this.spawnEnemy('skeleton', {
      x: slots[0].x,
      z: slots[0].z,
      roomId: room.id,
      attackCooldown: rng.float(0.5, 1.3),
      rng,
    });
    if (room.role === 'key') {
      const guardian = this.enemies.get(guardInfo.id);
      if (guardian) {
        guardian.keyGuardian = true;
        guardian.maxHp += 20;
        guardian.hp = guardian.maxHp;
      }
    }
    spawned.push(guardInfo);

    const ratCount = Math.min(2, slots.length - 1);
    for (let i = 0; i < ratCount; i += 1) {
      const slot = slots[i + 1];
      spawned.push(this.spawnEnemy('rat', {
        x: slot.x,
        z: slot.z,
        roomId: room.id,
        packId,
        circleDir: i % 2 === 0 ? 1 : -1,
        attackCooldown: rng.float(0.15, 0.6),
        rng,
      }));
    }

    if (slots.length > ratCount + 1) {
      const slot = slots[ratCount + 1];
      spawned.push(this.spawnEnemy('slime', {
        x: slot.x,
        z: slot.z,
        roomId: room.id,
        size: 'big',
        packId,
        attackCooldown: rng.float(0.3, 0.8),
        rng,
      }));
    }
    for (const { id } of spawned) this.enemies.get(id).held = true;
    return spawned;
  }

  /** Let the monsters of a room go, all awake: it is live. */
  release(roomId) {
    for (const enemy of this.enemies.values()) {
      if (enemy.roomId !== roomId || !enemy.held) continue;
      enemy.held = false;
      this.#notice(enemy);
    }
  }

  /** Have monsters walk into a room that is live, each at its spot { kind, x, z } and awake, and give their ids. They are worth nothing, unless `more` says otherwise. */
  walkIn(roomId, spots, rng, more = {}) {
    return spots.map(({ kind, x, z }) => {
      const { id } = this.spawnEnemy(kind, { x, z, roomId, attackCooldown: rng.float(0.8, 1.8), unpaid: true, rng, ...more });
      this.#notice(this.enemies.get(id));
      return id;
    });
  }

  /** Take every monster of a room away, dead or alive, and those about to appear. */
  removeRoom(roomId) {
    for (const enemy of [...this.enemies.values()]) if (enemy.roomId === roomId) this.remove(enemy.id);
    this.pendingSpawns = this.pendingSpawns.filter(({ opts }) => opts.roomId !== roomId);
  }

  /** Take one away, as if it had never come: it is not beaten, and pays nobody. */
  remove(id) {
    const enemy = this.enemies.get(id);
    if (enemy?.load) giveBack(this.ctx, enemy);
    this.enemies.delete(id);
    this.combat.targets.delete(id);
  }

  /**
   * Where a monster of this radius appears, `dx` and `dz` from another: there, or as
   * far that way as it could walk. So nothing appears on the far side of a wall or a door.
   */
  #spotBeside(enemy, dx, dz, radius) {
    const length = Math.hypot(dx, dz);
    const { blocked, x, z } = travel(enemy, { x: dx / length, z: dz / length }, length, {
      radius, collision: this.collision, as: 'monster',
    });
    return blocked ? { x, z } : { x: enemy.x + dx, z: enemy.z + dz };
  }

  /** Stand one that fell up again where it lies, by way of whoever would not let it quit. */
  #sendBack({ roomId, facing }, { kind, x, z, share }) {
    this.pendingSpawns.push({ kind, opts: { x, z, roomId, facing, share, unpaid: true, attackCooldown: this.rng.float(0.6, 1.2) } });
    this.events?.emit('monsterRose', { kind, x, z, roomId });
  }

  /** Send another monster in at a spot in a monster's room. It is worth nothing. */
  #sendTo({ roomId }, kind, { x, z }, more = {}) {
    this.pendingSpawns.push({ kind, opts: { x, z, roomId, attackCooldown: this.rng.float(0.8, 1.2), unpaid: true, ...more } });
  }

  /** Send another monster in beside this one, on its left or its right. It is worth nothing. */
  #sendIn(enemy, kind, side, more = {}) {
    const { radius } = LIVE_MONSTERS[kind];
    const reach = enemy.radius + radius + 0.2;
    const across = enemy.facing + side * Math.PI / 2;
    this.pendingSpawns.push({
      kind,
      opts: {
        ...this.#spotBeside(enemy, Math.sin(across) * reach, Math.cos(across) * reach, radius),
        roomId: enemy.roomId,
        facing: enemy.facing,
        attackCooldown: this.rng.float(0.5, 1),
        circleDir: side,
        unpaid: true,
        ...more,
      },
    });
  }

  /**
   * Past Floor 1 a light hit stops a monster's wind-up once. It braces, and sees the next
   * one through, so nothing can be held still for ever by swinging at it. A Stun, an
   * interrupt or a heavy hit still stops it.
   */
  #brace(enemy) {
    if (!(LIVE_MONSTERS[enemy.kind]?.floor > 1) || !(enemy.stagger > 0)) return;
    if (enemy.state !== 'windup' && enemy.state !== 'swing') return;
    if (enemy.braced && enemy.stagger <= LIGHT_STAGGER) enemy.stagger = 0;
    else if (enemy.state === 'windup') enemy.braced = true;
  }

  /** The first hit that does not kill a swarm splits it: each half has half of what is left. */
  #splitSwarm(enemy) {
    enemy.canSplit = false;
    if (enemy.hp < 2) return;
    const other = Math.floor(enemy.hp / 2);
    enemy.hp -= other;
    enemy.maxHp = enemy.hp;
    enemy.size = 'small';
    this.#sendIn(enemy, enemy.kind, 1, { hp: other, size: 'small' });
    this.eventCounts.slimeSplit += 1;
    this.events?.emit('slimeSplit', { parentId: enemy.id, x: enemy.x, z: enemy.z, count: 2 });
  }

  /** Queue the halves of a dead slime, so the swing that killed it cannot hit them too. */
  #splitSlime(target) {
    target.splitDone = true;
    for (const side of [-1, 1]) {
      this.pendingSpawns.push({
        kind: 'slime',
        opts: {
          ...this.#spotBeside(target, side * 0.44, side * 0.44, SLIME_CONFIG.small.radius),
          size: 'small',
          hp: 10,
          roomId: target.roomId,
          packId: target.packId,
          attackCooldown: this.rng.float(0.35, 0.7),
          circleDir: side,
        },
      });
    }
    this.eventCounts.slimeSplit += 1;
    this.events?.emit('slimeSplit', { parentId: target.id, x: target.x, z: target.z, count: 2 });
  }

  /** Wake a monster whose room has gone live, or that has seen a contestant in the practice room. */
  #notice(enemy) {
    if (enemy.aggro) return;
    enemy.aggro = true;
    if (enemy.state === 'idle') {
      enemy.state = enemy.kind === 'rat' ? 'circle' : 'chase';
      enemy.stateTime = 0;
    }
    this.eventCounts.enemyAggro += 1;
    this.events?.emit('enemyAggro', { enemyId: enemy.id, kind: enemy.kind });
  }

  /** A raised guard stops a melee hit from the front, unless it is heavy: then it breaks. */
  #resolveSkeletonHit(target, hit) {
    if (hit.bypassGuard || hasStatus(target, 'stunned')) return null;
    if (target.stagger > 0 || target.guardBrokenTimer > 0) return null;
    if (!['idle', 'chase', 'guard'].includes(target.state)) return null;

    const dx = hit.x - target.x;
    const dz = hit.z - target.z;
    const distance = Math.hypot(dx, dz) || 1;
    const fx = Math.sin(target.facing);
    const fz = Math.cos(target.facing);
    const frontal = (dx * fx + dz * fz) / distance >= Math.cos(SKELETON_CONFIG.guardArcHalf);
    if (!frontal) return null;

    if (hit.heavy) {
      target.guardBrokenTimer = SKELETON_CONFIG.guardBrokenDuration;
      target.state = 'stagger';
      target.stateTime = 0;
      target.guarding = false;
      target.stagger = Math.max(target.stagger, 0.45);
      this.eventCounts.guardBroken += 1;
      this.events?.emit('guardBroken', { enemyId: target.id, kind: target.kind, x: target.x, z: target.z });
      return { guardBroken: true };
    }
    return { blocked: true };
  }

  clearEnemies() {
    for (const enemy of this.enemies.values()) {
      if (enemy.load) giveBack(this.ctx, enemy);
      this.combat.targets.delete(enemy.id);
    }
    this.enemies.clear();
  }

  #moveToward(enemy, targetX, targetZ, speed, step, stopDistance) {
    const cfg = SKELETON_CONFIG;
    enemy.repathTimer -= step;
    const targetMoved = Math.hypot(targetX - enemy.lastTargetX, targetZ - enemy.lastTargetZ);
    if (!enemy.path || enemy.repathTimer <= 0 || targetMoved > 0.6) {
      const path = this.navGrid.findPath(
        { x: enemy.x, z: enemy.z },
        { x: targetX, z: targetZ },
        { allowPartial: true, smooth: true, within: enemy.roomId },
      );
      enemy.path = path.points.length > 0 ? path.points : null;
      enemy.pathIndex = enemy.path && enemy.path.length > 1 ? 1 : 0;
      enemy.direct = Boolean(this.navGrid.lineOfSight(
        { x: enemy.x, z: enemy.z },
        { x: targetX, z: targetZ },
        { allowHazards: true, clearance: 0.3, within: enemy.roomId },
      ));
      enemy.repathTimer = 0.32 + this.rng.float(0, 0.18);
      enemy.lastTargetX = targetX;
      enemy.lastTargetZ = targetZ;
    }

    let waypoint = { x: targetX, z: targetZ };
    if (!enemy.direct && enemy.path) {
      while (enemy.pathIndex < enemy.path.length - 1) {
        const candidate = enemy.path[enemy.pathIndex];
        if (Math.hypot(candidate.x - enemy.x, candidate.z - enemy.z) < 0.36) enemy.pathIndex += 1;
        else break;
      }
      waypoint = enemy.path[Math.min(enemy.pathIndex, enemy.path.length - 1)];
    }

    const dx = waypoint.x - enemy.x;
    const dz = waypoint.z - enemy.z;
    const distance = Math.hypot(dx, dz);
    const targetDistance = Math.hypot(targetX - enemy.x, targetZ - enemy.z);
    if (targetDistance <= stopDistance || distance < 1e-5) {
      enemy.moveSpeed = 0;
      return;
    }

    const dirX = dx / distance;
    const dirZ = dz / distance;
    const paced = speed * paceOf(enemy);
    const travel = Math.min(paced * step, Math.max(0, distance - 0.02));
    const resolved = this.collision.moveCircle(
      enemy,
      { x: enemy.x + dirX * travel, z: enemy.z + dirZ * travel },
      enemy.radius,
      { as: 'monster' },
    );
    const moved = Math.hypot(resolved.x - enemy.x, resolved.z - enemy.z);
    enemy.x = resolved.x;
    enemy.z = resolved.z;
    enemy.moveSpeed = moved / Math.max(step, 1e-6);
    enemy.walkPhase += moved * 5.0;
    const targetFacing = Math.atan2(dirX, dirZ);
    enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate, step);
    enemy.facing = Math.atan2(Math.sin(enemy.facing), Math.cos(enemy.facing));

    if (moved < paced * step * 0.15) {
      enemy.repathTimer = 0;
    }
  }

  /** Whom a monster may go for: in a live room those in the fight, and never one outside its door. */
  #opponentsOf({ roomId }) {
    const rooms = this.ctx?.rooms;
    const room = rooms?.byId(roomId);
    if (room?.state !== 'live') return this.contestants;
    return this.contestants.filter(({ body }) => rooms.fightOf(body) === room);
  }

  /** Bodies of the living contestants in a monster's attack, and not behind a wall from it. */
  #contestantsIn(enemy, reaches) {
    return [...this.contestants.map(({ body }) => body), ...decoysOf(this.combat)]
      .filter((body) => !body.dead && reaches(body) && canReach(this.collision, enemy, body));
  }

  /** Deal one attack's hit to every body it reached; true if it hurt any. */
  #hurtEach(enemy, bodies, hit) {
    const { x, z } = enemy;
    return bodies.map((body) => this.combat.hurt(body, { ...hit, source: enemy, x, z })).some(Boolean);
  }

  #updateSkeleton(enemy, target, distance, step) {
    const cfg = SKELETON_CONFIG;
    const dx = target.x - enemy.x;
    const dz = target.z - enemy.z;
    const targetFacing = Math.atan2(dx, dz);

    switch (enemy.state) {
      case 'chase': {
        enemy.telegraph = 0;
        enemy.guarding = enemy.guardBrokenTimer <= 0;
        const facingError = Math.abs(angleDelta(enemy.facing, targetFacing));
        if (distance <= enemy.attackRange + 0.05 && facingError < 0.55 && enemy.attackCooldown <= 0) {
          enemy.state = 'windup';
          enemy.stateTime = 0;
          enemy.facing = targetFacing;
          enemy.guarding = false;
          enemy.telegraph = 0;
          enemy.attackHitDone = false;
          this.eventCounts.enemyWindup += 1;
          this.events?.emit('enemyWindup', {
            enemyId: enemy.id,
            kind: enemy.kind,
            x: enemy.x,
            z: enemy.z,
            facing: enemy.facing,
            duration: enemy.windupDuration,
          });
          return;
        }

        const stopDistance = enemy.attackRange * 0.82;
        if (distance > stopDistance) {
          this.#moveToward(enemy, target.x, target.z, enemy.speed, step, stopDistance);
        } else {
          enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate, step);
          enemy.facing = Math.atan2(Math.sin(enemy.facing), Math.cos(enemy.facing));
          enemy.moveSpeed = 0;
        }
        break;
      }
      case 'windup': {
        enemy.guarding = false;
        enemy.stateTime += step * paceOf(enemy);
        enemy.telegraph = clamp(enemy.stateTime / enemy.windupDuration, 0, 1);
        enemy.swingProgress = 0;
        if (enemy.stateTime >= enemy.windupDuration) {
          enemy.state = 'swing';
          enemy.stateTime = 0;
          enemy.attackHitDone = true;
          enemy.telegraph = 1;
          this.eventCounts.enemySwing += 1;

          const reached = this.#contestantsIn(enemy, (body) => inArc(
            enemy, enemy.facing, enemy.attackRange, enemy.attackArcHalf, body,
          ));
          const hit = this.#hurtEach(enemy, reached, {
            amount: enemy.damage, type: 'sharp', knockback: 2.2, hitPause: 0.05, shake: 0.2,
          });
          if (hit) this.eventCounts.enemyAttackHit += 1;
          this.events?.emit('enemySwing', {
            enemyId: enemy.id,
            kind: enemy.kind,
            x: enemy.x,
            z: enemy.z,
            facing: enemy.facing,
            hit,
          });
        }
        break;
      }
      case 'swing': {
        enemy.guarding = false;
        enemy.stateTime += step;
        enemy.swingProgress = clamp(enemy.stateTime / enemy.swingDuration, 0, 1);
        enemy.telegraph = 1 - enemy.swingProgress;
        if (enemy.stateTime >= enemy.swingDuration) {
          enemy.state = 'recover';
          enemy.stateTime = 0;
          enemy.swingProgress = 0;
          enemy.telegraph = 0;
          enemy.attackCooldown = Math.max(enemy.attackCooldown, 0.35);
        }
        break;
      }
      case 'recover': {
        enemy.guarding = false;
        enemy.stateTime += step;
        enemy.telegraph = 0;
        if (enemy.stateTime >= enemy.recoverDuration) {
          enemy.state = 'chase';
          enemy.stateTime = 0;
          enemy.attackCooldown = Math.max(enemy.attackCooldown, cfg.attackCooldown);
        }
        break;
      }
      default:
        enemy.state = 'chase';
        enemy.stateTime = 0;
        break;
    }
  }

  #updateRat(enemy, target, distance, step) {
    const cfg = RAT_CONFIG;
    const dx = target.x - enemy.x;
    const dz = target.z - enemy.z;
    const targetFacing = Math.atan2(dx, dz);

    switch (enemy.state) {
      case 'circle':
      case 'chase': {
        enemy.guarding = false;
        enemy.telegraph = 0;
        if (enemy.cowerTimer > 0) {
          enemy.cowerTimer = Math.max(0, enemy.cowerTimer - step);
          const awayX = distance > 1e-6 ? -dx / distance : Math.sin(enemy.facing + Math.PI);
          const awayZ = distance > 1e-6 ? -dz / distance : Math.cos(enemy.facing + Math.PI);
          this.#moveToward(enemy, enemy.x + awayX * 2.2, enemy.z + awayZ * 2.2, cfg.speed, step, 0.1);
          enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate, step);
          break;
        }
        enemy.circleTimer -= step;
        const currentAngle = Math.atan2(enemy.x - target.x, enemy.z - target.z);
        const nextAngle = currentAngle + enemy.circleDir * cfg.orbitSpeed * step;
        const orbitX = target.x + Math.sin(nextAngle) * enemy.orbitRadius;
        const orbitZ = target.z + Math.cos(nextAngle) * enemy.orbitRadius;
        this.#moveToward(enemy, orbitX, orbitZ, cfg.speed, step, 0.12);
        enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate, step);
        enemy.facing = Math.atan2(Math.sin(enemy.facing), Math.cos(enemy.facing));

        if (enemy.circleTimer <= 0 && enemy.attackCooldown <= 0 && distance < 4.4) {
          enemy.state = 'windup';
          enemy.stateTime = 0;
          enemy.telegraph = 0;
          enemy.attackHitDone = false;
          enemy.facing = targetFacing;
          enemy.retreatDirX = distance > 1e-6 ? -dx / distance : 0;
          enemy.retreatDirZ = distance > 1e-6 ? -dz / distance : 0;
          this.eventCounts.enemyWindup += 1;
          this.events?.emit('enemyWindup', {
            enemyId: enemy.id,
            kind: enemy.kind,
            x: enemy.x,
            z: enemy.z,
            facing: enemy.facing,
            duration: enemy.windupDuration,
          });
        }
        break;
      }
      case 'windup': {
        enemy.stateTime += step * paceOf(enemy);
        enemy.telegraph = clamp(enemy.stateTime / enemy.windupDuration, 0, 1);
        enemy.swingProgress = 0;
        enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate * 0.8, step);
        enemy.facing = Math.atan2(Math.sin(enemy.facing), Math.cos(enemy.facing));
        enemy.moveSpeed = 0;
        if (enemy.stateTime >= enemy.windupDuration) {
          enemy.state = 'swing';
          enemy.stateTime = 0;
          enemy.attackHitDone = false;
          enemy.swingEventEmitted = false;
          enemy.telegraph = 1;
          enemy.facing = targetFacing;
        }
        break;
      }
      case 'swing': {
        enemy.stateTime += step;
        enemy.swingProgress = clamp(enemy.stateTime / enemy.swingDuration, 0, 1);
        enemy.telegraph = 1 - enemy.swingProgress;
        const dash = cfg.dashSpeed * step;
        const fx = Math.sin(enemy.facing);
        const fz = Math.cos(enemy.facing);
        const resolved = this.collision.resolveCircle(
          enemy.x + fx * dash,
          enemy.z + fz * dash,
          enemy.radius,
          { as: 'monster' },
        );
        const moved = Math.hypot(resolved.x - enemy.x, resolved.z - enemy.z);
        enemy.x = resolved.x;
        enemy.z = resolved.z;
        enemy.moveSpeed = moved / Math.max(step, 1e-6);

        // The bite lands when the dash carries the rat into reach.
        if (!enemy.attackHitDone) {
          const reached = this.#contestantsIn(enemy, (body) => inArc(
            enemy, enemy.facing, enemy.attackRange + 0.1, enemy.attackArcHalf + 0.15, body,
          ));
          if (reached.length > 0) {
            enemy.attackHitDone = true;
            enemy.swingEventEmitted = true;
            const hit = this.#hurtEach(enemy, reached, {
              amount: enemy.damage, type: 'sharp', knockback: 1.8, hitPause: 0.035, shake: 0.14,
            });
            if (hit) this.eventCounts.enemyAttackHit += 1;
            this.eventCounts.enemySwing += 1;
            this.events?.emit('enemySwing', {
              enemyId: enemy.id,
              kind: enemy.kind,
              x: enemy.x,
              z: enemy.z,
              facing: enemy.facing,
              hit,
            });
          }
        }

        if (enemy.stateTime >= enemy.swingDuration) {
          if (!enemy.swingEventEmitted) {
            enemy.swingEventEmitted = true;
            this.eventCounts.enemySwing += 1;
            this.events?.emit('enemySwing', {
              enemyId: enemy.id,
              kind: enemy.kind,
              x: enemy.x,
              z: enemy.z,
              facing: enemy.facing,
              hit: false,
            });
          }
          enemy.state = 'retreat';
          enemy.stateTime = 0;
          enemy.swingProgress = 0;
          enemy.telegraph = 0;
          enemy.attackCooldown = Math.max(enemy.attackCooldown, cfg.attackCooldown);
        }
        break;
      }
      case 'retreat': {
        enemy.stateTime += step;
        enemy.telegraph = 0;
        const awayX = distance > 1e-6 ? -dx / distance : enemy.retreatDirX;
        const awayZ = distance > 1e-6 ? -dz / distance : enemy.retreatDirZ;
        this.#moveToward(enemy, enemy.x + awayX * 2.6, enemy.z + awayZ * 2.6, cfg.retreatSpeed, step, 0.1);
        enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate, step);
        if (enemy.stateTime >= cfg.retreatDuration) {
          enemy.state = 'circle';
          enemy.stateTime = 0;
          enemy.circleTimer = this.rng.float(0.28, 0.62);
          enemy.circleDir *= -1;
        }
        break;
      }
      default:
        enemy.state = 'circle';
        enemy.stateTime = 0;
        break;
    }
  }

  #updateSlime(enemy, target, distance, step) {
    const cfg = SLIME_CONFIG[enemy.size ?? 'big'];
    const dx = target.x - enemy.x;
    const dz = target.z - enemy.z;
    const targetFacing = Math.atan2(dx, dz);

    switch (enemy.state) {
      case 'chase': {
        enemy.guarding = false;
        enemy.telegraph = 0;
        if (enemy.cowerTimer > 0) {
          enemy.cowerTimer = Math.max(0, enemy.cowerTimer - step);
          enemy.moveSpeed = 0;
          break;
        }
        if (enemy.hopTime > 0) {
          enemy.hopTime = Math.max(0, enemy.hopTime - step);
          const stopDistance = enemy.attackRange * 0.8;
          if (distance > stopDistance) {
            this.#moveToward(enemy, target.x, target.z, enemy.hopSpeed, step, stopDistance);
          } else {
            enemy.moveSpeed = 0;
          }
          enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate, step);
        } else {
          enemy.moveSpeed = 0;
          enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate, step);
          enemy.hopTimer -= step;
          if (enemy.hopTimer <= 0) {
            enemy.hopTime = enemy.hopDuration;
            enemy.hopTimer = enemy.hopInterval;
            this.events?.emit('slimeHop', { enemyId: enemy.id, size: enemy.size });
          }
        }
        enemy.facing = Math.atan2(Math.sin(enemy.facing), Math.cos(enemy.facing));
        const facingError = Math.abs(angleDelta(enemy.facing, targetFacing));
        if (distance <= enemy.attackRange + 0.05 && enemy.attackCooldown <= 0
          && enemy.hopTime <= 0 && facingError < 0.65) {
          enemy.state = 'windup';
          enemy.stateTime = 0;
          enemy.telegraph = 0;
          enemy.attackHitDone = false;
          enemy.swingEventEmitted = false;
          enemy.facing = targetFacing;
          enemy.moveSpeed = 0;
          this.eventCounts.enemyWindup += 1;
          this.events?.emit('enemyWindup', {
            enemyId: enemy.id,
            kind: enemy.kind,
            x: enemy.x,
            z: enemy.z,
            facing: enemy.facing,
            duration: enemy.windupDuration,
          });
        }
        break;
      }
      case 'windup': {
        enemy.stateTime += step * paceOf(enemy);
        enemy.telegraph = clamp(enemy.stateTime / enemy.windupDuration, 0, 1);
        enemy.swingProgress = 0;
        enemy.moveSpeed = 0;
        if (enemy.stateTime >= enemy.windupDuration) {
          enemy.state = 'swing';
          enemy.stateTime = 0;
          enemy.attackHitDone = false;
          enemy.swingEventEmitted = false;
          enemy.telegraph = 1;
          enemy.facing = targetFacing;
        }
        break;
      }
      case 'swing': {
        enemy.stateTime += step;
        enemy.swingProgress = clamp(enemy.stateTime / enemy.swingDuration, 0, 1);
        enemy.telegraph = 1 - enemy.swingProgress;
        enemy.moveSpeed = 0;
        if (!enemy.attackHitDone) {
          const reached = this.#contestantsIn(enemy, (body) => inArc(
            enemy, enemy.facing, enemy.attackRange + 0.12, enemy.attackArcHalf + 0.2, body,
          ));
          if (reached.length > 0) {
            enemy.attackHitDone = true;
            enemy.swingEventEmitted = true;
            const hit = this.#hurtEach(enemy, reached, {
              amount: enemy.damage, type: 'blunt', knockback: 2.0, hitPause: 0.04, shake: 0.16,
            });
            if (hit) this.eventCounts.enemyAttackHit += 1;
            this.eventCounts.enemySwing += 1;
            this.events?.emit('enemySwing', {
              enemyId: enemy.id,
              kind: enemy.kind,
              x: enemy.x,
              z: enemy.z,
              facing: enemy.facing,
              hit,
            });
          }
        }
        if (enemy.stateTime >= enemy.swingDuration) {
          if (!enemy.swingEventEmitted) {
            enemy.swingEventEmitted = true;
            this.eventCounts.enemySwing += 1;
            this.events?.emit('enemySwing', {
              enemyId: enemy.id,
              kind: enemy.kind,
              x: enemy.x,
              z: enemy.z,
              facing: enemy.facing,
              hit: false,
            });
          }
          enemy.state = 'recover';
          enemy.stateTime = 0;
          enemy.swingProgress = 0;
          enemy.telegraph = 0;
          enemy.attackCooldown = Math.max(enemy.attackCooldown, cfg.attackCooldown);
        }
        break;
      }
      case 'recover': {
        enemy.stateTime += step;
        enemy.telegraph = 0;
        enemy.moveSpeed = 0;
        if (enemy.stateTime >= enemy.recoverDuration) {
          enemy.state = 'chase';
          enemy.stateTime = 0;
          enemy.hopTimer = this.rng.float(0.08, 0.28);
          enemy.hopTime = 0;
        }
        break;
      }
      default:
        enemy.state = 'chase';
        enemy.stateTime = 0;
        break;
    }
  }

  /** Push and interrupt rats/slimes near a torch sweep. Returns hit count. */
  applyTorchRecoil({ x, z, radius, force = 6.2, source = 'contestant' } = {}) {
    let count = 0;
    for (const enemy of this.enemies.values()) {
      if (!enemy.alive || enemy.held) continue;
      if (enemy.kind !== 'rat' && enemy.kind !== 'slime') continue;
      const dx = enemy.x - x;
      const dz = enemy.z - z;
      const distance = Math.hypot(dx, dz);
      if (distance > radius + enemy.radius) continue;
      if (!canReach(this.collision, { x, z }, enemy)) continue;
      const nx = distance > 1e-6 ? dx / distance : 1;
      const nz = distance > 1e-6 ? dz / distance : 0;
      enemy.vx += nx * force;
      enemy.vz += nz * force;
      enemy.stagger = Math.max(enemy.stagger, 0.35);
      enemy.state = 'stagger';
      enemy.stateTime = 0;
      enemy.telegraph = 0;
      enemy.swingProgress = 0;
      enemy.cowerTimer = 0.75;
      enemy.attackCooldown = Math.max(enemy.attackCooldown, 0.65);
      count += 1;
      this.eventCounts.torchRecoil += 1;
      this.events?.emit('torchRecoil', {
        enemyId: enemy.id,
        kind: enemy.kind,
        x: enemy.x,
        z: enemy.z,
        nx,
        nz,
        source,
      });
    }
    return count;
  }

  #updateBoss(enemy, target, distance, step) {
    const cfg = BOSS_CONFIGS[enemy.kind];
    const dx = target.x - enemy.x;
    const dz = target.z - enemy.z;
    const targetFacing = Math.atan2(dx, dz);
    enemy.stagger = 0;

    if (!enemy.enraged && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.enraged = true;
      enemy.phase = 2;
      this.eventCounts.bossPhase += 1;
      this.events?.emit('bossPhase', {
        enemyId: enemy.id,
        kind: enemy.kind,
        name: cfg.name,
        phase: 2,
        x: enemy.x,
        z: enemy.z,
      });
    }

    switch (enemy.state) {
      case 'chase': {
        enemy.guarding = false;
        enemy.telegraph = 0;
        enemy.telegraphRadius = 0;
        enemy.moveSpeed = 0;
        enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate, step);
        enemy.facing = Math.atan2(Math.sin(enemy.facing), Math.cos(enemy.facing));
        const attacks = cfg.attacks;
        const next = attacks[enemy.patternIndex % attacks.length];
        const triggerRange = next.type === 'radial' ? next.range * 0.8 : next.range * 0.82;
        if (distance <= triggerRange && enemy.attackCooldown <= 0) {
          enemy.attack = { ...next, index: enemy.patternIndex % attacks.length };
          enemy.patternIndex += 1;
          enemy.state = 'windup';
          enemy.stateTime = 0;
          enemy.attackHitDone = false;
          enemy.swingEventEmitted = false;
          enemy.chargeDone = false;
          enemy.summonedThisAttack = false;
          enemy.facing = targetFacing;
          enemy.telegraph = 0;
          enemy.telegraphRadius = next.range;
          enemy.telegraphType = next.type;
          this.eventCounts.enemyWindup += 1;
          const payload = {
            enemyId: enemy.id,
            kind: enemy.kind,
            name: cfg.name,
            attack: next.name,
            attackType: next.type,
            radius: next.range,
            arcHalf: next.arcHalf ?? Math.PI,
            facing: enemy.facing,
            duration: next.windup * (enemy.enraged ? 0.8 : 1),
            x: enemy.x,
            z: enemy.z,
          };
          this.events?.emit('enemyWindup', payload);
          this.events?.emit('bossWindup', payload);
        } else if (distance > next.range * 0.62) {
          const stop = Math.max(1.5, next.range * 0.55);
          this.#moveToward(enemy, target.x, target.z, cfg.speed * (enemy.enraged ? 1.18 : 1), step, stop);
          // Stay near the arena even if its target flees.
          const homeDx = enemy.x - enemy.homeX;
          const homeDz = enemy.z - enemy.homeZ;
          const homeDistance = Math.hypot(homeDx, homeDz);
          if (homeDistance > 9) {
            const clamped = this.collision.resolveCircle(
              enemy.homeX + (homeDx / homeDistance) * 9,
              enemy.homeZ + (homeDz / homeDistance) * 9,
              enemy.radius,
              { as: 'monster' },
            );
            enemy.x = clamped.x;
            enemy.z = clamped.z;
          }
        }
        break;
      }
      case 'windup': {
        const attack = enemy.attack;
        if (!attack) {
          enemy.state = 'chase';
          break;
        }
        const windup = attack.windup * (enemy.enraged ? 0.8 : 1);
        enemy.stateTime += step * paceOf(enemy);
        enemy.telegraph = clamp(enemy.stateTime / windup, 0, 1);
        enemy.telegraphRadius = attack.range;
        enemy.telegraphType = attack.type;
        enemy.moveSpeed = 0;
        enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate * 0.8, step);
        enemy.facing = Math.atan2(Math.sin(enemy.facing), Math.cos(enemy.facing));
        if (enemy.stateTime >= windup) {
          enemy.state = 'swing';
          enemy.stateTime = 0;
          enemy.swingProgress = 0;
          enemy.attackHitDone = false;
          enemy.swingEventEmitted = false;
          enemy.telegraph = 1;
          if (attack.type !== 'radial') enemy.facing = targetFacing;
          if (attack.summon && !enemy.summonedThisAttack) {
            enemy.summonedThisAttack = true;
            for (const side of [-1, 1]) {
              const dx = Math.cos(enemy.facing) * side * 0.9 - Math.sin(enemy.facing) * 0.5;
              const dz = -Math.sin(enemy.facing) * side * 0.9 - Math.cos(enemy.facing) * 0.5;
              this.pendingSpawns.push({
                kind: 'slime',
                opts: {
                  ...this.#spotBeside(enemy, dx, dz, SLIME_CONFIG.small.radius),
                  size: 'small',
                  hp: 10,
                  roomId: enemy.roomId,
                  attackCooldown: this.rng.float(0.5, 0.9),
                },
              });
            }
          }
        }
        break;
      }
      case 'swing': {
        const attack = enemy.attack;
        if (!attack) {
          enemy.state = 'chase';
          break;
        }
        enemy.stateTime += step;
        enemy.swingProgress = clamp(enemy.stateTime / attack.swing, 0, 1);
        enemy.telegraph = 1 - enemy.swingProgress;
        if (attack.type === 'charge' && !enemy.attackHitDone) {
          const dashSpeed = attack.lunge / attack.swing;
          const fx = Math.sin(enemy.facing);
          const fz = Math.cos(enemy.facing);
          const resolved = this.collision.resolveCircle(
            enemy.x + fx * dashSpeed * step,
            enemy.z + fz * dashSpeed * step,
            enemy.radius,
            { as: 'monster' },
          );
          const moved = Math.hypot(resolved.x - enemy.x, resolved.z - enemy.z);
          enemy.x = resolved.x;
          enemy.z = resolved.z;
          enemy.moveSpeed = moved / Math.max(step, 1e-6);
        } else {
          enemy.moveSpeed = 0;
        }
        if (!enemy.attackHitDone) {
          const reached = this.#contestantsIn(enemy, (body) => {
            if (attack.type === 'radial') return inCircle(enemy, attack.range, body);
            // A charge only hurts on contact during the dash, not at its start.
            if (attack.type === 'charge') return inCircle(enemy, enemy.radius + 0.35, body);
            return inArc(enemy, enemy.facing, attack.range, attack.arcHalf + 0.08, body);
          });
          if (reached.length > 0) {
            enemy.attackHitDone = true;
            enemy.swingEventEmitted = true;
            const hit = this.#hurtEach(enemy, reached, {
              amount: attack.damage, type: 'blunt', knockback: 3.0, hitPause: 0.07, shake: 0.3,
            });
            if (hit) this.eventCounts.enemyAttackHit += 1;
            this.eventCounts.enemySwing += 1;
            this.events?.emit('enemySwing', {
              enemyId: enemy.id,
              kind: enemy.kind,
              name: cfg.name,
              attack: attack.name,
              x: enemy.x,
              z: enemy.z,
              facing: enemy.facing,
              hit,
            });
          }
        }
        if (enemy.stateTime >= attack.swing) {
          if (!enemy.swingEventEmitted) {
            enemy.swingEventEmitted = true;
            this.eventCounts.enemySwing += 1;
            this.events?.emit('enemySwing', {
              enemyId: enemy.id,
              kind: enemy.kind,
              name: cfg.name,
              attack: attack.name,
              x: enemy.x,
              z: enemy.z,
              facing: enemy.facing,
              hit: false,
            });
          }
          enemy.state = 'recover';
          enemy.stateTime = 0;
          enemy.swingProgress = 0;
          enemy.telegraph = 0;
          enemy.telegraphRadius = 0;
          enemy.attackCooldown = attack.cooldown * (enemy.enraged ? 0.72 : 1);
        }
        break;
      }
      case 'recover': {
        const attack = enemy.attack;
        const recover = (attack?.recover ?? 0.7) * (enemy.enraged ? 0.8 : 1);
        enemy.stateTime += step;
        enemy.telegraph = 0;
        enemy.telegraphRadius = 0;
        enemy.moveSpeed = 0;
        if (enemy.stateTime >= recover) {
          enemy.state = 'chase';
          enemy.stateTime = 0;
          enemy.attack = null;
        }
        break;
      }
      default:
        enemy.state = 'chase';
        enemy.stateTime = 0;
        break;
    }
  }

  getBossInfo() {
    for (const enemy of this.enemies.values()) {
      if (enemy.boss && enemy.alive && (!enemy.held || enemy.ebbed)) { // One that is out with the tide, or under in its bed, has not lost.
        return {
          id: enemy.id,
          kind: enemy.kind,
          name: enemy.bossName,
          hp: enemy.hp,
          maxHp: enemy.maxHp,
          phase: enemy.phase,
          enraged: enemy.enraged,
          alive: enemy.alive,
          state: enemy.state,
          attack: enemy.attack ? enemy.attack.name : null,
          attackType: enemy.attack ? enemy.attack.type : null,
          telegraphRadius: enemy.telegraphRadius,
          x: enemy.x,
          z: enemy.z,
          ...(enemy.show && { applause: enemy.show.applause }),
        };
      }
    }
    return null;
  }

  /**
   * Push a monster out of another body, sliding along what is solid. No piece of the
   * way is longer than its radius: a longer one could put it out of the far side of a door.
   */
  #push(enemy, dx, dz) {
    const pieces = Math.max(1, Math.ceil(Math.hypot(dx, dz) / enemy.radius));
    for (let i = 0; i < pieces; i += 1) {
      const { x, z } = this.collision.moveCircle(
        enemy, { x: enemy.x + dx / pieces, z: enemy.z + dz / pieces }, enemy.radius, { as: 'monster' },
      );
      Object.assign(enemy, { x, z });
    }
  }

  #separate() {
    // A monster in the middle of a charge runs through everybody.
    const living = [...this.enemies.values()].filter((enemy) => enemy.alive && !enemy.held && !enemy.charge);
    // Enemy-enemy separation.
    for (let i = 0; i < living.length; i += 1) {
      for (let j = i + 1; j < living.length; j += 1) {
        const a = living[i];
        const b = living[j];
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        const minDistance = a.radius + b.radius;
        const distanceSq = dx * dx + dz * dz;
        if (distanceSq >= minDistance * minDistance) continue;
        let distance = Math.sqrt(distanceSq);
        if (distance < 1e-6) {
          dx = 1;
          dz = 0;
          distance = 1;
        }
        const overlap = (minDistance - distance) * 0.5;
        const nx = dx / distance;
        const nz = dz / distance;
        this.#push(a, -nx * overlap, -nz * overlap);
        this.#push(b, nx * overlap, nz * overlap);
      }
    }
    // Enemies cannot overlap a contestant; the enemy yields.
    for (const enemy of living) {
      for (const { body } of this.contestants) {
        if (body.dodge && body.haunts) continue; // It goes straight through.
        let dx = enemy.x - body.x;
        let dz = enemy.z - body.z;
        const minDistance = enemy.radius + body.radius;
        const distance = Math.hypot(dx, dz);
        if (distance >= minDistance) continue;
        if (distance < 1e-6) {
          dx = 1;
          dz = 0;
        } else {
          dx /= distance;
          dz /= distance;
        }
        const push = minDistance - distance + 0.001;
        this.#push(enemy, dx * push, dz * push);
      }
    }
    for (const enemy of living) {
      if (!LIVE_MONSTERS[enemy.kind]?.perennial) continue;
      holdFast(enemy);
      makeRoom(this.ctx, enemy, this.contestants);
    }
  }

  /**
   * Whoever runs an errand gets its round: `stops`, some of its room's posts, with the way out after them. `pause` is
   * the seconds left at the one it is standing at, or null on its way.
   */
  #giveErrand(enemy) {
    const { errand } = LIVE_MONSTERS[enemy.kind] ?? {};
    const way = errand && this.dungeon.doors.find((door) => door.way === 'out');
    if (!way) return;
    const posts = this.rng.shuffle(this.plans.get(enemy.roomId).spawnSlots).slice(0, errand.stops);
    const [dx, dz] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[way.side];
    enemy.errand = { stops: [...posts, { x: way.x + dx * 0.9, z: way.z + dz * 0.9 }].map(({ x, z }) => ({ x, z })), pause: null };
  }

  /** It has done what it came for, and is gone without a fight. */
  #leave(enemy) {
    this.enemies.delete(enemy.id);
    this.combat.targets.delete(enemy.id);
    this.events?.emit('courierLeft', { enemyId: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z, roomId: enemy.roomId });
  }

  /** How many of a room's monsters are standing. */
  countIn(roomId) {
    return [...this.enemies.values()].filter((enemy) => enemy.alive && enemy.roomId === roomId).length;
  }

  /** So many of these kinds come into a live room. */
  admitGuests(roomId, kinds, count, options) {
    this.admit(roomId, Array.from({ length: count }, () => this.rng.pick(kinds)), options);
  }

  /** Everyone in a room goes down at once. Nobody killed them, so nobody is paid. */
  dismiss(roomId) {
    this.pendingSpawns = this.pendingSpawns.filter(({ opts }) => opts.roomId !== roomId);
    for (const enemy of this.enemies.values()) {
      if (enemy.roomId !== roomId || !enemy.alive) continue;
      this.combat.clearStatuses(enemy);
      Object.assign(enemy, { alive: false, hp: 0, deadTimer: 0, fallen: [], charge: null, sweep: null, attack: null });
    }
  }

  /** Bring these kinds of monster into a live room, awake, at the posts furthest from anyone. */
  admit(roomId, kinds, { unpaid = false } = {}) {
    const bodies = this.contestants.filter(({ body }) => body.alive).map(({ body }) => body);
    const room = ({ x, z }) => Math.min(...bodies.map((body) => Math.hypot(body.x - x, body.z - z)));
    const posts = [...this.plans.get(roomId).spawnSlots].sort((a, b) => room(b) - room(a));
    kinds.forEach((kind, i) => {
      const { id } = this.spawnEnemy(kind, { ...posts[i], roomId, unpaid, attackCooldown: this.rng.float(0.5, 1.6) });
      this.#notice(this.enemies.get(id));
    });
  }

  update(dt, time) {
    const step = clampStep(dt);
    this.time = time;
    if (step <= 0) return;

    // Children from slime splits enter on the next fixed step, after the swing
    // that caused them has finished iterating its targets.
    if (this.pendingSpawns.length > 0) {
      const pending = this.pendingSpawns.splice(0, this.pendingSpawns.length);
      for (const request of pending) {
        const info = this.spawnEnemy(request.kind, request.opts);
        const child = this.enemies.get(info.id);
        if (child) {
          if (request.opts.share) child.hp = Math.max(1, Math.round(child.maxHp * request.opts.share));
          child.aggro = true;
          child.state = 'chase';
          child.stateTime = 0;
        }
      }
    }

    const all = [...this.enemies.values()];
    for (const enemy of all) {
      if (enemy.held && LIVE_MONSTERS[enemy.kind]?.perennial) (enemy.ebbed ? stepUnder : waitInBed)(this.den, enemy, step);
      if (enemy.ebbed && enemy.cloth) stepFallen(this.den, enemy, step);
      if (enemy.held) continue;
      if (!enemy.alive) {
        if (enemy.state !== 'dead') {
          enemy.state = 'dead';
          enemy.stateTime = 0;
          enemy.telegraph = 0;
          enemy.guarding = false;
        }
        enemy.stateTime += step;
        if (enemy.deadTimer > 8) {
          this.enemies.delete(enemy.id);
          this.combat.targets.delete(enemy.id);
        }
        continue;
      }

      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - step * strikePaceOf(enemy));
      enemy.guardBrokenTimer = Math.max(0, enemy.guardBrokenTimer - step);
      if (enemy.cowerTimer > 0) enemy.cowerTimer = Math.max(0, enemy.cowerTimer - step);
      if (enemy.boss || LIVE_MONSTERS[enemy.kind]?.poise) enemy.stagger = 0;
      this.#brace(enemy);
      if (enemy.rider && enemy.aggro) updateRider(this.den, enemy, step);
      if (enemy.post && goesHome(this.den, enemy)) continue;
      if (LIVE_MONSTERS[enemy.kind] && enemy.aggro) stepManners(this.den, enemy, step);
      if (LIVE_MONSTERS[enemy.kind]) stepLarder(this.den, enemy, step);
      if (enemy.cloth) stepHelpings(this.den, enemy);
      if (LIVE_MONSTERS[enemy.kind]) stepCrew(this.den, enemy, step);
      if (enemy.mic) stepAct(this.den, enemy, step);
      if (enemy.show) stepShow(this.den, enemy, step);
      if (enemy.lots !== undefined) stepPossession(this.den, enemy, step);
      if (enemy.canSplit && LIVE_MONSTERS[enemy.kind] && enemy.hp < enemy.maxHp) this.#splitSwarm(enemy);

      if (enemy.downFor > 0) {
        this.#lie(enemy, step);
        continue;
      }

      const stunned = hasStatus(enemy, 'stunned');
      if (stunned) {
        // Whatever it was about to do is lost, a boss's attack included.
        enemy.attack = null;
        enemy.swingProgress = 0;
        enemy.telegraphRadius = 0;
        enemy.hopTime = 0;
      }
      if (stunned || enemy.stagger > 0) {
        if (enemy.state !== 'stagger') {
          enemy.state = 'stagger';
          enemy.stateTime = 0;
        }
        enemy.stateTime += step;
        enemy.guarding = false;
        enemy.telegraph = 0;
        enemy.moveSpeed = 0;
        if (enemy.charge) enemy.charge = null;
        if (enemy.sweep) enemy.sweep = null;
        continue;
      }
      if (enemy.state === 'stagger') {
        enemy.state = enemy.kind === 'rat' ? 'circle' : enemy.kind === 'slime' ? 'chase' : 'chase';
        enemy.stateTime = 0;
        if (enemy.kind === 'rat') enemy.circleTimer = this.rng.float(0.2, 0.5);
        if (enemy.kind === 'slime') enemy.hopTimer = this.rng.float(0.1, 0.3);
      }

      const decoys = enemy.turned > 0 ? [] : [...(this.ctx?.placed?.decoysIn(enemy.roomId) ?? []), ...decoysOf(this.combat)];
      const target = pickTarget(enemy, soughtBy(this.den, enemy, this.#opponentsOf(enemy)), decoys);
      if (!target && this.contestants.some(({ body }) => !body.dead)) {
        // Whoever is left is on their way in: wait for them.
        interruptWindup(enemy);
        enemy.charge = null;
        enemy.moveSpeed = 0;
        continue;
      }
      if (!target) {
        // Everyone is dead: stand down.
        enemy.aggro = false;
        enemy.state = 'idle';
        enemy.guarding = true;
        enemy.moveSpeed = 0;
        continue;
      }
      const distance = Math.hypot(target.x - enemy.x, target.z - enemy.z);

      // On a floor, a room's monsters wake when it goes live.
      if (!this.dungeon && distance < enemy.detectionRadius) this.#notice(enemy);
      if (!enemy.aggro) {
        enemy.guarding = true;
        enemy.moveSpeed = 0;
        continue;
      }

      if (LIVE_MONSTERS[enemy.kind]) updateMonster(this.den, enemy, target, distance, step);
      else if (enemy.boss) this.#updateBoss(enemy, target, distance, step);
      else if (enemy.kind === 'rat') this.#updateRat(enemy, target, distance, step);
      else if (enemy.kind === 'slime') this.#updateSlime(enemy, target, distance, step);
      else this.#updateSkeleton(enemy, target, distance, step);
    }

    this.#separate();
    fetchStrays(this.ctx, all, (roomId) => this.plans?.get(roomId)?.spawnSlots?.[0] ?? null, step);
  }

  enemyInfo(enemy) {
    return {
      id: enemy.id,
      kind: enemy.kind,
      name: enemy.name ?? enemy.bossName ?? null,
      rider: enemy.rider ?? null,
      statuses: Object.keys(enemy.statuses),
      x: enemy.x,
      z: enemy.z,
      radius: enemy.radius,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      alive: enemy.alive,
      state: enemy.state,
      stateTime: Number(enemy.stateTime.toFixed(3)),
      facing: Number(enemy.facing.toFixed(4)),
      aggro: enemy.aggro,
      held: enemy.held,
      guarding: enemy.guarding,
      guardBrokenTimer: Number(enemy.guardBrokenTimer.toFixed(3)),
      attackCooldown: Number(enemy.attackCooldown.toFixed(3)),
      telegraph: Number(enemy.telegraph.toFixed(3)),
      swingProgress: Number(enemy.swingProgress.toFixed(3)),
      roomId: enemy.roomId,
      boss: enemy.boss,
      moveSpeed: Number(enemy.moveSpeed.toFixed(3)),
      walkPhase: Number(enemy.walkPhase.toFixed(3)),
      deadTimer: Number(enemy.deadTimer.toFixed(3)),
      packId: enemy.packId,
      circleDir: enemy.circleDir,
      orbitRadius: Number(enemy.orbitRadius.toFixed(3)),
      cowerTimer: Number(enemy.cowerTimer.toFixed(3)),
      stagger: Number(enemy.stagger.toFixed(3)),
      size: enemy.size,
      canSplit: enemy.canSplit,
      splitDone: enemy.splitDone,
      hopTime: Number(enemy.hopTime.toFixed(3)),
      hopTimer: Number(enemy.hopTimer.toFixed(3)),
      hopDuration: enemy.hopDuration,
      keyGuardian: enemy.keyGuardian,
      bossName: enemy.bossName,
      phase: enemy.phase,
      enraged: enemy.enraged,
      attackName: enemy.attack ? enemy.attack.name : null,
      attackType: enemy.attack ? enemy.attack.type : null,
      telegraphRadius: Number(enemy.telegraphRadius.toFixed(3)),
      telegraphType: enemy.telegraphType,
    };
  }

  /**
   * Every monster and the spawns still queued, as plain data. The hooks
   * are left out: a monster's kind and size decide which it has.
   */
  snapshot() {
    const {
      collision, navGrid, combat, contestants, events, game, dungeon, plans, onBlocked, onKill, dropTraits, dropRiders, rng, enemies, ctx, den, ...state
    } = this;
    return structuredClone({
      ...state,
      rng: rng.snapshot(),
      enemies: [...enemies.values()].map(({ onIncomingHit, onLethal, onDeath, ...enemy }) => enemy),
    });
  }

  getInfo() {
    const list = [...this.enemies.values()];
    const states = {};
    let aliveCount = 0;
    let aggroCount = 0;
    for (const enemy of list) {
      states[enemy.state] = (states[enemy.state] ?? 0) + 1;
      if (enemy.alive) aliveCount += 1;
      if (enemy.aggro) aggroCount += 1;
    }
    return {
      count: list.length,
      aliveCount,
      aggroCount,
      states,
      enemies: list.map((enemy) => this.enemyInfo(enemy)),
      eventCounts: { ...this.eventCounts },
    };
  }
}
