// Gear and Addenda that go off at a moment: a burst where their wearer dodged from, where
// something died, where a third swing struck, or round the wearer as they are healed or
// hit, change bars or use an item, bolts beside a skill, and what meets a room as it goes
// live. A perk's `triggers` (content/live/buildGear.js and addenda.js) say which, and
// `derive` passes them on, so nothing here asks what anyone has. What goes off never counts
// as the skill's own hit: it sets off no combo and no crit, and its hits are `proc`, which
// nobody is healed for. `derived.burstType` makes all of it one type, which does set off combos.
// A trigger's `leaves` is the status on whoever it hits, and `derived.burstLeaves` one more on all of them.

import { foesOf } from './attacks.js';
import { applyEffects } from './effects.js';
import { CLASSES, SKILLS } from './content/index.js';
import { gritFactor, worthOf } from './power.js';
import { canReach, inCircle } from './shapes.js';

/** Seconds between the moment and what it sets off, so that one is seen to follow from the other. */
const DELAY = Object.freeze({ dodge: 0.08, evaded: 0, kill: 0.16, cast: 0.14, heal: 0, third: 0.06, live: 0.7, swap: 0.05, item: 0.1, hurt: 0.08, house: 0 });
/** Shells come down one after another. */
const SHELL_GAP = 0.12;
const SHELLS_WITHIN = 1;
/** How many bursts may follow from one kill, each from the kill of the one before. */
const MOST_IN_A_ROW = 5;
/** What a boss is spared of a `cull`. */
const BOSS_CULL = 1 / 3;
/** Only a burst the wearer meant to set off pushes and staggers. One a second would hold a room still. */
const PUSH = Object.freeze({ dodge: 2.5, kill: 2.5, cast: 0, heal: 0, third: 2.5, live: 2.5, swap: 2.5, item: 2.5, hurt: 4, house: 0 });
/** Which of a combo's swings, from 0, is the third. */
const THIRD = 2;
const PLAIN_TYPE = 'blunt';

/** The first damage type a class deals. */
export function typeOfClass(cls) {
  const effects = (cls ? CLASSES[cls].skills : []).flatMap((id) => SKILLS[id].effects ?? []);
  return effects.find(({ kind, type }) => kind === 'damage' && type !== 'random')?.type ?? PLAIN_TYPE;
}

