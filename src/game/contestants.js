import { createIntent } from '../core/intent.js';
import { createAudience } from './audience.js';
import { cancelCast } from './castState.js';
import { derive } from './derive.js';
import { grantXp, newSheet } from './sheet.js';

/** The entry of `game.contestants` whose body this is, or undefined: a monster, or a dummy. */
export function contestantOf(game, body) {
  return game?.contestants.find((entry) => entry.body === body);
}

/**
 * One entry of `game.contestants`: who it is, what it wants, where it stands
 * and what it can do. `name` and `look` are who was picked, each null if no one
 * was. `sheet` is the character sheet, race, class, level, skills and gear, and
 * `derived` is what `derive` makes of it; both change through `changeSheet` alone.
 * `cooldowns` holds the seconds left by skill id. `cast` is null, or { skillId, itemId, slot,
 * phase, time, facing, aim, resolved, castId }, where `time` is the seconds into the phase.
 * Once it has landed it also holds `landed` and `reported`; effects.js says what
 * those mean. A cast that dashes has `dash`: { dirX, dirZ, left, castId, struck }
 * while it moves; one that leaps has `leap`: { fromX, fromZ, x, z, share } while
 * it is in the air; one with strikes counts those landed in `strikes`.
 * `audience` is who watches it: see `audience.js`. `encore` is what it has charged up: see `encore.js`. `firstSheet` is the sheet it began the run with.
 * `file` is what its runs of The Season have left it, or null on the show: see `seasonFile.js`.
 */
export function createContestant({ id, body, name = null, look = null, sheet = newSheet(), file = null }) {
  const derived = derive(sheet);
  body.applyDerived(derived, sheet.level, { fill: true });
  return {
    id,
    name,
    look,
    intent: createIntent(),
    body,
    sheet,
    firstSheet: sheet,
    derived,
    cooldowns: {},
    cast: null,
    countersign: null, // the glow the last skill of a contract left, { cls, time }: see countersign.js
    held: null, // a press that came too early: see heldPress.js
    swapWaiting: false, // a swap that lets such a press go first: see skillBars.js
    downTime: 0, // seconds down with nobody fighting: see downed.js
    cotRoomId: null, // the room of the last cot they used on this floor, where a death wakes them
    audience: createAudience(),
    encore: { charge: derived.startEncore, act: null },
    file,
    downedBy: null, // the kind of monster that last did
  };
}

/** Say that the four slots changed, if they are not as they were `before`, or if told to say so anyway. */
export function reportLoadout({ events }, { id, sheet: { loadout } }, before, { always = false } = {}) {
  if (always || loadout.some((skillId, slot) => skillId !== before[slot])) {
    events.emit('loadoutChanged', { id, loadout: [...loadout] });
  }
}

/**
 * The only way a sheet changes: set it, work out what follows, give that to the
 * body, and end a cast whose skill is gone. `fill` fills the three bars.
 */
export function changeSheet(ctx, contestant, sheet, { fill = false } = {}) {
  contestant.sheet = sheet;
  contestant.derived = derive(sheet);
  contestant.body.applyDerived(contestant.derived, sheet.level, { fill });
  const { cast, derived } = contestant;
  if (cast?.skillId && !derived.known.includes(cast.skillId)) cancelCast(contestant);
}

/**
 * Change the sheet as a command does, and tell of what follows: slots that changed, or
 * that `always` says to tell of, and the skills newly `learned`.
 */
export function applySheet(ctx, contestant, sheet, { learned = [], always = false } = {}) {
  const before = contestant.sheet.loadout;
  changeSheet(ctx, contestant, sheet);
  reportLoadout(ctx, contestant, before, { always });
  for (const skillId of learned) ctx.events.emit('skillLearned', { id: contestant.id, skillId });
}

/** Give XP, raised by the sheet's perks. A level teaches what it earns and fills all three bars, but in a season none. */
export function awardXp(ctx, contestant, amount) {
  const { sheet, levelsGained, learned } = grantXp(contestant.sheet, Math.round(amount * contestant.derived.xpMult));
  const { id } = contestant;
  const before = contestant.sheet.loadout;
  changeSheet(ctx, contestant, sheet, { fill: levelsGained > 0 && !ctx.game.season });
  reportLoadout(ctx, contestant, before); // A skill learned takes an empty slot.
  if (levelsGained > 0) ctx.events.emit('levelUp', { id, level: sheet.level });
  for (const skillId of learned) ctx.events.emit('skillLearned', { id, skillId });
}
