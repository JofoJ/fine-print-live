// Everything that follows from a character sheet: stats, maximums, perks and
// skill levels. Pure functions. Race, class and worn gear are read here, live or
// not, and no rule reads them any other way.

import { SKILL_SLOTS } from '../core/intent.js';
import { CLASSES, GEAR, PERKS, RACES, SKILLS } from './content/index.js';
import { DODGE_POINTS_PER_STAMINA } from './content/convert.js';
import { PLAIN_ENCORE, addendumPerks } from './content/live/addenda.js';
import { RETAINERS } from './content/live/retainers.js';
import { countersignId } from './content/live/countersigns.js';
import { ODD_KEYS } from './content/live/formats.js';
import { fullOf } from './fullHouse.js';
import { STAT_NAMES, maxHealth, maxMp, maxStamina } from './stats.js';

export const GEAR_SLOTS = Object.freeze(['weapon', 'head', 'body', 'feet', 'trinket1', 'trinket2']);
/** The basic attack's id, for its uses and level. It is never a skill to slot. */
export const ATTACK_ID = 'attack';

/** The level at which a class gives its second perk. */
export const PROMOTION_LEVEL = 18;
/** What `reach` does to the length of a swing. */
const LONG_REACH = 1.35;
/** What a turn of the main game's status is worth, for a perk that adds turns. */
export const STATUS_TURN_SECONDS = 3;
const CRIT_MULT = 1.5;
/** Seconds of Shielded that a dodge leaves for `guardMult`, the main game's guard. */
const GUARD_SHIELD_SECONDS = 1.6;
const MAX_SKILL_LEVEL = 10;
/** The most that perks and gear add up to: a chance to repeat a skill, and to keep an item. */
const MOST = Object.freeze({ echo: 0.4, itemSave: 0.5 });
const BARE_HANDS = Object.freeze({ kind: 'fists', type: 'blunt', stat: 'brawn', power: 1 });

/** A perk's dodge is a share: 0.08 is 8 points of dodge. This is what it takes off the price of a dodge. */
export function dodgeDiscountOf(dodge) {
  return Math.round(dodge * 100) / DODGE_POINTS_PER_STAMINA;
}

export function skillLevelOf(uses) {
  return Math.min(MAX_SKILL_LEVEL, 1 + Math.floor(Math.sqrt(uses / 4)));
}

/** What the attack is shown as: Fisticuffs' name with fists, else the weapon's. */
export function attackName(attack) {
  return attack.kind === 'fists' ? SKILLS[ATTACK_ID].name : GEAR[attack.weapon].name;
}

/** The sheet's stats with its race, both its classes and `gear` counted, none below 1. */
function countedStats(sheet, gear) {
  const sources = [sheet.race && RACES[sheet.race], sheet.cls && CLASSES[sheet.cls], sheet.second && CLASSES[sheet.second], ...gear];
  return Object.fromEntries(STAT_NAMES.map((name) => {
    const total = sources.reduce((sum, source) => sum + (source?.stats?.[name] ?? 0), sheet.stats[name]);
    return [name, Math.max(1, total)];
  }));
}

/** The skill of a One-Trick Contract: the first key of the first bar, whichever bar is at hand. */
export const trickOf = ({ bar, loadout, spare }) => (bar === 0 ? loadout : spare)[0];

/** Race and classes counted, gear not. */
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
    ...sheet.subscriberPerks,
    sheet.level >= PROMOTION_LEVEL && cls?.promotion,
    sheet.second && CLASSES[sheet.second].perk, // and no promotion: that is the first contract's
    ...gear.map((piece) => piece.perk),
  ];
  return [...new Set(ids.filter(Boolean))];
}

const statsUsed = new Map();

/** Every stat that the skills of a class go by, once each. */
function statsOf(cls) {
  if (!statsUsed.has(cls)) {
    const effects = CLASSES[cls].skills.map((id) => SKILLS[id])
      .flatMap(({ effects: own, also, trail }) => [own, also?.effects, trail?.effects].flatMap((each) => each ?? []));
    statsUsed.set(cls, STAT_NAMES.filter((name) => effects.some(({ stat }) => stat === name)));
  }
  return statsUsed.get(cls);
}

/** The best of the stats the first class's skills go by. The second's go by it too, where it beats their own: no pair is a trap. */
function bestOfFirst({ cls, second }, stats) {
  if (!cls || !second) return null;
  return statsOf(cls).reduce((best, name) => (best && stats[best] >= stats[name] ? best : name), null);
}

