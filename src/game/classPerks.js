// The perks of the classes that act at a moment: as a hit lands on or from a contestant,
// at a kill, a combo, a dodge, or as time passes. Each is a kind on a perk record that
// `derive` puts in `mods`, so nothing here asks what class anyone is. What a perk does to
// the size of a hit is in perkFactors.js.

import { resolveAttack } from './attacks.js';
import { decoysOf } from './decoyTargets.js';
import { updateDecoys } from './decoys.js';
import { hasten, slow } from './pace.js';
import { modsOf } from './power.js';
import { skillById } from './skills.js';
import { HASTE_SECONDS, TURN_SECONDS } from './content/convert.js';
import { hasStatus } from './statuses.js';

const MOMENTUM_MAX = 0.3;
/** What a hit on a Shielded contestant adds to its charge, for each point that got through. */
const CHARGE_PER_POINT = 5;
/** Thorns give back this many times their share: monsters have more Health than a contestant takes off. */
const THORNS_FACTOR = 8;
const THORNS_REACH = 3.2;
const GUARD_GAUGE_SECONDS = HASTE_SECONDS;
const POISON_JUMP = 6;
export const ECHO_SECONDS = 0.3;
const ECHO_SHARE = 0.5;
const ECHO_RADIUS = 1.6;
/** The shapes that move their caster. */
export const CARRYING = Object.freeze(['dash', 'leap', 'blink', 'shadow', 'self']);

/** A skill's record at a share of its strength, for its echo. */
function shared(record, share) {
  const effects = record.effects.filter(({ to, when }) => to !== 'self' && !when)
    .map((effect) => (effect.kind === 'damage' ? { ...effect, power: effect.power * share } : effect));
  // What carried its caster off is said again where that caster is now.
  const shape = CARRYING.includes(record.shape.kind) ? { kind: 'circle', range: 0, radius: record.shape.radius ?? ECHO_RADIUS } : record.shape;
  return { ...record, shape, effects, strikes: null, also: null };
}

