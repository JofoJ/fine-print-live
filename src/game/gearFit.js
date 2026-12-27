// Which gear suits a contestant, how much a piece is worth to it, and so what to give it.
// Pure functions of sheets and records; whoever rolls brings the RNG.

import { thirdOfAKind } from './arms.js';
import { CLASSES, GEAR, SKILLS } from './content/index.js';
import { BUILD_GEAR, CLASS_WAYS } from './content/live/buildGear.js';
import { ownStats } from './derive.js';
import { GEAR_SLOTS, freeSlotFor, kindOf } from './sheet.js';
import { STAT_NAMES } from './stats.js';
import { rateOf } from './swings.js';

/** How many pieces in three suit a class of whoever gets them. The rest are a surprise. */
const LEAN = 2 / 3;
const RARITIES = Object.freeze(['common', 'uncommon', 'rare', 'epic']);
/** How much more a piece must be worth than the one worn to be called better. */
const BETTER_BY = 1;
/** What things are worth beside a point in a stat the class uses. */
const WORTH = Object.freeze({ otherStat: 0.4, hp: 0.1, mp: 0.12, sp: 0.12, suitedPerk: 6, perk: 2, levels: 1.2, weapon: 5.8 });
/** What share of pieces is a weapon, where there are weapons and others to give. */
const WEAPONS_IN = 0.2;

const owns = ({ gear }, id) => (gear[id] ?? 0) > 0;
const profiles = new Map();

/** What a class plays with: { types, stats, ways }. Its types and stats are those of its skills, and its own best stat. */
export function profileOf(cls) {
  if (!profiles.has(cls)) {
    const { skills, stats } = CLASSES[cls];
    const damage = skills.flatMap((id) => SKILLS[id].effects ?? []).filter(({ kind, type }) => kind === 'damage' && type !== 'random');
    const most = Math.max(...Object.values(stats));
    // A type or stat of a single skill in eight is no reason to lean toward it.
    const often = (key) => [...new Set(damage.map((effect) => effect[key]))]
      .filter((value) => damage.filter((effect) => effect[key] === value).length * 4 >= damage.length);
    profiles.set(cls, {
      types: often('type'),
      stats: [...new Set([...often('stat'), ...Object.keys(stats).filter((name) => stats[name] === most)])],
      ways: CLASS_WAYS[cls],
    });
  }
  return profiles.get(cls);
}

/** Whether a piece suits a class: a way it plays, a damage type it deals, or the stat it uses. */
export function suitsClass(gearId, cls) {
  if (!cls) return false;
  const { attack, stats = {}, typeLevels = {}, ways } = GEAR[gearId];
  const profile = profileOf(cls);
  if (ways) return ways.some((way) => profile.ways.includes(way));
  if (attack) return profile.types.includes(attack.type) || profile.stats.includes(attack.stat);
  if (Object.keys(typeLevels).length) return Object.keys(typeLevels).some((type) => profile.types.includes(type));
  const most = Math.max(0, ...Object.values(stats));
  return most > 0 && profile.stats.some((name) => stats[name] === most);
}

/** Whether a piece suits a sheet, or anything with a `cls` and a `second`: either of its classes will do. */
export const suitsSheet = (gearId, { cls, second = null }) => suitsClass(gearId, cls) || suitsClass(gearId, second);

export const isBuildPiece = (gearId) => Object.hasOwn(BUILD_GEAR, gearId);

/** Roughly what a piece is worth to whoever has this sheet, in points of a stat its classes use. */
export function worthOf(sheet, gearId) {
  const { attack, stats = {}, hp = 0, mp = 0, sp = 0, perk, typeLevels = {}, skillLevels = {}, skill } = GEAR[gearId];
  const own = ownStats(sheet);
  const used = sheet.cls ? [sheet.cls, sheet.second].filter(Boolean).flatMap((cls) => profileOf(cls).stats) : STAT_NAMES;
  let worth = hp * WORTH.hp + mp * WORTH.mp + sp * WORTH.sp;
  for (const name of STAT_NAMES) worth += (stats[name] ?? 0) * (used.includes(name) ? 1 : WORTH.otherStat);
  if (attack) {
    const best = Math.max(...STAT_NAMES.map((name) => own[name]));
    worth += (WORTH.weapon * rateOf(attack) * (6 + 2 * Math.max(own.brawn, own[attack.stat]))) / (6 + 2 * best);
  }
  const suited = suitsSheet(gearId, sheet);
  if (perk) worth += suited && isBuildPiece(gearId) ? WORTH.suitedPerk : WORTH.perk;
  if (skill) worth += WORTH.perk;
  if (suited || !sheet.cls) for (const levels of Object.values(typeLevels)) worth += levels * WORTH.levels;
  for (const [id, levels] of Object.entries(skillLevels)) if (Object.hasOwn(sheet.skills, id)) worth += levels * WORTH.levels;
  return worth;
}