export function derive(sheet) {
  const gear = wornGear(sheet);
  const stats = countedStats(sheet, gear);
  const perks = perkIds(sheet, gear);
  const records = [...perks.map((id) => PERKS[id]), ...addendumPerks(sheet), RETAINERS[sheet.retainer]?.perk].filter(Boolean);
  // A second class's perk leaves maximum Health alone, unless something else gives the same one.
  const fromSecond = sheet.second ? CLASSES[sheet.second].perk : null;
  const onlyOfSecond = perkIds({ ...sheet, second: null }, gear).includes(fromSecond) ? null : fromSecond;

  const worn = (key) => gear.reduce((sum, piece) => sum + (piece[key] ?? 0), 0);
  const productOf = (from, key) => from.reduce((total, perk) => total * (perk[key] ?? 1), 1);
  const product = (key) => productOf(records, key);
  const has = (key) => records.some((perk) => perk[key]);
  const added = (key) => records.reduce((total, perk) => total + (perk[key] ?? 0), 0);
  const most = (key) => Math.max(0, ...records.map((perk) => perk[key] ?? 0));
  const first = (key) => records.find((perk) => perk[key])?.[key] ?? null;
  const listed = (key) => [...new Set(records.flatMap((perk) => perk[key] ?? []))];

  const dealt = {};
  for (const perk of records) {
    for (const [type, mult] of Object.entries(perk.dealt ?? {})) dealt[type] = (dealt[type] ?? 1) * mult;
  }
  const dodge = records.reduce((sum, perk) => sum + (perk.dodge ?? 0), 0);

  const weapon = gear.find((piece) => piece.attack);
  const held = weapon?.attack ?? BARE_HANDS;
  const leaves = listed('leaves'); // the statuses of a third swing
  const attack = {
    weapon: weapon?.id ?? null,
    kind: held.kind,
    type: held.type,
    // The weapon's own stat only when it beats Brawn, so no weapon costs a strong contestant damage.
    stat: stats[held.stat] > stats.brawn ? held.stat : 'brawn',
    power: held.power,
    ...(held.pace && { pace: held.pace }),
    ...(leaves.length && { leaves }),
    ...(has('doubleTap') && { tap: most('doubleTap') }),
  };
  const fists = attack.kind === 'fists';

  const known = [...new Set([...Object.keys(sheet.skills), ...gear.map((piece) => piece.skill).filter(Boolean)])]
    .filter((id) => id !== ATTACK_ID);

  const skillLevels = {};
  for (const id of new Set([ATTACK_ID, ...known])) {
    // Only fists bring their uses to the attack.
    const uses = id === ATTACK_ID && !fists ? 0 : sheet.skills[id] ?? 0;
    // The attack deals what is in the contestant's hands, not what its record says.
    const types = id === ATTACK_ID
      ? [attack.type]
      : SKILLS[id].effects.filter((effect) => effect.kind === 'damage').map((effect) => effect.type);
    const level = gear.reduce((sum, piece) => {
      const byType = Object.entries(piece.typeLevels ?? {}).filter(([type]) => types.includes(type));
      return sum + (piece.skillLevels?.[id] ?? 0) + byType.reduce((total, [, levels]) => total + levels, 0);
    }, skillLevelOf(uses));
    skillLevels[id] = Math.min(MAX_SKILL_LEVEL, level);
  }
  // 5% a level, divided last so that level 3 is exactly 1.1.
  const ofSecond = (id) => Boolean(sheet.second) && SKILLS[id].cls === sheet.second;
  const potency = Object.fromEntries(Object.entries(skillLevels).map(([id, level]) => {
    const foreign = id !== ATTACK_ID && SKILLS[id].cls !== sheet.cls && !ofSecond(id);
    return [id, ((19 + level) / 20) * (foreign ? product('generalMult') : 1)];
  }));

  const lent = bestOfFirst(sheet, stats);
  const reads = lent ? Object.fromEntries([...known.filter(ofSecond), countersignId(sheet.second)].map((id) => [id, lent])) : {};

  // What oddPerks.js acts on: the first perk with a key gives it.
  const odd = {};
  for (const key of ODD_KEYS) {
    const from = records.find((perk) => perk[key]);
    if (from) odd[key] = from[key];
  }
  const house = fullOf(records);
  const trick = trickOf(sheet);
  if (odd.solo && potency[trick]) potency[trick] *= odd.solo.potency;

  return {
    stats,
    maxHp: Math.round((maxHealth(stats, sheet.level) + worn('hp')) * productOf(records.filter(({ id }) => id !== onlyOfSecond), 'hpMult')),
    maxMp: Math.round((maxMp(stats, sheet.level) + worn('mp')) * product('mpMult')),
    maxStamina: maxStamina(stats, sheet.level) + worn('sp'),
    weak: listed('weak'),
    resist: listed('resist'),
    immune: listed('immune'),
    dodgeDiscount: dodgeDiscountOf(dodge),
    xpMult: product('xpMult'),
    priceMult: product('priceMult'),
    viewsMult: product('viewsMult'),
    goldMult: product('goldMult'),
    itemMult: product('itemMult'),
    itemSave: Math.min(MOST.itemSave, added('itemSave')),
    odd,
    triggers: listed('triggers').map((trigger) => (trigger.on === 'house' ? { ...trigger, power: trigger.power * house.boost } : trigger)), // what gearPowers.js sets off
    burstType: records.find((perk) => perk.burstType)?.burstType ?? null, // the type of all that goes off, whatever its own
    burstLeaves: records.find((perk) => perk.burstLeaves)?.burstLeaves ?? null, // the status all that goes off leaves
    shellMult: product('shellMult'),
    encore: records.findLast((perk) => perk.encore)?.encore ?? PLAIN_ENCORE, // what encore.js does
    // What perkRules.js, the body and the show act on.
    startGauge: added('startGauge'),
    killCooldown: added('killCooldown'),
    killHeal: added('killHeal'),
    pickpocket: added('pickpocket'),
    startStatus: first('startStatus'),
    killStatus: first('killStatus'),
    roomStand: most('roomStand'),
    regen: added('regen'),
    dodgeHaunt: most('dodgeHaunt'),
    wearsHide: has('wearsHide'),
    bareTaken: product('bareTaken'),
    staminaMult: product('staminaMult'),
    parcelItems: added('parcelItems'),
    steady: records.some((perk) => perk.steady),
    previewRooms: records.some((perk) => perk.previewRooms),
    rollMult: product('rollMult'),
    startEncore: added('startEncore'),
    encoreRate: product('encoreRate'),
    interestRate: added('interestRate'),
    killGold: added('killGold'),
    redraws: added('redraws'),
    stands: records.map(({ standUp }) => standUp).filter(Boolean).sort((a, b) => b - a), // one a floor for each
    full: house,
    gatePay: most('gatePay'),
    waiver: has('waiver'),
    favorMult: product('favorMult'),
    bossDealt: product('bossDealt'),
    tenth: has('tenth'),
    brinkViews: product('brinkViews'),
    mods: {
      dealt,
      spreadMult: product('spreadMult'),
      healMult: product('healMult'),
      dotMult: product('dotMult'),
      comboMult: product('comboMult'),
      aoeMult: product('aoeMult'),
      potency,
      reads, // skill id -> another stat it may go by, if that is the higher
      crit: added('crit'),
      critMult: Math.max(CRIT_MULT, ...records.map((perk) => perk.critMult ?? 0)),
      perStatus: added('perStatus'),
      opener: product('opener'),
      firstHit: product('firstHit'),
      execute: product('execute'),
      swing: has('swing'),
      lowHpDealt: product('lowHpDealt'),
      momentum: added('momentum'),
      thorns: added('thorns'),
      thornSlow: most('thornSlow'),
      reach: has('reach') ? LONG_REACH : 1,
      speedMult: product('speedMult'),
      walkMult: product('walkMult'),
      pushMult: product('pushMult'),
      healTaken: product('healTaken'),
      statusSeconds: added('statusTurns') * STATUS_TURN_SECONDS,
      dotSpread: has('dotSpread'),
      killMp: records.reduce((sum, perk) => sum + (perk.onKill?.mp ?? 0), 0),
      killHaste: records.reduce((sum, perk) => sum + (perk.onKill?.gauge ?? 0), 0),
      dodgeHaste: added('onDodge'),
      dodgeShield: Math.max(has('guardMult') ? GUARD_SHIELD_SECONDS : 0, ...records.map((perk) => perk.dodgeShield ?? 0)),
      grudge: added('grudge'),
      guardGauge: added('guardGauge'),
      runSure: has('runSure'),
      partyLeech: added('partyLeech'),
      echo: Math.min(MOST.echo, added('echo')),
      echoAll: has('echoAll'),
      freeCast: added('freeCast'),
      mpRegen: added('mpRegen'),
      cheatDeath: has('cheatDeath'),
      variety: has('loadout'),
      freeRoll: added('freeRoll'),
      pullMult: product('pullMult'),
      perFoe: added('perFoe'),
      richDealt: added('richDealt'),
      foreclose: added('foreclose'),
      steam: added('steam'),
      critLeaves: records.find((perk) => perk.critLeaves)?.critLeaves ?? null,
      shieldHeal: added('shieldHeal'),
      mpCost: product('mpCost'),
    },
    attack,
    perks,
    known,
    skillLevels,
    slots: SKILL_SLOTS,
  };
}
