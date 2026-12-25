// The Season: a run of eight fights, one room after another, for one contestant with a class.
// What a run holds is drawn from the run's seed as it begins and is plain data on the game,
// so a recording of it replays. See docs/superpowers/specs/2026-12-25-the-season-design.md.

import { RNG, deriveSeed } from '../core/rng.js';
import { ARENAS } from '../world/floors/chambers.js';
import { CLASSES } from './content/index.js';
import { SKILL_SLOTS } from '../core/intent.js';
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
export const SEASON_FIGHTS = 8;
const EARLY_FIGHTS = 4;

/** What a door's contract pays once its room is clear. `FIRST_AID` is the share of maximum Health it gives back. */
export const FIRST_AID = 0.3;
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
 * The contracts on the doors out of a season's room, as { monsters, reward }: two or three, no
 * two with the same monsters, and never those of the room just fought. None after the last.
 */
function drawContracts(runSeed, { run, fight, contract, aid }) {
  const next = fight + 1;
  if (next >= SEASON_FIGHTS) return [];
  const rng = new RNG(deriveSeed(runSeed, 'contracts', run, fight));
  const met = contract.monsters.join();
  const inside = rng.shuffle(encountersOf(next).filter((monsters) => monsters.join() !== met)).slice(0, rng.int(2, 3));
  const aided = aid.includes(next) ? rng.int(0, inside.length - 1) : -1;
  return inside.map((monsters, i) => ({ monsters: [...monsters], reward: i === aided ? { kind: 'first_aid' } : goldFor(monsters) }));
}

/**
 * The `run`th run of a seed: { run, fight, arenas, aid, contract, contracts, leaving }. `fight` counts
 * from 0. `arenas` has the room of each fight, and `aid` the fights that one door offers First Aid
 * for. `contract` is what was signed for the room being fought, `contracts` what is on its doors
 * out, and `leaving` is null but in a doorway, when it is { seconds, contract }.
 */
export function drawSeason(runSeed, run) {
  const rng = new RNG(deriveSeed(runSeed, 'season', run));
  const arenas = rng.shuffle(ARENAS.map(({ id }) => id)).slice(0, SEASON_FIGHTS);
  const monsters = [...rng.pick(ENCOUNTERS.early)];
  // One of every two sets of doors, and not the last: there is no fight after it to be mended for.
  const aid = [1, 3, 5].map((first) => first + rng.int(0, 1));
  const season = { run, fight: 0, arenas, aid, contract: { monsters, reward: goldFor(monsters) }, leaving: null };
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
 * teaches nothing here, which `coached` says; skills come from Coaching.
 */
export function seasonSheet(sheet) {
  const known = CLASSES[sheet.cls].skills.slice(0, 2);
  const loadout = Array.from({ length: SKILL_SLOTS }, (_, slot) => known[slot] ?? null);
  return { ...sheet, coached: true, skills: Object.fromEntries(known.map((id) => [id, 0])), loadout };
}

/** The sheet with its points on the stat its class goes by: there is no stat screen in a season. */
export function spendPoints(sheet) {
  if (!sheet.unspent) return sheet;
  const [main] = Object.entries(CLASSES[sheet.cls].stats).reduce((best, entry) => (entry[1] > best[1] ? entry : best));
  return allocateStats(sheet, { [main]: sheet.unspent }).sheet;
}
