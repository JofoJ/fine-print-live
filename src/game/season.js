// The Season: a run of eight fights, one room after another, for one contestant with a class.
// What a run holds is drawn from the run's seed as it begins and is plain data on the game,
// so a recording of it replays. See docs/superpowers/specs/2026-12-25-the-season-design.md.

import { RNG, deriveSeed } from '../core/rng.js';
import { ARENAS, isDark } from '../world/floors/chambers.js';
import { CLASSES } from './content/index.js';
import { SKILL_SLOTS } from '../core/intent.js';
import { ADDENDUM_SPONSORS } from './content/live/addenda.js';
import { CLAUSES, CLAUSE_IDS } from './content/live/clauses.js';
import { worthOf } from './roomPay.js';
import { allocateStats } from './sheet.js';

/** Who is inside, apart from which room it is. The first four rooms draw from the first list, and the rest from the other. */
const ENCOUNTERS = Object.freeze({
  early: [
    ['intern', 'intern', 'intern'],
    ['intern', 'intern', 'poster'],
    ['reply_all', 'reply_all', 'poster'],
    ['chair', 'chair', 'intern'],
  ],
  late: [
    ['shredder', 'chair'],
    ['toner_wraith', 'intern', 'intern'],
    ['executive_assistant', 'executive_assistant', 'poster'],
    ['shredder', 'toner_wraith'],
  ],
});
/** Who the fine print brings: anybody ordinary, or one that a rated door has behind it. */
const GUESTS = Object.freeze(['intern', 'intern', 'reply_all', 'chair']);
const RATED = Object.freeze(['suggestion_box', 'fun_coordinator']);
export const SEASON_FIGHTS = 8;
const EARLY_FIGHTS = 4;

/** What a door's contract pays once its room is clear. `FIRST_AID` is the share of maximum Health it gives back. */
export const FIRST_AID = 0.3;
/** What fine print adds to it: a rarity to an Addendum or an Upgrade, half the gold again, or more First Aid. */
export const PREMIUM = Object.freeze({ rarity: 1, gold: 1.5, firstAid: 0.2 });
export const firstAidOf = ({ clause }) => FIRST_AID + (clause ? PREMIUM.firstAid : 0);
export const liftOf = ({ clause }) => (clause ? PREMIUM.rarity : 0);
/** Gold for each XP that those inside are worth, so that a harder fight pays better, to the nearest 5. */
const GOLD_PER_XP = 0.75;
const goldFor = (monsters) => ({
  kind: 'gold', amount: 5 * Math.round((GOLD_PER_XP * monsters.reduce((sum, kind) => sum + worthOf(kind).xp, 0)) / 5),
});

/** The classes a season can be played as, and what each carries in. */
export const SEASON_CLASSES = Object.freeze({
  bouncer: Object.freeze({ weapon: 'starter_club' }),
  pyrotechnician: Object.freeze({ weapon: 'mostly_fire_wand' }),
  stunt_double: Object.freeze({ weapon: 'brass_knuckles' }),
});
/** What everybody carries in. Nothing refills Health for free, so what is here counts. */
const PACK = Object.freeze({ items: { healing_potion: 2, throwing_knife: 3 }, belt: { restorative: 'healing_potion', gadget: 'throwing_knife' } });

/** Seconds from opening the way out to standing in the next room. */
export const LEAVE_SECONDS = 0.35;

const encountersOf = (fight) => (fight < EARLY_FIGHTS ? ENCOUNTERS.early : ENCOUNTERS.late);

/**
 * What `count` doors offer: always one sponsor's Addenda, First Aid if the fight is one of its,
 * and for the rest another sponsor's, gold or an Upgrade. No two are alike. `last` is for
 * the doors to the last room, after which nothing but gold is of any use.
 */
function drawRewards(rng, { insides, aided, upgrades, last }) {
  if (last) return insides.map(goldFor);
  const sponsors = rng.shuffle([...ADDENDUM_SPONSORS]);
  const others = rng.shuffle(['addendum', 'addendum', 'gold', ...(upgrades ? ['upgrade'] : [])]);
  const kinds = ['addendum', ...(aided ? ['first_aid'] : [])];
  for (const kind of others) if (kind === 'addendum' ? kinds.filter((each) => each === kind).length < 2 : true) kinds.push(kind);
  return rng.shuffle(kinds.slice(0, insides.length)).map((kind, i) => {
    if (kind === 'gold') return goldFor(insides[i]);
    return kind === 'addendum' ? { kind, sponsor: sponsors.pop() } : { kind };
  });
}

/** A contract with a clause in it: who else is inside for it, who comes later, and what it adds to the reward. */
function withClause(rng, { inside, monsters, reward }, clause) {
  const { guests = 0, rated = false, later = 0 } = CLAUSES[clause].room;
  const some = (count) => Array.from({ length: count }, () => rng.pick(GUESTS));
  return {
    inside,
    clause,
    monsters: [...monsters, ...some(guests), ...(rated ? [rng.pick(RATED)] : [])],
    later: some(later),
    reward: reward.kind === 'gold' ? { ...reward, amount: 5 * Math.round((reward.amount * PREMIUM.gold) / 5) } : reward,
  };
}