export class ClassPerks {
  constructor(ctx, { pickups }) {
    this.ctx = ctx;
    this.pickups = pickups;
    const { events, combat } = ctx;
    events.on('hit', (hit) => this.#onHit(hit));
    events.on('contestantHit', (hit) => this.#onContestantHit(hit));
    events.on('kill', (kill) => this.#onKill(kill));
    events.on('combo', ({ sourceId }) => this.#gather(this.#body(sourceId)));
    events.on('evaded', ({ id }) => this.#onEvaded(id));
    events.on('dodge', ({ id }) => this.#onDodge(id));
    events.on('roomLive', () => this.#renew());
    events.on('floorChanged', () => this.#renew());
    events.on('stolen', ({ x, z, gold }) => this.pickups.spawnCoins(x, z, gold));
    combat.lastStands.push((contestant) => this.#stand(contestant));
  }

  #contestant(id) {
    return this.ctx.game.contestants.find((entry) => entry.id === id) ?? null;
  }

  #body(id) {
    return this.#contestant(id)?.body ?? null;
  }

  /** A new fight: momentum and what is stored are gone, and the once-a-fight perks are back. */
  #renew() {
    for (const { body } of this.ctx.game.contestants) Object.assign(body, { momentum: 0, stored: 0, cheated: false });
  }

  /** Momentum, for a kill or a combo. */
  #gather(body) {
    const { momentum } = modsOf(body);
    if (body?.alive && momentum > 0) body.momentum = Math.min(MOMENTUM_MAX, body.momentum + momentum);
  }

  /** The most hurt living contestant gets a share of what was dealt. */
  #onHit({ sourceId, damage, proc = false }) {
    if (proc) return; // A heal may have set it off, and would again.
    const { partyLeech } = modsOf(this.#body(sourceId));
    if (!(partyLeech > 0)) return;
    const hurt = this.ctx.game.contestants.map(({ body }) => body).filter(({ alive }) => alive)
      .reduce((most, body) => (most && most.hp / most.maxHp <= body.hp / body.maxHp ? most : body), null);
    if (hurt) this.ctx.combat.heal(hurt, damage * partyLeech);
  }

  #onContestantHit({ id, sourceId, damage, dot }) {
    const contestant = this.#contestant(id);
    const { body } = contestant;
    if (dot || !body.alive) return;
    const { thorns, thornSlow, guardGauge, grudge, freeRoll } = modsOf(body);
    if (grudge > 0) body.grudge = true;
    if (freeRoll > 0) Object.assign(body, { freeRoll, dodgeCooldown: 0 });
    if (hasStatus(body, 'shielded')) {
      body.stored = Math.min(body.maxHp, body.stored + damage * CHARGE_PER_POINT);
      if (guardGauge > 0) hasten(contestant, guardGauge * GUARD_GAUGE_SECONDS);
    }
    const attacker = this.ctx.combat.byId(sourceId);
    if (!(thorns > 0) || !attacker || attacker.side === body.side) return;
    if (Math.hypot(attacker.x - body.x, attacker.z - body.z) > THORNS_REACH + attacker.radius) return;
    if (thornSlow > 0 && attacker.alive) {
      slow(attacker, thornSlow);
      this.ctx.events.emit('slowed', { targetId: attacker.id, seconds: thornSlow });
    }
    this.ctx.combat.hurt(attacker, {
      amount: damage * thorns * THORNS_FACTOR, type: 'blunt', source: body, x: body.x, z: body.z, knockback: 3,
      bypassGuard: true, spread: true,
    });
  }

  #onKill({ sourceId, targetId, x, z, statuses }) {
    const killer = this.#contestant(sourceId);
    this.#gather(killer?.body);
    const { killMp, killHaste } = modsOf(killer?.body);
    if (killMp > 0) killer.body.mp = Math.min(killer.body.maxMp, killer.body.mp + killMp);
    if (killHaste > 0) hasten(killer, killHaste * HASTE_SECONDS);
    this.#spread(statuses?.poisoned, { targetId, x, z });
  }

  /** Poison goes on to the nearest enemy that has none, when its owner's perk says so. */
  #spread(poison, { targetId, x, z }) {
    const owner = poison && this.#body(poison.sourceId);
    if (!modsOf(owner).dotSpread) return;
    const gap = (target) => Math.hypot(target.x - x, target.z - z);
    const next = this.ctx.combat.combatants()
      .filter((target) => target.side !== owner.side && target.id !== targetId && !target.held
        && !hasStatus(target, 'poisoned') && gap(target) <= POISON_JUMP)
      .reduce((best, target) => (best && gap(best) <= gap(target) ? best : target), null);
    if (!next) return;
    this.ctx.combat.applyStatus(next, 'poisoned', Math.max(TURN_SECONDS, poison.time), { source: owner });
    this.ctx.events.emit('poisonSpread', { fromX: x, fromZ: z, x: next.x, z: next.z, targetId: next.id });
  }

  #onEvaded(id) {
    const contestant = this.#contestant(id);
    const { dodgeHaste } = modsOf(contestant?.body);
    if (!(dodgeHaste > 0)) return;
    hasten(contestant, dodgeHaste * HASTE_SECONDS);
    this.ctx.events.emit('hastened', { id, seconds: dodgeHaste * HASTE_SECONDS });
  }

  #onDodge(id) {
    const body = this.#body(id);
    const { dodgeShield } = modsOf(body);
    if (dodgeShield > 0) this.ctx.combat.applyStatus(body, 'shielded', dodgeShield, { source: body });
  }

  /** What keeps a contestant up: a vow made over it, or else the perk, once a fight. */
  #stand({ body }) {
    if (body.vow) {
      const { share } = body.vow;
      body.vow = null;
      return share;
    }
    if (!modsOf(body).cheatDeath || body.cheated) return 0;
    body.cheated = true;
    return 1 / body.maxHp;
  }

  /** Repeat a skill a moment after it was cast, at half strength, or at the `share` its echo has. */
  #echo(contestant, dt) {
    const { echo, body } = contestant;
    if (!echo) return;
    echo.time -= dt;
    if (echo.time > 0) return;
    contestant.echo = null;
    const record = skillById(echo.skillId);
    if (!record || !body.alive) return;
    this.ctx.events.emit('echoed', { id: contestant.id, skillId: record.id, x: body.x, z: body.z });
    resolveAttack(this.ctx, {
      source: body, record: shared(record, echo.share ?? ECHO_SHARE), origin: { x: body.x, z: body.z }, facing: echo.facing, aim: echo.aim,
    });
  }

  update(dt) {
    for (const contestant of this.ctx.game.contestants) {
      const { body } = contestant;
      if (!body.alive) {
        contestant.echo = null;
        continue;
      }
      const { mpRegen } = modsOf(body);
      if (mpRegen > 0) body.mp = Math.min(body.maxMp, body.mp + (body.maxMp * mpRegen * dt) / TURN_SECONDS);
      if (body.vow) {
        body.vow.time -= dt;
        if (body.vow.time <= 0) body.vow = null;
      }
      this.#echo(contestant, dt);
    }
    if (decoysOf(this.ctx.combat).length) updateDecoys(this.ctx, dt);
  }
}
