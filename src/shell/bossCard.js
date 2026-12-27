// The words of a boss's moments: its name as it comes on, a change of terms, its end. They
// stand under the bar with its Health for a moment, take no click and hold nothing up. In a
// fight they are small and soon gone, as the end of a warning may lie under them.

import { el } from './dom.js';

const CARDS = Object.freeze({
  enters: { over: 'The other party', seconds: 1.4 },
  phase: { over: 'Terms amended', seconds: 1.2 },
  defeated: { over: 'Terminated for cause', seconds: 3 },
});
const LEAVES = 0.35;
const STYLE = `
#boss-card { position: absolute; top: 4.1em; left: 0; right: 0; display: grid; justify-items: center; text-align: center; pointer-events: none; animation: boss-in 0.3s ease-out; transition: opacity ${LEAVES}s; }
#boss-card[hidden] { display: none; }
#boss-card.leaving { opacity: 0; }
/* The next notice waits for it, in floorUi.js. One that was up already makes room. */
#ui:has(#boss-card:not([hidden])) #notice { top: 12em; }
#boss-card small { color: var(--brass); font-size: 1em; font-weight: 700; letter-spacing: 0.25em; text-transform: uppercase; text-shadow: 0 0.1em 0.3em #000, 0 0 0.6em #000; }
#boss-card strong { color: var(--gold); font-size: 1.9em; line-height: 1.1; text-shadow: 0.07em 0.07em 0 #000, 0 0 0.4em #000; }
#boss-card.phase strong { font-size: 1.5em; color: #ff9a5a; }
#boss-card.defeated strong { font-size: 2.6em; text-decoration: line-through; text-decoration-thickness: 0.09em; text-decoration-color: rgba(255, 246, 224, 0.75); }
@keyframes boss-in { from { opacity: 0; transform: scale(1.12); } }
@media (prefers-reduced-motion: reduce) { #boss-card { animation: none; } }`;

export function createBossCard(parent) {
  const root = el('div', { id: 'boss-card', hidden: true, data: { ui: 'boss-card' } });
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);
  parent.append(root);
  let [from, until] = [0, 0];
  return {
    show(kind, name, seconds) {
      const card = CARDS[kind];
      if (!card || !name) return;
      [from, until] = [seconds, seconds + card.seconds];
      root.replaceChildren(el('small', {}, card.over), el('strong', {}, name));
      root.className = kind;
      root.hidden = false;
    },
    sync(seconds, playing) {
      if (root.hidden) return;
      if (!playing || seconds >= until || seconds < from) root.hidden = true;
      root.classList.toggle('leaving', until - seconds < LEAVES);
    },
  };
}
