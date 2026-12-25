// What somebody is saying, or a sign says, along the bottom of the screen, and the key
// that starts it. A question has its answers under it, each with the key that gives it.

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
 * a piece on offer, or a thing to pick up. Either may be null. `race` is that of whoever
 * reads this screen. `onAnswer(place)` hears a click on an answer, by its place in the list.
 */
export function createSpeech(parent, { onAnswer = () => {} } = {}) {
  const name = el('strong');
  const text = el('p');
  const answers = el('ol', { hidden: true });
  const more = el('span');
  const root = el('div', { id: 'speech', data: { ui: 'speech' }, hidden: true, role: 'status', 'aria-live': 'polite' }, name, text, answers, more);
  parent.append(root);
  let shown = '';

  function showAnswers(list) {
    answers.hidden = list.length === 0;
    answers.replaceChildren(...list.map(({ text: says }, place) => {
      const press = el('button', { type: 'button', tabIndex: -1 }, el('kbd', {}, String(place + 1)), says);
      press.addEventListener('mousedown', (event) => event.preventDefault()); // The keys stay with the floor.
      press.addEventListener('click', () => onAnswer(place));
      return el('li', {}, press);
    }));
  }

  return {
    sync(reading, inReach, race = null) {
      const key = reading ? JSON.stringify([reading.id, reading.line, reading.text, reading.answers]) : inReach?.id ?? '';
      if (key === shown) return;
      shown = key;
      root.hidden = key === '';
      const offered = !reading && inReach?.kind === 'offer';
      root.classList.toggle('hint', !reading && !offered);
      root.classList.toggle('best', offered && suitsRace(inReach.gearId, race));
      if (root.hidden) return;
      showAnswers(reading?.answers ?? []);
      if (offered) {
        name.textContent = GEAR[inReach.gearId].name;
        text.textContent = offerWords(inReach, race);
        more.textContent = 'E  take, and leave the others';
        return;
      }
      name.textContent = (reading ?? inReach).name;
      text.textContent = reading?.text ?? '';
      if (reading?.answers) more.textContent = 'E  leave it';
      else if (reading) more.textContent = reading.line + 1 < reading.of ? 'E  more' : 'E  close';
      else more.textContent = { sign: 'E  read', find: 'E  take' }[inReach.kind] ?? 'E  talk';
    },
  };
}
