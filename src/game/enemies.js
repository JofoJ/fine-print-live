// Enemy simulation: shared base fields, room spawning, navigation steering,
// separation, and the skeleton guard fighter. Later tasks add rat packs,
// slimes, and bosses on the same target/combat contract.

import { RNG, deriveSeed } from '../core/rng.js';

const TAU = Math.PI * 2;

export const SKELETON_CONFIG = Object.freeze({
  kind: 'skeleton',
  radius: 0.42,
  hp: 3,
  speed: 1.65,
  turnRate: 4.0,
  attackRange: 1.25,
  attackArcHalf: Math.PI * 0.42,
  windup: 0.55,
  swing: 0.16,
  recover: 0.55,
  damage: 1,
  attackCooldown: 0.55,
  detectionRadius: 6.8,
  guardArcHalf: Math.PI * 0.6,
  guardBrokenDuration: 1.2,
});

export const RAT_CONFIG = Object.freeze({
  kind: 'rat',
  radius: 0.27,
  hp: 1,
  speed: 3.4,
  turnRate: 9.0,
  attackRange: 0.92,
  attackArcHalf: Math.PI * 0.36,
  windup: 0.28,
  swing: 0.16,
  recover: 0.1,
  damage: 1,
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
    hp: 3,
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
    damage: 1,
    attackCooldown: 0.65,
    detectionRadius: 6.4,
  },
  small: {
    radius: 0.25,
    hp: 1,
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
    damage: 1,
    attackCooldown: 0.6,
    detectionRadius: 6.4,
  },
});

export const BOSS_CONFIGS = Object.freeze({
  'bone-colossus': {
    name: 'Bone Colossus',
    radius: 0.78,
    hp: 16,
    speed: 1.25,
    turnRate: 2.6,
    detectionRadius: 12,
    cooldown: 1.0,
    scale: 1.5,
    color: 0xffa04a,
    attacks: [
      { name: 'slam', type: 'radial', range: 2.5, windup: 0.85, swing: 0.3, recover: 0.75, damage: 2, cooldown: 1.0 },
      { name: 'cleave', type: 'cone', range: 3.1, arcHalf: Math.PI * 0.34, windup: 0.7, swing: 0.28, recover: 0.7, damage: 2, cooldown: 1.0 },
      { name: 'quake', type: 'radial', range: 3.3, windup: 1.0, swing: 0.32, recover: 0.9, damage: 1, cooldown: 1.2 },
    ],
  },
  'flood-warden': {
    name: 'Flood Warden',
    radius: 0.72,
    hp: 20,
    speed: 1.35,
    turnRate: 2.8,
    detectionRadius: 12,
    cooldown: 1.0,
    scale: 1.45,
    color: 0x5fb7ff,
    attacks: [
      { name: 'thrust', type: 'cone', range: 3.7, arcHalf: Math.PI * 0.14, windup: 0.65, swing: 0.24, recover: 0.65, damage: 2, cooldown: 0.9 },
      { name: 'whirl', type: 'radial', range: 2.6, windup: 0.8, swing: 0.34, recover: 0.8, damage: 2, cooldown: 1.05 },
      { name: 'tide-slam', type: 'radial', range: 2.3, windup: 0.75, swing: 0.28, recover: 0.75, damage: 1, cooldown: 1.0, summon: 'slime' },
    ],
  },
  'forge-tyrant': {
    name: 'Forge Tyrant',
    radius: 0.82,
    hp: 24,
    speed: 1.15,
    turnRate: 2.2,
    detectionRadius: 12,
    cooldown: 1.1,
    scale: 1.6,
    color: 0xff7a2a,
    attacks: [
      { name: 'hammer', type: 'radial', range: 2.4, windup: 0.85, swing: 0.3, recover: 0.8, damage: 2, cooldown: 1.05 },
      { name: 'charge', type: 'charge', range: 4.2, arcHalf: Math.PI * 0.22, windup: 0.65, swing: 0.4, recover: 0.85, damage: 2, cooldown: 1.15, lunge: 2.8 },
      { name: 'ember-fan', type: 'cone', range: 3.2, arcHalf: Math.PI * 0.36, windup: 0.75, swing: 0.26, recover: 0.75, damage: 1, cooldown: 1.0 },
    ],
  },
});

