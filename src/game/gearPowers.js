// Gear and Addenda that go off at a moment: a burst where their wearer dodged from, where
// something died, where a third swing struck or as the wearer is healed, bolts beside a
// skill, and what meets a room as it goes live. A perk's `triggers` (content/live/buildGear.js
// and addenda.js) say which, and `derive` passes them on, so nothing here asks what anyone
// has. What goes off never counts as the skill's own hit: it sets off no combo and no crit,
// and its hits are `proc`, which nobody is healed for.

import { foesOf } from './attacks.js';
import { applyEffects } from './effects.js';
import { CLASSES, SKILLS } from './content/index.js';
import { gritFactor } from './power.js';
import { canReach, inCircle } from './shapes.js';
import { STAT_NAMES } from './stats.js';

/** Seconds between the moment and what it sets off, so that one is seen to follow from the other. */
const DELAY = Object.freeze({ dodge: 0.08, kill: 0.16, cast: 0.14, heal: 0, third: 0.06, live: 0.7 });
/** Shells come down one after another. */
const SHELL_GAP = 0.12;
/** How many bursts may follow from one kill, each from the kill of the one before. */
const MOST_IN_A_ROW = 5;
/** Only a burst the wearer meant to set off pushes and staggers. One a second would hold a room still. */
const PUSH = Object.freeze({ dodge: 2.5, kill: 2.5, cast: 0, heal: 0, third: 2.5, live: 2.5 });
/** Which of a combo's swings, from 0, is the third. */
const THIRD = 2;
const PLAIN_TYPE = 'blunt';

/** The first damage type a class deals. */
function typeOfClass(cls) {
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
    events.on('kill', ({ sourceId, x, z }) => this.#set('kill', sourceId, { x, z }));
    events.on('skillCast', ({ id, x, z }) => this.#set('cast', id, { x, z }));
    events.on('heal', ({ targetId, amount }) => this.#set('heal', targetId, { healed: amount }));
    events.on('hit', ({ sourceId, comboStep, x, z }) => { if (comboStep === THIRD) this.#set('third', sourceId, { x, z }); });
    events.on('roomLive', ({ roomId }) => {
      for (const { id, body } of ctx.game.contestants) if (ctx.rooms.roomAt(body)?.id === roomId) this.#set('live', id, {});
    });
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
      this.pending.push({ time: DELAY[on], id, trigger, x, z, healed, row });
    });
  }

  /** What a trigger does to everyone awake as a fight begins: a status on them all, or a shell on each of the nearest. */
  #greet({ id, trigger, row }, { body }) {
    const { combat } = this.ctx;
    const { status, shield, shells } = trigger;
    const awake = foesOf(combat, body.side).filter(({ held }) => !held);
    if (status) for (const foe of awake) combat.applyStatus(foe, status.id, status.seconds, { source: body });
    if (shield) combat.applyStatus(body, 'shielded', shield, { source: body });
    if (!shells) return;
    awake.sort((a, b) => Math.hypot(a.x - body.x, a.z - body.z) - Math.hypot(b.x - body.x, b.z - body.z));
    awake.slice(0, shells).forEach(({ x, z }, i) => {
      this.pending.push({ time: SHELL_GAP * i, id, trigger: { ...trigger, shells: 0 }, x, z, healed: 0, row });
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
    if (trigger.status || trigger.shells) {
      this.#greet(due, contestant);
      return;
    }
    if (trigger.pull) {
      this.#pull(trigger, contestant);
      return;
    }
    const { combat, collision, events } = this.ctx;
    const { body, derived, sheet } = contestant;
    // A burst stays where its moment was. Bolts and what follows a heal go out from the wearer.
    const from = x === null || trigger.bolts ? { x: body.x, z: body.z } : { x, z };
    const { radius, bolts = null } = trigger;
    const type = trigger.type ?? typeOfClass(sheet.cls);
    const best = Math.max(...STAT_NAMES.map((name) => derived.stats[name]));
    const amount = trigger.share ? healed * trigger.share
      : trigger.power * (6 + 2 * best + sheet.level) * (derived.mods.dealt[type] ?? 1);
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
        bypassGuard: true, spread: true, proc: true, soft: PUSH[trigger.on] === 0,
      });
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
