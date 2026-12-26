// What to do about a boss's move that is unlike the rest: a few words under the bar with
// its Health while it winds up, and for one that can be stopped, how much is still to do.
// The words are the move's own `hint`, in content/live.

import { moveOf } from '../game/content/live/monsters.js';
import { el } from './dom.js';

const STYLE = `
#boss-hint { position: absolute; top: 8.6em; left: 50%; display: grid; gap: 0.4em; padding: 0.4em 1em 0.45em; background: rgba(14, 12, 19, 0.9); border-bottom: 3px solid #ff9a5a; color: var(--gold); font-weight: 700; text-align: center; width: max-content; max-width: calc(100% - 1.2em); box-sizing: border-box; transform: translateX(-50%); pointer-events: none; }
#boss-hint[hidden], #boss-hint .left[hidden] { display: none; }
#boss-hint .left { height: 0.5em; background: #3a2b20; }
#boss-hint .left i { display: block; height: 100%; background: #ff9a5a; }`;

/** The hint for the move that somebody is winding up, a boss before any other, { text, left }, or null. `left` is the share still to do, or null. */
export function hintFor(enemies) {
  const winding = [...enemies].filter(({ alive, state }) => alive && state === 'windup');
  for (const enemy of [...winding.filter(({ boss }) => boss), ...winding.filter(({ boss }) => !boss)]) {
    const move = moveOf(enemy.kind, enemy.move);
    if (!move?.hint) continue;
    const left = move.breakable ? (enemy.hp - enemy.breakAt) / (move.breakable.share * enemy.maxHp) : null;
    return { text: move.hint, left: left === null ? null : Math.max(0, Math.min(1, left)) };
  }
  return null;
}

export function createBossHint(parent) {
  const words = el('span');
  const fill = el('i');
  const left = el('div', { className: 'left' }, fill);
  const root = el('div', { id: 'boss-hint', hidden: true, role: 'status', data: { ui: 'boss-hint' } }, words, left);
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);
  parent.append(root);
  return {
    sync(hint) {
      root.hidden = !hint;
      if (!hint) return;
      if (words.textContent !== hint.text) words.textContent = hint.text;
      left.hidden = hint.left === null;
      fill.style.width = `${Math.round((hint.left ?? 0) * 100)}%`;
    },
  };
}
