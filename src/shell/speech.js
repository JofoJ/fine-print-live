// What somebody is saying, or a sign says, along the bottom of the screen, and the key
// that starts it.

import { GEAR, RACES } from '../game/content/index.js';
import { suitsRace } from '../game/gearDrops.js';
import { articleFor } from './clauseLines.js';
import { el } from './dom.js';
import { gearLines } from './panels/words.js';

/** What the prompt says of a piece on offer: whose it is best for, and what it does. */
export function offerWords({ gearId }, race) {
  const does = gearLines(gearId).join(' · ');
  return suitsRace(gearId, race) ? `★ Best for ${articleFor(RACES[race].name)} ${RACES[race].name}. ${does}` : does;
}

/**
 * `sync` takes the line from InteractableSystem.readingOf, and what is in reach: a speaker,
 * or a piece on offer. Either may be null. `race` is that of whoever reads this screen.
 */
export function createSpeech(parent) {
  const name = el('strong');
  const text = el('p');
  const more = el('span');
  const root = el('div', { id: 'speech', data: { ui: 'speech' }, hidden: true, role: 'status', 'aria-live': 'polite' }, name, text, more);
  parent.append(root);
  let shown = '';
  return {
    sync(reading, inReach, race = null) {
      const key = reading ? `${reading.id}:${reading.line}` : inReach?.id ?? '';
      if (key === shown) return;
      shown = key;
      root.hidden = key === '';
      const offered = !reading && inReach?.kind === 'offer';
      root.classList.toggle('hint', !reading && !offered);
      root.classList.toggle('best', offered && suitsRace(inReach.gearId, race));
      if (root.hidden) return;
      if (offered) {
        name.textContent = GEAR[inReach.gearId].name;
        text.textContent = offerWords(inReach, race);
        more.textContent = 'E  take, and leave the others';
        return;
      }
      name.textContent = (reading ?? inReach).name;
      text.textContent = reading?.text ?? '';
      if (reading) more.textContent = reading.line + 1 < reading.of ? 'E  more' : 'E  close';
      else more.textContent = inReach.kind === 'sign' ? 'E  read' : 'E  talk';
    },
  };
}
