// What a contestant holds: the pack, the locker and the belt. Pure, like sheet.js:
// each function returns a new sheet, or null when it cannot do what it is asked.
// A count that reaches 0 leaves its table.

import { ITEMS, hasId } from './content/index.js';

/** The most of one item the pack holds. The rest go to the locker, which has no end. */
export const MAX_CARRIED = 3;

export function countOf(counts, itemId) {
  return Object.hasOwn(counts, itemId) ? counts[itemId] : 0;
}

/** The table with this many more of an item, or fewer. */
function changed(counts, itemId, by) {
  const next = { ...counts, [itemId]: countOf(counts, itemId) + by };
  if (next[itemId] <= 0) delete next[itemId];
  return next;
}

/** The belt with an item in its place, if what is there has run out. */
function refilled({ belt, items }, itemId) {
  const { use } = ITEMS[itemId];
  if (!Object.hasOwn(belt, use) || (belt[use] && countOf(items, belt[use]) > 0)) return belt;
  return { ...belt, [use]: itemId };
}

/**
 * One more of an item, as { sheet, to: 'pack' | 'locker' }, or null for no such item. One
 * for the pack goes on the belt too when its place there is empty or has run out.
 */
export function addItem(sheet, itemId) {
  if (!hasId(ITEMS, itemId)) return null;
  if (countOf(sheet.items, itemId) < MAX_CARRIED) {
    return { sheet: { ...sheet, items: changed(sheet.items, itemId, 1), belt: refilled(sheet, itemId) }, to: 'pack' };
  }
  return { sheet: { ...sheet, locker: changed(sheet.locker, itemId, 1) }, to: 'locker' };
}

/** One fewer in the pack. */
export function spendItem(sheet, itemId) {
  if (!hasId(ITEMS, itemId) || countOf(sheet.items, itemId) < 1) return null;
  return { ...sheet, items: changed(sheet.items, itemId, -1) };
}

/** One from the pack to the locker. */
export function stowItem(sheet, itemId) {
  const spent = spendItem(sheet, itemId);
  return spent && { ...spent, locker: changed(sheet.locker, itemId, 1) };
}

/** One from the locker to the pack, if the pack has room for it. */
export function takeItem(sheet, itemId) {
  if (!hasId(ITEMS, itemId) || countOf(sheet.locker, itemId) < 1 || countOf(sheet.items, itemId) >= MAX_CARRIED) return null;
  return { ...sheet, locker: changed(sheet.locker, itemId, -1), items: changed(sheet.items, itemId, 1) };
}

/** Carried gold changed by a whole amount, or null when that is more than there is. */
export function changeGold(sheet, by) {
  if (!Number.isInteger(by) || sheet.gold + by < 0) return null;
  return { ...sheet, gold: sheet.gold + by };
}
