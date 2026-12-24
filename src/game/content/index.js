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
import { LIVE_GEAR, WEAPON_ATTACKS } from './live/gear.js';
import { LIVE_ITEMS } from './live/items.js';
import { LIVE_PERKS } from './live/perks.js';
import { LIVE_SKILLS } from './live/skills.js';
import { SUBSCRIBER_PERKS } from './live/subscriberPerks.js';
import { TEXT } from './live/text.js';

/** The perk effects Live has rules for. A perk with any other is not live. */
export const LIVE_PERK_KINDS = deepFreeze([
  'resist', 'weak', 'immune', 'priceMult', 'xpMult', 'dodge', 'dealt', 'spreadMult', 'viewsMult', 'healMult', 'hpMult',
  'mpMult', 'goldMult', 'dotMult', 'comboMult', 'itemMult', 'aoeMult',
  'startGauge', 'killCooldown', 'killHeal', 'pickpocket', 'steady', 'rollMult', 'standUp', 'parcelItems', 'previewRooms',
]);

/**
 * A new frozen table: each copied record with Live's words over it, passed
 * through `join`. The copied objects are left as they are.
 */
function table(copied, words = {}, join = (record) => ({ ...record, live: false })) {
  const records = Object.entries(copied).map(([id, record]) => [id, join({ ...record, ...words[id] })]);
  return deepFreeze(structuredClone(Object.fromEntries(records)));
}

/** A live skill's effects: its damage, then Live's extras, then the rest in the copied order. */
function liveEffects(record, { extras = [], seconds = {}, healSeconds = 0, share = 1, behind = null }) {
  const converted = convertEffects(record.effects).map((effect) => {
    if (effect.kind === 'status') return { ...effect, seconds: seconds[effect.id] ?? effect.seconds };
    if (effect.kind === 'heal') return { ...effect, power: effect.power * share, seconds: healSeconds };
    if (effect.kind === 'damage') return { ...effect, power: effect.power * share };
    return effect;
  });
  const damage = converted.filter((effect) => effect.kind === 'damage');
  if (behind !== null && damage.length) damage[0] = { ...damage[0], behind };
  // A recovery is no effect on anyone: it lengthens the skill's own recovery.
  const rest = converted.filter((effect) => effect.kind !== 'damage' && effect.kind !== 'recovery');
  const recovery = converted.filter((effect) => effect.kind === 'recovery').reduce((sum, effect) => sum + effect.seconds, 0);
  return { effects: [...damage, ...extras, ...rest], recovery };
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
  if (['projectile', 'leap', 'dash'].includes(shape.kind) || shape.delay || shape.duration) {
    refuse('strikes need a shape that lands at once');
  }
}

/** A copied skill joined to its entry, or marked as not live. */
export function joinSkill(record, entry = Object.hasOwn(LIVE_SKILLS, record.id) ? LIVE_SKILLS[record.id] : null) {
  if (!entry) return { ...record, live: false };
  const {
    cost, cooldown, times: [windup, active, recovery], shape, rooted = false, hits = 'foes', heavy = false,
    hitPause = 0, shake = 0, strikes = null, needs = null,
  } = entry;
  const { effects, recovery: extraRecovery } = liveEffects(record, entry);
  const fullRecovery = Math.round((recovery + extraRecovery) * 1000) / 1000;
  checkEntry(record.id, entry, effects, active + fullRecovery);
  return {
    id: record.id,
    name: record.name,
    text: record.text,
    live: true,
    learnAt: record.learnAt ?? null,
    learnStat: record.learnStat ?? null,
    video: record.video ?? false,
    cls: record.cls ?? null,
    pays: record.sp > 0 ? 'stamina' : 'mp',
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
  };
}

export const SKILLS = table(copiedSkills, TEXT.skills, joinSkill);

export const PERKS = table({ ...copiedPerks, ...SUBSCRIBER_PERKS }, { ...TEXT.perks, ...LIVE_PERKS }, (perk) => ({
  ...perk,
  live: Object.keys(perk).every((key) => ['id', 'name', 'text'].includes(key) || LIVE_PERK_KINDS.includes(key)),
}));

export const RACES = table(copiedRaces, TEXT.races, (race) => ({ ...race, live: PERKS[race.perk].live }));

export const CLASSES = table(copiedClasses, TEXT.classes, (cls) => ({
  ...cls,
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
export const GEAR = table({ ...copiedGear, ...LIVE_GEAR }, TEXT.gear, joinGear);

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
    use, times: [windup, active, recovery], shape, hits, rooted = false, fragile = false, hitPause = 0, shake = 0,
  } = entry;
  return {
    ...record, live: true, use, pays: 'mp', windup, active, recovery, shape, hits, rooted, fragile, heavy: false,
    hitPause, shake, aoe: record.target === 'all_enemies', effects: convertEffects(record.effects),
  };
}

export const ITEMS = table(copiedItems, TEXT.items, joinItem);
export const MONSTERS = table(copiedMonsters, TEXT.monsters);
export const ENCOUNTERS = table(copiedEncounters, TEXT.encounters);
export const PARCELS = table(copiedParcels, TEXT.parcels);
export const ACHIEVEMENTS = table(copiedAchievements, TEXT.achievements);
export const SHOPS = table(copiedShops, TEXT.shops);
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
