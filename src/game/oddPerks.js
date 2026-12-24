// The perks and gear that change the pattern of a fight: a dodge that hits, drags or
// leaves a likeness, blades that a kill sets circling, a third swing that carries, foes
// joined to each other, standing still, paying for a cast. Each is a key on a perk record
// that `derive` gathers in `odd`, so nothing here asks what class or gear anyone has.
// What goes off by itself is made of the attacks and fields there are already.

import { applySheet } from './contestants.js';
import { trickOf } from './derive.js';
import { foesOf, resolveAttack } from './attacks.js';
import { spawnDecoys } from './decoys.js';
import { ODD_RECORDS } from './content/live/oddRecords.js';
import { hasten } from './pace.js';
import { gritFactor } from './power.js';
import { canReach } from './shapes.js';
import { skillById } from './skills.js';
import { STAT_NAMES } from './stats.js';

/** How far from touching a foe a roll still counts as going through it. */
const BRUSH = 0.35;
/** Walking slower than this is standing. A swing's step forward is no walking. */
const WALKING = 0.5;
const THIRD = 2;

const bestStat = ({ stats }) => STAT_NAMES.reduce((best, name) => (stats[name] > stats[best] ? name : best));

/** A record of `ODD_RECORDS` for this contestant: its damage grows with the wearer's best stat. */
function recordFor({ derived }, id, power) {
  const record = ODD_RECORDS[id];
  const stat = bestStat(derived);
  return { ...record, effects: record.effects.map((effect) => (effect.kind === 'damage' ? { ...effect, power, stat } : effect)) };
}

export class OddPerks {
  constructor(ctx) {
    this.ctx = ctx;
    this.still = {}; // contestant id -> seconds it has stood
    this.paid = {}; // contestant id -> seconds left of what it paid for
    this.rolled = {}; // contestant id -> ids hit by the roll it is in
    this.waits = {}; // "contestant key" -> seconds until a dodge does it again
    this.joined = {}; // contestant id -> { target id: seconds left }
    this.shares = []; // { id, targetId, amount, type }: what joined foes have coming
    const { events, combat } = ctx;
    events.on('dodge', (dodge) => this.#onDodge(dodge));
    events.on('kill', ({ sourceId }) => this.#onKill(sourceId));
    events.on('hit', (hit) => this.#onHit(hit));
    events.on('skillCast', ({ id }) => this.#onCast(id));
    events.on('floorChanged', () => this.#clear());
    combat.terms.push((source) => this.#term(source));
  }

  #clear() {
    Object.assign(this, { still: {}, paid: {}, rolled: {}, waits: {}, joined: {}, shares: [] });
  }

  #contestant(id) {
    return this.ctx.game.contestants.find((contestant) => contestant.id === id) ?? null;
  }

  /** What standing still, and having paid, is worth to a hit. */
  #term(source) {
    const odd = this.#contestant(source?.id)?.derived.odd;
    if (!odd) return 1;
    const stands = odd.planted && this.still[source.id] >= odd.planted.after;
    return (stands ? odd.planted.dealt : 1) * (odd.paid && this.paid[source.id] > 0 ? odd.paid.dealt : 1);
  }

  /** Whether a dodge may do this again yet, and if so, from when. */
  #ready(id, key, every) {
    if (this.waits[`${id} ${key}`] > 0) return false;
    this.waits[`${id} ${key}`] = every;
    return true;
  }

  #onDodge({ id, x, z }) {
    const contestant = this.#contestant(id);
    if (!contestant) return;
    const { ctx } = this;
    const { body, derived } = contestant;
    const { rollHit, understudy, dragBack } = derived.odd;
    if (rollHit) this.rolled[id] = [];
    if (dragBack && this.#ready(id, 'dragBack', dragBack.every)) {
      resolveAttack(ctx, { source: body, record: ODD_RECORDS.low_tide, origin: { x, z }, facing: body.facing });
      ctx.events.emit('dragged', { id, x, z, radius: ODD_RECORDS.low_tide.shape.radius });
    }
    if (understudy && this.#ready(id, 'understudy', understudy.every)) {
      const { effects } = recordFor(contestant, 'understudy', understudy.power);
      spawnDecoys(ctx, body, { count: 1, seconds: understudy.seconds, burst: effects }, { from: { x, z }, skillId: 'understudy' });
    }
  }

  /** Blades round whoever killed. A kill while they turn keeps them turning. */
  #onKill(sourceId) {
    const contestant = this.#contestant(sourceId);
    const orbit = contestant?.derived.odd.orbit;
    if (!orbit || !contestant.body.alive) return;
    const { fields } = this.ctx;
    const turning = fields.zones.find(({ skillId, sourceId: of }) => skillId === 'in_orbit' && of === sourceId);
    if (turning) {
      const left = turning.duration + turning.delay - turning.time;
      turning.duration += Math.min(orbit.more, Math.max(0, orbit.most - left));
      return;
    }
    const { body } = contestant;
    fields.spawnZone({ source: body, record: recordFor(contestant, 'in_orbit', orbit.power), x: body.x, z: body.z });
  }

