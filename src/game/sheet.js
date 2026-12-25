// The character sheet: the main game's record of a contestant, as plain data,
// and the rules that change it. Pure: a function that changes a sheet returns a
// new one and leaves the one it was given alone.

import { SKILL_SLOTS } from '../core/intent.js';
import { CLASSES, GEAR, RACES, SKILLS, hasId, liveRecord } from './content/index.js';
import { ATTACK_ID, GEAR_SLOTS, derive, ownStats } from './derive.js';
import { STAT_NAMES, createStats } from './stats.js';

export { GEAR_SLOTS };

/** The highest level there is, by XP or given. */
export const MAX_LEVEL = 99;
const XP_PER_LEVEL = 30;
const POINTS_PER_LEVEL = 3;
/** The level each of a class's eight skills is learned at, in the class's order. */
export const CLASS_SKILL_LEVELS = Object.freeze([1, 1, 13, 15, 17, 19, 21, 23]);

export function xpToNext(level) {
  return XP_PER_LEVEL * level;
}

export function pointsEarned(level) {
  return (level - 1) * POINTS_PER_LEVEL;
}

/** The uses at which `skillLevelOf` first reaches a level. */
export function usesForLevel(level) {
  return 4 * (level - 1) ** 2;
}

/** A level 1 sheet that has learned nothing yet. */
function blankSheet(raceId) {
  if (raceId !== null && !hasId(RACES, raceId)) throw new TypeError(`no race ${raceId}`);
  return {
    level: 1,
    xp: 0,
    race: raceId,
    cls: null,
    stats: createStats(),
    unspent: 0,
    skills: {},
    loadout: Array(SKILL_SLOTS).fill(null), // The bar at hand: see skillBars.js.
    spare: Array(SKILL_SLOTS).fill(null),
    bar: 0,
    items: { stale_bagel: 2, smelling_salts: 1, stasis_plate: 1 },
    locker: {},
    belt: { restorative: 'stale_bagel', gadget: null },
    gold: 0,
    banked: 0,
    parcels: [],
    gear: {},
    equipped: {},
    subscribers: 0, // Only ever goes up.
    subscriberPerks: [],
    sponsors: [], // { id, favor, deliveries }
    offers: [], // { id, liked }: none, or those a free slot is choosing between
    offersDrawn: 0,
    interest: {}, // sponsor id -> how often it has seen what it likes
    dropped: [],
    parcelsGiven: 0, // numbers every Parcel
    achievements: [],
    counters: {},
    seen: [],
    companions: {},
    racked: false, // whether it has taken its weapon from the rack a run starts by
    talks: {}, // what has been said to them on this floor, by who said it: people.js
    talksOn: 0, // the floor that was on, as the same people may be on another; 0 for not known
    favours: {}, // what they have been asked to do on it, by id: favours.js
  };
}

export function newSheet(raceId = null) {
  return learnEarned(blankSheet(raceId)).sheet;
}

/** Whether a skill takes no slot by itself: one that only helps the downed is of no use to one alone. */
const isChosen = (skillId) => SKILLS[skillId].hits === 'downed';

/** The sheet with one more skill, in the first empty slot of the bar at hand, or else of the other, if it is on neither. */
function withSkill(sheet, skillId) {
  const bars = { loadout: [...sheet.loadout], spare: [...sheet.spare] };
  const slotted = Object.values(bars).some((slots) => slots.includes(skillId));
  const open = slotted || isChosen(skillId) ? null : Object.values(bars).find((slots) => slots.includes(null));
  if (open) open[open.indexOf(null)] = skillId;
  return { ...sheet, skills: { ...sheet.skills, [skillId]: 0 }, ...bars };
}

/** Every skill the sheet's level, own stats and class teach, in the order they are learned. */
function earnedSkills(sheet) {
  const general = Object.values(SKILLS).filter((skill) => skill.live && skill.cls === null);
  const byLevel = general
    .filter((skill) => skill.learnAt !== null && skill.learnAt <= sheet.level)
    .sort((a, b) => a.learnAt - b.learnAt);
  const stats = ownStats(sheet);
  const byStat = general.filter((skill) => skill.learnStat && stats[skill.learnStat.stat] >= skill.learnStat.at);
  const byClass = sheet.cls === null ? [] : CLASSES[sheet.cls].skills
    .filter((id, index) => CLASS_SKILL_LEVELS[index] <= sheet.level && liveRecord(SKILLS, id));
  return [...byLevel.map((skill) => skill.id), ...byStat.map((skill) => skill.id), ...byClass];
}

export function learnEarned(sheet) {
  const learned = earnedSkills(sheet).filter((id) => !Object.hasOwn(sheet.skills, id));
  return { sheet: learned.reduce(withSkill, sheet), learned };
}

/** For a training video. */
export function teachSkill(sheet, skillId) {
  if (!liveRecord(SKILLS, skillId) || Object.hasOwn(sheet.skills, skillId)) return { sheet, learned: [] };
  return { sheet: withSkill(sheet, skillId), learned: [skillId] };
}

/** The attack counts from its first use: no sheet starts with a key for it. */
export function addUse(sheet, skillId) {
  if (skillId !== ATTACK_ID && !hasId(sheet.skills, skillId)) return sheet;
  return { ...sheet, skills: { ...sheet.skills, [skillId]: (sheet.skills[skillId] ?? 0) + 1 } };
}

