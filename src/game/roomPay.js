// What a live room holds for those who clear it. Each kill adds its worth to `room.pay`;
// the clear pays it all out, and a death or a way out loses it.

import { awardXp } from './contestants.js';
import { ITEMS, MONSTERS, hasId, liveRecord } from './content/index.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';

/** Whose worth the monsters of the generated floor have. */
const STAND_INS = Object.freeze({ skeleton: 'intern', rat: 'chair', slime: 'reply_all' });

/** `gold` is [{ x, z, amount }], `items` [{ x, z, itemId }] and `key` { x, z } or null. */
export function createPay() {
  return { xp: 0, gold: [], items: [], key: null };
}

/** What a kind of monster is worth: { xp, gold: [least, most], drops: [{ item, chance }] }. */
export function worthOf(kind) {
  const id = STAND_INS[kind] ?? kind;
  const copied = hasId(MONSTERS, id) ? MONSTERS[id] : null;
  const { xp = 0, gold = [0, 0] } = LIVE_MONSTERS[id] ?? copied ?? {};
  return { xp, gold, drops: copied?.drops ?? [] };
}

/** Add a kill to what the room holds. `goldMult` is the killer's; `times` is how much more than usual it is worth. */
export function earn(pay, { kind, x, z }, { rng, goldMult = 1, times = { xp: 1, gold: 1 } }) {
  const { xp, gold, drops } = worthOf(kind);
  pay.xp += xp * times.xp;
  const amount = Math.round(rng.int(...gold) * goldMult * times.gold);
  if (amount > 0) pay.gold.push({ x, z, amount });
  for (const { item, chance } of drops) {
    const dropped = rng.chance(chance); // Rolled for one that is not live too, so the rest fall as they did.
    if (dropped && liveRecord(ITEMS, item)) pay.items.push({ x, z, itemId: item });
  }
}

/**
 * Pay out what the room holds, and leave it holding nothing: the XP to every contestant,
 * the rest onto the floor where it was earned, through `drop.gold`, `drop.item` and `drop.key`.
 */
export function payOut(ctx, room, contestants, drop) {
  const { xp, gold, items, key } = room.pay;
  room.pay = createPay();
  for (const { x, z, amount } of gold) drop.gold(x, z, amount);
  for (const { x, z, itemId } of items) drop.item(x, z, itemId);
  if (key) drop.key(key.x, key.z);
  ctx.events.emit('roomPaid', {
    roomId: room.id, xp, gold: gold.reduce((sum, { amount }) => sum + amount, 0), items: items.map(({ itemId }) => itemId),
  });
  if (xp > 0) for (const contestant of contestants) awardXp(ctx, contestant, xp);
}
