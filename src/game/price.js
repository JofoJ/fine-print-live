// What some of a season's doors ask before they open: Health, gold or an Addendum. It is on the
// contract as { kind, share } or { kind, amount }, and everyone still standing pays it.

import { changeSheet } from './contestants.js';
import { ADDENDUM_SLOTS, addendumById } from './content/live/addenda.js';
import { changeGold } from './pack.js';

/** The Addendum that would be given up: the least rare, and of those the one whose slot comes first. Null with none. */
export function givenUp({ addenda = {} }) {
  const held = Object.keys(ADDENDUM_SLOTS).filter((slot) => addenda[slot]).map((slot) => ({ slot, ...addenda[slot] }));
  return held.reduce((least, each) => (least && least.rarity <= each.rarity ? least : each), null);
}

/** What a share of Health comes to. */
const bloodOf = ({ share }, { maxHp }) => Math.round(maxHp * share);

/** Whether a contestant has what a door asks. Nobody pays with the last of their Health. */
export function canPay(price, { body, sheet }) {
  if (!price) return true;
  if (price.kind === 'health') return body.hp > bloodOf(price, body);
  if (price.kind === 'gold') return sheet.gold >= price.amount;
  return givenUp(sheet) !== null;
}

/** What a door asks, as it is said to one contestant. */
export function priceName(price, { sheet }) {
  if (price.kind === 'health') return `${Math.round(price.share * 100)}% of your Health`;
  if (price.kind === 'gold') return `${price.amount} gold`;
  const given = givenUp(sheet);
  return given ? addendumById(given.id).name : 'an Addendum';
}

/** Take it from everyone standing, and say so. */
export function takePrice(ctx, price) {
  if (!price) return;
  for (const contestant of ctx.game.contestants) {
    const { id, body, sheet } = contestant;
    if (!body.alive) continue;
    const paid = priceName(price, contestant);
    if (price.kind === 'health') body.bleed(bloodOf(price, body));
    else if (price.kind === 'gold') changeSheet(ctx, contestant, changeGold(sheet, -price.amount));
    else {
      const { [givenUp(sheet).slot]: gone, ...addenda } = sheet.addenda;
      changeSheet(ctx, contestant, { ...sheet, addenda });
    }
    ctx.events.emit('pricePaid', { id, kind: price.kind, paid });
  }
}