export class GearPowers {
  constructor(ctx) {
    this.ctx = ctx;
    this.pending = []; // { time, id, trigger, x, z, healed, row }
    this.waits = {}; // contestant id and moment -> seconds until it may go off again
    this.row = 0; // while a burst lands, which in a row it is
    const { events } = ctx;
    events.on('dodge', ({ id, x, z }) => this.#set('dodge', id, { x, z }));
    events.on('evaded', ({ id, x, z }) => this.#set('evaded', id, { x, z }));
    events.on('kill', ({ sourceId, x, z }) => this.#set('kill', sourceId, { x, z }));
    events.on('skillCast', ({ id, x, z }) => this.#set('cast', id, { x, z }));
    events.on('heal', ({ targetId, amount }) => this.#set('heal', targetId, { healed: amount }));
    events.on('hit', ({ sourceId, comboStep, x, z }) => { if (comboStep === THIRD) this.#set('third', sourceId, { x, z }); });
    for (const type of ['roomLive', 'waveArrived']) {
      events.on(type, ({ roomId }) => {
        for (const { id, body } of ctx.game.contestants) if (ctx.rooms.roomAt(body)?.id === roomId) this.#set('live', id, {});
      });
    }
    events.on('barSwapped', ({ id }) => this.#set('swap', id, {}));
    events.on('itemUsed', ({ id }) => this.#set('item', id, {}));
    events.on('contestantHit', ({ id, dot, damage }) => { if (!dot && damage > 0) this.#set('hurt', id, {}); });
    events.on('houseStrikes', ({ id }) => this.#set('house', id, {}));
    events.on('floorChanged', () => { this.pending = []; this.waits = {}; });
    events.on('chamberChanged', () => { this.pending = []; });
  }

  #contestant(id) {
    return this.ctx.game.contestants.find((contestant) => contestant.id === id) ?? null;
  }

  #set(on, id, { x = null, z = null, healed = 0 }) {
    const contestant = this.#contestant(id);
    if (!contestant?.body.alive) return;
    const row = on === 'kill' ? this.row + 1 : 1;
    if (row > MOST_IN_A_ROW) return;
    contestant.derived.triggers.forEach((trigger, i) => {
      if (trigger.on !== on) return;
      const key = `${id} ${on} ${i}`;
      if (this.waits[key] > 0) return;
      if (trigger.every > 0) this.waits[key] = trigger.every;
      const time = trigger.delay ?? DELAY[on];
      this.pending.push({ time, id, trigger, x, z, healed, row });
      if (trigger.delay) this.ctx.events.emit('crateLeft', { id, type: trigger.type, x, z, radius: trigger.radius, seconds: time });
    });
  }

  /**
   * What a trigger does to everyone awake: a status on them all, or on those within its `radius` if it has
   * one, or a shell on each of the nearest. `charge` makes the wearer's next hit one of its type, `heal` mends
   * the wearer, `cull` takes a share of everyone's Health, and `shows` has it seen where nothing else would be.
   */
  #greet({ id, trigger, row }, { body, derived: { shellMult } }) {
    const { combat, events } = this.ctx;
    const { on, type, status, shield, shells, radius = null, charge, heal, cull, shows } = trigger;
    const awake = foesOf(combat, body.side).filter((foe) => !foe.held && (shells || radius === null || inCircle(body, radius, foe)));
    if (charge) body.charged = type;
    if (charge || shows) {
      events.emit('gearWentOff', { id, on, type, x: body.x, z: body.z, radius, points: null });
    }
    if (status) for (const foe of awake) combat.applyStatus(foe, status.id, status.seconds, { source: body });
    if (shield) combat.applyStatus(body, 'shielded', shield, { source: body });
    if (heal) combat.heal(body, heal * body.maxHp);
    if (cull && awake.length > 0) {
      events.emit('gearWentOff', { id, on, type, x: body.x, z: body.z, radius, points: awake.map(({ x, z }) => ({ x, z })) });
      for (const foe of awake) {
        combat.hurt(foe, {
          amount: cull * foe.maxHp * (foe.boss ? BOSS_CULL : 1), type, source: body, x: body.x, z: body.z, bypassGuard: true, spread: true, proc: true, soft: true,
        });
      }
    }
    if (!shells) return;
    awake.sort((a, b) => Math.hypot(a.x - body.x, a.z - body.z) - Math.hypot(b.x - body.x, b.z - body.z));
    // The last of a great many still comes down while it is an opening.
    const targets = Array.from({ length: shellMult }, () => awake.slice(0, shells)).flat();
    const gap = Math.min(SHELL_GAP, SHELLS_WITHIN / targets.length);
    targets.forEach(({ x, z }, i) => {
      this.pending.push({ time: gap * i, id, trigger: { ...trigger, shells: 0 }, x, z, healed: 0, row });
    });
  }

  /** Drag everyone near a contestant to it, hurting nobody. */
  #pull({ on, type, pull: reach, radius }, { id, body }) {
    const { combat, collision, events } = this.ctx;
    const from = { x: body.x, z: body.z };
    const record = { id: 'pull', effects: [{ kind: 'pull', reach }] };
    for (const foe of foesOf(combat, body.side)) {
      if (!foe.held && inCircle(from, radius, foe) && canReach(collision, from, foe)) applyEffects(this.ctx, { source: body, target: foe, record, from });
    }
    events.emit('gearWentOff', { id, on, type, ...from, radius, points: null });
  }

  #land(due) {
    const { id, trigger, x, z, healed, row } = due;
    const contestant = this.#contestant(id);
    if (!contestant?.body.alive) return;
    if (trigger.status || trigger.shells || trigger.shield || trigger.heal || trigger.cull) {
      this.#greet(due, contestant);
      return;
    }
    if (trigger.pull) {
      this.#pull(trigger, contestant);
      return;
    }
    const { combat, collision, events } = this.ctx;
    const { body, sheet } = contestant;
    // A burst stays where its moment was. Bolts and what follows a heal go out from the wearer.
    const from = x === null || trigger.bolts ? { x: body.x, z: body.z } : { x, z };
    const { radius, bolts = null, leaves = null } = trigger;
    const { burstType, burstLeaves } = contestant.derived;
    const type = burstType ?? trigger.type ?? typeOfClass(sheet.cls);
    const amount = trigger.share ? healed * trigger.share : worthOf(contestant, { power: trigger.power, type });
    const gap = (foe) => Math.hypot(foe.x - from.x, foe.z - from.z);
    let struck = foesOf(combat, body.side)
      .filter((foe) => !foe.held && inCircle(from, radius, foe) && canReach(collision, from, foe));
    if (bolts) struck = struck.sort((a, b) => gap(a) - gap(b)).slice(0, bolts);
    if (bolts && struck.length === 0) return;
    events.emit('gearWentOff', {
      id, on: trigger.on, type, ...from, radius, points: bolts ? struck.map((foe) => ({ x: foe.x, z: foe.z })) : null,
    });
    this.row = row;
    for (const foe of struck) {
      combat.hurt(foe, {
        amount: amount * gritFactor(foe), type, source: body, ...from, knockback: PUSH[trigger.on],
        bypassGuard: true, spread: !trigger.combos && !burstType, proc: true, soft: PUSH[trigger.on] === 0,
      });
      for (const status of [leaves, burstLeaves]) if (status && foe.alive) combat.applyStatus(foe, status.id, status.seconds, { source: body });
    }
    this.row = 0;
  }

  update(dt) {
    for (const [key, left] of Object.entries(this.waits)) {
      if (left > dt) this.waits[key] = left - dt;
      else delete this.waits[key];
    }
    const due = [];
    this.pending = this.pending.filter((each) => {
      each.time -= dt;
      if (each.time > 0) return true;
      due.push(each);
      return false;
    });
    for (const each of due) this.#land(each);
  }

  snapshot() {
    return structuredClone({ pending: this.pending, waits: this.waits });
  }
}
