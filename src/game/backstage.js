// Backstage: the room before the first of a run of The Season, where a contestant says who it is, spends its
// Royalties, puts the Term on or off and picks who pays for the first room. Every choice is a press of Interact or a
// command, so a recording of them replays. See docs/superpowers/specs/2026-12-26-backstage-room-design.md.

import { cancelCast, clearCasting } from './castState.js';
import { changeSheet, reportLoadout } from './contestants.js';
import { readySheet } from './readyMade.js';
import { stationNear } from './safeRooms.js';
import { SEASON_CLASSES, seasonContestant, seasonSheet } from './season.js';
import { WARES, bring, buy, pickRerun, setStart, whyNotBuy } from './seasonFile.js';
import { sheetAtLevel } from './sheet.js';

/** The share of each bar that comes back in a second: nobody runs dry trying out a class. */
const REFILL = 0.25;

export const isBackstage = ({ season }) => Boolean(season?.backstage);

/** The sheet a class goes on with, by what its contestant's file says. */
function sheetOf({ sheet: { race }, file }, cls) {
  const { gear, sheet } = seasonContestant({ race, cls, file });
  return { ...seasonSheet(readySheet(sheetAtLevel({ race, cls, level: 1, gear }), sheet), file), formats: [] }; // A season has no Format Changes.
}

/** Make a contestant one of a class, as it would begin a run. Whatever it was in the middle of is over. */
function dress(ctx, contestant, cls) {
  const before = contestant.sheet.loadout;
  cancelCast(contestant);
  clearCasting(contestant);
  ctx.combat.clearStatuses(contestant.body);
  contestant.firstSheet = sheetOf(contestant, cls);
  changeSheet(ctx, contestant, contestant.firstSheet, { fill: true });
  contestant.encore.charge = contestant.derived.startEncore;
  reportLoadout(ctx, contestant, before, { always: true });
}

/** What Interact does at the things in the room. The desk is only a place to stand: its commands are below. */
export function useBackstage(ctx, contestant, { station, cls }) {
  const { game, events } = ctx;
  if (station === 'mark' && cls !== contestant.sheet.cls) {
    dress(ctx, contestant, cls);
    events.emit('classTaken', { id: contestant.id, cls });
  }
  if (station === 'clock') {
    const { backstage } = game.season;
    backstage.term = !backstage.term;
    events.emit('termSet', { on: backstage.term });
  }
}

/** The bars of whoever is trying something out. */
export function refillBackstage(contestants, dt) {
  for (const { body } of contestants) {
    if (!body.alive) continue;
    body.hp = Math.min(body.maxHp, body.hp + body.maxHp * REFILL * dt);
    body.mp = Math.min(body.maxMp, body.mp + body.maxMp * REFILL * dt);
  }
}

/** What goes on with a contestant from Backstage: which slot each skill is in, and what is on the belt. */
export function keepArrangement(contestant) {
  const { firstSheet, sheet: { loadout, belt } } = contestant;
  contestant.firstSheet = { ...firstSheet, loadout: [...loadout], belt: { ...belt } };
}

const has = (record, id) => typeof id === 'string' && Object.hasOwn(record, id);

/** A command at the desk. `change` gives the file as it will be, or the reason why not. */
const atDesk = (change) => (ctx, contestant, command) => {
  if (!isBackstage(ctx.game) || !stationNear(ctx, contestant, 'file')) return 'away';
  const { sheet: { cls }, file } = contestant;
  const next = change(file, command);
  if (typeof next === 'string') return next;
  contestant.file = next;
  // What was bought may be what this class goes in with. Whoever stands here changes on the spot.
  dress(ctx, contestant, cls);
  ctx.events.emit('fileChanged', { id: contestant.id });
  return null;
};

export const BACKSTAGE_COMMANDS = {
  /** `ware` is an id of WARES. What is bought is in use at once. */
  buyWare: atDesk((file, { ware }) => (has(WARES, ware) ? whyNotBuy(file, ware) ?? buy(file, ware) : 'no_such')),
  /** `retainer` is one that is owned, or null for none. */
  bringRetainer: atDesk((file, { retainer }) => (retainer === null || file.owned.includes(retainer) ? bring(file, retainer) : 'none')),
  /** A class's own way in: `weapon`, whether it is the other one, or `skill`, its first. */
  setStart: atDesk((file, { cls, weapon, skill }) => {
    if (!has(SEASON_CLASSES, cls)) return 'class';
    const ware = weapon === undefined ? `skill_${cls}` : `weapon_${cls}`;
    return file.owned.includes(ware) ? setStart(file, cls, weapon === undefined ? { skill } : { weapon: weapon === true }) : 'none';
  }),
  /** Which of the Addenda just lost is on offer again in the first room. */
  rerun: atDesk((file, { addendum }) => (file.lost.includes(addendum) ? pickRerun(file, addendum) : 'none')),
};
