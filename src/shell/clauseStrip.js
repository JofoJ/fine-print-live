// Clause's one line, along the bottom of the screen over the skill bar.

import { clauseLine } from './clauseLines.js';
import { el } from './dom.js';

const SECONDS = 4;
const LETTERS_PER_SECOND = 90;
/** What may talk over what: a line gives way only to one that matters as much or more. */
const WEIGHT = Object.freeze({ combo: 0, tideTurned: 0, causewayRidden: 0, switchThrown: 0, switchHeld: 0, slammed: 0, lampLit: 0, lampOut: 0, hallGrown: 0, growthCut: 0, rematchWon: 2, voteHelp: 2, voteTrouble: 2, crowdHelped: 2, crowdTroubled: 2, termWarning: 3, termLapsed: 3, contestantDied: 3, liveDrop: 3, classSigned: 3, victory: 3, bossLive: 2, bossCleared: 2, roomLive: 2, blockTaken: 2, gangBroken: 2, raidCalled: 2, raidWon: 2, blockLost: 2, towerUnsealed: 3, hardshipLive: 3, 'neighbour.cart': 2, noticeServed: 3, greenHeld: 2, greenLost: 3, greenRetaken: 2, machineStarted: 2, 'actWon.theirs': 3, 'actWon.last': 3, crewPutOut: 3, starEnters: 3, actWon: 2, vanWaits: 0, headlinerWorked: 0 });
/** What is said of one in particular, `slammed.monster`, matters as much as what is said of any, unless it has a weight of its own. */
const weightOf = (event) => WEIGHT[event] ?? WEIGHT[event.split('.')[0]] ?? 1;
/** Whether the line of one event may be talked over by the line of another. */
export const givesWay = (shown, event) => weightOf(event) >= weightOf(shown);

export function createClauseStrip(parent) {
  const words = el('q');
  const root = el('div', { id: 'clause', hidden: true, role: 'status', 'aria-live': 'polite', data: { ui: 'clause' } },
    el('b', {}, 'Clause'), words);
  parent.append(root);
  const counts = {}; // how often each event has had its line
  let shown = null; // { text, event, since, until }
  let clock = 0;

  function show(event, text) {
    // Longer lines stay longer: about fourteen letters a second is a comfortable read.
    shown = { text, event, since: clock, until: clock + Math.max(SECONDS, text.length / 14) };
    root.setAttribute('aria-label', `Clause: ${text}`);
    root.hidden = false;
  }

  return {
    /** Say the next line there is for an event, and whether it was said. `vars` fills in who and what. */
    say(event, vars) {
      const text = clauseLine(event, counts[event] ?? 0, vars);
      if (!text || (shown && !givesWay(shown.event, event))) return false;
      counts[event] = (counts[event] ?? 0) + 1;
      show(event, text);
      return true;
    },
    /** Say a line somebody else has written, unless something that matters more is up. */
    sayLine(event, text) {
      if (text && (!shown || givesWay(shown.event, event))) show(event, text);
    },
    clear() {
      shown = null;
      root.hidden = true;
    },
    sync(seconds) {
      clock = seconds;
      if (!shown) return;
      if (clock >= shown.until) {
        this.clear();
        return;
      }
      const typed = shown.text.slice(0, Math.ceil((clock - shown.since) * LETTERS_PER_SECOND));
      if (words.textContent !== typed) words.textContent = typed;
      root.classList.toggle('leaving', shown.until - clock < 0.3);
    },
    get text() {
      return shown?.text ?? null;
    },
  };
}