export const BOSS_ORDER = ['bone-colossus', 'flood-warden', 'forge-tyrant'];

export function bossKindForDepth(depth) {
  const d = Math.max(1, Math.floor(depth));
  if (d % 3 !== 0) return null;
  return BOSS_ORDER[((Math.floor(d / 3) - 1) % BOSS_ORDER.length + BOSS_ORDER.length) % BOSS_ORDER.length];
}

export function depthScaling(depth) {
  const d = Math.max(1, Math.floor(depth));
  const t = d - 1;
  return {
    depth: d,
    hpBonus: Math.floor(t / 3),
    damageBonus: Math.min(2, Math.floor(t / 5)),
    extraRat: d >= 4 ? 1 : 0,
    extraSkeleton: d >= 7 ? 1 : 0,
    extraSlime: d >= 10 ? 1 : 0,
    corridorPackChance: Math.min(0.85, 0.62 + t * 0.02),
    corridorRats: d >= 7 ? 2 : 1,
    bossHpBonus: Math.floor(t / 3) * 4,
  };
}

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

export class EnemySystem {
  constructor({
    collision,
    navGrid,
    combat,
    heroController,
    events = null,
    game = null,
    dungeon = null,
    plans = null,
    seed = 'enemies',
  }) {
    this.collision = collision;
    this.navGrid = navGrid;
    this.combat = combat;
    this.heroController = heroController;
    this.events = events;
    this.game = game;
    this.dungeon = dungeon;
    this.plans = plans;
    this.rng = new RNG(seed);
    this.enemies = new Map();
    this.nextId = 1;
    this.time = 0;
    this.pendingSpawns = [];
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
        if (target && (target.keyGuardian || target.boss)) {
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
    }
  }

  dispose() {
    if (this.events) {
      if (this.onBlocked) this.events.off('blocked', this.onBlocked);
      if (this.onKill) this.events.off('kill', this.onKill);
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
  } = {}) {
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('Enemy position must be finite');
    const isBossKind = Boolean(BOSS_CONFIGS[kind]);
    const enemyKind = isBossKind ? kind : kind === 'rat' ? 'rat' : kind === 'slime' ? 'slime' : 'skeleton';
    const slimeSize = enemyKind === 'slime' && size === 'small' ? 'small' : 'big';
    const bossCfg = isBossKind ? BOSS_CONFIGS[enemyKind] : null;
    const cfg = bossCfg
      ?? (enemyKind === 'rat' ? RAT_CONFIG : enemyKind === 'slime' ? SLIME_CONFIG[slimeSize] : SKELETON_CONFIG);
    const hasHp = hp !== null && hp !== undefined && Number.isFinite(Number(hp));
    const maxHp = Math.max(1, hasHp ? Number(hp) : cfg.hp);
    const id = `${enemyKind}-${this.nextId}`;
    this.nextId += 1;
    // Never spawn inside a prop or wall: resolve the spawn point first.
    const spawn = this.collision ? this.collision.resolveCircle(px, pz, cfg.radius) : { x: px, z: pz };

    const target = {
      id,
      kind: enemyKind,
      isEnemy: true,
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
      facing,
      state: 'idle',
      stateTime: 0,
      attackCooldown: Number.isFinite(Number(attackCooldown))
        ? Number(attackCooldown)
        : this.rng.float(0.25, 0.8),
      aggro: false,
      guarding: false,
      guardBrokenTimer: 0,
      attackHitDone: false,
      homeX: spawn.x,
      homeZ: spawn.z,
      roomId,
      speed: cfg.speed,
      moveSpeed: 0,
      walkPhase: 0,
      windupDuration: cfg.windup,
      swingDuration: cfg.swing,
      recoverDuration: cfg.recover,
      attackRange: cfg.attackRange,
      attackArcHalf: cfg.attackArcHalf,
      damage: Number.isFinite(Number(damage)) && damage !== null ? Number(damage) : cfg.damage,
      damageBonus: 0,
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
      bossName: bossCfg ? bossCfg.name : null,
      bossColor: bossCfg ? bossCfg.color : 0xffa04a,
      bossScale: bossCfg ? bossCfg.scale : 1,
      phase: 1,
      enraged: false,
      attack: null,
      patternIndex: 0,
      telegraphRadius: 0,
      telegraphType: 'radial',
      chargeDone: false,
      summonedThisAttack: false,
      packId,
      circleDir: enemyKind === 'rat' ? (circleDir ?? (this.nextId % 2 === 0 ? 1 : -1)) : 0,
      orbitRadius: this.rng.float(RAT_CONFIG.orbitRadiusMin, RAT_CONFIG.orbitRadiusMax),
      circleTimer: this.rng.float(0.15, 0.55),
      retreatDirX: 0,
      retreatDirZ: 0,
      retreatTimer: 0,
      cowerTimer: 0,
      size: enemyKind === 'slime' ? slimeSize : null,
      canSplit: enemyKind === 'slime' && slimeSize === 'big',
      splitDone: false,
      hopTime: 0,
      hopTimer: this.rng.float(0.1, 0.45),
      hopDuration: enemyKind === 'slime' ? cfg.hopDuration : 0,
      hopInterval: enemyKind === 'slime' ? cfg.hopInterval : 0,
      hopSpeed: enemyKind === 'slime' ? cfg.hopSpeed : 0,
    };

    if (enemyKind === 'skeleton') {
      target.onIncomingHit = (hit) => this.#resolveSkeletonHit(target, hit);
    } else if (enemyKind === 'slime' && slimeSize === 'big') {
      target.onIncomingHit = (hit) => this.#resolveSlimeHit(target, hit);
    }
    this.combat.targets.set(id, target);
    this.enemies.set(id, target);
    this.events?.emit('enemySpawned', { enemyId: id, kind: enemyKind, x: spawn.x, z: spawn.z, roomId });
    return this.enemyInfo(target);
  }

