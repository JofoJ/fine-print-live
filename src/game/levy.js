// Gold a monster takes off whoever it hits. It is on the monster until somebody beats it, and
// is paid back then: see loot.js. What is in the bank is not on anybody, and cannot be taken.

import { changeSheet } from './contestants.js';

/**
 * Take a `share` of a contestant's gold, `least` of it at least, and with `mends` give the
 * monster that much of its Health for it. `source` may be what a field keeps of a monster, and `as` is
 * the event that tells of it.
 */
export function levy(ctx, source, { id }, { share, least, mends = 0, as = 'repossessed' }) {
  const enemy = ctx.combat.byId(source?.id);
  const contestant = ctx.game?.contestants.find((entry) => entry.id === id);
  const gold = contestant?.sheet.gold ?? 0;
  const amount = Math.min(gold, Math.max(least, Math.round(gold * share)));
  if (amount <= 0 || !enemy?.alive) return;
  changeSheet(ctx, contestant, { ...contestant.sheet, gold: gold - amount });
  enemy.taken += amount;
  ctx.events?.emit(as, { id, enemyId: enemy.id, amount, x: enemy.x, z: enemy.z });
  if (mends > 0) ctx.combat.heal(enemy, Math.round(enemy.maxHp * mends));
}
