// How a person plays, for tests and for measuring how hard a floor is: `createSim({ ai: 'person' })`, or 'firstTimer'.
// The bot in ai.js sees and dodges nearly everything and has no use for skills or points. With these
// habits it is late, misses half, presses its skills when they are ready, heals when it is nearly
// too late, takes the rooms in order and goes back to a cot to spend its points.

import { pickAddendum } from './botSeason.js';
import { CLASSES, GEAR } from './content/index.js';
import { canPay } from './costs.js';
import { SEGMENTS } from './content/live/segments.js';
import { GEAR_SLOTS } from './derive.js';
import { itemById } from './items.js';
import { countOf } from './pack.js';
import { priceFor, shopStock } from './shop.js';
import { stallOff } from './turf.js';
import { skillById } from './skills.js';
import { STAT_NAMES } from './stats.js';
import { BARE_ATTACK, rateOf } from './swings.js';

/** Someone who has played a game like this before. */
export const PERSON = Object.freeze({
  reaction: 0.25, // seconds from the first sight of a danger to doing something about it
  dodges: 0.5, // the share of dangers it does something about
  dodgesFrom: 0.5, // how far a wind-up has gone before it rolls, however early it saw it
  forgets: 0.3, // seconds out of sight before the same danger is a new one
  healsAt: 0.4, // of its Health
  learnsBlows: true, // It drinks sooner than that once one blow has taken more, but never above `healSkillAt`.
  healSkillAt: 0.6,
  restsAt: 0.6,
  skillPause: Object.freeze([0.4, 1]), // seconds between one skill and the next
  swingPause: 0, // seconds lost on each press of the attack
  pointsTrip: 6, // points in hand worth a walk to a cot
  cotNear: 8,
  lootNear: 9,
  bravest: 1, // the highest rating on a door that it will try
  healsHeld: 3,
  refuses: 0.2, // how often it will not have what the show puts on, when that takes two
  waits: 20, // seconds by the sign for the others to agree
  watchdogSeconds: 30, // It hangs about where it gets no nearer to anything.
});

/** Someone's first evening with it. */
export const FIRST_TIMER = Object.freeze({
  ...PERSON, learnsBlows: false, reaction: 0.4, dodges: 0.25, skillPause: Object.freeze([3, 5.5]), swingPause: 0.3, healsAt: 0.3, restsAt: 0.4, pointsTrip: 9,
});

/** Someone who only walks up and swings: no roll, no healing, and hardly a skill. What the first room must bear. */
export const NEWCOMER = Object.freeze({
  ...FIRST_TIMER, dodges: 0, skillPause: Object.freeze([8, 14]), swingPause: 0.45, healsAt: 0, healSkillAt: 0, restsAt: 0,
});

/** The share of its Health that nobody spends on a skill. */
const SPARE_HEALTH = 0.5;
const BARE_RATE = rateOf(BARE_ATTACK);
/** What `skillFor` says in place of a slot: put the other bar at hand. */
export const SWAP = -2;

/** Who can play, by the name given as a sim's `ai`. */
export const PLAYERS = Object.freeze({ person: PERSON, firstTimer: FIRST_TIMER, newcomer: NEWCOMER });

/** Whether a skill gives Health to whoever uses it. */
function isHeal(id) {
  const record = skillById(id);
  return Boolean(record) && record.hits !== 'foes' && record.effects.some(({ kind }) => kind === 'heal');
}

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const sum = (values) => values.reduce((total, value) => total + value, 0);

/** How far off a skill can be pressed at a foe with some hope of hitting it. */
function reachOfSkill({ kind, range = 0, radius = 0, distance = 0 }) {
  if (kind === 'dash') return distance;
  if (kind === 'circle' && range === 0) return radius;
  return range;
}

/** The stat its class leans on, or Brawn with no class. */
function mainStat({ sheet: { cls } }) {
  if (cls === null) return 'brawn';
  const { stats } = CLASSES[cls];
  return STAT_NAMES.reduce((best, name) => ((stats[name] ?? 0) > (stats[best] ?? 0) ? name : best), 'brawn');
}

