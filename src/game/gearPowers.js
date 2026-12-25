// Gear that goes off at a moment: a burst where its wearer dodged from, where something
// died, or round its wearer as they are healed or hit, change bars or use an item, and
// bolts beside a skill. A perk's `triggers`
// (content/live/buildGear.js) say which, and `derive` passes them on, so nothing here
// asks what gear anyone has. What goes off never counts as the skill's own hit: it sets
// off no combo and no crit, and its hits are `proc`, which nobody is healed for.

import { foesOf } from './attacks.js';
import { CLASSES, SKILLS } from './content/index.js';
import { gritFactor } from './power.js';
import { canReach, inCircle } from './shapes.js';
import { STAT_NAMES } from './stats.js';

/** Seconds between the moment and what it sets off, so that one is seen to follow from the other. */
const DELAY = Object.freeze({ dodge: 0.08, kill: 0.16, cast: 0.14, heal: 0, swap: 0.05, item: 0.1, hurt: 0.08 });
/** How many bursts may follow from one kill, each from the kill of the one before. */
const MOST_IN_A_ROW = 5;
/** Only a burst the wearer meant to set off pushes and staggers. One a second would hold a room still. */
const PUSH = Object.freeze({ dodge: 2.5, kill: 2.5, cast: 0, heal: 0, swap: 2.5, item: 2.5, hurt: 4 });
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
    events.on('barSwapped', ({ id }) => this.#set('swap', id, {}));
    events.on('itemUsed', ({ id }) => this.#set('item', id, {}));
    events.on('contestantHit', ({ id, dot, damage }) => { if (!dot && damage > 0) this.#set('hurt', id, {}); });
    events.on('floorChanged', () => { this.pending = []; this.waits = {}; });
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

  #land({ id, trigger, x, z, healed, row }) {
    const contestant = this.#contestant(id);
    if (!contestant?.body.alive) return;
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
