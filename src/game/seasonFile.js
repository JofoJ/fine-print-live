// A contestant's file: what a run of The Season leaves for the next. It is plain data, given to `createSim` with the
// contestant and changed only here, so a recording that starts with the same file replays. Where it is kept
// between visits is the shell's business.

import { CLASSES } from './content/index.js';
import { ADDENDA, ADDENDUM_SLOTS } from './content/live/addenda.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { RETAINERS } from './content/live/retainers.js';
import { SEASON_CLASSES } from './content/live/seasonClasses.js';

/** What a run pays: 1 for so many subscribers, and more for a finish and a Rematch. The first run lost pays no less than `firstLoss`. */
export const ROYALTIES = Object.freeze({ subscribers: 100, finish: 10, rematch: 5, firstLoss: 10 });
const START_PRICE = 15;

/** All that Royalties buy, by id: { id, kind: 'retainer' | 'weapon' | 'skill', cls, price }. */
export const WARES = Object.freeze(Object.fromEntries([
  ...Object.values(RETAINERS).map(({ id, price }) => ({ id, kind: 'retainer', cls: null, price })),
  ...Object.keys(SEASON_CLASSES).flatMap((cls) => ['weapon', 'skill'].map((kind) => ({ id: `${kind}_${cls}`, kind, cls, price: START_PRICE }))),
].map((ware) => [ware.id, Object.freeze(ware)])));

/**
 * `finishes` is by class and `downs` by kind of monster. `streak` is the runs lost in a row, and `same` how many of the last ones to
 * the same kind. `last` is where the last run was lost, { stop, arena, by }, or null after a finish. `lost` has the Addenda
 * held then, by id, and `rerun` the one of them that the next run begins with on offer. `rematch` is the kind of monster still to be
 * settled with. `learned` has the skills Coaching has taught, by class, `owned` the wares bought, `retainer` the one brought along, and
 * `starts` each class's own way in, { weapon, skill }: whether it is the other weapon, and the first skill or null for the usual.
 * `careers` has { runs, furthest } by class. A file from before it was kept has none, though `runs` and `furthest` go on.
 */
export const newFile = () => ({
  runs: 0, finishes: {}, furthest: 0, downs: {}, streak: 0, same: 0, last: null,
  lost: [], rerun: null, rematch: null,
  royalties: 0, owned: [], retainer: null, learned: {}, starts: {}, careers: {},
});

const has = (record, key) => typeof key === 'string' && Object.hasOwn(record, key);
const isOneOf = (record) => (key) => has(record, key);
const isCount = (value) => Number.isSafeInteger(value) && value >= 0;
const count = (value) => (isCount(value) ? value : 0);
const listOf = (value, test) => (Array.isArray(value) ? [...new Set(value.filter(test))] : []);
const entriesOf = (value) => (value !== null && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : []);
const counts = (value, record) => Object.fromEntries(entriesOf(value).filter(([key, times]) => has(record, key) && isCount(times)));

/** What may be a class's first skill as a run begins: its usual one, and those it has been taught, but for any it may never be. The second is always the same. */
export function firstSkills({ learned }, cls) {
  const { skills: [usual, second], never } = SEASON_CLASSES[cls];
  return [...new Set([usual, ...(learned[cls] ?? [])])].filter((id) => id !== second && !never.includes(id));
}

const skillOf = (file, cls, id) => (firstSkills(file, cls).includes(id) ? id : null);

/** A file out of whatever was kept, which may be old or damaged: what makes no sense is left out. */
export function readFile(data) {
  const kept = Object.fromEntries(entriesOf(data));
  const file = { ...newFile(), lost: listOf(kept.lost, isOneOf(ADDENDA)), owned: listOf(kept.owned, isOneOf(WARES)) };
  for (const key of ['runs', 'furthest', 'streak', 'same', 'royalties']) file[key] = count(kept[key]);
  file.finishes = counts(kept.finishes, SEASON_CLASSES);
  file.downs = counts(kept.downs, LIVE_MONSTERS);
  if (kept.last && isCount(kept.last.stop) && typeof kept.last.arena === 'string') {
    file.last = { stop: kept.last.stop, arena: kept.last.arena, by: has(LIVE_MONSTERS, kept.last.by) ? kept.last.by : null };
  }
  file.rerun = file.lost.includes(kept.rerun) ? kept.rerun : file.lost[0] ?? null;
  if (has(LIVE_MONSTERS, kept.rematch)) file.rematch = kept.rematch;
  if (has(RETAINERS, kept.retainer) && file.owned.includes(kept.retainer)) file.retainer = kept.retainer;
  for (const [cls, skills] of entriesOf(kept.learned)) {
    if (has(SEASON_CLASSES, cls)) file.learned[cls] = listOf(skills, (id) => CLASSES[cls].skills.includes(id));
  }
  for (const [cls, start] of entriesOf(kept.starts)) {
    if (has(SEASON_CLASSES, cls)) file.starts[cls] = { weapon: start?.weapon === true, skill: skillOf(file, cls, start?.skill) };
  }
  for (const [cls, career] of entriesOf(kept.careers)) {
    if (has(SEASON_CLASSES, cls)) file.careers[cls] = { runs: count(career?.runs), furthest: count(career?.furthest) };
  }
  return file;
}

