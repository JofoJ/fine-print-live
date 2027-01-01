// What a level is worth in The Season: a Proviso, a change to one skill, picked from two. The one
// that is passed up is struck out for the run, so what is taken is taken over something.
//
// The sheet holds ids alone: `sheet.provisos` is { taken, struck, owed, offer }, and an id is
// '<proviso>:<skill>'. `derive` has `alteredSkills` make the records that follow from them, and
// `skillOf` in skills.js is how a rule or a picture asks what a skill is for one contestant. All of
// this is pure; provisoCommands.js is what happens in the game.

import { deepFreeze } from '../core/freeze.js';
import { RNG, deriveSeed } from '../core/rng.js';
import { CLASS_WEIGHT } from './content/live/classSkills.js';
import { OWN_PROVISOS, SIZES, STANDARD_PROVISOS, isLasting } from './content/live/provisos.js';
import { SKILLS, besideOf } from './content/index.js';

export const CHOICES = 2;
/** What a season's sheet begins with. */
export const NO_PROVISOS = deepFreeze({ taken: [], struck: [], owed: 0, offer: null });

/** To three places, as content/index.js has it. */
const round = (value) => Math.round(value * 1000) / 1000;
const idOf = (proviso, skillId) => `${proviso}:${skillId}`;

/** What an id stands for: { id, skillId, name, does, own } and how the record changes, or null. */
export function provisoById(id) {
  if (typeof id !== 'string') return null;
  const [key, skillId, ...rest] = id.split(':');
  if (rest.length > 0 || !Object.hasOwn(SKILLS, skillId ?? '')) return null;
  const own = Object.hasOwn(OWN_PROVISOS, skillId) ? OWN_PROVISOS[skillId] : {};
  if (Object.hasOwn(own, key)) return { ...own[key], id, skillId, own: true };
  return Object.hasOwn(STANDARD_PROVISOS, key) ? { ...STANDARD_PROVISOS[key], id, skillId, own: false } : null;
}

/** Every Proviso there is for a skill: first its own, then the standard ones that fit it. */
export function provisosFor(skillId) {
  const record = SKILLS[skillId];
  return {
    own: Object.keys(OWN_PROVISOS[skillId] ?? {}).map((key) => idOf(key, skillId)),
    standard: Object.entries(STANDARD_PROVISOS).filter(([, { fits }]) => fits(record)).map(([key]) => idOf(key, skillId)),
  };
}

// ---- What they do to a record ------------------------------------------------

const POWERED = ['damage', 'heal'];
const harder = (effects, by) => effects.map((effect) => (
  POWERED.includes(effect.kind) ? { ...effect, power: round(effect.power * by) } : effect));
const bigger = (shape, by) => ({
  ...shape, ...Object.fromEntries((SIZES[shape.kind] ?? []).filter((key) => shape[key]).map((key) => [key, round(shape[key] * by)])),
});
const longer = (effects, by) => effects.map((effect) => (isLasting(effect) ? { ...effect, seconds: round(effect.seconds * by) } : effect));

/** A record, and what lands with it, each passed through `change`. */
function throughout(record, change) {
  const { also, trail, beside = [] } = record;
  return {
    ...change(record), also: also && change(also), trail: trail && change(trail), ...(beside.length > 0 && { beside: beside.map(change) }),
  };
}

