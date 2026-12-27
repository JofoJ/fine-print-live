// The game's content: the main game's records (copied/) joined to Live's own
// half (live/). Every table is id → record, frozen all the way down, and each
// record says whether it is `live`: whether Live can run everything it does.
// VIEWS is the main game's numbers, by name.

import { deepFreeze } from '../../core/freeze.js';
import { ACHIEVEMENTS as copiedAchievements } from './copied/achievements.js';
import { CLASSES as copiedClasses } from './copied/classes.js';
import { COMPANIONS as copiedCompanions } from './copied/companions.js';
import { DEPTS as copiedDepts } from './copied/departments.js';
import { ENCOUNTERS as copiedEncounters } from './copied/encounters.js';
import { GEAR as copiedGear } from './copied/gear.js';
import { ITEMS as copiedItems } from './copied/items.js';
import { KNACKS as copiedKnacks } from './copied/knacks.js';
import { MONSTERS as copiedMonsters } from './copied/monsters.js';
import { PARCELS as copiedParcels } from './copied/parcels.js';
import { PERKS as copiedPerks } from './copied/perks.js';
import { RACES as copiedRaces } from './copied/races.js';
import { SHOPS as copiedShops } from './copied/shops.js';
import { SKILLS as copiedSkills } from './copied/skills.js';
import { VIEWS as copiedViews } from './copied/views.js';
import { convertEffects } from './convert.js';
import { BUILD_GEAR, BUILD_PERKS } from './live/buildGear.js';
import { CLASS_LIVE } from './live/classes.js';
import { CLASS_SKILLS, CLASS_WEIGHT } from './live/classSkills.js';
import { LIVE_GEAR, WEAPON_ATTACKS } from './live/gear.js';
import { LIVE_RECORDS } from './live/monsters.js';
import { LIVE_SHOPS } from './live/shops.js';
import { LIVE_ITEMS } from './live/items.js';
import { LIVE_SKILLS as GENERAL_SKILLS } from './live/skills.js';
import { LIVE_PERKS } from './live/perks.js';
import { RACE_LIVE } from './live/races.js';
import { FORMATS, ODD_KEYS } from './live/formats.js';
import { KEEPSAKES } from './live/people/keepsakes.js';
import { SUBSCRIBER_PERKS } from './live/subscriberPerks.js';
import { TEXT } from './live/text.js';

/** The perk effects Live has rules for. A perk with any other is not live. */
export const LIVE_PERK_KINDS = deepFreeze([
  'resist', 'weak', 'immune', 'priceMult', 'xpMult', 'dodge', 'dealt', 'spreadMult', 'viewsMult', 'healMult', 'hpMult',
  'mpMult', 'goldMult', 'dotMult', 'comboMult', 'itemMult', 'aoeMult',
  'thorns', 'guardMult', 'guardGauge', 'reach', 'speedMult', 'onKill', 'runSure', 'crit', 'critMult',
  'dotSpread', 'statusTurns', 'perStatus', 'swing', 'opener', 'execute', 'loadout', 'generalMult', 'mpRegen', 'itemSave',
  'partyLeech', 'freeCast', 'momentum', 'echo', 'cheatDeath', 'lowHpDealt', 'onDodge',
  'startGauge', 'killCooldown', 'killHeal', 'pickpocket', 'steady', 'rollMult', 'standUp', 'parcelItems', 'previewRooms',
  'startEncore', 'redraws',
  'triggers', 'leaves',
  'triggers', 'leaves', ...ODD_KEYS,
  'firstHit', 'healTaken', 'staminaMult', 'doubleTap', 'startStatus', 'killStatus', 'roomStand', 'thornSlow', 'regen',
  'walkMult', 'wearsHide', 'bareTaken', 'dodgeHaunt', 'pushMult',
  'full', 'gatePay', 'waiver', 'mpCost', 'favorMult', 'moreSponsors', 'bossDealt', 'tenth', 'brinkViews',
]);
/** What on a perk is only for reading. */
const PERK_WORDS = Object.freeze(['id', 'name', 'text', 'drawback']);

const LIVE_SKILLS = { ...GENERAL_SKILLS, ...CLASS_SKILLS };

/**
 * A new frozen table: each copied record with Live's words over it, passed
 * through `join`. The copied objects are left as they are.
 */
function table(copied, words = {}, join = (record) => ({ ...record, live: false })) {
  const records = Object.entries(copied).map(([id, record]) => [id, join({ ...record, ...words[id] })]);
  return deepFreeze(structuredClone(Object.fromEntries(records)));
}