  #onHit({ sourceId, targetId, damage, type, dot, proc = false, comboStep }) {
    const contestant = this.#contestant(sourceId);
    if (!contestant || dot || proc) return;
    const { swingHaste, joined } = contestant.derived.odd;
    // A swing that lands twice is still one swing.
    if (swingHaste && comboStep !== null && !(contestant.body.attack?.landed > 1)) hasten(contestant, swingHaste);
    if (!joined) return;
    const held = this.joined[sourceId] ??= {};
    const others = Object.keys(held).filter((id) => id !== targetId).slice(0, joined.most);
    for (const id of others) {
      // What one swing or skill sends the same way is one hit, and one number.
      const coming = this.shares.find((share) => share.id === sourceId && share.targetId === id && share.type === type);
      if (coming) coming.amount += damage * joined.share;
      else this.shares.push({ id: sourceId, targetId: id, amount: damage * joined.share, type });
    }
    held[targetId] = joined.seconds;
  }

  #onCast(id) {
    const contestant = this.#contestant(id);
    const paid = contestant?.derived.odd.paid;
    if (!paid || contestant.sheet.gold < paid.gold) return;
    applySheet(this.ctx, contestant, { ...contestant.sheet, gold: contestant.sheet.gold - paid.gold });
    this.paid[id] = paid.seconds;
    this.ctx.events.emit('castPaid', { id, gold: paid.gold, x: contestant.body.x, z: contestant.body.z });
  }

  #stand(contestant, dt) {
    const { id, body, derived: { odd: { planted } } } = contestant;
    if (!planted || !body.alive || body.dodge || body.lastSpeed > WALKING) {
      delete this.still[id];
      return;
    }
    const before = this.still[id] ?? 0;
    this.still[id] = Math.min(planted.after, before + dt);
    if (before < planted.after && this.still[id] >= planted.after) this.ctx.events.emit('planted', { id, x: body.x, z: body.z });
  }

  /** Hit whoever the roll goes through, once a roll. */
  #roll(contestant) {
    const { id, body, derived } = contestant;
    const { rollHit } = derived.odd;
    const struck = this.rolled[id];
    if (!struck) return;
    if (!rollHit || !body.alive || !body.dodge) {
      delete this.rolled[id];
      return;
    }
    const { combat, collision } = this.ctx;
    for (const foe of foesOf(combat, body.side)) {
      if (foe.held || struck.includes(foe.id) || !canReach(collision, body, foe)) continue;
      if (Math.hypot(foe.x - body.x, foe.z - body.z) > body.radius + foe.radius + BRUSH) continue;
      struck.push(foe.id);
      const amount = rollHit.power * (6 + 2 * derived.stats[bestStat(derived)] + contestant.sheet.level);
      const result = combat.hurt(foe, {
        amount: amount * gritFactor(foe), type: 'blunt', source: body, x: body.x, z: body.z, knockback: 5, bypassGuard: true, shake: 0.12,
      });
      if (result) hasten(contestant, rollHit.hasten);
    }
  }

  /** Send the third swing on ahead, as it lands. */
  #carry(contestant) {
    const { id, body, derived: { odd: { carry } } } = contestant;
    const lands = body.alive && body.attack?.step === THIRD && body.attack.hitDone;
    if (carry && lands && !this.waits[`${id} carry`]) {
      const record = recordFor(contestant, 'carrying_voice', carry.power);
      const { facing } = body.attack;
      this.ctx.fields.spawnProjectile({ source: body, record, x: body.x, z: body.z, dirX: Math.sin(facing), dirZ: Math.cos(facing) });
      this.waits[`${id} carry`] = body.attack.record.active + body.attack.record.recovery;
    }
  }

  /** The trick on the first key comes back sooner, and the rest later. One that hits nobody is no act: the rest are not held up for it. */
  #solo({ derived: { odd: { solo } }, sheet, cooldowns }, dt) {
    if (!solo) return;
    const trick = trickOf(sheet);
    const others = skillById(trick)?.effects.some(({ kind }) => kind === 'damage') ? solo.others : 1;
    for (const [id, left] of Object.entries(cooldowns)) {
      if (left > 0) cooldowns[id] = Math.max(0, left + dt * (1 - (id === trick ? solo.own : others)));
    }
  }

  #share() {
    const due = this.shares;
    this.shares = [];
    const { combat, events } = this.ctx;
    for (const { id, targetId, amount, type } of due) {
      const source = this.#contestant(id)?.body;
      const target = combat.byId(targetId);
      if (!source || !target?.alive) continue;
      combat.hurt(target, { amount, type, source, x: target.x, z: target.z, bypassGuard: true, spread: true, proc: true, soft: true });
      events.emit('hitShared', { id, targetId, x: target.x, z: target.z });
    }
  }

  update(dt) {
    for (const table of [this.waits, this.paid, ...Object.values(this.joined)]) {
      for (const [key, left] of Object.entries(table)) {
        if (left > dt) table[key] = left - dt;
        else delete table[key];
      }
    }
    for (const held of Object.values(this.joined)) {
      for (const id of Object.keys(held)) if (!this.ctx.combat.byId(id)?.alive) delete held[id];
    }
    this.#share();
    for (const contestant of this.ctx.game.contestants) {
      this.#stand(contestant, dt);
      this.#roll(contestant);
      this.#carry(contestant);
      this.#solo(contestant, dt);
    }
  }

  snapshot() {
    const { still, paid, rolled, waits, joined, shares } = this;
    return structuredClone({ still, paid, rolled, waits, joined, shares });
  }
}