  /** Spawn scaled room encounters plus rat packs in most corridors. */
  populateFloor() {
    if (!this.dungeon || !this.plans) return [];
    const spawned = [];
    const scale = depthScaling(this.dungeon.depth);
    const floorBossKind = bossKindForDepth(this.dungeon.depth);
    const baseDamage = 1 + scale.damageBonus;
    const ratHp = 1 + (scale.hpBonus >= 2 ? 1 : 0);

    const spawnTracked = (kind, opts) => {
      const info = this.spawnEnemy(kind, opts);
      const target = this.enemies.get(info.id);
      if (target) target.damageBonus = scale.damageBonus;
      spawned.push(info);
      return target;
    };

    for (const room of this.dungeon.rooms) {
      const plan = this.plans.get(room.id);
      if (!plan || plan.spawnSlots.length === 0) continue;
      const slots = plan.spawnSlots;
      const packId = `pack-${room.id}`;

      if (floorBossKind && room.role === 'key') {
        // On boss floors the boss guards the key room; the locked stair room
        // stays behind the boss and opens with the key it drops.
        spawnTracked(floorBossKind, {
          x: room.cx,
          z: room.cz,
          roomId: room.id,
          hp: BOSS_CONFIGS[floorBossKind].hp + scale.bossHpBonus,
          attackCooldown: 0.9,
        });
        continue;
      }

      const guardInfo = this.spawnEnemy('skeleton', {
        x: slots[0].x,
        z: slots[0].z,
        roomId: room.id,
        hp: 3 + scale.hpBonus,
        damage: baseDamage,
        attackCooldown: this.rng.float(0.5, 1.3),
      });
      if (room.role === 'key') {
        const guardian = this.enemies.get(guardInfo.id);
        if (guardian) {
          guardian.keyGuardian = true;
          guardian.maxHp += 2;
          guardian.hp = guardian.maxHp;
        }
      }
      if (this.enemies.get(guardInfo.id)) this.enemies.get(guardInfo.id).damageBonus = scale.damageBonus;
      spawned.push(guardInfo);

      const ratCount = Math.min(room.role === 'start' ? 1 : 2, slots.length - 1);
      for (let i = 0; i < ratCount; i += 1) {
        const slot = slots[i + 1];
        spawnTracked('rat', {
          x: slot.x,
          z: slot.z,
          roomId: room.id,
          packId,
          circleDir: i % 2 === 0 ? 1 : -1,
          hp: ratHp,
          damage: baseDamage,
          attackCooldown: this.rng.float(0.15, 0.6),
        });
      }

      if (room.role !== 'start' && slots.length > ratCount + 1) {
        const slot = slots[ratCount + 1];
        spawnTracked('slime', {
          x: slot.x,
          z: slot.z,
          roomId: room.id,
          size: 'big',
          packId,
          hp: 3 + scale.hpBonus,
          damage: baseDamage,
          attackCooldown: this.rng.float(0.3, 0.8),
        });
      }

      // Deeper floors crowd the combat rooms with extra monsters.
      if (room.role !== 'start') {
        let extraSlot = ratCount + 2;
        const extraPlan = [];
        if (scale.extraRat) extraPlan.push(['rat', ratHp]);
        if (scale.extraSkeleton) extraPlan.push(['skeleton', 3 + scale.hpBonus]);
        if (scale.extraSlime) extraPlan.push(['slime', 3 + scale.hpBonus]);
        for (const [kind, hp] of extraPlan) {
          if (extraSlot >= slots.length) break;
          const slot = slots[extraSlot];
          extraSlot += 1;
          spawnTracked(kind, {
            x: slot.x,
            z: slot.z,
            roomId: room.id,
            packId,
            size: kind === 'slime' ? 'big' : null,
            circleDir: kind === 'rat' ? -1 : null,
            hp,
            damage: baseDamage,
            attackCooldown: this.rng.float(0.25, 0.8),
          });
        }
      }
    }

    // Most corridors hold a small rat pack so fights never dry up. Random
    // rolls pick the packs, then we top up to at least 60% of corridors.
    const corridors = this.dungeon.corridors;
    const packedIds = new Set();
    for (const corridor of corridors) {
      if (this.rng.chance(scale.corridorPackChance)) packedIds.add(corridor.id);
    }
    const minPacks = Math.ceil(corridors.length * 0.6);
    if (packedIds.size < minPacks) {
      const remaining = corridors.filter((corridor) => !packedIds.has(corridor.id));
      for (const corridor of this.rng.shuffle(remaining)) {
        if (packedIds.size >= minPacks) break;
        packedIds.add(corridor.id);
      }
    }
    for (const corridor of corridors) {
      if (!packedIds.has(corridor.id)) continue;
      const horizontal = corridor.orientation === 'horizontal';
      const cx = corridor.x + corridor.width / 2;
      const cz = corridor.z + corridor.depth / 2;
      for (let i = 0; i < scale.corridorRats; i += 1) {
        const offset = (i - (scale.corridorRats - 1) / 2) * 0.55;
        spawnTracked('rat', {
          x: cx + (horizontal ? 0 : offset),
          z: cz + (horizontal ? offset : 0),
          roomId: null,
          packId: `corridor-${corridor.id}`,
          circleDir: i % 2 === 0 ? 1 : -1,
          hp: ratHp,
          damage: baseDamage,
          attackCooldown: this.rng.float(0.2, 0.7),
        });
      }
    }
    return spawned;
  }

