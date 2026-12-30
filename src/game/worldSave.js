// The record of a saved world, and of each member's sheet in it: plain data, checked as it
// is read, by the page and by the server. A record comes from outside, so a wrong type
// refuses the whole of it, while an id the game no longer has is dropped and the rest kept.
// A reader answers null rather than a reason, throws on no JSON value, and changes nothing.
// `docs/superpowers/specs/2026-12-24-saved-worlds-design.md` has the why.

import { SKILL_SLOTS } from '../core/intent.js';
import { floorAtWorld } from '../world/dungeon.js';
import { isOpenTo } from './careers.js';
import { CLASSES, GEAR, ITEMS, PARCELS, PERKS, RACES, SKILLS, hasId, liveRecord } from './content/index.js';
import { FORMATS } from './content/live/formats.js';
import { GANGS } from './content/live/gangs.js';
import { SEGMENTS } from './content/live/segments.js';
import { SPONSORS } from './content/live/sponsors.js';
import { derive } from './derive.js';
import { readFavours } from './favours.js';
import { addItem } from './pack.js';
import { carriedOff } from './removers.js';
import { readRecord } from './record.js';
import { GEAR_SLOTS, MAX_LEVEL, kindOf, learnEarned, newSheet, pointsEarned } from './sheet.js';
import { STAT_NAMES } from './stats.js';
import { MILESTONES } from './subscriberPerks.js';
import { readTalks } from './talk.js';

export const SAVE_VERSION = 2;
export const MAX_MEMBERS = 8;

const SEED = /^[\w -]{1,40}$/;
/** Keys that are the language's own, and so never the name of anything counted. */
const RESERVED = Object.freeze(['__proto__', 'constructor', 'prototype']);
/** By the version each reads, a function that gives the record of the next. */
const UPGRADES = {
  // `beaten` has a boss's name as it is shown, and only the last of a floor, so no entry is made of it.
  1: (world) => ({ ...world, v: 2, record: [] }),
};

export const contestantId = (number) => `c${number}`;
const numberOf = (id) => Number(id.slice(1));

export function checkSeed(seed) {
  return typeof seed === 'string' && SEED.test(seed)
    ? null : 'Seed must be 1–40 letters, digits, spaces, hyphens or underscores.';
}

export function newWorld(seed) {
  return {
    v: SAVE_VERSION,
    seed: String(seed),
    floor: 1,
    finished: false,
    saves: 0,
    rooms: [], // room names, as in the two below
    safeRooms: [],
    crates: [],
    offers: [], // { room, pieces: [gearId], for: [number], taken: [number] }
    gold: [], // { room, x, z, value, owner: number | null }; room is null in a corridor
    items: [], // { room, x, z, itemId }
    key: null, // null | 'held' | { room, x, z }
    cots: [], // { number, room }: the last cot each contestant in the visit used on this floor
    turf: null, // null | { blocks: [{ room, gang, holder, holdouts }], gangs: { id: { broken, raids } }, unsealed, called }: turf.js
    holding: null, // null | { greens: [{ room, state }], served, due, notice: null | [room, room] }: holding.js
    segment: null, // null | { offered, lien, signed: [number], sign: null | { id, room, x, z, closedTo: [number] } }
    revolves: [], // { id, at, phase, clock }: see revolve.js
    tide: null, // { phase, clock }, or null on a floor with none: see tide.js
    gravity: [], // { id, light }, which way each switch of the floor was left: see gravity.js
    billing: null, // null | { places: [{ room, by }], van: { at, to }, out, turn }: billing.js
    growth: [], // the names of the lamps that are lit in the floor's halls: see growth.js
    slain: 0,
    deaths: 0,
    beaten: [], // { floor, name }
    record: [], // what has happened, from floor to floor: record.js
    seconds: 0,
  };
}

// ---- Reading -------------------------------------------------------------------
// Each reader gives back a copy of a value of its type, or refuses the whole record.