/** What has come of a class so far: { runs, finishes, furthest }. */
export const careerOf = ({ careers, finishes }, cls) => ({ runs: 0, furthest: 0, ...careers[cls], finishes: finishes[cls] ?? 0 });

/** What a class goes in with by this file, { weapon, skills, less }, `less` being the items it goes without: its usual, but for what has been bought and chosen. */
export function startOf({ owned, starts }, cls) {
  const { weapon, other, less, skills: [first, second] } = SEASON_CLASSES[cls];
  const chosen = starts[cls];
  const swapped = Boolean(chosen?.weapon) && owned.includes(`weapon_${cls}`);
  return {
    weapon: swapped ? other : weapon,
    less: swapped ? less : {},
    skills: [(owned.includes(`skill_${cls}`) && chosen?.skill) || first, second],
  };
}

const withStart = (file, cls, change) => ({ ...file, starts: { ...file.starts, [cls]: { weapon: false, skill: null, ...file.starts[cls], ...change } } });

/** Why a ware cannot be bought: 'owned', 'untaught' for a skill where there is none to choose from, 'short', or null. */
export function whyNotBuy(file, id) {
  const { kind, cls, price } = WARES[id];
  if (file.owned.includes(id)) return 'owned';
  if (kind === 'skill' && firstSkills(file, cls).length < 2) return 'untaught';
  return file.royalties < price ? 'short' : null;
}

/** The file with a ware bought and in use, or null if it cannot be. */
export function buy(file, id) {
  if (!has(WARES, id) || whyNotBuy(file, id)) return null;
  const { kind, cls, price } = WARES[id];
  const bought = { ...file, royalties: file.royalties - price, owned: [...file.owned, id] };
  if (kind === 'retainer') return { ...bought, retainer: id };
  return kind === 'weapon' ? withStart(bought, cls, { weapon: true }) : bought;
}

/** The file with a Retainer it owns brought along, or with `null` none. */
export const bring = (file, id) => (id === null || (has(RETAINERS, id) && file.owned.includes(id)) ? { ...file, retainer: id } : file);

/** The file with a class's own way in changed: `weapon` or `skill`. Neither is any use before it is bought. */
export function setStart(file, cls, { weapon, skill }) {
  return withStart(file, cls, { ...(weapon !== undefined && { weapon }), ...(skill !== undefined && { skill: skillOf(file, cls, skill) }) });
}

/** The file with another of the Addenda just lost on offer again. */
export const pickRerun = (file, id) => (file.lost.includes(id) ? { ...file, rerun: id } : file);

const total = (counted) => Object.values(counted).reduce((sum, times) => sum + times, 0);
export const finishesOf = ({ finishes }) => total(finishes);

/** The Addenda of a sheet that may be had again, the rarest first. A Joint Venture takes two, so it is not one. */
const heldBy = ({ addenda = {} }) => Object.keys(ADDENDUM_SLOTS).filter((slot) => addenda[slot])
  .sort((a, b) => addenda[b].rarity - addenda[a].rarity).map((slot) => addenda[slot].id);

/**
 * The file after a run, and what it earned: { file, earned: { royalties, best } }, with `best` whether it went further than any before.
 * `stop` counts from 1 and `arena` is the room it ended in. `by` is the kind of monster that ended it, or null, and `mayMeet` whether
 * that one stands behind doors. `settled` is the kind a Rematch was won against, or null.
 */
export function settle(file, { won, stop, arena, by = null, mayMeet = false, sheet, settled = null }) {
  const { cls, subscribers, skills } = sheet;
  const firstLoss = !won && file.runs === finishesOf(file);
  const pay = Math.ceil(subscribers / ROYALTIES.subscribers) + (won ? ROYALTIES.finish : 0) + (settled ? ROYALTIES.rematch : 0);
  const royalties = firstLoss ? Math.max(ROYALTIES.firstLoss, pay) : pay;
  const lost = won ? [] : heldBy(sheet);
  const open = settled && settled === file.rematch ? null : file.rematch;
  const next = {
    ...file,
    runs: file.runs + 1,
    furthest: Math.max(file.furthest, stop),
    streak: won ? 0 : file.streak + 1,
    same: won || !by ? 0 : by === file.last?.by ? file.same + 1 : 1,
    last: won ? null : { stop, arena, by },
    lost,
    rerun: lost[0] ?? null,
    rematch: !won && by && mayMeet ? by : open,
    royalties: file.royalties + royalties,
    careers: { ...file.careers, [cls]: { runs: (file.careers[cls]?.runs ?? 0) + 1, furthest: Math.max(file.careers[cls]?.furthest ?? 0, stop) } },
    learned: { ...file.learned, [cls]: Object.keys(skills).filter((id) => CLASSES[cls].skills.includes(id) && !SEASON_CLASSES[cls].skills.includes(id))
      .reduce((known, id) => (known.includes(id) ? known : [...known, id]), file.learned[cls] ?? []) },
  };
  if (won) next.finishes = { ...file.finishes, [cls]: (file.finishes[cls] ?? 0) + 1 };
  else if (by) next.downs = { ...file.downs, [by]: (file.downs[by] ?? 0) + 1 };
  return { file: next, earned: { royalties, best: file.runs > 0 && stop > file.furthest } };
}