  #resolveSlimeHit(target, hit) {
    if (!target.alive || target.splitDone) return null;
    target.splitDone = true;
    // The first strike always pops a full slime; children are queued so the
    // current swing cannot also hit them.
    target.hp = Math.min(target.hp, Math.max(1, hit.damage));
    const perpX = -(hit.dirZ ?? 0) || 1;
    const perpZ = (hit.dirX ?? 1);
    for (const side of [-1, 1]) {
      this.pendingSpawns.push({
        kind: 'slime',
        opts: {
          x: target.x + perpX * side * 0.44,
          z: target.z + perpZ * side * 0.44,
          size: 'small',
          hp: 1,
          roomId: target.roomId,
          packId: target.packId,
          attackCooldown: this.rng.float(0.35, 0.7),
          circleDir: side,
        },
      });
    }
    this.eventCounts.slimeSplit += 1;
    this.events?.emit('slimeSplit', { parentId: target.id, x: target.x, z: target.z, count: 2 });
    return { blocked: false, damage: hit.damage };
  }

  #resolveSkeletonHit(target, hit) {
    if (!target.alive || hit.bypassGuard) return null;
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
      return { blocked: false, guardBroken: true, damage: hit.damage };
    }
    return { blocked: true };
  }

  clearEnemies() {
    for (const id of this.enemies.keys()) this.combat.targets.delete(id);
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
        { allowPartial: true, smooth: true },
      );
      enemy.path = path.points.length > 0 ? path.points : null;
      enemy.pathIndex = enemy.path && enemy.path.length > 1 ? 1 : 0;
      enemy.direct = Boolean(this.navGrid.lineOfSight(
        { x: enemy.x, z: enemy.z },
        { x: targetX, z: targetZ },
        { allowHazards: true, clearance: 0.3 },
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
    const travel = Math.min(speed * step, Math.max(0, distance - 0.02));
    const resolved = this.collision.resolveCircle(
      enemy.x + dirX * travel,
      enemy.z + dirZ * travel,
      enemy.radius,
    );
    const moved = Math.hypot(resolved.x - enemy.x, resolved.z - enemy.z);
    enemy.x = resolved.x;
    enemy.z = resolved.z;
    enemy.moveSpeed = moved / Math.max(step, 1e-6);
    enemy.walkPhase += moved * 5.0;
    const targetFacing = Math.atan2(dirX, dirZ);
    enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate, step);
    enemy.facing = Math.atan2(Math.sin(enemy.facing), Math.cos(enemy.facing));

    if (moved < speed * step * 0.15) {
      enemy.repathTimer = 0;
    }
  }

  #updateSkeleton(enemy, hero, distance, step) {
    const cfg = SKELETON_CONFIG;
    const dx = hero.x - enemy.x;
    const dz = hero.z - enemy.z;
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
          this.#moveToward(enemy, hero.x, hero.z, enemy.speed, step, stopDistance);
        } else {
          enemy.facing = approachAngle(enemy.facing, targetFacing, cfg.turnRate, step);
          enemy.facing = Math.atan2(Math.sin(enemy.facing), Math.cos(enemy.facing));
          enemy.moveSpeed = 0;
        }
        break;
      }
      case 'windup': {
        enemy.guarding = false;
        enemy.stateTime += step;
        enemy.telegraph = clamp(enemy.stateTime / enemy.windupDuration, 0, 1);
        enemy.swingProgress = 0;
        if (enemy.stateTime >= enemy.windupDuration) {
          enemy.state = 'swing';
          enemy.stateTime = 0;
          enemy.attackHitDone = true;
          enemy.telegraph = 1;
          this.eventCounts.enemySwing += 1;

          const hx = hero.x - enemy.x;
          const hz = hero.z - enemy.z;
          const heroDistance = Math.hypot(hx, hz);
          const fx = Math.sin(enemy.facing);
          const fz = Math.cos(enemy.facing);
          const angle = heroDistance > 1e-6
            ? Math.acos(clamp((hx * fx + hz * fz) / heroDistance, -1, 1))
            : 0;
          let hit = false;
          if (heroDistance <= enemy.attackRange + hero.radius && angle <= enemy.attackArcHalf) {
            hit = hero.takeDamage(enemy.damage, enemy.x, enemy.z, {
              knockback: 2.2,
              hitPause: 0.05,
              shake: 0.2,
            });
          }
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

  #updateRat(enemy, hero, distance, step) {
    const cfg = RAT_CONFIG;
    const dx = hero.x - enemy.x;
    const dz = hero.z - enemy.z;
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
        const currentAngle = Math.atan2(enemy.x - hero.x, enemy.z - hero.z);
        const nextAngle = currentAngle + enemy.circleDir * cfg.orbitSpeed * step;
        const orbitX = hero.x + Math.sin(nextAngle) * enemy.orbitRadius;
        const orbitZ = hero.z + Math.cos(nextAngle) * enemy.orbitRadius;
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
        enemy.stateTime += step;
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
        );
        const moved = Math.hypot(resolved.x - enemy.x, resolved.z - enemy.z);
        enemy.x = resolved.x;
        enemy.z = resolved.z;
        enemy.moveSpeed = moved / Math.max(step, 1e-6);

        // The bite lands when the dash carries the rat into reach.
        if (!enemy.attackHitDone) {
          const hx = hero.x - enemy.x;
          const hz = hero.z - enemy.z;
          const heroDistance = Math.hypot(hx, hz);
          const angle = heroDistance > 1e-6
            ? Math.acos(clamp((hx * fx + hz * fz) / heroDistance, -1, 1))
            : 0;
          if (heroDistance <= enemy.attackRange + hero.radius + 0.1 && angle <= enemy.attackArcHalf + 0.15) {
            enemy.attackHitDone = true;
            enemy.swingEventEmitted = true;
            const hit = hero.takeDamage(enemy.damage, enemy.x, enemy.z, {
              knockback: 1.8,
              hitPause: 0.035,
              shake: 0.14,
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

  #updateSlime(enemy, hero, distance, step) {
    const cfg = SLIME_CONFIG[enemy.size ?? 'big'];
    const dx = hero.x - enemy.x;
    const dz = hero.z - enemy.z;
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
            this.#moveToward(enemy, hero.x, hero.z, enemy.hopSpeed, step, stopDistance);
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
        enemy.stateTime += step;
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
          const fx = Math.sin(enemy.facing);
          const fz = Math.cos(enemy.facing);
          const angle = distance > 1e-6
            ? Math.acos(clamp((dx * fx + dz * fz) / distance, -1, 1))
            : 0;
          if (distance <= enemy.attackRange + hero.radius + 0.12 && angle <= enemy.attackArcHalf + 0.2) {
            enemy.attackHitDone = true;
            enemy.swingEventEmitted = true;
            const hit = hero.takeDamage(enemy.damage, enemy.x, enemy.z, {
              knockback: 2.0,
              hitPause: 0.04,
              shake: 0.16,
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
  applyTorchRecoil({ x, z, radius, force = 6.2, source = 'hero' } = {}) {
    let count = 0;
    for (const enemy of this.enemies.values()) {
      if (!enemy.alive) continue;
      if (enemy.kind !== 'rat' && enemy.kind !== 'slime') continue;
      const dx = enemy.x - x;
      const dz = enemy.z - z;
      const distance = Math.hypot(dx, dz);
      if (distance > radius + enemy.radius) continue;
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

  #updateBoss(enemy, hero, distance, step) {
    const cfg = BOSS_CONFIGS[enemy.kind];
    const dx = hero.x - enemy.x;
    const dz = hero.z - enemy.z;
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
          this.#moveToward(enemy, hero.x, hero.z, cfg.speed * (enemy.enraged ? 1.18 : 1), step, stop);
          // Stay near the arena even if the hero flees.
          const homeDx = enemy.x - enemy.homeX;
          const homeDz = enemy.z - enemy.homeZ;
          const homeDistance = Math.hypot(homeDx, homeDz);
          if (homeDistance > 9) {
            const clamped = this.collision.resolveCircle(
              enemy.homeX + (homeDx / homeDistance) * 9,
              enemy.homeZ + (homeDz / homeDistance) * 9,
              enemy.radius,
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
        enemy.stateTime += step;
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
              const sx = enemy.x + Math.cos(enemy.facing) * side * 0.9 - Math.sin(enemy.facing) * 0.5;
              const sz = enemy.z - Math.sin(enemy.facing) * side * 0.9 - Math.cos(enemy.facing) * 0.5;
              this.pendingSpawns.push({
                kind: 'slime',
                opts: {
                  x: sx,
                  z: sz,
                  size: 'small',
                  hp: 1,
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
          );
          const moved = Math.hypot(resolved.x - enemy.x, resolved.z - enemy.z);
          enemy.x = resolved.x;
          enemy.z = resolved.z;
          enemy.moveSpeed = moved / Math.max(step, 1e-6);
        } else {
          enemy.moveSpeed = 0;
        }
        if (!enemy.attackHitDone) {
          const hx = hero.x - enemy.x;
          const hz = hero.z - enemy.z;
          const heroDistance = Math.hypot(hx, hz);
          const fx = Math.sin(enemy.facing);
          const fz = Math.cos(enemy.facing);
          let inRange;
          if (attack.type === 'radial') {
            inRange = heroDistance <= attack.range + hero.radius;
          } else if (attack.type === 'charge') {
            // A charge only hurts on contact during the dash, not at its start.
            inRange = heroDistance <= enemy.radius + hero.radius + 0.35;
          } else {
            const angle = heroDistance > 1e-6
              ? Math.acos(clamp((hx * fx + hz * fz) / heroDistance, -1, 1))
              : 0;
            inRange = heroDistance <= attack.range + hero.radius && angle <= attack.arcHalf + 0.08;
          }
          if (inRange) {
            enemy.attackHitDone = true;
            enemy.swingEventEmitted = true;
            const hit = hero.takeDamage(attack.damage + (enemy.damageBonus ?? 0), enemy.x, enemy.z, {
              knockback: 3.0,
              hitPause: 0.07,
              shake: 0.3,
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
      if (enemy.boss && enemy.alive) {
        const cfg = BOSS_CONFIGS[enemy.kind];
        return {
          id: enemy.id,
          kind: enemy.kind,
          name: cfg.name,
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
        };
      }
    }
    return null;
  }

  #separate(hero) {
    const living = [...this.enemies.values()].filter((enemy) => enemy.alive);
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
        const ra = this.collision.resolveCircle(a.x - nx * overlap, a.z - nz * overlap, a.radius);
        const rb = this.collision.resolveCircle(b.x + nx * overlap, b.z + nz * overlap, b.radius);
        a.x = ra.x;
        a.z = ra.z;
        b.x = rb.x;
        b.z = rb.z;
      }
    }
    // Enemies cannot overlap the hero; the enemy yields.
    for (const enemy of living) {
      let dx = enemy.x - hero.x;
      let dz = enemy.z - hero.z;
      const minDistance = enemy.radius + hero.radius;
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
      const resolved = this.collision.resolveCircle(
        enemy.x + dx * push,
        enemy.z + dz * push,
        enemy.radius,
      );
      enemy.x = resolved.x;
      enemy.z = resolved.z;
    }
  }

  update(dt, time) {
    const step = clampStep(dt);
    this.time = time;
    if (step <= 0) return this.getInfo();
    const hero = this.heroController;

    // Children from slime splits enter on the next fixed step, after the swing
    // that caused them has finished iterating its targets.
    if (this.pendingSpawns.length > 0) {
      const pending = this.pendingSpawns.splice(0, this.pendingSpawns.length);
      for (const request of pending) {
        const info = this.spawnEnemy(request.kind, request.opts);
        const child = this.enemies.get(info.id);
        if (child) {
          child.aggro = true;
          child.state = 'chase';
          child.stateTime = 0;
        }
      }
    }

    const all = [...this.enemies.values()];
    for (const enemy of all) {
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

      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - step);
      enemy.guardBrokenTimer = Math.max(0, enemy.guardBrokenTimer - step);
      if (enemy.cowerTimer > 0) enemy.cowerTimer = Math.max(0, enemy.cowerTimer - step);
      if (enemy.boss) enemy.stagger = 0;

      if (enemy.stagger > 0) {
        if (enemy.state !== 'stagger') {
          enemy.state = 'stagger';
          enemy.stateTime = 0;
        }
        enemy.stateTime += step;
        enemy.guarding = false;
        enemy.telegraph = 0;
        enemy.moveSpeed = 0;
        continue;
      }
      if (enemy.state === 'stagger') {
        enemy.state = enemy.kind === 'rat' ? 'circle' : enemy.kind === 'slime' ? 'chase' : 'chase';
        enemy.stateTime = 0;
        if (enemy.kind === 'rat') enemy.circleTimer = this.rng.float(0.2, 0.5);
        if (enemy.kind === 'slime') enemy.hopTimer = this.rng.float(0.1, 0.3);
      }

      const dx = hero.x - enemy.x;
      const dz = hero.z - enemy.z;
      const distance = Math.hypot(dx, dz);

      if (!enemy.aggro && !hero.dead && distance < enemy.detectionRadius) {
        enemy.aggro = true;
        enemy.state = enemy.kind === 'rat' ? 'circle' : 'chase';
        enemy.stateTime = 0;
        this.eventCounts.enemyAggro += 1;
        this.events?.emit('enemyAggro', { enemyId: enemy.id, kind: enemy.kind });
      }
      if (hero.dead) {
        enemy.aggro = false;
        enemy.state = 'idle';
        enemy.guarding = true;
        enemy.moveSpeed = 0;
        continue;
      }
      if (!enemy.aggro) {
        enemy.guarding = true;
        enemy.moveSpeed = 0;
        continue;
      }

      if (enemy.boss) this.#updateBoss(enemy, hero, distance, step);
      else if (enemy.kind === 'rat') this.#updateRat(enemy, hero, distance, step);
      else if (enemy.kind === 'slime') this.#updateSlime(enemy, hero, distance, step);
      else this.#updateSkeleton(enemy, hero, distance, step);
    }

    this.#separate(hero);
    return this.getInfo();
  }

  enemyInfo(enemy) {
    return {
      id: enemy.id,
      kind: enemy.kind,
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
