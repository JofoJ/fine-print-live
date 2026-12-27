// What a skill costs and out of what: Stamina, MP, `hp`, which is a share of maximum
// Health, or `gold`. Whoever is short of gold pays the rest in Health. Neither of the
// last two takes a contestant's last point.

import { modsOf } from './power.js';

/** Health for each piece of gold that is missing. */
const HEALTH_PER_GOLD = 0.4;

/** The number to print: gold, or points of the bar it comes out of. */
export function costOf({ pays, cost }, body) {
  if (pays === 'mp') return Math.round(cost * (modsOf(body).mpCost ?? 1));
  return pays === 'hp' ? Math.max(1, Math.round(cost * body.maxHp)) : cost;
}

/** What paying it takes, by where it is taken from. */
function billOf(record, { body, sheet }) {
  const cost = costOf(record, body);
  if (record.pays === 'hp') return { hp: cost };
  if (record.pays !== 'gold') return { [record.pays]: cost };
  const gold = Math.min(cost, sheet.gold);
  return { gold, hp: Math.round((cost - gold) * HEALTH_PER_GOLD) };
}

/** Whether a contestant could pay for a skill now. Health and gold always stretch: the last point stays. */
export function canPay(record, contestant) {
  if (record.pays === 'hp' || record.pays === 'gold') return true;
  return contestant.body[record.pays] >= costOf(record, contestant.body);
}

/** Pay for a skill. False, and nothing paid, when a bar is short. `changeGold` takes gold off the sheet. */
export function pay(record, contestant, changeGold) {
  if (!canPay(record, contestant)) return false;
  const { body } = contestant;
  const { hp = 0, gold = 0, ...bars } = billOf(record, contestant);
  for (const [bar, cost] of Object.entries(bars)) body.spend(bar, cost);
  if (hp > 0) body.bleed(hp);
  if (gold > 0) changeGold(gold);
  return true;
}