/** The caller applies `xpMult` to the amount. */
export function grantXp(sheet, amount) {
  const gained = Math.floor(amount);
  // Beyond the safe whole numbers the XP to a level would not come off, and the loop would not end.
  if (!(gained > 0 && gained <= Number.MAX_SAFE_INTEGER)) return { sheet, levelsGained: 0, learned: [] };
  let { level } = sheet;
  let xp = sheet.xp + gained;
  while (level < MAX_LEVEL && xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level += 1;
  }
  const levelsGained = level - sheet.level;
  const unspent = sheet.unspent + levelsGained * POINTS_PER_LEVEL;
  return { ...learnEarned({ ...sheet, level, xp, unspent }), levelsGained };
}

export function allocateStats(sheet, points) {
  const entries = Object.entries(points ?? {});
  const allowed = entries.every(([name, value]) => STAT_NAMES.includes(name) && Number.isInteger(value) && value >= 0);
  if (!allowed) return null;
  const spent = entries.reduce((sum, [, value]) => sum + value, 0);
  if (spent < 1 || spent > sheet.unspent) return null;
  const stats = { ...sheet.stats };
  for (const [name, value] of entries) stats[name] += value;
  return learnEarned({ ...sheet, stats, unspent: sheet.unspent - spent });
}

/** One bar as it was asked for, or null. A skill is on it once at most. */
function checkedBar(slots, known) {
  if (!Array.isArray(slots) || slots.length !== SKILL_SLOTS) return null;
  // Checked as a copy: a hole in the array becomes undefined, which is refused.
  const bar = [...slots];
  const filled = bar.filter((id) => id !== null);
  return new Set(filled).size === filled.length && filled.every((id) => known.includes(id)) ? bar : null;
}

/** The sheet with these skills at hand, and those on the other bar if `spare` is given; or null. */
export function setLoadout(sheet, slots, spare = sheet.spare) {
  const { known } = derive(sheet);
  const bars = { loadout: checkedBar(slots, known), spare: checkedBar(spare, known) };
  return bars.loadout && bars.spare ? { ...sheet, ...bars } : null;
}

export function addGear(sheet, gearId, count = 1) {
  if (!hasId(GEAR, gearId)) return sheet;
  const gear = { ...sheet.gear, [gearId]: (sheet.gear[gearId] ?? 0) + count };
  if (gear[gearId] <= 0) delete gear[gearId];
  return { ...sheet, gear };
}

/** The kind of gear a slot takes: both trinket slots take a trinket. */
export const kindOf = (slot) => (slot.startsWith('trinket') ? 'trinket' : slot);

/** An empty slot this piece would go in, or null. */
export function freeSlotFor({ equipped }, gearId) {
  return GEAR_SLOTS.find((slot) => !equipped[slot] && kindOf(slot) === liveRecord(GEAR, gearId)?.kind) ?? null;
}

/** Put on a piece just added: in an empty slot, or with `swap` in the first it fits. { sheet, slot }, the slot null if it stays off. */
export function wearNew(sheet, gearId, { swap = false } = {}) {
  const slot = freeSlotFor(sheet, gearId) ?? (swap ? GEAR_SLOTS.find((each) => kindOf(each) === GEAR[gearId].kind) : null);
  const worn = slot && equip(sheet, slot, gearId);
  return worn ? { sheet: worn, slot } : { sheet, slot: null };
}

export function equip(sheet, slot, gearId) {
  if (!GEAR_SLOTS.includes(slot)) return null;
  const equipped = { ...sheet.equipped };
  delete equipped[slot];
  if (gearId !== null) {
    if (liveRecord(GEAR, gearId)?.kind !== kindOf(slot)) return null;
    const wornElsewhere = Object.values(equipped).filter((id) => id === gearId).length;
    if ((sheet.gear[gearId] ?? 0) <= wornElsewhere) return null;
    equipped[slot] = gearId;
  }
  const next = { ...sheet, equipped };
  const { known } = derive(next);
  const kept = (slots) => slots.map((id) => (known.includes(id) ? id : null));
  return { ...next, loadout: kept(sheet.loadout), spare: kept(sheet.spare) };
}

/**
 * A sheet as it would stand at a level, its points unspent. Its class's skills
 * take the slots first, and each piece of gear is worn if there is room for it.
 * `fisticuffs` is the level the basic attack has been trained to.
 */
export function sheetAtLevel({ race = null, cls = null, level = 1, gear = [], fisticuffs = 1 }) {
  if (cls !== null && !hasId(CLASSES, cls)) throw new TypeError(`no class ${cls}`);
  let { sheet } = learnEarned({ ...blankSheet(race), cls, level, unspent: pointsEarned(level) });

  const classSkills = cls === null ? [] : CLASSES[cls].skills;
  const skills = Object.keys(sheet.skills);
  const inOrder = [
    ...classSkills.filter((id) => skills.includes(id)),
    ...skills.filter((id) => !classSkills.includes(id)),
  ].filter((id) => !isChosen(id));
  const barFrom = (first) => Array.from({ length: SKILL_SLOTS }, (_, slot) => inOrder[first + slot] ?? null);
  sheet = { ...sheet, loadout: barFrom(0), spare: barFrom(SKILL_SLOTS) };
  // Added after the slots are filled: the attack takes none.
  if (fisticuffs > 1) sheet = { ...sheet, skills: { ...sheet.skills, [ATTACK_ID]: usesForLevel(fisticuffs) } };

  for (const gearId of gear) ({ sheet } = wearNew(addGear(sheet, gearId), gearId));
  return sheet;
}