/** A live skill's effects: its damage, then Live's extras, then the rest in the copied order. */
function liveEffects(record, {
  extras = [], seconds = {}, healSeconds = 0, share = 1, behind = null, without = [], onSelf = false, merge = false,
  repeat = 1, bonus = {},
}, weight = 1) {
  const converted = convertEffects(record.effects).filter(({ kind }) => !without.includes(kind)).map((effect) => {
    if (effect.kind === 'damage') return { ...effect, power: share === 1 ? effect.power : round(effect.power * share), ...bonus };
    const placed = onSelf ? { ...effect, to: 'self' } : effect;
    if (effect.kind === 'status') return { ...placed, seconds: seconds[effect.id] ?? effect.seconds };
    if (effect.kind === 'heal') return { ...placed, power: effect.power * share, seconds: healSeconds };
    // A skill costs about twice in Live what it does in the main game, so it gives back twice.
    if (effect.kind === 'restore') return { ...placed, mp: effect.mp * 2, sp: effect.sp * 2 };
    return placed;
  });
  let damage = converted.filter((effect) => effect.kind === 'damage');
  if (merge) damage = [{ ...damage[0], power: round(damage.reduce((sum, { power }) => sum + power, 0)) }];
  damage = Array.from({ length: repeat }, () => damage).flat();
  if (behind !== null && damage.length) damage[0] = { ...damage[0], behind };
  // A recovery is no effect on anyone: it lengthens the skill's own recovery.
  const rest = converted.filter((effect) => effect.kind !== 'damage' && effect.kind !== 'recovery');
  const recovery = converted.filter((effect) => effect.kind === 'recovery').reduce((sum, effect) => sum + effect.seconds, 0);
  // What a Shield has soaked up goes out once.
  const spent = damage.some(({ release }) => release) ? [{ kind: 'discharge', to: 'self' }] : [];
  return { effects: weighed([...damage, ...extras, ...rest, ...spent], weight), recovery };
}

/** To three places, so that three times 0.6 is 1.8. */
const round = (value) => Math.round(value * 1000) / 1000;

/** Effects with their damage alone made this much more or less, to balance one class against another. */
function weighed(effects, weight) {
  if (weight === 1) return effects;
  return effects.map((effect) => {
    if (effect.kind === 'decoy') return { ...effect, burst: weighed(effect.burst, weight) };
    return effect.kind === 'damage' ? { ...effect, power: round(effect.power * weight) } : effect;
  });
}

/** What lands beside a skill, under its id: a second record, for the other side or along a dash. */
function besideOf(record, entry, weight = 1) {
  if (!entry) return null;
  return {
    id: record.id, name: record.name, hits: 'foes', heavy: false, hitPause: 0, shake: 0, aoe: true, strikes: null, ...entry,
    effects: weighed(entry.effects ?? [], weight),
  };
}

/** What a skill is paid out of: a bar, `hp` for a share of maximum Health, or `gold`. */
function paidIn(record) {
  if (record.hp) return 'hp';
  if (record.gold) return 'gold';
  return record.sp > 0 ? 'stamina' : 'mp';
}

/** The shapes that cover an area, the only ones that can reach the downed. */
const AREA_SHAPES = Object.freeze(['arc', 'cone', 'circle', 'self']);

/** Throw, naming the skill, on an entry that cannot mean anything with these effects. */
function checkEntry(id, { shape, hits, seconds = {}, behind = null, strikes = null }, effects, activeAndRecovery) {
  const refuse = (why) => {
    throw new Error(`${id}: ${why}`);
  };
  const damage = effects.filter(({ kind }) => kind === 'damage').length;
  for (const status of Object.keys(seconds)) {
    if (!effects.some((effect) => effect.kind === 'status' && effect.id === status)) {
      refuse(`seconds for ${status}, a status it does not have`);
    }
  }
  if (behind !== null && damage === 0) refuse('behind, with no damage effect');
  if (hits === 'downed' && !AREA_SHAPES.includes(shape.kind)) refuse(`a ${shape.kind} cannot reach the downed`);
  if (!strikes) return;
  if (strikes.length !== damage) refuse(`${strikes.length} strikes for ${damage} damage effects`);
  // Each lands at its own time, counted from when the cast turns active, and before the cast is over.
  if (strikes.some((time, i) => !(time >= (strikes[i - 1] ?? 0) && time <= activeAndRecovery + 1e-6))) {
    refuse(`strikes at ${strikes.join(', ')} are out of order or outside the cast`);
  }
  if (['projectile', 'leap', 'dash', 'wave'].includes(shape.kind) || shape.delay || shape.duration) {
    refuse('strikes need a shape that lands at once');
  }
}