/** What a piece of gear is worth to it: a weapon what it would hit for, anything else its price. */
function worth({ derived: { stats } }, id) {
  const { attack, price } = GEAR[id];
  return attack ? rateOf(attack) * (6 + 2 * Math.max(stats.brawn, stats[attack.stat])) : price ?? 0;
}

const slotsFor = (kind) => GEAR_SLOTS.filter((slot) => slot.replace(/\d$/, '') === kind);

/** The slot this piece would improve, or null. */
export function slotToImprove(contestant, id) {
  const { equipped } = contestant.sheet;
  if (Object.values(equipped).includes(id)) return null;
  return slotsFor(GEAR[id].kind).find((slot) => {
    const now = equipped[slot] ? worth(contestant, equipped[slot]) : slot === 'weapon' ? BARE_RATE * (6 + 2 * contestant.derived.stats.brawn) : 0;
    return worth(contestant, id) > now;
  }) ?? null;
}

export class PersonHabits {
  constructor(rng, who = PERSON) {
    this.who = who;
    this.restart(rng);
  }

  restart(rng) {
    this.rng = rng;
    this.dangers = new Map(); // key -> { since, seen, acts }
    this.nextSkillAt = 0;
    this.offer = null; // { floorNumber, refuses, until }: what it makes of a sign that everybody has to agree at
    this.bound = null; // the room of the cot it is on its way to
    this.hp = null; // as it was a step ago
    this.hardest = 0; // the most of its Health that it has lost at once, as a share
  }

  /** Take note of its Health, once a step. */
  feel({ hp, maxHp }) {
    if (this.who.learnsBlows && this.hp !== null) this.hardest = Math.max(this.hardest, (this.hp - hp) / maxHp);
    this.hp = hp;
  }

  /** The share of its Health at which it reaches for a bottle: in time for one more like the hardest it has taken. */
  drinksAt() {
    return Math.max(this.who.healsAt, Math.min(this.hardest, this.who.healSkillAt));
  }

  /**
   * Whether it does something about a danger now. It makes up its mind once for each, when it
   * first sees it. `warned` is how far along a wind-up is; what has been in sight for a while has none.
   */
  reacts(key, time, warned = null) {
    for (const [old, { seen }] of this.dangers) if (time - seen > this.who.forgets) this.dangers.delete(old);
    if (!this.dangers.has(key)) this.dangers.set(key, { since: time, seen: time, acts: this.rng.chance(this.who.dodges) });
    const danger = this.dangers.get(key);
    danger.seen = time;
    return danger.acts && (warned === null || (warned >= this.who.dodgesFrom && time - danger.since >= this.who.reaction));
  }

  /** Whether it sees a danger now that it means to do something about, though it may not be time yet. */
  isWary(time) {
    return [...this.dangers.values()].some(({ seen, acts }) => acts && seen === time);
  }

  /**
   * The slot of the skill to press now, SWAP if only the other bar has one, or -1. Hurt, it wants a
   * heal before anything else, and changes bars for it. `gap` is from its middle to the foe's edge.
   * With `free` false it only looks.
   */
  skillFor(contestant, gap, time, free = true) {
    const { body, sheet, cooldowns, cast } = contestant;
    if (cast || time < this.nextSkillAt) return -1;
    const isReady = (id) => {
      const record = skillById(id);
      if (!record || cooldowns[id] > 0 || !canPay(record, contestant) || record.hits === 'downed') return false;
      // What is paid for in Health is for when there is some to spare.
      if (record.pays === 'hp' && body.hp - record.cost < body.maxHp * SPARE_HEALTH) return false;
      if (isHeal(id)) return body.hp < body.maxHp * this.who.healSkillAt;
      if (record.hits === 'self' || record.hits === 'allies') return record.shape.kind !== 'blink' && gap < 4;
      return gap <= reachOfSkill(record.shape) * 0.9;
    };
    const wanted = (id) => isHeal(id) && isReady(id);
    const heal = sheet.loadout.findIndex(wanted);
    if (heal < 0 && sheet.spare.some(wanted)) return SWAP;
    const slot = heal >= 0 ? heal : sheet.loadout.findIndex(isReady);
    if (slot < 0 && free && sheet.spare.some(isReady)) return SWAP;
    if (slot >= 0 && free) this.nextSkillAt = time + this.rng.float(...this.who.skillPause);
    return slot;
  }

