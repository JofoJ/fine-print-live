// What somebody is saying, or a sign says, along the bottom of the screen, and the key
// that starts it.

import { GEAR, RACES } from '../game/content/index.js';
import { suitsRace } from '../game/gearDrops.js';
import { deskOf } from './deskWords.js';
import { el } from './dom.js';
import { gearLines } from './panels/words.js';

/** What the prompt says of a piece on offer: whose it is best for, and what it does. */
export function offerWords({ gearId }, race) {
  const does = gearLines(gearId).join(' · ');
  return suitsRace(gearId, race) ? `★ Best for a ${RACES[race].name}. ${does}` : does;
}

/** What it says at a desk: whose it is, and what they are about. */
export function deskPrompt(offer) {
  const { sponsor, name, theme } = deskOf([offer]);
  return { name, text: sponsor ? `${theme}. ${sponsor.deals}` : `${theme}.` };
}

/**
 * `sync` takes the line from InteractableSystem.readingOf, and what is in reach: a speaker,
 * or a thing on offer. Either may be null. `sheet` is that of whoever reads this screen, and
 * `press` the name of the key that takes, reads and talks.
 */
export function createSpeech(parent) {
  const name = el('strong');
  const text = el('p');
  const more = el('span');
  const root = el('div', { id: 'speech', data: { ui: 'speech' }, hidden: true, role: 'status', 'aria-live': 'polite' }, name, text, more);
  parent.append(root);
  let shown = '';
  return {
    sync(reading, inReach, { race = null } = {}, press = 'E') {
      const key = reading ? `${reading.id}:${reading.line}` : inReach?.id ?? '';
      if (`${press} ${key}` === shown) return;
      shown = `${press} ${key}`;
      root.hidden = key === '';
      const offered = !reading && inReach?.kind === 'offer';
      root.classList.toggle('hint', !reading && !offered);
      root.classList.toggle('best', offered && Boolean(inReach.gearId) && suitsRace(inReach.gearId, race));
      if (root.hidden) return;
      if (offered) {
        const words = inReach.desk ? deskPrompt(inReach) : { name: GEAR[inReach.gearId].name, text: offerWords(inReach, race) };
        name.textContent = words.name;
        text.textContent = words.text;
        more.textContent = inReach.desk ? `${press}  see what is on the desk` : `${press}  take, and leave the others`;
        return;
      }
      name.textContent = (reading ?? inReach).name;
      text.textContent = reading?.text ?? '';
      if (reading) more.textContent = reading.line + 1 < reading.of ? `${press}  more` : `${press}  close`;
      else more.textContent = inReach.kind === 'sign' ? `${press}  read` : `${press}  talk`;
    },
  };
}
