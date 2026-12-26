// Which line of Clause's belongs to what happens to the lamps and the leaves of Floor 13: growth.js, and
// perennial.js for its last boss. The words are in clauseLines.js, and floorUi.js says each of them once.

import { LIVE_MONSTERS } from '../game/content/live/monsters.js';

/** What there is to say something about, and is told of by an event. */
export const GROWTH_EVENTS = Object.freeze(['lampLit', 'lampOut', 'hallGrown', 'growthCut', 'leavesTook', 'plantsDazzled', 'bossWilted', 'bossRegrown']);

/** The line for one of those, as { event, vars }, `vars` who it is about. Null for what goes without saying. */
export function growthLine(type, event, contestants, kinds = LIVE_MONSTERS) {
  switch (type) {
    case 'lampLit': {
      const lighter = contestants.find(({ id }) => id === event.by);
      // A room that is won lights its own, by nobody: that has been said. A lamp by a bed is one less for her to come up in.
      return lighter ? { event: event.bed ? 'lampLit.bed' : type, vars: { name: lighter.name } } : null;
    }
    // The oldest goes out as there is only power for so many. Any other has been put out by somebody.
    case 'lampOut': return { event: event.why === 'power' ? type : 'lampOut.put', vars: {} };
    case 'bossWilted':
    case 'bossRegrown': return { event: type, vars: { monster: kinds[event.kind]?.name } };
    default: return { event: type, vars: {} };
  }
}