  /** Its goal at a sign that is up, or null. With company it agrees and waits a while, or will not have it. */
  #atSign(sign, { id }, { floorNumber, time, alone }) {
    const goal = (key, interact) => ({ goal: 'explore', reason: 'segment', key, target: { kind: 'sign-up', x: sign.x, z: sign.z, stop: 0.6, interact } });
    if (alone || SEGMENTS[sign.segment].each) return goal('sign', true);
    if (this.offer?.floorNumber !== floorNumber) this.offer = { floorNumber, refuses: this.rng.chance(this.who.refuses), until: null };
    const { offer } = this;
    if (offer.until !== null && time > offer.until) offer.refuses = true;
    if (offer.refuses) return null;
    if (!sign.agreed.includes(id)) return goal('sign', true);
    offer.until ??= time + this.who.waits;
    return goal('sign:wait', false);
  }

  /** All its points at once: two in three on what its class leans on, the rest on Grit. */
  #points(contestant) {
    const { unspent } = contestant.sheet;
    const grit = Math.floor(unspent / 3);
    return { [mainStat(contestant)]: unspent - grit, ...(grit > 0 && { grit }) };
  }

  /** What it would buy with the gold it carries, as a command, or null. */
  #purchase(contestant, floorNumber, runSeed, off = 0) {
    const stock = shopStock(floorNumber, { runSeed, contestant });
    const { gold, items } = contestant.sheet;
    const afforded = (table) => ({ id }) => priceFor(contestant, table(id), off) <= gold;
    const gear = stock.gear.map((id) => ({ id, slot: slotToImprove(contestant, id) }))
      .filter(({ slot }) => slot).filter(afforded((id) => GEAR[id]))
      .sort((a, b) => (b.slot === 'weapon') - (a.slot === 'weapon') || GEAR[b.id].price - GEAR[a.id].price)[0];
    if (gear) return { type: 'buy', gearId: gear.id };
    const heals = (id) => itemById(id)?.use === 'restorative' && itemById(id).effects.some(({ kind, hp }) => kind === 'restore' && hp > 0);
    if (sum(Object.keys(items).filter(heals).map((id) => countOf(items, id))) >= this.who.healsHeld) return null;
    const heal = stock.items.filter(heals).map((id) => ({ id })).filter(afforded(itemById)).at(-1);
    return heal ? { type: 'buy', itemId: heal.id } : null;
  }

  /** What it can do where it stands, between fights, as a command: put on better gear, spend, buy. */
  prepare(contestant, { stations, floorNumber, runSeed, turf = null }) {
    const { sheet, body } = contestant;
    for (const id of Object.keys(sheet.gear)) {
      const slot = slotToImprove(contestant, id);
      if (slot) return { type: 'equip', slot, gearId: id };
    }
    const at = (kind) => stations.find((each) => each.station === kind && !each.closed && gapBetween(each, body) < 1.6);
    if (sheet.unspent > 0 && at('cot')) return { type: 'spendPoints', points: this.#points(contestant) };
    const shop = at('shop');
    return shop ? this.#purchase(contestant, floorNumber, runSeed, stallOff(turf, shop)) : null;
  }

  /**
   * Where to go with nobody to fight, as a goal for ai.js, or null for the key and the stairs, which
   * it finds as the bot does. Rooms are taken in the order they are drawn. Where there is a turf war
   * ai.js says which `block` is next, and how to get there.
   */
  nextGoal({ contestant, floor, cleared, pickups, blocked, floorNumber, runSeed, time, alone = true, atWar = false, block = null }) {
    const { body, sheet } = contestant;
    const goTo = (goal, reason, key, target) => ({ goal, reason, key, target });
    const nearest = (list) => [...list].sort((a, b) => gapBetween(a, body) - gapBetween(b, body))[0];

    const things = [['item', pickups.items ?? []], ['coin', pickups.coins ?? []]];
    // Only what it can see: a coin close by but behind a wall had it turn back and forth for ever.
    const seen = (each) => !floor.navGrid || floor.navGrid.lineOfSight({ x: body.x, z: body.z }, { x: each.x, z: each.z }, { allowHazards: true });
    for (const [kind, list] of things) {
      const thing = nearest(list.filter((each) => gapBetween(each, body) < this.who.lootNear && seen(each) && !blocked(`${kind}:${each.id}`)));
      if (thing) return goTo('loot', kind, `${kind}:${thing.id}`, { kind, id: thing.id, x: thing.x, z: thing.z, stop: 0.22, pickup: true });
    }
    const chest = nearest((floor.interactables?.chests ?? [])
      .filter(({ id, opened, roomId }) => !opened && cleared.includes(roomId) && !blocked(`chest:${id}`)));
    if (chest) return goTo('loot', 'chest', `chest:${chest.id}`, { kind: 'chest', id: chest.id, x: chest.x, z: chest.z, stop: 1.42, interact: true });

    // One of the things a room offers: an Addendum, whichever weapon it would hit hardest with, or a skill.
    const { offers = [] } = floor.interactables ?? {};
    const open = offers.filter(({ id, roomId }) => !blocked(`offer:${id}`) && floor.interactables.mayTake(roomId, body.id));
    const offer = pickAddendum(open, sheet) ?? open.filter(({ gearId }) => gearId).sort((a, b) => worth(contestant, b.gearId) - worth(contestant, a.gearId))[0] ?? open[0];
    if (offer) return goTo('loot', 'offer', `offer:${offer.id}`, { kind: 'offer', id: offer.id, x: offer.x, z: offer.z, stop: 0.6, interact: !offer.desk, desk: offer.desk });

    // It has a go at whatever the show puts on.
    const { sign } = floor.interactables ?? {};
    const put = sign && !sign.closedTo.includes(body.id) && !blocked('sign') ? this.#atSign(sign, body, { floorNumber, time, alone }) : null;
    if (put) return put;

    const { rooms, keyRoomId, exitRoomId } = floor.dungeon;
    const ahead = rooms.filter(({ id, rank = 0, monsters }) => !cleared.includes(id) && monsters.length > 0 && rank <= this.who.bravest);
    const next = atWar ? block : ahead.find(({ id }) => id !== keyRoomId && id !== exitRoomId) ?? ahead[0];

    const stations = floor.interactables?.stations ?? [];
    const near = (kind) => nearest(stations.filter(({ station, roomId }) => station === kind && cleared.includes(roomId) && !blocked(`station:${kind}:${roomId}`)));
    const station = (each) => goTo('explore', each.station, `station:${each.station}:${each.roomId}`, {
      kind: 'station', x: each.x, z: each.z, stop: 1.4, interact: each.station === 'cot',
    });
    const shop = near('shop');
    if (shop && gapBetween(shop, body) < this.who.cotNear && this.#purchase(contestant, floorNumber, runSeed)) return station(shop);
    const cot = stations.find(({ station: kind, roomId }) => kind === 'cot' && roomId === this.bound) ?? near('cot');
    const big = !next || next.id === keyRoomId || next.id === exitRoomId || next.rank > this.who.bravest;
    const points = sheet.unspent >= this.who.pointsTrip || (sheet.unspent > 0 && (big || (cot && gapBetween(cot, body) < this.who.cotNear)));
    this.bound = cot && (points || body.hp < body.maxHp * (this.bound === null ? this.who.restsAt : 1)) ? cot.roomId : null;
    if (this.bound !== null) return station(cot);

    if (atWar || !next || next.id === keyRoomId || next.id === exitRoomId || blocked(`room:${next.id}`)) return null;
    return goTo('explore', 'next-room', `room:${next.id}`, { kind: 'room', id: next.id, x: next.cx, z: next.cz, stop: 0.3 });
  }
}
