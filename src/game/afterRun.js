// What of a season's run goes on the contestants' files: who downed whom, a Rematch that was won, and at the end the
// Royalties. The files themselves are seasonFile.js.

import { ROYALTIES, pickRerun, settle } from './seasonFile.js';
import { mayMeet } from './season.js';

/** The kind of monster this run has a Rematch with: the first on anybody's file, or null. */
export const openRematch = (contestants) => contestants.find(({ file }) => file?.rematch)?.file.rematch ?? null;

export function watchRun({ game, combat, rooms, events }) {
  events.on('contestantHit', ({ id, killed, sourceId }) => {
    if (!killed) return;
    const source = sourceId === null ? null : combat.byId(sourceId);
    game.contestants.find((each) => each.id === id).downedBy = source?.isEnemy ? source.kind : null; // Not a trap, nor a partner.
  });
  events.on('kill', ({ targetId, x, z }) => {
    const { rematch = false, kind } = rooms.enemies.enemies.get(targetId) ?? {};
    if (!rematch) return;
    game.season.settled = kind;
    events.emit('rematchWon', { kind, royalties: ROYALTIES.rematch, x, z });
  });
}

/** Close everybody's file on a run. Gives what each earned, by id, as { royalties, best }. */
export function settleRun({ contestants, season }, won) {
  return Object.fromEntries(contestants.map((contestant) => {
    const { id, sheet, downedBy: by } = contestant;
    const { file, earned } = settle(contestant.file, {
      won, sheet, by, mayMeet: mayMeet(by), stop: season.stop + 1, arena: season.stops[season.stop], settled: season.settled,
    });
    contestant.file = file;
    return [id, earned];
  }));
}

/** On the results card, a command { type: 'rerun', addendum } picks what comes back and goes again. True if anybody's did. */
export function pickReruns(contestants) {
  return contestants.filter((contestant) => {
    const { intent: { command }, file } = contestant;
    if (command?.type !== 'rerun' || !file?.lost.includes(command.addendum)) return false;
    contestant.file = pickRerun(file, command.addendum);
    return true;
  }).length > 0;
}
