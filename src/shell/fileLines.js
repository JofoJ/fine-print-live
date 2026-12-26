// What Clause remembers of a contestant's last runs of The Season, and says so: on the results card, and as a
// room begins. Each is only ever about something true of the file.

import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { finishesOf } from '../game/seasonFile.js';
import { clauseLine } from './clauseLines.js';

/** Runs lost in a row at which it is said, and at each as many again. */
const STREAK = 5;
const nameFor = (kind) => LIVE_MONSTERS[kind]?.name;

/** For the card, by the file as the run has left it: the line, or null where there is nothing to remember. `kind` is of the room it ended in, and `best` whether none went further. */
export function cardLine(file, { name, won, kind, best }) {
  const { last, downs, same, streak, runs } = file;
  if (won) {
    const finishes = finishesOf(file);
    return clauseLine(finishes === 1 ? 'fileFinish' : 'fileFinishAgain', runs, { name, count: finishes });
  }
  const monster = nameFor(last.by);
  if (last.stop === 1) return clauseLine('fileShort', runs, { name });
  if (kind === 'boss' && downs[last.by] >= 2) return clauseLine('fileBoss', runs, { name, monster, count: downs[last.by] });
  if (same >= 2) return clauseLine('fileSame', runs, { name, monster });
  if (streak % STREAK === 0) return clauseLine('fileStreak', runs, { name, count: streak });
  return best ? clauseLine('fileBest', runs, { name, count: last.stop }) : null;
}

/** As a room begins, by the file as the run began with it: { event, text }, or null. `stop` counts from 1, and `rematch` is a kind or null. */
export function roomLine(file, { name, stop, arena, rematch }) {
  const say = (event, vars = {}) => ({ event, text: clauseLine(event, file.runs, { name, ...vars }) });
  if (rematch) return say('fileRematch', { monster: nameFor(rematch) });
  if (file.last?.arena === arena) return say('fileBack');
  // Once a run, at the first of them.
  return file.furthest > 0 && stop === file.furthest + 1 ? say('fileFurther') : null;
}
