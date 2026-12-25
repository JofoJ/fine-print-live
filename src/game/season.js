// The Season: a run of eight fights, one room after another, for one contestant with a class.
// What a run holds is drawn from the run's seed as it begins and is plain data on the game,
// so a recording of it replays. See docs/superpowers/specs/2026-12-25-the-season-design.md.

import { RNG, deriveSeed } from '../core/rng.js';
import { ARENAS } from '../world/floors/chambers.js';
import { CLASSES } from './content/index.js';
import { SKILL_SLOTS } from '../core/intent.js';
import { allocateStats } from './sheet.js';

/** Who is inside, apart from which room it is. A run meets the first four in some order, and then the rest. */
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
export const SEASON_FIGHTS = ENCOUNTERS.early.length + ENCOUNTERS.late.length;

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

/** The `run`th run of a seed: { run, fight, chambers, leaving }. `fight` counts from 0, and `leaving` is null but in a doorway. */
export function drawSeason(runSeed, run) {
  const rng = new RNG(deriveSeed(runSeed, 'season', run));
  const arenas = rng.shuffle(ARENAS.map(({ id }) => id));
  const encounters = [...rng.shuffle([...ENCOUNTERS.early]), ...rng.shuffle([...ENCOUNTERS.late])];
  return {
    run,
    fight: 0,
    chambers: encounters.map((monsters, i) => ({ arena: arenas[i], monsters: [...monsters] })),
    leaving: null,
  };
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
