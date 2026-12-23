// Everything that follows from a character sheet: stats, maximums, perks and
// skill levels. Pure functions. Race, class and worn gear are read here, live or
// not, and no rule reads them any other way.

import { CLASSES, GEAR, PERKS, RACES, SKILLS } from './content/index.js';
import { DODGE_POINTS_PER_STAMINA } from './content/convert.js';
import { STAT_NAMES, maxHealth, maxMp, maxStamina } from './stats.js';

export const GEAR_SLOTS = Object.freeze(['weapon', 'head', 'body', 'feet', 'trinket1', 'trinket2']);

const PROMOTION_LEVEL = 16;
const MAX_SKILL_LEVEL = 10;
const SKILL_SLOTS = 4;
const BARE_HANDS = Object.freeze({ type: 'blunt', melee: true });

export function skillLevelOf(uses) {
  return Math.min(MAX_SKILL_LEVEL, 1 + Math.floor(Math.sqrt(uses / 4)));
}

/** The sheet's stats with its race, its class and `gear` counted, none below 1. */
function countedStats(sheet, gear) {
  const sources = [sheet.race && RACES[sheet.race], sheet.cls && CLASSES[sheet.cls], ...gear];
  return Object.fromEntries(STAT_NAMES.map((name) => {
    const total = sources.reduce((sum, source) => sum + (source?.stats?.[name] ?? 0), sheet.stats[name]);
    return [name, Math.max(1, total)];
  }));
}

/** Race and class counted, gear not. */
export function ownStats(sheet) {
  return countedStats(sheet, []);
}

/** The worn gear's records, in the slots' order whatever order they were put on. */
function wornGear({ equipped }) {
  return GEAR_SLOTS
    .filter((slot) => equipped[slot])
    .map((slot) => GEAR[equipped[slot]]);
}

function perkIds(sheet, gear) {
  const cls = sheet.cls ? CLASSES[sheet.cls] : null;
  const ids = [
    sheet.race && RACES[sheet.race].perk,
    cls?.perk,
    sheet.level >= PROMOTION_LEVEL && cls?.promotion,
    ...gear.map((piece) => piece.perk),
  ];
  return [...new Set(ids.filter(Boolean))];
}

export function derive(sheet) {
  const gear = wornGear(sheet);
  const stats = countedStats(sheet, gear);
  const perks = perkIds(sheet, gear);
  const records = perks.map((id) => PERKS[id]);

  const worn = (key) => gear.reduce((sum, piece) => sum + (piece[key] ?? 0), 0);
  const product = (key) => records.reduce((total, perk) => total * (perk[key] ?? 1), 1);
  const listed = (key) => [...new Set(records.flatMap((perk) => perk[key] ?? []))];

  const dealt = {};
  for (const perk of records) {
    for (const [type, mult] of Object.entries(perk.dealt ?? {})) dealt[type] = (dealt[type] ?? 1) * mult;
  }
  const dodge = records.reduce((sum, perk) => sum + (perk.dodge ?? 0), 0);

  const weapon = gear.find((piece) => piece.attack);
  const attack = { ...(weapon?.attack ?? BARE_HANDS) };

  const known = [...new Set([...Object.keys(sheet.skills), ...gear.map((piece) => piece.skill).filter(Boolean)])];

  const skillLevels = {};
  for (const id of new Set(['attack', ...known])) {
    // The attack deals what is in the contestant's hands, not what its record says.
    const types = id === 'attack'
      ? [attack.type]
      : SKILLS[id].effects.filter((effect) => effect.kind === 'damage').map((effect) => effect.type);
    const level = gear.reduce((sum, piece) => {
      const byType = Object.entries(piece.typeLevels ?? {}).filter(([type]) => types.includes(type));
      return sum + (piece.skillLevels?.[id] ?? 0) + byType.reduce((total, [, levels]) => total + levels, 0);
    }, skillLevelOf(sheet.skills[id] ?? 0));
    skillLevels[id] = Math.min(MAX_SKILL_LEVEL, level);
  }
  // 5% a level, divided last so that level 3 is exactly 1.1.
  const potency = Object.fromEntries(Object.entries(skillLevels).map(([id, level]) => [id, (19 + level) / 20]));

  return {
    stats,
    maxHp: Math.round((maxHealth(stats, sheet.level) + worn('hp')) * product('hpMult')),
    maxMp: Math.round((maxMp(stats, sheet.level) + worn('mp')) * product('mpMult')),
    maxStamina: maxStamina(stats, sheet.level) + worn('sp'),
    weak: listed('weak'),
    resist: listed('resist'),
    immune: listed('immune'),
    // A perk's dodge is a share: 0.08 is 8 points of dodge.
    dodgeDiscount: Math.round(dodge * 100) / DODGE_POINTS_PER_STAMINA,
    xpMult: product('xpMult'),
    priceMult: product('priceMult'),
    viewsMult: product('viewsMult'),
    goldMult: product('goldMult'),
    itemMult: product('itemMult'),
    mods: {
      dealt,
      spreadMult: product('spreadMult'),
      healMult: product('healMult'),
      dotMult: product('dotMult'),
      comboMult: product('comboMult'),
      aoeMult: product('aoeMult'),
      potency,
    },
    attack,
    perks,
    known,
    skillLevels,
    slots: SKILL_SLOTS,
  };
}
