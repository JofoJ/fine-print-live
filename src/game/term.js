// The Term: the clock on a run of The Season, for whoever asked for one Backstage. It runs in
// every room but the safe ones. Once it is up, everyone still standing loses a share of
// their Health each second until the run is over.

/** Seconds a run is given: 26 minutes. A bot that wins needs 11 minutes at the median and 24 at most, and reads nothing. */
export const TERM_SECONDS = 1560;
/** Seconds left at which it is said. */
const WARNED_AT = Object.freeze([120, 30]);
/** The share of maximum Health that each second costs from then on. */
const LEVY = 0.03;

/** `left` is the seconds on the clock, and `late` the part of a second since the last was charged for. */
export const newTerm = () => ({ left: TERM_SECONDS, late: 0 });

export function updateTerm({ game, combat, events, rooms }, dt) {
  const { term, over, leaving } = game.season ?? {};
  if (!term || over || leaving || rooms.byId(0)?.kind === 'safe') return;
  if (term.left > 0) {
    const before = term.left;
    term.left = Math.max(0, before - dt);
    for (const at of WARNED_AT) if (before > at && term.left <= at) events.emit('termWarning', { seconds: at });
    if (term.left === 0) events.emit('termLapsed', {});
    return;
  }
  term.late += dt;
  if (term.late < 1) return;
  term.late -= 1;
  // A tick, like a status's: no roll or guard gets anyone past it, and it stops nothing they are doing.
  for (const { body } of game.contestants) {
    if (body.alive) combat.hurt(body, { amount: body.maxHp * LEVY, type: 'emotional', x: body.x, z: body.z, dot: true });
  }
}
