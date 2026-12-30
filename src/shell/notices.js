// The notices along the top of the screen: a level, a skill, a milestone, a room paid. They
// come one at a time, and wait for the end of a fight or for a panel to shut.

import { el } from './dom.js';

const SECONDS = 2.6;
const MOST = 6;

export function createNotices(parent) {
  const root = el('div', { id: 'notice', hidden: true, role: 'status', data: { ui: 'notice' } });
  parent.append(root);
  let queue = []; // { kind, title, text, icon() }
  let shown = null;
  let until = 0;
  let clock = 0;
  const said = [];

  function show(notice) {
    shown = notice;
    until = clock + (notice.seconds ?? SECONDS);
    said.push(notice.title);
    root.className = notice.kind;
    root.replaceChildren(...[notice.icon?.(), el('div', {}, el('strong', {}, notice.title), notice.text ? el('p', {}, notice.text) : null)].filter(Boolean));
    root.hidden = false;
  }

  function hide() {
    shown = null;
    root.hidden = true;
  }

  return {
    /** `kind` colours it and lets `drop` find it. A kind already waiting may say it for both: `join(before)` returns the new one. */
    push(notice) {
      const at = queue.findIndex(({ kind }) => kind === notice.kind);
      if (at >= 0 && notice.join) queue[at] = { ...notice, ...notice.join(queue[at]) };
      else queue.push(notice);
      if (queue.length > MOST) queue.shift();
    },
    /** Take back what is waiting of a kind. */
    drop(kind) {
      queue = queue.filter((notice) => notice.kind !== kind);
    },
    clear() {
      queue = [];
      hide();
    },
    /** `hold` keeps the next one back: a fight is on, or something covers the floor. */
    sync(seconds, { hold }) {
      if (seconds < clock) until = 0; // a new run starts the clock again
      clock = seconds;
      if (shown && clock >= until) hide();
      if (!shown && !hold && queue.length > 0) show(queue.shift());
      root.classList.toggle('leaving', Boolean(shown) && until - clock < 0.25);
    },
    get text() { return shown ? [shown.title, shown.text].filter(Boolean).join(' / ') : null; },
    /** Every title there has been, for a test. */
    get said() { return [...said]; },
  };
}