class Refused extends Error {}

function need(ok) {
  if (!ok) throw new Refused();
}

/** What `read` gives, or null when anything in it was refused. */
function orNull(read) {
  try {
    return read();
  } catch (error) {
    if (error instanceof Refused) return null;
    throw error;
  }
}

const whole = (least, most = Number.MAX_SAFE_INTEGER) => (value) => {
  need(Number.isSafeInteger(value) && value >= least && value <= most);
  return value;
};
const count = whole(0);
const fromOne = whole(1);
const member = whole(1, MAX_MEMBERS);
const finite = (value) => {
  need(Number.isFinite(value));
  return value;
};
const text = (value) => {
  need(typeof value === 'string');
  return value;
};
const flag = (value) => {
  need(typeof value === 'boolean');
  return value;
};
const object = (value) => {
  need(value !== null && typeof value === 'object' && !Array.isArray(value));
  return value;
};
const nullOr = (read) => (value) => (value === null ? null : read(value));
const list = (read) => (value) => {
  need(Array.isArray(value));
  return Array.from(value, read);
};
/** What a reader of another file gives, whose null is a refusal. */
const readBy = (reader) => (value) => {
  const read = reader(value);
  need(read !== null);
  return read;
};
const members = list(member);
const texts = list(text);

/** A list of ids, or of entries named by `key`, with those the table no longer has left out. */
const known = (table, read = text, key = null) => (value) => list(read)(value)
  .filter((entry) => hasId(table, key === null ? entry : entry[key]));

/** A table of counts by name, holding the names that `keep` allows. */
const counts = (keep) => (value) => Object.fromEntries(Object.entries(object(value))
  .map(([name, held]) => [name, count(held)])
  .filter(([name, held]) => !RESERVED.includes(name) && keep(name, held)));

// ---- A sheet -------------------------------------------------------------------

/** What is held: a count that reaches 0 leaves its table. */
const held = (table) => counts((id, n) => n > 0 && hasId(table, id));

function readBelt(value) {
  const belt = object(value);
  return Object.fromEntries(['restorative', 'gadget'].map((use) => {
    const id = nullOr(text)(belt[use] ?? null);
    return [use, liveRecord(ITEMS, id)?.use === use ? id : null];
  }));
}

/** The pieces worn that are still made, still fit their slot, and are owned once for each slot. */
function readEquipped(value, gear) {
  const equipped = object(value);
  const worn = {};
  for (const slot of GEAR_SLOTS) {
    const id = nullOr(text)(equipped[slot] ?? null);
    if (liveRecord(GEAR, id)?.kind !== kindOf(slot)) continue;
    if ((gear[id] ?? 0) > Object.values(worn).filter((other) => other === id).length) worn[slot] = id;
  }
  return worn;
}

/** One bar as it was, but for skills the sheet no longer knows. One may be on both bars, but on each only once. */
function readBar(slots, sheet) {
  const allowed = derive(sheet).known.filter((id) => liveRecord(SKILLS, id));
  return Array.from({ length: SKILL_SLOTS }, (_, i) => {
    const id = slots[i] ?? null;
    return allowed.includes(id) && slots.indexOf(id) === i ? id : null;
  });
}

/** How many milestones there were when Format Changes began. */
const FIRST_MILESTONES = 5;

/**
 * The Format Changes a sheet was dealt, a place for each milestone, or null for createSim to deal them.
 * One the game no longer has leaves its place empty, as do milestones newer than the save: dealt again, they would open milestones already spent.
 */
function readFormats(value) {
  const isDealt = Array.isArray(value) && value.length >= FIRST_MILESTONES && value.length <= MILESTONES.length
    && value.every((id) => id === null || typeof id === 'string');
  return isDealt ? MILESTONES.map((_, i) => (hasId(FORMATS, value[i]) ? value[i] : null)) : null;
}

