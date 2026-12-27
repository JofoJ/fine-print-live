// The Season: a run of single rooms, one after another, for one contestant with a class.
// What a run holds is drawn from the run's seed as it begins and is plain data on the game,
// so a recording of it replays. See docs/superpowers/specs/2026-12-25-the-season-design.md.

import { RNG, deriveSeed } from '../core/rng.js';
import { arenasFor, housedIn, isDark, waysOutOf } from '../world/floors/chambers.js';
import { CLASSES } from './content/index.js';
import { deepFreeze } from '../core/freeze.js';
import { SKILL_SLOTS } from '../core/intent.js';
import { ADDENDUM_SPONSORS } from './content/live/addenda.js';
import { CLAUSES, CLAUSE_IDS } from './content/live/clauses.js';
import { LANDS_AFTER } from './content/live/crowdActs.js';
import { DARED_AFTER } from './content/live/dares.js';
import { GOALS, GOAL_IDS } from './content/live/goals.js';
import { RETAINERS } from './content/live/retainers.js';
import { SEASON_CLASSES } from './content/live/seasonClasses.js';
import { worthOf } from './roomPay.js';
import { MAX_CARRIED } from './pack.js';
import { newFile, startOf } from './seasonFile.js';
import { allocateStats } from './sheet.js';
import { newTerm } from './term.js';

/**
 * Who is inside, apart from which room it is. The rooms before the safe one draw from the first list, those after it
 * from the second, and none is met twice in a run. In the last two fights one door has a group from the third.
 */
export const ENCOUNTERS = deepFreeze({
  early: [
    ['intern', 'intern', 'intern'],
    ['intern', 'intern', 'poster'],
    ['reply_all', 'reply_all', 'poster'],
    ['chair', 'chair', 'intern'],
    ['reply_all', 'intern', 'intern'],
    ['chair', 'reply_all'],
    ['icebreaker', 'intern', 'intern'],
    ['icebreaker', 'chair'],
    ['discrepancy', 'intern', 'intern'],
    ['discrepancy', 'reply_all'],
  ],
  late: [
    ['shredder', 'chair'],
    ['toner_wraith', 'intern', 'intern'],
    ['executive_assistant', 'executive_assistant', 'poster'],
    ['shredder', 'toner_wraith'],
    ['shredder', 'reply_all', 'reply_all'],
    ['icebreaker', 'icebreaker', 'executive_assistant'],
    ['toner_wraith', 'toner_wraith', 'chair'],
    ['discrepancy', 'discrepancy', 'shredder'],
    ['executive_assistant', 'chair', 'chair'],
    ['toner_wraith', 'discrepancy', 'reply_all'],
  ],
  rated: [
    ['suggestion_box', 'intern', 'intern'],
    ['fun_coordinator', 'icebreaker'],
    ['auditor', 'intern'],
    ['fun_coordinator', 'toner_wraith'],
  ],
});
/** Who the fine print brings: anybody ordinary, or one that a rated door has behind it. */
export const GUESTS = Object.freeze(['intern', 'intern', 'reply_all', 'chair']);
const RATED = Object.freeze(['suggestion_box', 'fun_coordinator']);

/** What stands at each stop of a run, in order: eight fights, a mini-boss, a safe room and a boss. */
export const STOPS = Object.freeze(['fight', 'fight', 'fight', 'fight', 'keeper', 'safe', 'fight', 'fight', 'fight', 'fight', 'boss']);
export const SEASON_STOPS = STOPS.length;
export const SAFE_STOP = STOPS.indexOf('safe');
/** The stops at which the crowd votes: every other fight, and always with one after it for the vote to land in. */
export const VOTED = Object.freeze([0, 2, 6, 8]);
/** How many of the fights after the first have a dare in them. */
const DARES_A_RUN = 3;
/** One of each pair of these stops has First Aid on one of its doors. */
const AIDED = Object.freeze([[2, 3], [6, 7], [8, 9]]);
/** How many skills Coaching teaches in a run: as many as there are slots left empty. */
const LESSONS = 2;

