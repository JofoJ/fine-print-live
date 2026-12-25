// The Season: a run of single rooms, one after another, for one contestant with a class.
// What a run holds is drawn from the run's seed as it begins and is plain data on the game,
// so a recording of it replays. See docs/superpowers/specs/2026-12-25-the-season-design.md.

import { RNG, deriveSeed } from '../core/rng.js';
import { arenasFor, housedIn, isDark, waysOutOf } from '../world/floors/chambers.js';
import { CLASSES } from './content/index.js';
import { SKILL_SLOTS } from '../core/intent.js';
import { ADDENDUM_SPONSORS } from './content/live/addenda.js';
import { CLAUSES, CLAUSE_IDS } from './content/live/clauses.js';
import { worthOf } from './roomPay.js';
import { allocateStats } from './sheet.js';
import { newTerm } from './term.js';

/** Who is inside, apart from which room it is. The rooms before the safe one draw from the first list, and the rest from the other. */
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

/** What stands at each stop of a run, in order: eight fights, a mini-boss, a safe room and a boss. */
export const STOPS = Object.freeze(['fight', 'fight', 'fight', 'fight', 'keeper', 'safe', 'fight', 'fight', 'fight', 'fight', 'boss']);
export const SEASON_STOPS = STOPS.length;
export const SAFE_STOP = STOPS.indexOf('safe');
/** One of each pair of these stops has First Aid on one of its doors. */
const AIDED = Object.freeze([[2, 3], [6, 7], [8, 9]]);
/** How many skills Coaching teaches in a run: as many as there are slots left empty. */
const LESSONS = 2;

/** What a door's contract pays once its room is clear. `FIRST_AID` is the share of maximum Health it gives back. */
export const FIRST_AID = 0.3;
/** What the cot of the safe room gives back, once each. */
export const REST = 0.3;
/** What a better contract adds to it: a rarity, half the gold again, or more First Aid. */
export const PREMIUM = Object.freeze({ rarity: 1, gold: 1.5, firstAid: 0.2 });
const PARCEL = Object.freeze({ plain: 'priority', premium: 'express' });
/** Fine print raises what a door pays, and so does the mini-boss. */
export const firstAidOf = ({ premium }) => FIRST_AID + (premium ? PREMIUM.firstAid : 0);
export const liftOf = ({ premium }) => (premium ? PREMIUM.rarity : 0);
export const parcelOf = ({ premium }) => (premium ? PARCEL.premium : PARCEL.plain);
/** Gold for each XP that those inside are worth, so that a harder fight pays better, to the nearest 5. */
const GOLD_PER_XP = 0.75;
const goldFor = (monsters) => ({
  kind: 'gold', amount: 5 * Math.round((GOLD_PER_XP * monsters.reduce((sum, kind) => sum + worthOf(kind).xp, 0)) / 5),
});

/**
 * The classes a season can be played as, and what each goes in with. A pair of skills has to stand on its own for
 * a whole run: one that is paid for in Health comes with one that gives some back.
 */
export const SEASON_CLASSES = Object.freeze({
  bouncer: Object.freeze({ weapon: 'starter_club', skills: ['halt_mortal', 'ward_of_warding'] }),
  pyrotechnician: Object.freeze({ weapon: 'mostly_fire_wand', skills: ['cinder_bolt', 'scatterflame'] }),
  stunt_double: Object.freeze({ weapon: 'brass_knuckles', skills: ['blood_price', 'scar_tissue'] }),
});
/** What everybody carries in. Nothing refills Health for free, so what is here counts. */
const PACK = Object.freeze({ items: { healing_potion: 2, throwing_knife: 3 }, belt: { restorative: 'healing_potion', gadget: 'throwing_knife' } });

/** Seconds from opening the way out to standing in the next room. */
export const LEAVE_SECONDS = 0.35;

const encountersOf = (stop) => (stop < SAFE_STOP ? ENCOUNTERS.early : ENCOUNTERS.late);

