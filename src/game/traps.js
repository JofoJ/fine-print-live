// Faction-neutral dungeon traps: timed spike plates and swinging pendulum
// blades. They damage contestants (respecting i-frames) and monsters alike, and
// add hazard cost to the navigation grid so pathing steers around them.

import { RNG } from '../core/rng.js';
import { inCircle } from './shapes.js';

const TAU = Math.PI * 2;

export const TRAP_CONFIG = Object.freeze({
  spikes: {
    radius: 0.78,
    period: 2.2,
    warningStart: 1.25,
    activeStart: 1.7,
    activeEnd: 2.05,
    damage: 12,
    hazardRadius: 1.0,
    hazardCost: 8,
  },
  blade: {
    armLength: 1.25,
    arcHalf: 1.05,
    angularSpeed: 1.9,
    hitRadius: 0.55,
    hitCooldown: 0.55,
    damage: 12,
    hazardRadius: 1.95,
    hazardCost: 8,
  },
});

function clampStep(dt) {
  return Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
}

function wrapAngle(value) {
  return Math.atan2(Math.sin(value), Math.cos(value));
}

export class TrapSystem {
  constructor({
    dungeon = null,
    plans = null,
    navGrid = null,
    combat = null,
    contestants = [],
    events = null,
    game = null,
    seed = 'traps',
  } = {}) {
    this.dungeon = dungeon;
    this.navGrid = navGrid;
    this.combat = combat;
    this.contestants = contestants;
    this.events = events;
    this.game = game;
    this.rng = new RNG(seed);
    this.traps = [];
    this.eventCounts = { trapTriggered: 0, contestantHit: 0, contestantBlocked: 0, enemyHit: 0, enemyKilled: 0 };
    this.nextId = 1;
    this.enabled = true;
    this.pace = dungeon?.trapPace ?? 1;

    if (!dungeon || !plans) return;

    for (const plan of plans.values()) {
      for (const slot of plan.trapSlots ?? []) {
        const kind = slot.type === 'blade' ? 'blade' : 'spikes';
        const trap = {
          id: `trap-${this.nextId}`,
          kind,
          roomId: plan.roomId,
          x: slot.x,
          z: slot.z,
          rotation: slot.rotation ?? 0,
          damageType: slot.damageType ?? 'blunt',
          phase: this.rng.float(0, TAU),
          period: TRAP_CONFIG.spikes.period,
          state: 'safe',
          lastState: 'safe',
          extend: 0,
          angle: 0,
          bladeX: slot.x,
          bladeZ: slot.z,
          hitCooldown: 0,
          contestantHits: 0,
          contestantHitsBlocked: 0,
          enemyHits: 0,
          lastTriggeredAt: -99,
          ...(slot.lent && { lent: true }), // Taken back once the room is clear.
        };
        this.nextId += 1;
        this.traps.push(trap);
        this.#markHazard(trap);
      }
    }
  }

