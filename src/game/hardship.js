// The Hardship Clause: what the show gives whoever keeps falling in one room. A retry is
// poorer than the first try, with the gold and the heals gone, so somebody who falls three
// times in a room could stay stuck there. From the fourth try its monsters' hits are worth
// less, and whoever wakes has two heals to their name. It ends when the room is cleared.
//
// What it keeps is on `game.hardship`, plain data: `falls`, room id -> how often everybody
// went down there, and `drunk`, contestant id -> the heals used up since they last woke. No
// save has it.

import { ITEMS } from './content/index.js';
import { byFloor } from './content/live/segments.js';
import { changeSheet } from './contestants.js';
import { addItem, countOf } from './pack.js';

export const HARDSHIP = Object.freeze({
  after: 3, // falls in a room before anything is given
  worth: Object.freeze([0.8, 0.6, 0.5]), // of a hit, on the try after that many falls, and one more, and any more
  heals: 2,
  // What is given to one whose belt has no heal on it: the plain one of that floor's shop.
  heal: Object.freeze({ 1: 'stale_bagel', 4: 'healing_potion' }),
});

export const createHardship = () => ({ falls: {}, drunk: {} });

/** What a monster's hit is worth after so many falls in its room. */
export function worthAfter(falls) {
  const { after, worth } = HARDSHIP;
  return falls < after ? 1 : worth[Math.min(falls - after, worth.length - 1)];
}

const isHeal = (id) => ITEMS[id]?.use === 'restorative' && ITEMS[id].effects.some(({ kind, hp }) => kind === 'restore' && hp > 0);

/** The heals a sheet has anywhere, in the pack or the locker. */
export const healsOf = ({ items, locker }) => [...Object.keys(items), ...Object.keys(locker)]
  .filter((id, i, all) => all.indexOf(id) === i && isHeal(id))
  .reduce((sum, id) => sum + countOf(items, id) + countOf(locker, id), 0);

export function installHardship(ctx) {
  const { game, combat, events, rooms } = ctx;
  const fallsIn = (room) => (room && !room.encore ? game.hardship.falls[room.id] ?? 0 : 0);

  // Every hit of a monster's goes by here, and no status's: burning and bleeding stay as they are.
  combat.terms.push((source, target) => (
    source?.side === 'monster' && target.side === 'contestant' ? worthAfter(fallsIn(rooms.fightOf(target))) : 1));

  /**
   * Fill up one contestant's heals. The first time is a gift. After that only what was used up is
   * made good, or heals could be sold, the gold banked, and a fall would pay.
   */
  function restock(contestant, falls) {
    const { sheet } = contestant;
    const short = HARDSHIP.heals - healsOf(sheet);
    const count = falls === HARDSHIP.after ? short : Math.min(short, game.hardship.drunk[contestant.id] ?? 0);
    if (count <= 0) return;
    const { restorative } = sheet.belt;
    const given = isHeal(restorative) ? restorative : byFloor(HARDSHIP.heal, game.floorNumber);
    let next = sheet;
    for (let i = 0; i < count; i += 1) next = addItem(next, given).sheet;
    changeSheet(ctx, contestant, next);
  }

  events.on('itemUsed', ({ id, itemId, saved }) => {
    if (saved || !isHeal(itemId)) return;
    const { drunk } = game.hardship;
    drunk[id] = (drunk[id] ?? 0) + 1;
  });
  // Sent once everybody is down, for the room as a whole, so that it is the same for all of them.
  events.on('roomReset', ({ roomId, fell }) => {
    if (!fell) return; // A raid that nobody came to: turf.js.
    const { falls } = game.hardship;
    falls[roomId] = (falls[roomId] ?? 0) + 1;
    if (falls[roomId] >= HARDSHIP.after) for (const contestant of game.contestants) restock(contestant, falls[roomId]);
    game.hardship.drunk = {};
  });
  events.on('roomCleared', ({ roomId }) => { delete game.hardship.falls[roomId]; });
  events.on('floorChanged', () => { game.hardship = createHardship(); }); // Room ids are the floor's own.
}

/** Whether a room that goes live now is the first to be eased, which the contestants are told once. */
export const isFirstEased = ({ hardship }, roomId) => hardship.falls[roomId] === HARDSHIP.after;
