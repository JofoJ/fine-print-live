// Which line of Clause's belongs to what a gravity switch does: gravity.js. The words are in
// clauseLines.js, and floorUi.js says each of them once.

import { LIVE_MONSTERS } from '../game/content/live/monsters.js';

/** The line for one of its events, as { event, vars }, `vars` who it is about. Null for what goes without saying. */
export function gravityLine(type, event, contestants, kinds = LIVE_MONSTERS) {
  const named = (id) => contestants.find((contestant) => contestant.id === id);
  const about = (line, id) => ({ event: line, vars: { name: named(id)?.name ?? undefined } });
  switch (type) {
    // One that a monster throws is its own affair.
    case 'switchThrown': return named(event.by) ? about(type, event.by) : null;
    // To press twice is to be told to wait. To press after somebody else is a disagreement.
    case 'switchHeld': return event.by !== event.id && named(event.by) ? about(type, event.id) : null;
    case 'slammed': return event.contestant ? about('slammed.contestant', event.targetId)
      : { event: 'slammed.monster', vars: { monster: kinds[event.kind]?.name } };
    default: return null;
  }
}

/** The boss whose count has come to nothing, and who is at what comes of it. Or null. */
export function countedOut(enemies, kinds = LIVE_MONSTERS) {
  for (const enemy of enemies) {
    const { counts } = kinds[enemy.kind] ?? {};
    if (counts && enemy.alive && enemy.state !== 'chase' && [counts.light, counts.heavy].includes(enemy.move)) return enemy;
  }
  return null;
}