const parcel = (value) => {
  const { id, tier, from } = object(value);
  return { id: text(id), tier: text(tier), from: text(from) };
};
const sponsor = (value) => {
  const { id, favor, deliveries } = object(value);
  need(finite(favor) >= 0);
  return { id: text(id), favor, deliveries: count(deliveries) };
};
const offered = (value) => {
  const { id, liked } = object(value);
  return { id: text(id), liked: flag(liked) };
};

/**
 * Whether a sheet from before there was a rack is of somebody who has begun: with a weapon, or with any XP,
 * which every cleared room gives. The rack has a first weapon for them, not a second.
 */
const isPastRack = ({ level = 1, xp = 0, gear = {} }) => level > 1 || xp > 0
  || Object.entries(gear).some(([id, n]) => n > 0 && hasId(GEAR, id) && GEAR[id].kind === 'weapon');

/** A sheet of this race, or null. A field the record lacks, being older than it, is as on a new sheet. */
export function readSheet(raw, race) {
  return orNull(() => {
    const record = object(raw);
    need(record.race === race && (race === null || hasId(RACES, race)));
    const start = newSheet(race);
    const read = (field, reader) => (record[field] === undefined ? start[field] : reader(record[field]));
    const gear = read('gear', held(GEAR));
    const signed = (field) => {
      const id = read(field, nullOr(text));
      return liveRecord(CLASSES, id) && isOpenTo(race, id) ? id : null;
    };
    const cls = signed('cls');
    const second = signed('second');
    const formats = readFormats(record.formats);
    const sheet = {
      ...start,
      level: read('level', whole(1, MAX_LEVEL)),
      xp: read('xp', count),
      cls,
      second: cls !== null && second !== cls ? second : null,
      stats: read('stats', (value) => {
        const stats = object(value);
        return Object.fromEntries(STAT_NAMES.map((name) => [name, count(stats[name] === undefined ? start.stats[name] : stats[name])]));
      }),
      unspent: read('unspent', count),
      skills: read('skills', counts((id) => hasId(SKILLS, id))),
      items: read('items', held(ITEMS)),
      locker: read('locker', held(ITEMS)),
      belt: read('belt', readBelt),
      gold: read('gold', count),
      banked: read('banked', count),
      parcels: read('parcels', known(PARCELS, parcel, 'tier')),
      gear,
      equipped: read('equipped', (value) => readEquipped(value, gear)),
      subscribers: read('subscribers', count),
      subscriberPerks: read('subscriberPerks', (value) => texts(value).filter((id) => liveRecord(PERKS, id))),
      ...(formats && { formats }),
      sponsors: read('sponsors', known(SPONSORS, sponsor, 'id')),
      offers: read('offers', known(SPONSORS, offered, 'id')),
      offersDrawn: read('offersDrawn', count),
      interest: read('interest', counts((id) => hasId(SPONSORS, id))),
      dropped: read('dropped', known(SPONSORS)),
      parcelsGiven: read('parcelsGiven', count),
      achievements: read('achievements', texts),
      counters: read('counters', counts(() => true)),
      seen: read('seen', texts),
      racked: record.racked === undefined ? isPastRack(record) : flag(record.racked),
      talks: read('talks', readBy(readTalks)),
      talksOn: read('talksOn', count),
      favours: read('favours', readBy(readFavours)),
      companions: {},
    };
    // Last: which skills are known follows from the class, the gear and the skills above.
    const barOf = (field) => readBar(read(field, list(nullOr(text))), sheet);
    return { ...sheet, loadout: barOf('loadout'), spare: barOf('spare'), bar: record.bar === 1 ? 1 : 0 };
  });
}

/**
 * The sheet a member goes in with, `sheet` null for somebody new: no more than one level
 * under the highest, with the points of the levels given. Nothing is taken and no gear given.
 */