/** What a door's contract pays once its room is clear. `FIRST_AID` is the share of maximum Health it gives back. */
export const FIRST_AID = 0.3;
/** What the cot of the safe room gives back, once each. */
export const REST = 0.3;
/** What a better contract adds to it, for each time it is better: a rarity, half the gold again, or more First Aid. */
export const PREMIUM = Object.freeze({ rarity: 1, gold: 1.5, firstAid: 0.2 });
const PARCEL = Object.freeze({ plain: 'priority', premium: 'express' });
/** `premium` is how many times a contract is raised: by fine print, a price, a rated group, a Courier that was stopped or the mini-boss. */
export const firstAidOf = ({ premium }) => FIRST_AID + premium * PREMIUM.firstAid;
export const liftOf = ({ premium }) => premium * PREMIUM.rarity;
export const parcelOf = ({ premium }) => (premium ? PARCEL.premium : PARCEL.plain);
/** Gold for each XP that those inside are worth, so that a harder fight pays better, to the nearest 5. */
const GOLD_PER_XP = 0.75;
const goldFor = (monsters) => ({
  kind: 'gold', amount: 5 * Math.round((GOLD_PER_XP * monsters.reduce((sum, kind) => sum + worthOf(kind).xp, 0)) / 5),
});

/** The room of a season's stop, by its id. */
export const roomOf = ({ stops, stop, backstage }) => (backstage ? arenasFor('backstage')[0] : stops[stop]);

export { SEASON_CLASSES };
/** What everybody carries in. Nothing refills Health for free, so what is here counts. */
const PACK = Object.freeze({ items: { healing_potion: 2, throwing_knife: 3 }, belt: { restorative: 'healing_potion', gadget: 'throwing_knife' } });

/** Seconds from opening the way out to standing in the next room. */
export const LEAVE_SECONDS = 0.35;

/**
 * What a door may ask before it opens, before the safe room and after it, and what each is no use with. One that costs an
 * Addendum pays two rarities more, for an Addendum. After the safe room, this is what gold is for.
 */
const PRICES = deepFreeze({
  health: { early: { kind: 'health', share: 0.2 }, late: { kind: 'health', share: 0.25 }, premium: 1, clashes: ['first_aid'] },
  gold: { early: { kind: 'gold', amount: 60 }, late: { kind: 'gold', amount: 150 }, premium: 1, clashes: ['gold'] },
  addendum: { early: null, late: { kind: 'addendum' }, premium: 2, clashes: ['first_aid', 'coaching', 'upgrade'] },
});
/** The first stop with a price on a door, the first with a rated group behind one, and how often a set has a price. */
const PRICED_FROM = 2;
const RATED_FROM = 8;
const PRICED = 0.5;
/** What the doors of a set may ask for inside, one each: a goal, or for as many again nothing. */
const GOAL_POOL = Object.freeze([...GOAL_IDS, ...GOAL_IDS.map(() => null)]);

const encountersOf = (stop) => (stop < SAFE_STOP ? ENCOUNTERS.early : ENCOUNTERS.late);