/** Fine print for every door of a set but one, which is clean. No clause twice, nor the one just lived through. */
function addFinePrint(runSeed, contracts, { run, fight, arenas, contract: signed }) {
  const rng = new RNG(deriveSeed(runSeed, 'clauses', run, fight));
  const clean = rng.int(0, contracts.length - 1);
  const pool = rng.shuffle(CLAUSE_IDS.filter((id) => id !== signed.clause && !(CLAUSES[id].room.dark && isDark(arenas[fight + 1]))));
  return contracts.map((contract, i) => {
    if (i === clean) return contract;
    const at = pool.findIndex((id) => !CLAUSES[id].clashes.includes(contract.reward.kind));
    return withClause(rng, contract, ...pool.splice(at, 1));
  });
}

/**
 * The contracts on the doors out of a season's room, as { monsters, reward, clause, later }: two or three, no
 * two with the same monsters, and never those of the room just fought. None after the last.
 */
function drawContracts(runSeed, season) {
  const { run, fight, contract, aid } = season;
  const next = fight + 1;
  if (next >= SEASON_FIGHTS) return [];
  const rng = new RNG(deriveSeed(runSeed, 'contracts', run, fight));
  const met = contract.inside;
  const insides = rng.shuffle(encountersOf(next).filter((monsters) => monsters.join() !== met)).slice(0, rng.int(2, 3));
  const rewards = drawRewards(rng, { insides, aided: aid.includes(next), upgrades: fight > 0, last: next === SEASON_FIGHTS - 1 });
  const contracts = insides.map((monsters, i) => ({ inside: monsters.join(), monsters: [...monsters], reward: rewards[i], clause: null, later: [] }));
  return addFinePrint(runSeed, contracts, season);
}

/**
 * The `run`th run of a seed: { run, sponsor, fight, arenas, aid, contract, contracts, leaving }. `sponsor`
 * is who was picked to pay for the first room, or null for one drawn. `fight` counts from 0. `arenas` has the room of each fight, and `aid` the fights that one door offers First Aid
 * for. `contract` is what was signed for the room being fought, `contracts` what is on its doors
 * out, and `leaving` is null but in a doorway, when it is { seconds, contract }.
 */
export function drawSeason(runSeed, run, { sponsor = null } = {}) {
  if (sponsor !== null && !ADDENDUM_SPONSORS.includes(sponsor)) throw new TypeError(`No such sponsor for a season: ${sponsor}`);
  const rng = new RNG(deriveSeed(runSeed, 'season', run));
  const arenas = rng.shuffle(ARENAS.map(({ id }) => id)).slice(0, SEASON_FIGHTS);
  const monsters = [...rng.pick(ENCOUNTERS.early)];
  // One of every two sets of doors, and not the last: there is no fight after it to be mended for.
  const aid = [1, 3, 5].map((first) => first + rng.int(0, 1));
  const reward = { kind: 'addendum', sponsor: sponsor ?? rng.pick(ADDENDUM_SPONSORS) };
  const season = { run, sponsor, fight: 0, arenas, aid, contract: { inside: monsters.join(), monsters, reward, clause: null, later: [] }, leaving: null };
  return { ...season, contracts: drawContracts(runSeed, season) };
}

/** The season one room on, by the door that is being left through. */
export function nextRoom(runSeed, season) {
  const next = { ...season, fight: season.fight + 1, contract: season.contracts[season.leaving.contract], leaving: null };
  return { ...next, contracts: drawContracts(runSeed, next) };
}

/** A contestant for the season, as `createSim` takes one. */
export function seasonContestant({ name, race, look, cls }) {
  if (!Object.hasOwn(SEASON_CLASSES, cls)) throw new TypeError(`No season for a ${String(cls)}`);
  return { name, race, look, cls, gear: [SEASON_CLASSES[cls].weapon], sheet: structuredClone(PACK) };
}

/**
 * The sheet a season is begun with: the class's first two skills and no others. A level
 * teaches nothing here, which `coached` says; skills come from Coaching. `addenda` has { id, rarity } by slot.
 */
export function seasonSheet(sheet) {
  const known = CLASSES[sheet.cls].skills.slice(0, 2);
  const loadout = Array.from({ length: SKILL_SLOTS }, (_, slot) => known[slot] ?? null);
  return { ...sheet, addenda: {}, coached: true, skills: Object.fromEntries(known.map((id) => [id, 0])), loadout };
}

/** The sheet with its points on the stat its class goes by: there is no stat screen in a season. */
export function spendPoints(sheet) {
  if (!sheet.unspent) return sheet;
  const [main] = Object.entries(CLASSES[sheet.cls].stats).reduce((best, entry) => (entry[1] > best[1] ? entry : best));
  return allocateStats(sheet, { [main]: sheet.unspent }).sheet;
}
