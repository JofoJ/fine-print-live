// Favours: small jobs that people of a floor want done. What each one is, is data, in
// content/live/people. A contestant takes one with an answer, and whoever asked pays for it.
//
//   beat    { monster, count }     so many of a kind, whoever puts them down, since the floor began
//   bring   { thing, look, room, lies }  it lies in that room once the room is cleared. `lies` is where in it, as
//                                  shares of the room from its middle, for a room whose usual place is hidden
//   visit   { people, anew }       talk to each of them, or read a sign, by its id. `anew` is once it
//                                  is asked, and not before: with a sign it always is
//   clear   { room, within, standing }   within so many seconds; without going down
//
// A room is named, or is 'key' or 'exit'. Each favour can be finished whatever has happened,
// or it is not offered: not where the floor has no such room or person, or fewer of the
// monster than are wanted, dead ones included. A room that has to be cleared a certain way is
// not offered once it is cleared, and one cleared any other way still pays, but `short`.
//
// The state of a favour is
//   open    it can be taken               met    it could be, and is done already
//   taken   it is being done              gone   it can no longer be taken
//   ready   it is done, and not yet paid  short  so it is, but not as it was asked
//   done    it is paid
// Those from `taken` on are kept on the contestant's sheet, as { state, seen } by id, so they
// go where it goes. All of them are of this floor: what lasts longer is the record.

import { awardXp, applySheet } from './contestants.js';
import { FAVOURS, PEOPLE } from './content/live/people/index.js';
import { MONSTERS, hasId } from './content/index.js';
import { gainGear } from './gearDrops.js';
import { addItem } from './pack.js';
import { favourEntry, writeRecord } from './record.js';

/** The states of a favour that is done and not yet paid. */
export const OWED = Object.freeze(['ready', 'short']);

const slainOf = (slain, { monster }) => slain[monster] ?? 0;

/** Whether a favour's floor has all that it needs. */
const canBeDone = ({ kind, monster, count, people, room }, { countOf, isHere, roomState }) => (
  kind === 'beat' ? countOf(monster) >= count : kind === 'visit' ? people.every(isHere) : roomState(room) !== null);

/**
 * The state of a favour for one contestant. Of the floor, `slain` counts the kills by kind and
 * `countOf(monster)` adds those still to come, `roomState(name)` is a room's or null, and
 * `isHere(id)` says whether a person is on it.
 */
export function stateOfFavour(id, { sheet: { favours, talks } }, facts) {
  const favour = FAVOURS[id];
  if (!favour) throw new TypeError(`No such favour: ${id}`);
  if (favours[id]) return favours[id].state;
  if (favour.floor !== facts.floor || !canBeDone(favour, facts)) return 'gone';
  if (favour.kind === 'beat' && slainOf(facts.slain, favour) >= favour.count) return 'met';
  if (favour.kind === 'visit' && !favour.anew && favour.people.every((personId) => talks[personId])) return 'met';
  if (favour.kind === 'clear' && facts.roomState(favour.room) === 'cleared') return 'gone';
  return 'open';
}

/** What is left to do, in a few words, for the HUD. */
function goalOf(favour, { state, seen }, slain) {
  if (OWED.includes(state)) return `Go back to ${PEOPLE[favour.from].short ?? PEOPLE[favour.from].name}`;
  if (favour.kind === 'beat') {
    const left = Math.max(0, favour.count - slainOf(slain, favour));
    const { name } = MONSTERS[favour.monster];
    return favour.goal ?? `Put down ${left} more: ${name}`;
  }
  if (favour.kind === 'visit' && favour.people.length > 1) return `${favour.goal} (${seen.length} of ${favour.people.length})`;
  return favour.goal;
}

/** Put a favour at a state. A sheet is never changed in place. */
export function setFavour(contestant, id, entry) {
  const { sheet } = contestant;
  contestant.sheet = { ...sheet, favours: { ...sheet.favours, [id]: { ...sheet.favours[id], ...entry } } };
}

/** The favours a contestant has on hand, as [{ id, name, text, ready }], the oldest first. */
export function favourLines({ sheet: { favours } }, slain) {
  return Object.entries(favours).filter(([, { state }]) => state !== 'done').map(([id, entry]) => ({
    id, name: FAVOURS[id].name, text: goalOf(FAVOURS[id], entry, slain), ready: entry.state !== 'taken',
  }));
}

/** Hand something over: { gold, items: { id: count }, gear, xp }, any of which may be left out. */
export function handOver(ctx, contestant, { gold = 0, items = {}, gear = null, xp = 0 }) {
  let sheet = { ...contestant.sheet, gold: contestant.sheet.gold + gold };
  for (const [itemId, count] of Object.entries(items)) {
    for (let i = 0; i < count; i += 1) ({ sheet } = addItem(sheet, itemId));
  }
  applySheet(ctx, contestant, sheet);
  if (gear) gainGear(ctx, contestant, gear, { from: 'favour' });
  if (xp > 0) awardXp(ctx, contestant, xp);
}

/** Pay a favour that is done. `sent` is one that was paid after its contestant had left. */
export function payFavour(ctx, contestant, id, { sent = false } = {}) {
  const favour = FAVOURS[id];
  const short = contestant.sheet.favours[id].state === 'short';
  const pay = short ? favour.short : favour.pay;
  setFavour(contestant, id, { state: 'done' });
  handOver(ctx, contestant, pay);
  writeRecord(ctx.game, favourEntry(favour.floor, id));
  ctx.events.emit('favourPaid', { id: contestant.id, favourId: id, short, sent, pay: structuredClone(pay) });
}

/** The states a sheet keeps. The others follow from the floor. */
const KEPT = Object.freeze(['taken', ...OWED, 'done']);

/** A sheet's `favours` as they come from a save: { id: { state, seen } }, or null for a wrong type. One the game no longer has is left out. */
export function readFavours(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const entries = Object.entries(raw);
  const ok = entries.every(([, entry]) => entry && KEPT.includes(entry.state)
    && Array.isArray(entry.seen) && entry.seen.every((id) => typeof id === 'string'));
  return ok ? Object.fromEntries(entries.filter(([id]) => hasId(FAVOURS, id)).map(([id, { state, seen }]) => (
    [id, { state, seen: seen.filter((personId) => FAVOURS[id].people?.includes(personId)) }]))) : null;
}