/**
 * Where a piece in the pack beats what is worn: { slot, over }, `over` the id of the least
 * piece it could replace. Null if it beats none, is worn, or has an empty slot to go in.
 */
export function betterThanWorn(sheet, gearId) {
  if (!owns(sheet, gearId) || Object.values(sheet.equipped).includes(gearId) || freeSlotFor(sheet, gearId)) return null;
  const worn = GEAR_SLOTS.filter((slot) => kindOf(slot) === GEAR[gearId].kind)
    .map((slot) => ({ slot, over: sheet.equipped[slot], worth: worthOf(sheet, sheet.equipped[slot]) }))
    .sort((a, b) => a.worth - b.worth)[0];
  if (!worn || worthOf(sheet, gearId) < worn.worth + BETTER_BY) return null;
  return { slot: worn.slot, over: worn.over };
}

/** The weapons among these that a contestant has none of, and that would not be the third of a kind running. */
const freshWeapons = (sheet, ids) => ids
  .filter((id) => GEAR[id]?.live && GEAR[id].attack && !owns(sheet, id) && !thirdOfAKind(sheet.gear, id));

/**
 * One of these a contestant has none of, or null. What goes in an empty slot comes first, so
 * that no weapon to choose from costs anybody a piece they would wear. After that, and for
 * whoever holds no weapon, one in five is a weapon, however many of these are.
 */
export function freshPiece(rng, sheet, ids) {
  const weapons = freshWeapons(sheet, ids);
  const others = ids.filter((id) => GEAR[id]?.live && !GEAR[id].attack && !owns(sheet, id));
  const wearable = others.filter((id) => freeSlotFor(sheet, id));
  const mayArm = weapons.length > 0 && (wearable.length === 0 || !sheet.equipped.weapon);
  const armed = mayArm && (others.length === 0 || rng.chance(WEAPONS_IN));
  const from = armed ? weapons : wearable.length ? wearable : others;
  return from.length ? rng.pick(from) : null;
}

/** One time in five a weapon of these, to go in the pack on top of what a room gives. Or null. */
export function weaponBesides(rng, sheet, ids) {
  const weapons = freshWeapons(sheet, ids);
  return weapons.length > 0 && rng.chance(WEAPONS_IN) ? rng.pick(weapons) : null;
}

/** Whether a class was signed for and no piece in the pack makes a way of playing yet. */
export function needsBuild(sheet) {
  return sheet.cls !== null && !Object.keys(sheet.gear).some((id) => owns(sheet, id) && isBuildPiece(id));
}

/** The first piece that changes how a class plays, from this floor or above, or null. No epic is one: they are for bosses. */
export function firstBuildPiece(rng, sheet, floor) {
  return freshPiece(rng, sheet, Object.values(BUILD_GEAR)
    .filter((gear) => gear.floor <= floor && gear.rarity !== 'epic' && suitsSheet(gear.id, sheet)).map(({ id }) => id));
}

/** One of these, two times in three one that suits a class of its, or null if it has them all. */
export function leaningPiece(rng, sheet, ids) {
  if (!sheet.cls) return freshPiece(rng, sheet, ids);
  const suited = rng.chance(LEAN);
  return freshPiece(rng, sheet, ids.filter((id) => suitsSheet(id, sheet) === suited)) ?? freshPiece(rng, sheet, ids);
}

/** The ids of what a floor may give of a rarity: from it or the floor before, and no exclusive piece. */
export function piecesOf(floor, rarity) {
  return Object.values(GEAR)
    .filter((gear) => gear.live && gear.rarity === rarity && gear.floor <= floor && gear.floor >= floor - 1 && !gear.exclusive)
    .map(({ id }) => id);
}

/** The rarity, or uncommon when that is less: nothing after Floor 1 is common. */
export const atLeastUncommon = (rarity) => RARITIES[Math.max(1, RARITIES.indexOf(rarity))];
