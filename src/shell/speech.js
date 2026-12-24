// What somebody is saying, or a sign says, along the bottom of the screen, and the key
// that starts it.

import { el } from './dom.js';

/** `sync` takes the line from InteractableSystem.readingOf, and the speaker in reach, either of them null. */
export function createSpeech(parent) {
  const name = el('strong');
  const text = el('p');
  const more = el('span');
  const root = el('div', { id: 'speech', data: { ui: 'speech' }, hidden: true, role: 'status', 'aria-live': 'polite' }, name, text, more);
  parent.append(root);
  let shown = '';
  return {
    sync(reading, inReach) {
      const key = reading ? `${reading.id}:${reading.line}` : inReach?.id ?? '';
      if (key === shown) return;
      shown = key;
      root.hidden = key === '';
      root.classList.toggle('hint', !reading);
      if (root.hidden) return;
      name.textContent = (reading ?? inReach).name;
      text.textContent = reading?.text ?? '';
      if (reading) more.textContent = reading.line + 1 < reading.of ? 'E  more' : 'E  close';
      else more.textContent = inReach.kind === 'sign' ? 'E  read' : 'E  talk';
    },
  };
}
