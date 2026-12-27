// The Career Fair: the five classes a contestant is offered, worked out from how it has
// built and played, and the signing itself. Ported from the main game's careerOffer.ts,
// for the contestant's own race alone. Nothing here is random and nothing is saved, so
// the same sheet is always offered the same five.

import { applySheet } from './contestants.js';
import { CLASSES, DEPTS, hasId, liveRecord } from './content/index.js';
import { HABITS, countHabits } from './habits.js';
import { pairLine, pairWorth } from './pairs.js';
import { SECOND_FLOOR, learnEarned, teachSecond } from './sheet.js';
import { STAT_NAMES, createStats } from './stats.js';

/** What each part of a class's fit is worth. */
const FIT_STATS = 0.5;
const FIT_ROLE = 0.3;
const FIT_HABITS = 0.2;
/** Every class's signing bonus adds up to this. */
const BONUS_POINTS = 3;
const BEST_CLASSES = 3;
/** How many contracts lie on the table at once. */
export const TABLE_PAGE = 5;
const MAX_REASONS = 2;

const DEPT_IDS = Object.freeze(Object.keys(DEPTS));
const sum = (values) => values.reduce((a, b) => a + b, 0);

/** The live classes, the first of each department and then the second of each. It breaks ties. */
const SHORTLIST = (() => {
  const byDept = DEPT_IDS.map((dept) => Object.values(CLASSES).filter((cls) => cls.dept === dept));
  const most = Math.max(...byDept.map(({ length }) => length));
  return Array.from({ length: most }, (_, i) => byDept.map((classes) => classes[i])).flat()
    .filter((cls) => cls?.live).map(({ id }) => id);
})();
const isLocked = (id) => Boolean(CLASSES[id].races);
/** Whether a class is one that a race may have: some are for certain races alone. */
export const isOpenTo = (race, id) => !isLocked(id) || CLASSES[id].races.includes(race);

/** The points placed on each stat and each one's share, each department's share of the skills used, and the habits. */
export function buildProfile(sheet) {
  const start = createStats();
  const placed = Object.fromEntries(STAT_NAMES.map((name) => [name, Math.max(0, sheet.stats[name] - start[name])]));
  const points = sum(Object.values(placed));
  const { marks, habits } = countHabits(sheet);
  const allMarks = sum(Object.values(marks));
  return {
    placed,
    share: Object.fromEntries(STAT_NAMES.map((name) => [name, points === 0 ? 0 : placed[name] / points])),
    role: Object.fromEntries(DEPT_IDS.map((dept) => [dept, allMarks === 0 ? 0 : marks[dept] / allMarks])),
    habit: Object.fromEntries(Object.entries(habits).map(([id, count]) => (
      [id, { count, meter: Math.min(1, count / HABITS[id].fullAt) }]))),
  };
}

/** How well a class suits a profile. `stats` is that part alone, unweighted. */
export function classFit(profile, id) {
  const { stats: bonus, dept, likes } = CLASSES[id];
  const stats = sum(STAT_NAMES.map((name) => (bonus[name] ?? 0) * profile.share[name])) / BONUS_POINTS;
  const habits = sum(likes.map((habit) => profile.habit[habit].meter)) / likes.length;
  return { stats, fit: FIT_STATS * stats + FIT_ROLE * profile.role[dept] + FIT_HABITS * habits };
}

/** The one or two things that count most for a class. A sideways one is offered for its stats alone. */
function reasonsFor(profile, id, slot) {
  const { stats, dept, likes } = CLASSES[id];
  const terms = STAT_NAMES.map((stat) => ({
    size: (FIT_STATS / BONUS_POINTS) * (stats[stat] ?? 0) * profile.share[stat],
    reason: { kind: 'stat', stat, points: profile.placed[stat] },
  }));
  if (slot !== 'sideways') {
    terms.push({ size: FIT_ROLE * profile.role[dept], reason: { kind: 'role', dept } });
    for (const habit of likes) {
      const { count, meter } = profile.habit[habit];
      terms.push({ size: (FIT_HABITS * meter) / likes.length, reason: { kind: 'habit', habit, count } });
    }
  }
  const found = terms.filter(({ size }) => size > 0).sort((a, b) => b.size - a.size).slice(0, MAX_REASONS);
  return found.length > 0 ? found.map(({ reason }) => reason) : [{ kind: 'none' }];
}

/** The ids by score, highest first; equal ones keep their order. */
const ranked = (ids, score) => [...ids].sort((a, b) => score(b) - score(a));

/**
 * The five classes a sheet is offered, as [{ cls, slot, reasons }]: the three that fit it
 * best, one `sideways` from another department than the first, and the one that only its
 * race may take, or a fourth that fits.
 */
