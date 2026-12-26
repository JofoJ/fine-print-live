// The perks and gear that change the pattern of a fight: a dodge that hits, drags or
// leaves a likeness, blades that a kill sets circling, a third swing that carries, foes
// joined to each other, standing still, paying for a cast, ground that is claimed or rained on, swings,
// harm and skills that come again or later. Each is a key on a perk record
// that `derive` gathers in `odd`, so nothing here asks what class or gear anyone has.
// What goes off by itself is made of the attacks and fields there are already.

import { applySheet } from './contestants.js';
import { trickOf } from './derive.js';
import { castPoint, foesOf, resolveAttack } from './attacks.js';
import { canRepeat } from './casting.js';
import { ECHO_SECONDS } from './classPerks.js';
import { spawnDecoys } from './decoys.js';
import { ODD_RECORDS } from './content/live/oddRecords.js';
import { hasten } from './pace.js';
import { gritFactor } from './power.js';
import { canReach, inCircle, lastInSight, pointAhead } from './shapes.js';
import { skillById } from './skills.js';
import { STAT_NAMES } from './stats.js';

/** How far from touching a foe a roll still counts as going through it. */
const BRUSH = 0.35;
/** Walking slower than this is standing. A swing's step forward is no walking. */
const WALKING = 0.5;
const THIRD = 2;
/** How far ahead of whoever swings the ground is that a late cut comes back to. */
const LATE_REACH = 1;
/** How often what was put off is asked for, and how often Health is noted for `undo`. */
const BEAT = 0.5;
const EPSILON = 1e-6;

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
    this.covered = {}; // contestant id -> true while something solid is beside it
    this.school = {}; // contestant id -> the class of the skill it used last, '' for one of no class
    this.changed = {}; // contestant id -> seconds left of having gone from one school to another
    this.owed = {}; // contestant id -> { amount, time, next }: what it has put off, over so long, in so long
    this.was = {}; // contestant id -> { next, hp }: its Health at each beat, the oldest first
    this.softened = null; // the contestant whose hit, in this very call, `defer` has made less of
    this.last = {}; // contestant id -> the last skill it used that can be done over
    this.swung = {}; // contestant id -> true once the swing it is in has left its late cut
    this.shares = []; // { id, targetId, amount, type }: what joined foes have coming
    const { events, combat } = ctx;
    events.on('dodge', (dodge) => this.#onDodge(dodge));
    events.on('kill', ({ sourceId }) => this.#onKill(sourceId));
    events.on('hit', (hit) => this.#onHit(hit));
    events.on('skillCast', (cast) => this.#onCast(cast));
    events.on('contestantHit', (hit) => this.#onContestantHit(hit));
    events.on('barSwapped', ({ id }) => this.#again(id));
    events.on('floorChanged', () => this.#clear());
    combat.terms.push((source, target) => this.#dealt(source) * this.#taken(target));
  }

  #clear() {
    Object.assign(this, { still: {}, paid: {}, rolled: {}, waits: {}, joined: {}, covered: {}, school: {}, changed: {}, owed: {}, was: {}, last: {}, swung: {}, shares: [] });
  }

  #contestant(id) {
    return this.ctx.game.contestants.find((contestant) => contestant.id === id) ?? null;
  }

  /** Whether a contestant has stood as long as either perk that asks for it. */
  #stands(id, wanted) {
    return Boolean(wanted) && this.still[id] >= wanted.after;
  }

  /** Whether somebody is on ground that they have claimed. */
  #isHome(body) {
    return this.ctx.fields.zones.some((zone) => zone.skillId === 'claimed_ground' && zone.sourceId === body.id && inCircle(zone, zone.radius, body));
  }

  /** What standing still or beside something, having paid or changed schools, and ground of one's own are worth to a hit. */
  #dealt(source) {
    const odd = this.#contestant(source?.id)?.derived.odd;
    if (!odd) return 1;
    const { planted, paid, cover, alternate, claim } = odd;
    return (this.#stands(source.id, planted) ? planted.dealt : 1) * (paid && this.paid[source.id] > 0 ? paid.dealt : 1)
      * (cover && this.covered[source.id] ? cover.dealt : 1) * (alternate && this.changed[source.id] > 0 ? alternate.dealt : 1)
      * (claim && this.#isHome(this.#contestant(source.id).body) ? claim.dealt : 1);
  }

  /** And what the first two of those are worth against one, and what one puts off. */
  #taken(target) {
    const odd = this.#contestant(target?.id)?.derived.odd;
    if (!odd) return 1;
    const { stance, cover, defer } = odd;
    if (defer) this.softened = target.id;
    return (defer ? 1 - defer.share : 1) * (this.#stands(target.id, stance) ? stance.taken : 1) * (cover && this.covered[target.id] ? cover.taken : 1);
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
    const { rollHit, understudy, dragBack, minute } = derived.odd;
    if (rollHit) this.rolled[id] = [];
    if (minute && this.#ready(id, 'minute', minute.every)) {
      ctx.fields.spawnZone({ source: body, record: recordFor(contestant, 'slow_minute', minute.power), x, z });
    }
    if (dragBack && this.#ready(id, 'dragBack', dragBack.every)) {
      resolveAttack(ctx, { source: body, record: ODD_RECORDS.low_tide, origin: { x, z }, facing: body.facing });
      ctx.events.emit('dragged', { id, x, z, radius: ODD_RECORDS.low_tide.shape.radius });
    }
    if (understudy && this.#ready(id, 'understudy', understudy.every)) {
      const { effects } = recordFor(contestant, 'understudy', understudy.power);
      spawnDecoys(ctx, body, { count: 1, seconds: understudy.seconds, burst: effects }, { from: { x, z }, skillId: 'understudy' });
    }
  }

  /** Put off the rest of a hit, of which only a part has come off. */
  #onContestantHit({ id, damage, dot, killed }) {
    const defer = this.#contestant(id)?.derived.odd.defer;
    const isLess = this.softened === id && !dot;
    this.softened = null;
    if (killed) delete this.owed[id];
    if (!defer || !isLess || killed) return;
    const { amount = 0, next = BEAT } = this.owed[id] ?? {};
    this.owed[id] = { amount: amount + (damage * defer.share) / (1 - defer.share), time: defer.over, next };
  }

  /** Ask for what was put off, a part at each beat. It never takes the last of anybody. */
  #owe(dt) {
    for (const [id, owed] of Object.entries(this.owed)) {
      const body = this.#contestant(id)?.body;
      owed.next -= dt;
      owed.time -= dt;
      if (body?.alive && owed.next > EPSILON) continue;
      const part = body?.alive ? owed.amount * Math.min(1, BEAT / (Math.max(0, owed.time) + BEAT)) : 0;
      const amount = Math.min(Math.round(part), (body?.hp ?? 0) - 1);
      if (amount > 0) this.ctx.combat.hurt(body, { amount, type: 'blunt', x: body.x, z: body.z, dot: true, spread: true });
      owed.amount -= part;
      owed.next += BEAT;
      if (!body?.alive || owed.time <= EPSILON) delete this.owed[id];
    }
  }

  /** Note a contestant's Health at each beat, and give back what it had once there is little left. */
  #undo({ id, body, derived: { odd: { undo } } }, dt) {
    if (!undo || !body.alive) {
      delete this.was[id];
      return;
    }
    const was = this.was[id] ??= { next: 0, hp: [] };
    was.next -= dt;
    if (was.next <= EPSILON) {
      was.next += BEAT;
      was.hp = [...was.hp, body.hp].slice(-Math.round(undo.back / BEAT));
    }
    const before = was.hp[0];
    if (body.hp >= body.maxHp * undo.below || before <= body.hp || !this.#ready(id, 'undo', undo.every)) return;
    this.ctx.combat.heal(body, before - body.hp);
    this.ctx.events.emit('undone', { id, x: body.x, z: body.z });
  }

  /** Do the last skill over, where its caster faces by now. */
  #again(id) {
    const contestant = this.#contestant(id);
    const again = contestant?.derived.odd.again;
    const record = skillById(this.last[id]);
    if (!again || !record || !contestant.body.alive || !this.#ready(id, 'again', again.every)) return;
    const { body } = contestant;
    const aim = castPoint(this.ctx, { source: body, record, origin: body, facing: body.facing });
    contestant.echo = { skillId: record.id, facing: body.facing, aim, time: ECHO_SECONDS, share: again.share };
  }

  /** Leave a cut on the ground that a swing has just landed on, to come later. */
  #late({ id, body, derived: { odd: { late }, attack: held } }) {
    const { attack } = body;
    if (!late || !body.alive || !attack?.hitDone) {
      delete this.swung[id];
      return;
    }
    if (this.swung[id]) return;
    this.swung[id] = true;
    const { collision, fields } = this.ctx;
    const power = attack.record.effects.find(({ kind }) => kind === 'damage').power * late.share;
    const { late_cut: record } = ODD_RECORDS;
    const effects = record.effects.map((effect) => (effect.kind === 'damage' ? { ...effect, type: held.type, stat: held.stat, power } : effect));
    const { x, z } = lastInSight(collision, body, pointAhead(body, attack.facing, LATE_REACH));
    fields.spawnZone({ source: body, record: { ...record, shape: { ...record.shape, delay: late.after }, effects }, x, z });
  }

  /** Blades round whoever killed. A kill while they turn keeps them turning. */
  #onKill(sourceId) {
    delete this.owed[sourceId];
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
    const { swingHaste, joined, limelight } = contestant.derived.odd;
    const { combat } = this.ctx;
    if (limelight && combat.byId(targetId)?.alive && this.#ready(sourceId, 'limelight', limelight.every)) {
      combat.applyStatus(combat.byId(targetId), 'flagged', limelight.seconds, { source: contestant.body });
    }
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

  #onCast({ id, skillId, x, z, aimX = x, aimZ = z }) {
    const contestant = this.#contestant(id);
    if (!contestant) return;
    const { body, derived } = contestant;
    const { paid, rain, alternate, claim } = derived.odd;
    const { fields } = this.ctx;
    const cast = skillById(skillId);
    if (cast && canRepeat(cast)) this.last[id] = skillId;
    if (rain && this.#ready(id, 'rain', rain.every)) fields.spawnZone({ source: body, record: ODD_RECORDS.own_rain, x: aimX, z: aimZ });
    if (claim && this.#ready(id, 'claim', claim.every)) {
      fields.spawnZone({ source: body, record: recordFor(contestant, 'claimed_ground', claim.power), x: body.x, z: body.z });
    }
    if (alternate) {
      const school = skillById(skillId)?.cls ?? '';
      if ((this.school[id] ?? school) !== school) this.changed[id] = alternate.seconds;
      this.school[id] = school;
    }
    if (!paid || contestant.sheet.gold < paid.gold) return;
    applySheet(this.ctx, contestant, { ...contestant.sheet, gold: contestant.sheet.gold - paid.gold });
    this.paid[id] = paid.seconds;
    this.ctx.events.emit('castPaid', { id, gold: paid.gold, x: contestant.body.x, z: contestant.body.z });
  }

  #stand(contestant, dt) {
    const { id, body, derived: { odd: { planted, stance } } } = contestant;
    const after = Math.max(planted?.after ?? 0, stance?.after ?? 0);
    if (after === 0 || !body.alive || body.dodge || body.lastSpeed > WALKING) {
      delete this.still[id];
      return;
    }
    const before = this.still[id] ?? 0;
    this.still[id] = Math.min(after, before + dt);
    if (before < after && this.still[id] >= after) this.ctx.events.emit('planted', { id, x: body.x, z: body.z });
    if (this.#stands(id, stance)) this.#pushOff(contestant, stance);
  }

  /** Throw back whoever is near one who stands their ground, once there is somebody. */
  #pushOff(contestant, { every, power }) {
    const { ctx } = this;
    const { id, body } = contestant;
    const { x, z } = body;
    const { radius } = ODD_RECORDS.stood_ground.shape;
    const isNear = foesOf(ctx.combat, body.side).some((foe) => !foe.held && inCircle(body, radius, foe) && canReach(ctx.collision, body, foe));
    if (!isNear || !this.#ready(id, 'stance', every)) return;
    resolveAttack(ctx, { source: body, record: recordFor(contestant, 'stood_ground', power), origin: { x, z }, facing: body.facing });
    ctx.events.emit('gearWentOff', { id, on: 'stance', type: 'blunt', x, z, radius, points: null });
  }

  /** Whether there is a wall, or anything else that stands, within reach. */
  #lean({ id, body, derived: { odd: { cover } } }) {
    if (cover && body.alive && !this.ctx.collision.isFree(body.x, body.z, body.radius + cover.reach, { as: 'contestant' })) this.covered[id] = true;
    else delete this.covered[id];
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
    for (const table of [this.waits, this.paid, this.changed, ...Object.values(this.joined)]) {
      for (const [key, left] of Object.entries(table)) {
        if (left > dt) table[key] = left - dt;
        else delete table[key];
      }
    }
    for (const held of Object.values(this.joined)) {
      for (const id of Object.keys(held)) if (!this.ctx.combat.byId(id)?.alive) delete held[id];
    }
    this.#share();
    this.#owe(dt);
    for (const contestant of this.ctx.game.contestants) {
      this.#stand(contestant, dt);
      this.#lean(contestant);
      this.#roll(contestant);
      this.#carry(contestant);
      this.#late(contestant);
      this.#undo(contestant, dt);
      this.#solo(contestant, dt);
    }
  }

  snapshot() {
    const { still, paid, rolled, waits, joined, covered, school, changed, owed, was, last, swung, shares } = this;
    return structuredClone({ still, paid, rolled, waits, joined, covered, school, changed, owed, was, last, swung, shares });
  }
}