export function sheetToGoIn(sheet, race, topLevel) {
  const from = sheet ?? newSheet(race);
  const level = Math.max(from.level, topLevel - 1);
  if (level === from.level) return from;
  const unspent = from.unspent + pointsEarned(level) - pointsEarned(from.level);
  return learnEarned({ ...from, level, unspent }).sheet;
}

// ---- A world -------------------------------------------------------------------

const spot = (value) => {
  const { room, x, z } = object(value);
  return { room: nullOr(text)(room), x: finite(x), z: finite(z) };
};
const offer = (value) => {
  const { room, pieces, for: takers, taken } = object(value);
  return { room: text(room), pieces: known(GEAR)(pieces), for: members(takers), taken: members(taken) };
};
const coin = (value) => {
  const { value: worth, owner } = object(value);
  return { ...spot(value), value: count(worth), owner: nullOr(member)(owner) };
};
const item = (value) => {
  const { itemId } = object(value);
  return { ...spot(value), itemId: text(itemId) };
};
const cot = (value) => {
  const { number, room } = object(value);
  return { number: member(number), room: text(room) };
};
const sign = (value) => {
  const { id, room, x, z, closedTo } = object(value);
  return { id: text(id), room: text(room), x: finite(x), z: finite(z), closedTo: members(closedTo) };
};
const segment = (value) => {
  const record = object(value);
  const up = nullOr(sign)(record.sign);
  return {
    offered: flag(record.offered), lien: flag(record.lien), signed: members(record.signed),
    sign: up && hasId(SEGMENTS, up.id) ? up : null,
  };
};
const block = (value) => {
  const { room, gang, holder, holdouts } = object(value);
  need(holder === 'gang' || holder === 'contestants');
  return { room: text(room), gang: text(gang), holder, holdouts: flag(holdouts) };
};
const war = (value) => {
  const { blocks, gangs, unsealed, called } = object(value);
  return {
    blocks: known(GANGS, block, 'gang')(blocks),
    gangs: Object.fromEntries(Object.entries(object(gangs)).filter(([id]) => hasId(GANGS, id))
      .map(([id, gang]) => [id, { broken: flag(object(gang).broken), raids: count(gang.raids) }])),
    unsealed: flag(unsealed),
    called: count(called),
  };
};
const green = (value) => {
  const { room, state } = object(value);
  need(['new', 'held', 'lost'].includes(state));
  return { room: text(room), state };
};
const towns = (value) => {
  const { greens, served, due, notice } = object(value);
  return { greens: list(green)(greens), served: count(served), due: flag(due), notice: nullOr(texts)(notice) };
};
const booked = (value) => {
  const { room, by } = object(value);
  need(['open', 'ours', 'theirs'].includes(by));
  return { room: text(room), by };
};
const runningOrder = (value) => {
  const { places, van, out, turn } = object(value);
  const { at, to } = object(van);
  return { places: list(booked)(places), van: { at: nullOr(text)(at), to: nullOr(text)(to) }, out: count(out), turn: count(turn) };
};
const quarter = whole(0, 3);
const revolve = (value) => {
  const { id, at, phase, clock } = object(value);
  return { id: text(id), at: quarter(at), phase: text(phase), clock: finite(clock) };
};
const tide = (value) => {
  const { phase, clock } = object(value);
  return { phase: text(phase), clock: finite(clock) };
};
const lever = (value) => {
  const { id, light } = object(value);
  return { id: text(id), light: flag(light) };
};
const beaten = (value) => {
  const { floor, name } = object(value);
  return { floor: fromOne(floor), name: text(name) };
};