export function classOffer(sheet) {
  const profile = buildProfile(sheet);
  const byFit = ranked(SHORTLIST, (id) => classFit(profile, id).fit);
  const open = byFit.filter((id) => !isLocked(id));
  const best = open.slice(0, BEST_CLASSES);
  const others = open.slice(BEST_CLASSES);
  const elsewhere = others.filter((id) => CLASSES[id].dept !== CLASSES[best[0]].dept);
  const [sideways] = ranked(elsewhere, (id) => classFit(profile, id).stats);
  const locked = byFit.find((id) => isLocked(id) && isOpenTo(sheet.race, id));
  const slots = [
    ...best.map((id) => [id, 'fit']),
    [sideways, 'sideways'],
    locked ? [locked, 'race'] : [others.find((id) => id !== sideways), 'fit'],
  ];
  return slots.map(([cls, slot]) => ({ cls, slot, reasons: reasonsFor(profile, cls, slot) }));
}

const STAT_LABELS = Object.freeze({ brawn: 'Brawn', reflex: 'Reflex', grit: 'Grit', smarts: 'Smarts', charm: 'Charm' });

/** A reason in plain words. */
export function reasonLine({ kind, stat, points, dept, habit, count }) {
  if (kind === 'stat') return `You put ${points} ${points === 1 ? 'point' : 'points'} into ${STAT_LABELS[stat]}.`;
  if (kind === 'role') return `You already play like ${DEPTS[dept].name}.`;
  if (kind === 'habit') return `On file: ${count} ${count === 1 ? HABITS[habit].one : HABITS[habit].name}.`;
  return 'Nothing on file. We are prepared to take a chance.';
}

/** Whether a contestant is where one signs: in the room the Career Fair is in, or anywhere in a sandbox. */
export function atCareerFair({ game, rooms }, { body }) {
  if (game.sandbox) return true;
  const room = body.alive ? rooms.roomAt(body) : null;
  return Boolean(room) && rooms.interactables.stations.some(({ station, roomId }) => station === 'careers' && roomId === room.id);
}

/**
 * The sheet signed for a class, its first two skills on the keys, with the slots they are
 * in and all that was `learned`. An empty slot goes first, then the last ones give way.
 * What gives way goes to the other bar if there is room, and stays known if there is none. Whatever else signing teaches takes what is left.
 */
function signedSheet(sheet, cls) {
  const signed = CLASSES[cls].skills.slice(0, 2);
  const loadout = [...sheet.loadout];
  const spare = sheet.spare.map((id) => (signed.includes(id) ? null : id));
  for (const skillId of signed) {
    if (loadout.includes(skillId)) continue;
    const empty = loadout.indexOf(null);
    const slot = empty >= 0 ? empty : loadout.findLastIndex((id) => !signed.includes(id));
    const room = spare.indexOf(null);
    if (loadout[slot] && room >= 0 && !spare.includes(loadout[slot])) spare[room] = loadout[slot];
    loadout[slot] = skillId;
  }
  const slots = signed.map((skillId) => loadout.indexOf(skillId)).sort((a, b) => a - b);
  slots.forEach((slot, i) => { loadout[slot] = signed[i]; });
  const skills = { ...Object.fromEntries(signed.map((id) => [id, 0])), ...sheet.skills };
  const taught = learnEarned({ ...sheet, cls, skills, loadout, spare });
  return { sheet: taught.sheet, learned: [...signed, ...taught.learned], slots };
}

/** The floor the desk goes by. A rehearsal signs as if it were on a floor it is not on: `signsAs`, see createSim. */
export const deskFloor = (game) => game.signsAs ?? game.floorNumber;

/** Whether a sheet may sign for a second class on this floor. */
export const maySignSecond = (sheet, floor) => sheet.cls !== null && sheet.second === null && floor >= SECOND_FLOOR;

/** The floors on which the desk calls whoever has one class for a second. On the rest it waits to be asked. */
const SECOND_CALLS = Object.freeze([SECOND_FLOOR, SECOND_FLOOR + 3, SECOND_FLOOR + 6]);

/** What the desk has for a sheet: 'first', 'second' or null. `fair` is whether the floor has a desk, for whoever has signed for nothing. */
export function contractDue(sheet, floor, { fair = true } = {}) {
  if (sheet.cls === null) return fair ? 'first' : null;
  return maySignSecond(sheet, floor) ? 'second' : null;
}

/** Whether the desk calls somebody over on arriving: for a first class on every floor with a desk, for a second on three of them. */
export function deskCalls(sheet, floor, { fair }) {
  const due = contractDue(sheet, floor, { fair });
  return due === 'first' || (due === 'second' && SECOND_CALLS.includes(floor));
}

