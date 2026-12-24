// The facts of skills, items and gear in plain words, for the panels. A record's own
// `does` wins; what is written here is made from its effects, so it is never out of date.

import { GEAR, ITEMS, PERKS, SKILLS, hasId } from '../../game/content/index.js';
import { convertEffects } from '../../game/content/convert.js';
import { derive } from '../../game/derive.js';
import { equip } from '../../game/sheet.js';
import { STAT_NAMES } from '../../game/stats.js';

export const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
export const plural = (count, one, many = `${one}s`) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`;
const list = (parts) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);
const seconds = (value) => `${Number(value.toFixed(1))} s`;

/** What each stat does for a contestant, one line each. */
export const STAT_WORDS = Object.freeze({
  brawn: 'Harder hits with fists, blades and hammers',
  reflex: 'Cheaper, quicker dodges',
  grit: 'More Health and Stamina',
  smarts: 'More MP, stronger spells and heals',
  charm: 'Better prices, stronger showmanship',
});

const STATUS_WORDS = Object.freeze({
  burning: 'sets alight', soaked: 'soaks', stunned: 'stuns', poisoned: 'poisons', bleeding: 'opens a bleed',
  demoralized: 'demoralizes', taunting: 'draws every eye to you', taunted: 'makes them come for you', shielded: 'shields',
});
const statusWord = (id) => STATUS_WORDS[id] ?? `leaves ${id}`;

/** One converted effect in words, with no capital. */
function effectWords(effect, toSelf) {
  switch (effect.kind) {
    case 'damage': return `${effect.power >= 2 ? 'heavy ' : ''}${effect.type} damage`;
    case 'status': return `${statusWord(effect.id)}${effect.seconds ? ` for ${seconds(effect.seconds)}` : ''}`;
    case 'heal': return 'restores Health';
    case 'hasten': return `takes ${seconds(effect.seconds)} off cooldowns`;
    case 'slow': return `slows for ${seconds(effect.seconds)}`;
    case 'recovery': return null;
    case 'knockback': return 'knocks back';
    case 'interrupt': return 'interrupts';
    case 'wound': return `${effect.amount} ${effect.type} damage`;
    case 'hold': return `holds for ${seconds(effect.seconds)}`;
    case 'restore': return `restores ${effect.hp} Health`;
    case 'barrier': return 'blocks the way';
    case 'bait': return 'draws them in';
    case 'ambush': return 'sends something after them';
    case 'rally': return 'shields whoever stands near';
    case 'cleanse': return `clears ${toSelf ? 'your' : 'their'} ailments`;
    case 'strip': return 'strips what helps them';
    case 'revive': return `revives at ${Math.round(effect.share * 100)}% Health`;
    default: return effect.kind;
  }
}

const SHAPE_WORDS = Object.freeze({
  projectile: 'Thrown', arc: 'Close swing', cone: 'Cone', line: 'Line', nova: 'All around you', circle: 'Area', chain: 'Jumps between foes',
  self: 'On yourself', blink: 'Blink', dash: 'Dash', beam: 'Beam', zone: 'Area',
});

export function skillDoes(id) {
  const skill = hasId(SKILLS, id) ? SKILLS[id] : null;
  if (!skill) return '';
  if (skill.does) return skill.does;
  const effects = (skill.effects ?? []).map((effect) => effectWords(effect, skill.shape?.kind === 'self')).filter(Boolean);
  if (effects.length === 0) return skill.text;
  const how = SHAPE_WORDS[skill.shape?.kind];
  return `${how ? `${how}: ` : ''}${how ? list(effects) : capital(list(effects))}.`;
}

/** What it costs and how long it rests: '10 MP', '4 s'. */
export function skillPrice(id) {
  const { cost = 0, pays = 'mp', cooldown = 0 } = SKILLS[id];
  const unit = { mp: 'MP', stamina: 'Stamina', hp: 'Health', gold: 'gold' }[pays] ?? pays;
  const price = pays === 'hp' && cost < 1 ? `${Math.round(cost * 100)}% Health` : `${cost} ${unit}`;
  return { cost: cost > 0 ? price : 'Free', cooldown: seconds(cooldown) };
}

const TRIGGER_WORDS = Object.freeze({ step: ' when stepped on', near: ' when something comes near' });

/** An item's effect: what Live has of its own as it is, and the main game's converted. */
function itemEffectWords(effect, toSelf) {
  if (['wound', 'hold', 'barrier', 'bait', 'ambush', 'rally'].includes(effect.kind)) return effectWords(effect);
  if (effect.kind === 'restore') {
    return `restores ${list([[effect.hp, 'Health'], [effect.mp, 'MP'], [effect.sp, 'Stamina']]
      .filter(([amount]) => amount).map(([amount, what]) => `${amount} ${what}`))}`;
  }
  if (effect.kind === 'escape') return 'gets you out of a live room';
  if (effect.kind === 'damage' && effect.amount) return `${effect.amount} ${effect.type} damage`;
  try {
    return effectWords(convertEffects([effect])[0], toSelf);
  } catch {
    return effect.kind;
  }
}

function placedWords({ effects = [], trigger, hits }) {
  const parts = effects.map((effect) => itemEffectWords(effect)).filter(Boolean);
  return `Lob it into the next room. ${capital(list(parts) || 'it waits')}${TRIGGER_WORDS[trigger?.on] ?? ''}.${hits === 'everyone' ? ' You included.' : ''}`;
}

export function itemDoes(id) {
  const item = hasId(ITEMS, id) ? ITEMS[id] : null;
  if (!item) return '';
  if (item.does) return item.does;
  if (item.teaches) return `Teaches ${SKILLS[item.teaches].name}. Watched at a locker.`;
  if (item.place) return placedWords(item.place);
  const forSelf = !['enemy', 'all_enemies'].includes(item.target);
  const parts = item.effects.map((effect) => itemEffectWords(effect, forSelf)).filter(Boolean);
  return parts.length ? `${capital(list(parts))}.` : item.text;
}

/** Which belt slot an item fits, if it fits one. */
export function beltSlotOf(id) {
  const item = hasId(ITEMS, id) ? ITEMS[id] : null;
  if (!item || item.place || item.teaches || item.effects.length === 0) return null;
  if (item.target === 'enemy' || item.target === 'all_enemies' || item.target === 'self') return 'gadget';
  const heals = item.effects.some(({ kind }) => ['restore', 'revive', 'cleanse'].includes(kind));
  return heals ? 'restorative' : 'gadget';
}

/** What a perk does without the joke, which is its text's last sentence. */
export function perkFact(id) {
  const { does, text } = PERKS[id];
  const sentences = text.match(/[^.]+\.(?=\s|$)/g) ?? [text];
  return does ?? (sentences.length > 1 ? sentences.slice(0, -1).join('') : text).trim().replace(/\.$/, '');
}

const WEAPON_WORDS = Object.freeze({
  fists: 'Fists: quick, up close', blade: 'Blade: quick arcs', heavy: 'Heavy: slow, wide, knocks back',
  spear: 'Spear: long reach', ranged: 'Ranged: fires a bolt',
});

/** What a piece of gear does, a line each, in the order that matters. */
export function gearLines(id) {
  const { attack, stats = {}, hp, mp, sp, perk, skill, skillLevels = {}, typeLevels = {} } = GEAR[id];
  const signed = (value) => (value > 0 ? `+${value}` : `−${-value}`);
  return [
    attack && `${WEAPON_WORDS[attack.kind] ?? 'Weapon'}, ${attack.type}`,
    ...STAT_NAMES.filter((name) => stats[name]).map((name) => `${signed(stats[name])} ${capital(name)}`),
    hp && `${signed(hp)} Health`, mp && `${signed(mp)} MP`, sp && `${signed(sp)} Stamina`,
    skill && `Grants ${SKILLS[skill].name}`,
    ...Object.entries(skillLevels).map(([of, levels]) => `${signed(levels)} to ${SKILLS[of].name}`),
    ...Object.entries(typeLevels).map(([type, levels]) => `${signed(levels)} to ${type} skills`),
    perk && perkFact(perk),
  ].filter(Boolean);
}

/** Damage a second of standing still and swinging is the rules' business; power times its stat ranks weapons well enough. */
const attackScore = ({ attack, stats, mods }) => attack.power * (5 + stats[attack.stat]) * (mods.potency.attack ?? 1);

/**
 * What changes when `gearId` goes in `slot`, or when null takes the slot's piece off:
 * [{ label, by }], with nothing for what stays as it is. Null if it cannot be worn there.
 */
export function gearChanges(sheet, slot, gearId) {
  const next = equip(sheet, slot, gearId);
  if (!next) return null;
  const before = derive(sheet);
  const after = derive(next);
  const swing = Math.round((attackScore(after) / attackScore(before) - 1) * 100);
  return [
    { label: 'Attack', by: swing, unit: '%' },
    ...STAT_NAMES.map((name) => ({ label: capital(name), by: after.stats[name] - before.stats[name] })),
    { label: 'Health', by: after.maxHp - before.maxHp },
    { label: 'MP', by: after.maxMp - before.maxMp },
    { label: 'Stamina', by: after.maxStamina - before.maxStamina },
  ].filter(({ by }) => by !== 0);
}