/** A contract as a door has it. `inside` is who is in there before any fine print. */
const contractFor = (monsters, reward, more = {}) => ({
  inside: monsters.join(), monsters: [...monsters], reward, premium: 0, clause: null, later: [], goal: null, price: null, rated: false, rematch: false, ...more,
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

/** The reward of a contract that has been made better once more. Only gold is counted out beforehand. */
const better = (reward) => (reward.kind === 'gold' ? { ...reward, amount: 5 * Math.round((reward.amount * PREMIUM.gold) / 5) } : reward);
/** The contract, as good as one with so much more in it. */
export const raised = (contract, times = 1) => (times === 0 ? contract
  : raised({ ...contract, premium: contract.premium + 1, reward: better(contract.reward) }, times - 1));

/** A contract with a clause in it: who else is inside for it, who comes later, and what it adds to the reward. */
function withClause(rng, contract, clause) {
  const { guests = 0, rated = false, later = 0 } = CLAUSES[clause].room;
  const { monsters } = contract;
  const some = (count) => Array.from({ length: count }, () => rng.pick(GUESTS));
  return {
    ...raised(contract),
    clause,
    monsters: [...monsters, ...some(guests), ...(rated ? [rng.pick(RATED)] : [])],
    later: some(later),
  };
}

/** Whether anybody of this kind may be behind a door of a season, so that a Rematch with them can be had. */
export const mayMeet = (kind) => Object.values(ENCOUNTERS).flat(2).includes(kind)
  || ['keeper', 'boss'].some((stop) => arenasFor(stop).some((arena) => housedIn(arena).includes(kind)));

/** What a door asks for the reward it has, or null where nothing makes sense. */
function drawPrice(rng, contract, when) {
  const open = Object.values(PRICES).filter((price) => price[when] && !price.clashes.includes(contract.reward.kind)
    && (price[when].kind !== 'addendum' || contract.reward.kind === 'addendum'));
  const { premium, [when]: price } = rng.pick(open);
  return { ...raised(contract, premium), price: { ...price } };
}

/**
 * What the better pay of a set's doors costs. One door is clean. Each other has a rated group, fine print or a price: no
 * clause twice, nor the one just lived through, and one price at most.
 */
function addTerms(runSeed, contracts, { run, stop, stops, contract: signed }) {
  const next = stop + 1;
  const rng = new RNG(deriveSeed(runSeed, 'clauses', run, stop));
  const plain = contracts.map((_, i) => i).filter((i) => !contracts[i].rated);
  const clean = rng.pick(plain);
  const priced = next >= PRICED_FROM && rng.chance(PRICED) ? rng.pick([...plain.filter((i) => i !== clean && !contracts[i].rematch), null]) : null;
  const pool = rng.shuffle(CLAUSE_IDS.filter((id) => id !== signed.clause && !(CLAUSES[id].room.dark && isDark(stops[next]))));
  return contracts.map((contract, i) => {
    if (i === clean || contract.rated) return contract;
    if (i === priced) return drawPrice(rng, contract, next < SAFE_STOP ? 'early' : 'late');
    const at = pool.findIndex((id) => !CLAUSES[id].clashes.includes(contract.reward.kind) && !GOALS[contract.goal]?.clashes.includes(id));
    return withClause(rng, contract, ...pool.splice(at, 1));
  });
}

/** What each door of a set asks for inside: never the same of two, nor what was just done. */
function addGoals(runSeed, contracts, { run, stop, contract: signed }) {
  const rng = new RNG(deriveSeed(runSeed, 'goals', run, stop));
  const pool = rng.shuffle(GOAL_POOL.filter((id) => id === null || id !== signed.goal));
  return contracts.map((contract, i) => {
    const goal = contract.rated ? null : pool[i];
    const { brings = null } = GOALS[goal] ?? {};
    return { ...contract, goal, monsters: [...(brings ? [brings] : []), ...contract.monsters] };
  });
}

/** Who is behind each door of a set: nobody met before in the run, and near its end one rated group. */
function drawInsides(rng, next, doors, met) {
  const fresh = (list) => rng.shuffle(list.filter((monsters) => !met.includes(monsters.join())));
  const insides = fresh(encountersOf(next)).slice(0, doors).map((monsters) => ({ monsters, rated: false }));
  if (next >= RATED_FROM) insides[rng.int(0, doors - 1)] = { monsters: fresh(ENCOUNTERS.rated)[0], rated: true };
  return insides;
}

/** The same, with whoever the run has a Rematch with behind one of them, if this stop has any group they are in. */
function withRematch(runSeed, insides, { run, stop, met, rematch }) {
  if (rematch === null) return insides;
  const marked = (at, inside) => insides.map((each, i) => (i === at ? { ...inside, rematch: true } : each));
  const already = insides.findIndex(({ monsters }) => monsters.includes(rematch));
  if (already >= 0) return marked(already, insides[already]);
  const groups = (rated) => (rated ? ENCOUNTERS.rated : encountersOf(stop + 1))
    .filter((monsters) => monsters.includes(rematch) && !met.includes(monsters.join()));
  const at = insides.findIndex(({ rated }) => groups(rated).length > 0);
  if (at < 0) return insides;
  const { rated } = insides[at];
  return marked(at, { monsters: new RNG(deriveSeed(runSeed, 'rematch', run, stop)).pick(groups(rated)), rated });
}

/**
 * The contracts on the doors out of a season's room, as { inside, monsters, reward, premium, clause, later, goal, price, rated, rematch }.
 * To a fight there are two or three, no two with the same monsters, and never any met before in the run. To the
 * mini-boss there are as many, for what beating it pays, a rarity up. One door leads to the safe room, one to the
 * boss, and none on from there.
 */
function drawContracts(runSeed, season) {
  const { run, stop, stops, met, aid, lessons, rematch } = season;
  const next = stop + 1;
  if (next >= SEASON_STOPS) return [];
  if (STOPS[next] === 'safe') return [contractFor([], { kind: 'rest' })];
  if (STOPS[next] === 'boss') return [contractFor(housedIn(stops[next]), { kind: 'release' }, { rematch: housedIn(stops[next]).includes(rematch) })];
  const rng = new RNG(deriveSeed(runSeed, 'contracts', run, stop));
  const doors = rng.int(2, waysOutOf(stops[stop]));
  if (STOPS[next] === 'keeper') {
    const sponsors = rng.shuffle([...ADDENDUM_SPONSORS]);
    const pays = [{ kind: 'addendum', sponsor: sponsors[0] }, { kind: 'addendum', sponsor: sponsors[1] }, { kind: 'upgrade' }].slice(0, doors);
    return pays.map((reward) => contractFor(housedIn(stops[next]), reward, { premium: 1, rematch: housedIn(stops[next]).includes(rematch) }));
  }
  const drawn = drawInsides(rng, next, doors, met);
  const insides = withRematch(runSeed, drawn, season);
  const rewards = drawRewards(rng, { insides: insides.map(({ monsters }) => monsters), aided: aid.includes(next), stop: next, lessons });
  const plain = insides.map(({ monsters, rated, rematch: again = false }, i) => {
    const contract = contractFor(monsters, rewards[i], { rated, rematch: again });
    return rated ? raised(contract) : contract;
  });
  return addTerms(runSeed, addGoals(runSeed, plain, season), season);
}

/** What the audience does at a stop: whether it votes, what it voted for in the last, and whether anybody is dared. */
const audienceAt = ({ stop, dares, verdict }) => ({
  vote: VOTED.includes(stop) ? { lean: 0 } : null,
  verdict: null,
  act: verdict && { id: verdict, wait: LANDS_AFTER, left: 0, landed: false, landing: false },
  dare: dares.includes(stop) ? { id: null, wait: DARED_AFTER } : null,
});

/**
 * The `run`th run of a seed: { run, sponsor, stop, stops, met, aid, lessons, contract, contracts, rested, leaving }.
 * `sponsor` is who was picked to pay for the first room, or null for one drawn. `stop` counts from 0, and `stops` has the
 * room of each. `met` has the `inside` of every contract so far. `aid` has the stops that one door offers First Aid for, and `lessons` is how many have been signed for.
 * `contract` is what was signed for the room they are in, and `contracts` what is on its doors out. `rested` has who has
 * used the cot. `vote`, `verdict`, `act` and `sent` are of crowd.js, and `dare`, `favors` and `combined`, whether anybody
 * has set off a combo yet, of dares.js: `dares` has the stops with one. `term` is the clock on it, from term.js, or null without one. `rematch` is the kind of monster this run may settle with, until a door has led to it, and `settled` that kind once it has been beaten. `redrawn` has who has used a Second Reading. `leaving` is null but in a doorway, when it is { seconds, contract }.
 * `backstage` is null once a run has begun: see drawBackstage.
 */
export function drawSeason(runSeed, run, { sponsor = null, term = false, rematch = null } = {}) {
  if (sponsor !== null && !ADDENDUM_SPONSORS.includes(sponsor)) throw new TypeError(`No such sponsor for a season: ${sponsor}`);
  const rng = new RNG(deriveSeed(runSeed, 'season', run));
  const rooms = rng.shuffle(arenasFor('fight'));
  const stops = STOPS.map((kind) => (kind === 'fight' ? rooms.pop() : arenasFor(kind)[0]));
  const monsters = rng.pick(ENCOUNTERS.early);
  const aid = AIDED.map((pair) => rng.pick(pair));
  const contract = contractFor(monsters, { kind: 'addendum', sponsor: sponsor ?? rng.pick(ADDENDUM_SPONSORS) });
  const dares = new RNG(deriveSeed(runSeed, 'dares', run))
    .shuffle(STOPS.flatMap((kind, stop) => (kind === 'fight' && stop > 0 ? [stop] : []))).slice(0, DARES_A_RUN);
  const audience = { sent: [], dares, favors: [], combined: false };
  const season = { run, sponsor, stop: 0, stops, met: [contract.inside], aid, lessons: 0, contract, rested: [], leaving: null, ...audience, ...audienceAt({ stop: 0, dares, verdict: null }), term: term ? newTerm() : null, rematch, settled: null, redrawn: [], began: 0, over: null, backstage: null };
  return { ...season, contracts: drawContracts(runSeed, season) };
}

/**
 * The season before a run of it has begun: the same run, one stop before its first. Each door is that first room, paid for by
 * another sponsor. `backstage` is what has been picked but for that, { term }. Nothing in here is voted on, dared or timed.
 */
export function drawBackstage(runSeed, run, { term = false, rematch = null } = {}) {
  const season = drawSeason(runSeed, run, { rematch });
  return {
    ...season, stop: -1, met: [], contract: contractFor([], { kind: 'rest' }), vote: null, dare: null, backstage: { term },
    contracts: ADDENDUM_SPONSORS.map((sponsor) => ({ ...season.contract, monsters: [...season.contract.monsters], reward: { kind: 'addendum', sponsor } })),
  };
}

/** The season one stop on, by the door that is being left through. */
export function nextRoom(runSeed, season) {
  const contract = season.contracts[season.leaving.contract];
  const lessons = season.lessons + (contract.reward.kind === 'coaching' ? 1 : 0);
  // One door of a run leads to a Rematch, taken or not.
  const offered = season.contract.rematch || season.contracts.some((each) => each.rematch);
  const rematch = offered && !contract.rematch ? null : season.rematch;
  const next = { ...season, rematch, stop: season.stop + 1, met: [...season.met, contract.inside], lessons, contract, rested: [], leaving: null, ...audienceAt({ ...season, stop: season.stop + 1 }) };
  // In the room with the Rematch it is still open, and no door out leads to another.
  return { ...next, contracts: drawContracts(runSeed, { ...next, rematch: contract.rematch ? null : rematch }) };
}

/** A contestant for the season, as `createSim` takes one. `file` is what earlier runs left them: see seasonFile.js. */
export function seasonContestant({ name, race, look, cls, file = newFile() }) {
  if (!Object.hasOwn(SEASON_CLASSES, cls)) throw new TypeError(`No season for a ${String(cls)}`);
  return { name, race, look, cls, gear: [startOf(file, cls).weapon], sheet: structuredClone(PACK), file };
}

/**
 * The sheet a season is begun with: two of the class's skills and no others, and what the Retainer brings. A level
 * teaches nothing here, which `coached` says; skills come from Coaching, four at most, so there is no other bar. `addenda` has { id, rarity } by slot.
 */
export function seasonSheet(sheet, file = newFile()) {
  const { skills: known, less } = startOf(file, sheet.cls);
  const { retainer } = file;
  const loadout = Array.from({ length: SKILL_SLOTS }, (_, slot) => known[slot] ?? null);
  const { gold, items } = retainer ? RETAINERS[retainer] : { gold: 0, items: {} };
  const change = (held, id, by) => ({ ...held, [id]: Math.max(0, Math.min(MAX_CARRIED, (held[id] ?? 0) + by)) });
  const packed = Object.entries(less).reduce((held, [id, fewer]) => change(held, id, -fewer), sheet.items);
  const carried = Object.entries(items).reduce((held, [id, more]) => change(held, id, more), packed);
  return { ...sheet, addenda: {}, retainer, gold: sheet.gold + gold, items: carried, coached: true, skills: Object.fromEntries(known.map((id) => [id, 0])), loadout, spare: Array(SKILL_SLOTS).fill(null), bar: 0 };
}

/** The sheet with its points on the stat its class goes by: there is no stat screen in a season. */
export function spendPoints(sheet) {
  if (!sheet.unspent) return sheet;
  const [main] = Object.entries(CLASSES[sheet.cls].stats).reduce((best, entry) => (entry[1] > best[1] ? entry : best));
  return allocateStats(sheet, { [main]: sheet.unspent }).sheet;
}