/** A copied skill joined to its entry, or marked as not live. */
export function joinSkill(record, entry = Object.hasOwn(LIVE_SKILLS, record.id) ? LIVE_SKILLS[record.id] : null) {
  if (!entry) return { ...record, live: false };
  const {
    cost, cooldown, times: [windup, active, recovery], shape, rooted = false, hits = 'foes', heavy = false,
    hitPause = 0, shake = 0, strikes = null, needs = null, does = null, also = null, trail = null, safe = false,
  } = entry;
  const weight = CLASS_WEIGHT[record.cls] ?? 1;
  const { effects, recovery: extraRecovery } = liveEffects(record, entry, weight);
  const fullRecovery = Math.round((recovery + extraRecovery) * 1000) / 1000;
  checkEntry(record.id, entry, effects, active + fullRecovery);
  return {
    id: record.id,
    name: record.name,
    text: record.text,
    does,
    live: true,
    learnAt: record.learnAt ?? null,
    learnStat: record.learnStat ?? null,
    video: record.video ?? false,
    cls: record.cls ?? null,
    pays: paidIn(record),
    cost,
    cooldown,
    windup,
    active,
    recovery: fullRecovery,
    rooted,
    shape,
    effects,
    hits,
    heavy,
    hitPause,
    shake,
    aoe: record.target === 'all_enemies',
    strikes,
    needs,
    also: besideOf(record, also, weight),
    trail: besideOf(record, trail, weight),
    safe,
  };
}

export const SKILLS = table(copiedSkills, TEXT.skills, joinSkill);

export const PERKS = table({ ...copiedPerks, ...SUBSCRIBER_PERKS, ...FORMATS, ...BUILD_PERKS }, { ...TEXT.perks, ...LIVE_PERKS }, (perk) => {
  // Live's half drops what it does not want of the copied perk by giving it as undefined.
  const kept = Object.fromEntries(Object.entries(perk).filter(([, value]) => value !== undefined));
  return { ...kept, live: Object.keys(kept).every((key) => PERK_WORDS.includes(key) || LIVE_PERK_KINDS.includes(key)) };
});

export const RACES = table(copiedRaces, TEXT.races, (race) => ({
  ...race, tones: null, order: null, ...RACE_LIVE[race.id], live: PERKS[race.perk].live,
}));

export const CLASSES = table(copiedClasses, TEXT.classes, (cls) => ({
  ...cls,
  color: null,
  plays: null,
  ...CLASS_LIVE[cls.id],
  live: PERKS[cls.perk].live && PERKS[cls.promotion].live && cls.skills.every((id) => SKILLS[id].live),
}));

/** A weapon with Live's kind, stat and power on its attack. The copied `melee` goes: the kind says it. */
function joinGear(record) {
  const live = (!record.perk || PERKS[record.perk].live) && (!record.skill || SKILLS[record.skill].live)
    && !Object.hasOwn(record, 'wayfinding');
  if (record.kind !== 'weapon') return { ...record, live };
  const attack = { type: record.attack.type, ...WEAPON_ATTACKS[record.id] };
  return { ...record, attack, live: live && Object.hasOwn(WEAPON_ATTACKS, record.id) };
}

// A trinket's skillLevels may name a skill that is not live: they only raise one.
export const GEAR = table({ ...copiedGear, ...LIVE_GEAR, ...BUILD_GEAR, ...KEEPSAKES }, TEXT.gear, joinGear);

export const DEPTS = table(copiedDepts, TEXT.depts);
export const KNACKS = table(copiedKnacks, TEXT.knacks);

/**
 * An item with its entry in live/items.js, or marked as not live. One for the belt becomes
 * a record that is cast like a skill's.
 */
function joinItem(record) {
  const entry = Object.hasOwn(LIVE_ITEMS, record.id) ? LIVE_ITEMS[record.id] : null;
  if (!entry) return { ...record, live: false };
  if (!entry.times) return { ...record, live: true, use: entry.use };
  const {
    use, times: [windup, active, recovery], shape, hits, rooted = false, hitPause = 0, shake = 0,
  } = entry;
  return {
    ...record, live: true, use, pays: 'mp', windup, active, recovery, shape, hits, rooted, heavy: false,
    hitPause, shake, aoe: record.target === 'all_enemies', effects: convertEffects(record.effects),
  };
}

export const ITEMS = table(copiedItems, TEXT.items, joinItem);
export const MONSTERS = table({ ...copiedMonsters, ...LIVE_RECORDS }, TEXT.monsters);
export const ENCOUNTERS = table(copiedEncounters, TEXT.encounters);
export const PARCELS = table(copiedParcels, TEXT.parcels);
export const ACHIEVEMENTS = table(copiedAchievements, TEXT.achievements);
export const SHOPS = table({ ...copiedShops, ...LIVE_SHOPS }, TEXT.shops);
export const COMPANIONS = table(copiedCompanions, TEXT.companions);
export const VIEWS = deepFreeze(structuredClone(copiedViews));

/** Whether the table itself holds this id. Only a string is one: ['stapler'] would otherwise pass for 'stapler'. */
export function hasId(table, id) {
  return typeof id === 'string' && Object.hasOwn(table, id);
}

/** The record with this id, when the table itself holds it and it is live, else null. */
export function liveRecord(table, id) {
  return hasId(table, id) && table[id].live ? table[id] : null;
}