  #markHazard(trap) {
    if (!this.navGrid) return;
    const cfg = TRAP_CONFIG[trap.kind];
    const radius = cfg.hazardRadius;
    const min = this.navGrid.worldToCell(trap.x - radius, trap.z - radius);
    const max = this.navGrid.worldToCell(trap.x + radius, trap.z + radius);
    for (let iz = min.iz; iz <= max.iz; iz += 1) {
      for (let ix = min.ix; ix <= max.ix; ix += 1) {
        const center = this.navGrid.cellToWorld(ix, iz);
        if (Math.hypot(center.x - trap.x, center.z - trap.z) <= radius) {
          const existing = this.navGrid.hazardCost[this.navGrid.index(ix, iz)];
          if (existing <= 1.01) this.navGrid.setHazard(ix, iz, cfg.hazardCost);
        }
      }
    }
  }

  #isClear(roomId) {
    return this.game?.rooms?.find(({ id }) => id === roomId)?.state === 'cleared';
  }

  /** Bodies of the living contestants within reach of a point. */
  #contestantsInRadius(x, z, radius) {
    return this.contestants
      .map(({ body }) => body)
      .filter((body) => !body.dead && Math.hypot(body.x - x, body.z - z) <= radius + body.radius);
  }

  triggerTrap(trap, { damage = null } = {}) {
    if (!trap || !this.combat) return { contestantHit: false, enemyHits: 0, blocked: false };
    const cfg = TRAP_CONFIG[trap.kind];
    const hasCustomDamage = damage !== null && damage !== undefined && Number.isFinite(Number(damage));
    const hitDamage = hasCustomDamage ? Number(damage) : cfg.damage;
    const radius = trap.kind === 'spikes' ? TRAP_CONFIG.spikes.radius : TRAP_CONFIG.blade.hitRadius;
    const sourceX = trap.kind === 'spikes' ? trap.x : trap.bladeX;
    const sourceZ = trap.kind === 'spikes' ? trap.z : trap.bladeZ;

    let contestantHit = false;
    let contestantBlocked = false;
    for (const body of this.#contestantsInRadius(sourceX, sourceZ, radius)) {
      const hit = this.combat.hurt(body, {
        amount: hitDamage,
        type: trap.damageType,
        x: sourceX,
        z: sourceZ,
        knockback: trap.kind === 'spikes' ? 2.6 : 2.2,
        hitPause: 0.05,
        shake: 0.2,
      });
      if (hit) {
        contestantHit = true;
        trap.contestantHits += 1;
        this.eventCounts.contestantHit += 1;
      } else if (body.isInvulnerable()) {
        contestantBlocked = true;
        trap.contestantHitsBlocked += 1;
        this.eventCounts.contestantBlocked += 1;
      }
    }

    const hits = [...this.combat.targets.values()]
      .filter((target) => target.alive && inCircle({ x: sourceX, z: sourceZ }, radius, target))
      .map((target) => this.combat.hurt(target, {
        amount: hitDamage,
        type: trap.damageType,
        x: sourceX,
        z: sourceZ,
        knockback: trap.kind === 'spikes' ? 2.2 : 2.0,
        hitPause: contestantHit ? 0 : 0.035,
        shake: contestantHit ? 0 : 0.12,
        bypassGuard: true,
      }))
      .filter((hit) => hit !== null);
    const damagingHits = hits.filter((hit) => !hit.blocked);
    if (damagingHits.length > 0) {
      trap.enemyHits += damagingHits.length;
      this.eventCounts.enemyHit += damagingHits.length;
      for (const hit of damagingHits) {
        if (hit.killed) this.eventCounts.enemyKilled += 1;
      }
    }
    trap.lastTriggeredAt = this.time ?? 0;
    this.eventCounts.trapTriggered += 1;
    this.events?.emit('trapTriggered', {
      trapId: trap.id,
      kind: trap.kind,
      x: sourceX,
      z: sourceZ,
      contestantHit,
      contestantBlocked,
      enemyHits: damagingHits.length,
      enemiesKilled: damagingHits.filter(({ killed }) => killed).length,
    });
    return {
      contestantHit,
      blocked: contestantBlocked,
      enemyHits: damagingHits.length,
      hits,
    };
  }

  update(dt, time) {
    const step = clampStep(dt);
    this.time = time;
    if (step <= 0 || !this.enabled) return this.getInfo();

    for (const trap of this.traps) {
      if (trap.kind === 'spikes') {
        const cfg = TRAP_CONFIG.spikes;
        const cycle = ((time * this.pace + trap.phase) % cfg.period + cfg.period) % cfg.period;
        let state = 'safe';
        if (trap.lent && this.#isClear(trap.roomId)) state = 'safe';
        else if (cycle >= cfg.warningStart && cycle < cfg.activeStart) state = 'warning';
        else if (cycle >= cfg.activeStart && cycle < cfg.activeEnd) state = 'active';
        else if (cycle >= cfg.activeEnd) state = 'retract';
        const target = state === 'active' ? 1 : state === 'warning' ? 0.1 : 0;
        trap.extend += (target - trap.extend) * (1 - Math.exp(-20 * step));
        if (state === 'active' && trap.lastState !== 'active') {
          this.triggerTrap(trap);
        }
        trap.state = state;
        trap.lastState = state;
      } else {
        const cfg = TRAP_CONFIG.blade;
        trap.angle = Math.sin((time * this.pace + trap.phase) * cfg.angularSpeed) * cfg.arcHalf + (trap.rotation ?? 0);
        trap.bladeX = trap.x + Math.sin(trap.angle) * cfg.armLength;
        trap.bladeZ = trap.z + Math.cos(trap.angle) * cfg.armLength;
        trap.extend = 1;
        trap.state = 'active';
        trap.lastState = 'active';
        if (trap.hitCooldown > 0) trap.hitCooldown = Math.max(0, trap.hitCooldown - step);
        if (trap.hitCooldown <= 0) {
          const contestantNear = this.#contestantsInRadius(trap.bladeX, trap.bladeZ, cfg.hitRadius).length > 0;
          let enemyNear = false;
          if (!contestantNear && this.combat) {
            for (const target of this.combat.targets.values()) {
              if (!target.alive || target.held) continue;
              if (Math.hypot(target.x - trap.bladeX, target.z - trap.bladeZ) <= cfg.hitRadius + target.radius) {
                enemyNear = true;
                break;
              }
            }
          }
          if (contestantNear || enemyNear) {
            this.triggerTrap(trap);
            trap.hitCooldown = cfg.hitCooldown;
          }
        }
      }
    }
    return this.getInfo();
  }

  /** Every trap as plain data. */
  snapshot() {
    const { dungeon, navGrid, combat, contestants, events, game, rng, ...state } = this;
    return structuredClone({ ...state, rng: rng.snapshot() });
  }

  getInfo() {
    return {
      count: this.traps.length,
      traps: this.traps.map((trap) => ({
        id: trap.id,
        kind: trap.kind,
        roomId: trap.roomId,
        x: Number(trap.x.toFixed(3)),
        z: Number(trap.z.toFixed(3)),
        state: trap.state,
        extend: Number(trap.extend.toFixed(3)),
        angle: Number(wrapAngle(trap.angle).toFixed(4)),
        bladeX: Number(trap.bladeX.toFixed(3)),
        bladeZ: Number(trap.bladeZ.toFixed(3)),
        contestantHits: trap.contestantHits,
        contestantHitsBlocked: trap.contestantHitsBlocked,
        enemyHits: trap.enemyHits,
      })),
      eventCounts: { ...this.eventCounts },
      hazardCells: this.navGrid ? this.navGrid.getInfo().hazardCells : 0,
    };
  }
}