/** Every class a sheet may take as its second: all that are open to its race, but the first. */
export const secondOffer = ({ race, cls }) => SHORTLIST.filter((id) => id !== cls && isOpenTo(race, id));

/** How much more of a say two classes' records have in the order than how one has built and played. */
const PAIR_SAYS = 0.1;

/**
 * The second table: every class a sheet may take as its second, as [{ cls, slot, line }], the best
 * for it first. On the first page is the best of each department (`slot` 'dept'), and after it come
 * the rest. `line` is what the two would do for each other, a different one for each of a page.
 */
export function secondTable(sheet) {
  const profile = buildProfile(sheet);
  const worth = new Map(secondOffer(sheet).map((id) => [id, PAIR_SAYS * pairWorth(sheet.cls, id) + classFit(profile, id).fit]));
  const byWorth = ranked([...worth.keys()], (id) => worth.get(id));
  const best = byWorth.filter((id, i) => byWorth.findIndex((other) => CLASSES[other].dept === CLASSES[id].dept) === i);
  const order = [...best, ...byWorth.filter((id) => !best.includes(id))];
  const said = [];
  return order.map((cls, i) => {
    if (i % TABLE_PAGE === 0) said.length = 0;
    const line = pairLine(sheet.cls, cls, said);
    said.push(line);
    return { cls, slot: best.includes(cls) ? 'dept' : 'pair', line };
  });
}

/**
 * The sheet signed for a second class, with all it has taught by this floor. Its first two go on
 * the last keys of the second bar; what they push out goes to an empty key, or stays known. A
 * later one takes an empty key if there is one.
 */
function signedSecond(sheet, cls, floor) {
  const { sheet: taught, learned } = teachSecond({ ...sheet, second: cls, loadout: [], spare: [] }, floor);
  const [atHand, other] = sheet.bar === 0 ? ['loadout', 'spare'] : ['spare', 'loadout'];
  const signed = CLASSES[cls].skills.slice(0, 2);
  const without = (slots) => slots.map((id) => (signed.includes(id) ? null : id)); // Gear may have taught one.
  const bars = { [atHand]: without(sheet[atHand]), [other]: without(sheet[other]) };
  const place = (id) => {
    if (Object.values(bars).some((slots) => slots.includes(id))) return;
    const open = Object.values(bars).find((slots) => slots.includes(null));
    if (open) open[open.indexOf(null)] = id;
  };
  const slots = signed.map((_, i) => bars[other].length - signed.length + i);
  const pushed = slots.map((slot) => bars[other][slot]).filter(Boolean);
  slots.forEach((slot, i) => { bars[other][slot] = signed[i]; });
  [...pushed, ...learned].forEach(place);
  const general = learnEarned({ ...taught, ...bars }); // Its bonus may teach by a stat.
  return { sheet: general.sheet, learned: [...learned, ...general.learned], slots };
}

function signSecond(ctx, contestant, cls) {
  const { sheet } = contestant;
  if (!liveRecord(CLASSES, cls)) return 'class';
  if (!secondOffer(sheet).includes(cls)) return 'not_offered';
  const { sheet: signed, learned, slots } = signedSecond(sheet, cls, deskFloor(ctx.game));
  applySheet(ctx, contestant, signed, { learned });
  ctx.events.emit('classSigned', { id: contestant.id, cls, slots, second: true });
  return null;
}

/** On a new floor: what its second class teaches there. */
export function teachDue(ctx, contestant) {
  const { sheet, learned } = teachSecond(contestant.sheet, deskFloor(ctx.game));
  if (learned.length > 0) applySheet(ctx, contestant, sheet, { learned });
}

export const CAREER_COMMANDS = {
  /**
   * Sign for a class, once and for good: its bonus, its perk and its first skills, on the keys, come
   * at once. The same command signs for a second one, from Floor 12 on.
   */
  signClass: (ctx, contestant, { cls }) => {
    const { sheet } = contestant;
    if (!atCareerFair(ctx, contestant)) return 'away';
    if (maySignSecond(sheet, deskFloor(ctx.game))) return signSecond(ctx, contestant, cls);
    if (sheet.cls !== null) return 'signed';
    if (!hasId(CLASSES, cls) || !liveRecord(CLASSES, cls)) return 'class';
    if (!ctx.game.sandbox && !classOffer(sheet).some((offer) => offer.cls === cls)) return 'not_offered';
    const { sheet: signed, learned, slots } = signedSheet(sheet, cls);
    applySheet(ctx, contestant, signed, { learned });
    ctx.events.emit('classSigned', { id: contestant.id, cls, slots });
    return null;
  },
};