/** The record as one Proviso leaves it. The one it is given is left alone. */
function altered(record, proviso) {
  const { cost, cooldown, power, everywhere, size, seconds, shape, effects = {}, add = [], also, trail, beside } = proviso;
  const weight = CLASS_WEIGHT[record.cls] ?? 1;
  let next = { ...record };
  if (cost !== undefined) next.cost = round(next.cost * cost);
  if (cooldown !== undefined) next.cooldown = round(next.cooldown * cooldown);
  if (shape) next.shape = { ...next.shape, ...shape };
  next.effects = next.effects.map((effect) => ({ ...effect, ...effects[effect.id ?? effect.kind] }));
  if (add.length) next.effects = [...next.effects, ...besideOf(record, { effects: add }, weight).effects];
  if (also) next.also = { ...next.also, shape: { ...next.also.shape, ...also.shape }, effects: harder(next.also.effects, also.power ?? 1) };
  if (trail) {
    next.trail = next.trail ? { ...next.trail, ...trail, shape: { ...next.trail.shape, ...trail.shape } } : besideOf(record, trail, weight);
  }
  if (beside) next.beside = [...(next.beside ?? []), besideOf(record, beside, weight)];
  if (power) {
    const change = (each) => ({ ...each, effects: harder(each.effects, power) });
    next = everywhere ? throughout(next, change) : change(next);
  }
  if (size) next = throughout(next, (each) => ({ ...each, shape: bigger(each.shape, size) }));
  if (seconds) next = throughout(next, (each) => ({ ...each, effects: longer(each.effects, seconds) }));
  return next;
}

/** Own ones first, then the standard, so that the order they were picked in changes nothing. */
const inOrder = (a, b) => Number(b.own) - Number(a.own) || (a.id < b.id ? -1 : 1);

/** The records of the skills that these ids change, by skill, as plain data. */
export function alteredSkills(taken = []) {
  const made = {};
  for (const proviso of taken.map(provisoById).filter(Boolean).sort(inOrder)) {
    made[proviso.skillId] = altered(made[proviso.skillId] ?? SKILLS[proviso.skillId], proviso);
  }
  return made;
}

// ---- Which two are offered ---------------------------------------------------

/** What may still be offered to a sheet, by skill held: its own while there are any, or else the standard ones. */
function open({ skills, provisos: { taken, struck } }) {
  const isOpen = (id) => !taken.includes(id) && !struck.includes(id);
  const held = Object.keys(skills).filter((id) => Object.hasOwn(SKILLS, id) && id !== 'attack').sort();
  const all = held.map((skillId) => ({ skillId, ...provisosFor(skillId) }));
  const pick = (key) => all.map((each) => ({ skillId: each.skillId, ids: each[key].filter(isOpen) })).filter(({ ids }) => ids.length > 0);
  return { own: pick('own'), standard: pick('standard') };
}

/**
 * Two to choose between, of two skills where that can be, or null where there is nothing left. A
 * skill's own come before any standard one. The same sheet and seed are always offered the same.
 */
export function drawOffer(sheet, seed) {
  const { own, standard } = open(sheet);
  const rng = new RNG(seed);
  const offer = [];
  for (const group of [own, standard]) {
    const of = ({ skillId }) => offer.some((id) => id.endsWith(`:${skillId}`));
    while (offer.length < CHOICES) {
      const left = group.map(({ skillId, ids }) => ({ skillId, ids: ids.filter((id) => !offer.includes(id)) })).filter(({ ids }) => ids.length > 0);
      if (left.length === 0) break;
      const fresh = left.filter((each) => !of(each));
      offer.push(rng.pick(rng.pick(fresh.length > 0 ? fresh : left).ids));
    }
  }
  return offer.length > 0 ? offer : null;
}

/** The sheet with its next two laid out, if it is owed any and has none yet. */
function withOffer(sheet, seed) {
  const { provisos } = sheet;
  if (provisos.owed === 0 || provisos.offer) return sheet;
  const offer = drawOffer(sheet, deriveSeed(seed, provisos.taken.length));
  return { ...sheet, provisos: { ...provisos, offer, owed: offer ? provisos.owed : 0 } };
}

/** The sheet with so many more Provisos owed to it. */
export function oweProvisos(sheet, count, seed) {
  return withOffer({ ...sheet, provisos: { ...sheet.provisos, owed: sheet.provisos.owed + count } }, seed);
}

/** The sheet with one of the two on offer taken and the other struck out, or null. */
export function takeProviso(sheet, id, seed) {
  const { provisos } = sheet;
  if (!provisos?.offer?.includes(id)) return null;
  return withOffer({
    ...sheet,
    provisos: {
      taken: [...provisos.taken, id], struck: [...provisos.struck, ...provisos.offer.filter((each) => each !== id)], owed: provisos.owed - 1, offer: null,
    },
  }, seed);
}