/** A contract as a door has it. `inside` is who is in there before any fine print. */
const contractFor = (monsters, reward, more = {}) => ({
  inside: monsters.join(), monsters: [...monsters], reward, premium: false, clause: null, later: [], ...more,
});

/**
 * What the doors to a fight offer: always one sponsor's Addenda, First Aid if the stop is one of its, and for
 * the rest another sponsor's or what is of use. No two are alike. Gold and Parcels are for the safe room, so
 * they are not offered after it.
 */
function drawRewards(rng, { insides, aided, stop, lessons }) {
  const sponsors = rng.shuffle([...ADDENDUM_SPONSORS]);
  const others = rng.shuffle([
    'addendum', 'addendum',
    ...(stop < SAFE_STOP ? ['gold', 'parcel'] : []),
    ...(lessons < LESSONS ? ['coaching', 'coaching'] : []),
    ...(stop > 1 ? ['upgrade'] : []),
  ]);
  const kinds = ['addendum', ...(aided ? ['first_aid'] : [])];
  for (const kind of others) if (kinds.filter((each) => each === kind).length < (kind === 'addendum' ? 2 : 1)) kinds.push(kind);
  return rng.shuffle(kinds.slice(0, insides.length)).map((kind, i) => {
    if (kind === 'gold') return goldFor(insides[i]);
    return kind === 'addendum' ? { kind, sponsor: sponsors.pop() } : { kind };
  });
}

/** A contract with a clause in it: who else is inside for it, who comes later, and what it adds to the reward. */
function withClause(rng, contract, clause) {
  const { guests = 0, rated = false, later = 0 } = CLAUSES[clause].room;
  const { monsters, reward } = contract;
  const some = (count) => Array.from({ length: count }, () => rng.pick(GUESTS));
  return {
    ...contract,
    clause,
    premium: true,
    monsters: [...monsters, ...some(guests), ...(rated ? [rng.pick(RATED)] : [])],
    later: some(later),
    reward: reward.kind === 'gold' ? { ...reward, amount: 5 * Math.round((reward.amount * PREMIUM.gold) / 5) } : reward,
  };
}

/** Fine print for every door of a set but one, which is clean. No clause twice, nor the one just lived through. */
function addFinePrint(runSeed, contracts, { run, stop, stops, contract: signed }) {
  const rng = new RNG(deriveSeed(runSeed, 'clauses', run, stop));
  const clean = rng.int(0, contracts.length - 1);
  const pool = rng.shuffle(CLAUSE_IDS.filter((id) => id !== signed.clause && !(CLAUSES[id].room.dark && isDark(stops[stop + 1]))));
  return contracts.map((contract, i) => {
    if (i === clean) return contract;
    const at = pool.findIndex((id) => !CLAUSES[id].clashes.includes(contract.reward.kind));
    return withClause(rng, contract, ...pool.splice(at, 1));
  });
}

/**
 * The contracts on the doors out of a season's room, as { inside, monsters, reward, premium, clause, later }.
 * To a fight there are two or three, no two with the same monsters, and never those of the room just fought. To the
 * mini-boss there are as many, for what beating it pays, a rarity up. One door leads to the safe room, one to the
 * boss, and none on from there.
 */
function drawContracts(runSeed, season) {
  const { run, stop, stops, contract, aid, lessons } = season;
  const next = stop + 1;
  if (next >= SEASON_STOPS) return [];
  if (STOPS[next] === 'safe') return [contractFor([], { kind: 'rest' })];
  if (STOPS[next] === 'boss') return [contractFor(housedIn(stops[next]), { kind: 'release' })];
  const rng = new RNG(deriveSeed(runSeed, 'contracts', run, stop));
  const doors = rng.int(2, waysOutOf(stops[stop]));
  if (STOPS[next] === 'keeper') {
    const sponsors = rng.shuffle([...ADDENDUM_SPONSORS]);
    const pays = [{ kind: 'addendum', sponsor: sponsors[0] }, { kind: 'addendum', sponsor: sponsors[1] }, { kind: 'upgrade' }].slice(0, doors);
    return pays.map((reward) => contractFor(housedIn(stops[next]), reward, { premium: true }));
  }
  const insides = rng.shuffle(encountersOf(next).filter((monsters) => monsters.join() !== contract.inside)).slice(0, doors);
  const rewards = drawRewards(rng, { insides, aided: aid.includes(next), stop: next, lessons });
  return addFinePrint(runSeed, insides.map((monsters, i) => contractFor(monsters, rewards[i])), season);
}