/** A world as this version writes it, brought up to date if it is older, or null. */
export function readSave(raw) {
  return orNull(() => {
    let record = object(raw);
    while (typeof record.v === 'number' && Object.hasOwn(UPGRADES, record.v)) record = UPGRADES[record.v](record);
    need(record.v === SAVE_VERSION && checkSeed(record.seed) === null);
    return {
      v: SAVE_VERSION,
      seed: record.seed,
      floor: fromOne(record.floor),
      finished: flag(record.finished),
      saves: count(record.saves),
      rooms: texts(record.rooms),
      safeRooms: texts(record.safeRooms),
      crates: texts(record.crates),
      offers: list(offer)(record.offers).filter(({ pieces }) => pieces.length > 0),
      gold: list(coin)(record.gold),
      items: known(ITEMS, item, 'itemId')(record.items),
      key: record.key === 'held' ? 'held' : nullOr(spot)(record.key),
      cots: list(cot)(record.cots),
      turf: nullOr(war)(record.turf ?? null), // A save from before there was a war has none.
      holding: nullOr(towns)(record.holding ?? null), // Nor this: every green that is won is held.
      segment: nullOr(segment)(record.segment),
      revolves: record.revolves === undefined ? [] : list(revolve)(record.revolves), // Version 2 had none at first.
      tide: nullOr(tide)(record.tide ?? null), // Nor this: low water.
      gravity: record.gravity === undefined ? [] : list(lever)(record.gravity), // Nor this: every switch as it was drawn.
      billing: nullOr(runningOrder)(record.billing ?? null), // Nor this: every place that is cleared is the contestants'.
      growth: record.growth === undefined ? [] : texts(record.growth), // Nor this: no lamp of the halls lit.
      slain: count(record.slain),
      deaths: count(record.deaths),
      beaten: list(beaten)(record.beaten),
      record: readBy(readRecord)(record.record),
      seconds: count(record.seconds),
    };
  });
}

/** The world without this member's number, for one who has left it. Their coins are anyone's. */
export function withoutMember(world, number) {
  const others = (numbers) => numbers.filter((each) => each !== number);
  const { segment: now } = world;
  return {
    ...world,
    offers: world.offers.map((each) => ({ ...each, for: others(each.for), taken: others(each.taken) })),
    gold: world.gold.map((each) => (each.owner === number ? { ...each, owner: null } : each)),
    cots: world.cots.filter((each) => each.number !== number),
    segment: now && {
      ...now, signed: others(now.signed), sign: now.sign && { ...now.sign, closedTo: others(now.sign.closedTo) },
    },
  };
}

// ---- Writing -------------------------------------------------------------------

/** Metres, to the centimetre. */
const rounded = (value) => Math.round(value * 100) / 100;

/**
 * What has come of the floor's segment, or null if none has been offered. One that is being played
 * is left out: its room is live, so nothing is saved until it is over.
 */
function segmentRecord({ segments: { offered, lien, signed }, floor: { dungeon, interactables: { sign: up } } }) {
  if (!offered) return null;
  return {
    offered,
    lien: lien !== null,
    signed: signed.map(numberOf),
    sign: up && {
      id: up.segment, room: dungeon.rooms[up.roomId].name, x: rounded(up.x), z: rounded(up.z), closedTo: up.closedTo.map(numberOf),
    },
  };
}