/**
 * The `run`th run of a seed: { run, sponsor, stop, stops, aid, lessons, contract, contracts, rested, leaving }.
 * `sponsor` is who was picked to pay for the first room, or null for one drawn. `stop` counts from 0, and `stops` has the
 * room of each. `aid` has the stops that one door offers First Aid for, and `lessons` is how many have been signed for.
 * `contract` is what was signed for the room they are in, and `contracts` what is on its doors out. `rested` has who has
 * used the cot. `term` is the clock on it, from term.js, or null without one. `leaving` is null but in a doorway, when it is { seconds, contract }.
 */
export function drawSeason(runSeed, run, { sponsor = null, term = false } = {}) {
  if (sponsor !== null && !ADDENDUM_SPONSORS.includes(sponsor)) throw new TypeError(`No such sponsor for a season: ${sponsor}`);
  const rng = new RNG(deriveSeed(runSeed, 'season', run));
  const rooms = rng.shuffle(arenasFor('fight'));
  const stops = STOPS.map((kind) => (kind === 'fight' ? rooms.pop() : arenasFor(kind)[0]));
  const monsters = rng.pick(ENCOUNTERS.early);
  const aid = AIDED.map((pair) => rng.pick(pair));
  const contract = contractFor(monsters, { kind: 'addendum', sponsor: sponsor ?? rng.pick(ADDENDUM_SPONSORS) });
  const season = { run, sponsor, stop: 0, stops, aid, lessons: 0, contract, rested: [], leaving: null, term: term ? newTerm() : null, began: 0, over: null };
  return { ...season, contracts: drawContracts(runSeed, season) };
}

/** The season one stop on, by the door that is being left through. */
export function nextRoom(runSeed, season) {
  const contract = season.contracts[season.leaving.contract];
  const lessons = season.lessons + (contract.reward.kind === 'coaching' ? 1 : 0);
  const next = { ...season, stop: season.stop + 1, lessons, contract, rested: [], leaving: null };
  return { ...next, contracts: drawContracts(runSeed, next) };
}

/** A contestant for the season, as `createSim` takes one. */
export function seasonContestant({ name, race, look, cls }) {
  if (!Object.hasOwn(SEASON_CLASSES, cls)) throw new TypeError(`No season for a ${String(cls)}`);
  return { name, race, look, cls, gear: [SEASON_CLASSES[cls].weapon], sheet: structuredClone(PACK) };
}

/**
 * The sheet a season is begun with: two of the class's skills and no others. A level
 * teaches nothing here, which `coached` says; skills come from Coaching. `addenda` has { id, rarity } by slot.
 */
export function seasonSheet(sheet) {
  const known = SEASON_CLASSES[sheet.cls].skills;
  const loadout = Array.from({ length: SKILL_SLOTS }, (_, slot) => known[slot] ?? null);
  return { ...sheet, addenda: {}, coached: true, skills: Object.fromEntries(known.map((id) => [id, 0])), loadout };
}

/** The sheet with its points on the stat its class goes by: there is no stat screen in a season. */
export function spendPoints(sheet) {
  if (!sheet.unspent) return sheet;
  const [main] = Object.entries(CLASSES[sheet.cls].stats).reduce((best, entry) => (entry[1] > best[1] ? entry : best));
  return allocateStats(sheet, { [main]: sheet.unspent }).sheet;
}