/** The fields of a world that hold what has been done on the floor a game is on. */
function floorRecord(sim, placeOf) {
  const { game, rooms, floor, pickups } = sim;
  const { dungeon, interactables } = floor;
  const nameOf = (roomId) => dungeon.rooms[roomId].name;
  const namesOf = (test) => rooms.rooms.filter(test).map(({ id }) => nameOf(id));
  // The room is asked of the rounded spot, which is the one that is looked up again.
  const spotOf = (thing) => {
    const place = placeOf(thing);
    const [x, z] = [rounded(place.x), rounded(place.z)];
    const tile = floorAtWorld(dungeon, x, z);
    return { room: tile?.type === 'room' ? nameOf(tile.id) : null, x, z };
  };
  const offerOf = (roomId) => {
    const pieces = interactables.offers.filter((each) => each.roomId === roomId);
    return {
      room: nameOf(roomId),
      pieces: pieces.map(({ gearId }) => gearId),
      for: pieces[0].forIds.map(numberOf),
      taken: pieces.flatMap(({ takenBy }) => takenBy).map(numberOf),
    };
  };
  const { key } = pickups;
  return {
    rooms: namesOf(({ state }) => state === 'cleared'),
    safeRooms: namesOf(({ kind, seen }) => kind === 'safe' && seen),
    crates: interactables.chests.filter(({ opened }) => opened).map(({ roomId }) => nameOf(roomId)),
    // But for the rack: who may still take from it is on the sheets, and where it stands follows from the floor.
    offers: [...new Set(interactables.offers.filter(({ rack }) => !rack).map(({ roomId }) => roomId))].map(offerOf),
    gold: pickups.coins.map((each) => ({
      ...spotOf(each), value: each.value, owner: each.ownerId === null ? null : numberOf(each.ownerId),
    })),
    items: pickups.items.map((each) => ({ ...spotOf(each), itemId: each.itemId })),
    key: game.hasKey ? 'held' : key && spotOf(key),
    cots: game.contestants.filter(({ cotRoomId }) => cotRoomId !== null)
      .map(({ id, cotRoomId }) => ({ number: numberOf(id), room: nameOf(cotRoomId) })),
    turf: sim.turf.record(),
    holding: sim.holding.record(),
    segment: segmentRecord(sim),
    revolves: sim.revolves.record(),
    tide: sim.tide.record(),
    gravity: sim.gravity.record(),
    billing: sim.billing.record(),
    growth: sim.growth.record(),
  };
}

/**
 * A contestant's sheet with what is out of it for now: the belt place a live drop has borrowed, what
 * it lobbed into a room nobody has entered, what a monster is carrying off, and what was thrown to it
 * and is not yet picked up.
 */
function sheetRecord({ game, rooms, placed, sponsors, floor }, { id, sheet }) {
  const lent = sponsors.lent[id];
  const own = lent && sheet.belt[lent.slot] === lent.itemId
    ? { ...sheet, belt: { ...sheet.belt, [lent.slot]: lent.was } } : sheet;
  if (game.gameState === 'results') return own; // What lies on a finished floor is left there.
  const lobbed = placed.items.filter(({ ownerId, roomId }) => ownerId === id && rooms.byId(roomId)?.state === 'hold')
    .reduce((so, { itemId }) => addItem(so, itemId).sheet, own);
  const carried = carriedOff(floor.enemies.enemies, id).reduce((so, itemId) => addItem(so, itemId).sheet, lobbed);
  const thrown = sponsors.drops.filter(({ contestantId }) => contestantId === id)
    .flatMap(({ entry }) => Array(entry.count).fill(entry.itemId))
    .reduce((so, itemId) => addItem(so, itemId).sheet, carried);
  return { ...thrown, belt: lobbed.belt }; // Nothing was picked up, so nothing goes on the belt.
}

/**
 * The save of a running game: { world, members: [{ number, sheet }] }, a member for each
 * contestant in it now. Once a floor's results are up the world stands at the entrance of
 * the next, or is finished. Changes nothing. `placeOf` is where a thing on the floor is said to lie.
 */
export function saveOf(sim, placeOf = (thing) => thing) {
  const { game } = sim;
  const isOver = game.gameState === 'results';
  return {
    world: {
      ...newWorld(game.seed),
      ...(isOver ? {} : floorRecord(sim, placeOf)),
      floor: (isOver && game.nextFloor) || game.floorNumber,
      finished: isOver && game.nextFloor === null,
      saves: game.saves,
      slain: game.slain,
      deaths: game.deaths,
      beaten: game.beaten.map((each) => ({ ...each })),
      record: [...game.record],
      seconds: Math.floor(game.playedBefore + game.time),
    },
    members: game.contestants.map((contestant) => ({
      number: numberOf(contestant.id), sheet: sheetRecord(sim, contestant),
    })),
  };
}
