// What somebody is saying, or a sign says, along the bottom of the screen, and the key
// that starts it. A question has its answers under it, each with the key that gives it.

import { GEAR, RACES } from '../game/content/index.js';
import { suitsRace } from '../game/arms.js';
import { nameFor } from '../input/keys.js';
import { articleFor } from './clauseLines.js';
import { deskOf } from './deskWords.js';
import { el } from './dom.js';
import { changeTags, keyFor, swingIcon } from './panels/kit.js';
import { gearLines, offerChanges } from './panels/words.js';

/** What the prompt says of a piece on offer: whose it is best for, and what it does. */
export function offerWords({ gearId }, race) {
  const does = gearLines(gearId).join(' · ');
  return suitsRace(gearId, race) ? `★ Best for ${articleFor(RACES[race].name)} ${RACES[race].name}. ${does}` : does;
}

/** What the key does. At the rack, that going without is a way to play too, and why. */
export function takeWords({ rack = false }, equipped) {
  return `${nameFor('interact')}  ${rack && !equipped.weapon ? 'take one, or walk on: Fisticuffs gets stronger the more you punch' : 'take, and leave the others'}`;
}

/** What it says at a desk: whose it is, and what they are about. */
export function deskPrompt(offer) {
  const { sponsor, name, theme } = deskOf([offer]);
  return { name, text: sponsor ? `${theme}. ${sponsor.deals}` : `${theme}.` };
}

/**
 * `sync` takes the line from InteractableSystem.readingOf, and what is in reach: a speaker,
 * a piece on offer, a thing to pick up, or a gravity switch, which has what the key `does`. Either may be null. `sheet` is that of whoever
 * reads this screen: a weapon on offer is held against the one in its hand. `onAnswer(place)`
 * hears a click on an answer, by its place in the list.
 */
export function createSpeech(parent, { onAnswer = () => {} } = {}) {
  const name = el('strong');
  const text = el('p');
  const answers = el('ol', { hidden: true });
  const more = el('span');
  const against = el('div', { className: 'against' });
  const root = el('div', { id: 'speech', data: { ui: 'speech' }, hidden: true, role: 'status', 'aria-live': 'polite' }, name, text, answers, against, more);
  parent.append(root);
  let shown = '';
  let named = ''; // the key it last gave

  function showAnswers(list) {
    answers.hidden = list.length === 0;
    answers.replaceChildren(...list.map(({ text: says }, place) => {
      const press = el('button', { type: 'button', tabIndex: -1 }, keyFor(`skill${place + 1}`), says);
      press.addEventListener('mousedown', (event) => event.preventDefault()); // The keys stay with the floor.
      press.addEventListener('click', () => onAnswer(place));
      return el('li', {}, press);
    }));
  }

  return {
    sync(reading, inReach, sheet = null) {
      const { race = null, equipped = {} } = sheet ?? {};
      const key = reading ? JSON.stringify([reading.id, reading.line, reading.text, reading.answers])
        : inReach ? `${inReach.id}:${equipped.weapon}` : '';
      const use = nameFor('interact');
      if (key === shown && use === named) return;
      shown = key;
      named = use;
      root.hidden = key === '';
      const offered = !reading && inReach?.kind === 'offer';
      root.classList.toggle('hint', !reading && !offered);
      root.classList.toggle('best', offered && Boolean(inReach.gearId) && suitsRace(inReach.gearId, race));
      if (root.hidden) return;
      showAnswers(reading?.answers ?? []);
      if (offered) {
        const words = inReach.desk ? deskPrompt(inReach) : { name: GEAR[inReach.gearId].name, text: offerWords(inReach, race) };
        name.textContent = words.name;
        text.textContent = words.text;
        against.replaceChildren(...(inReach.gearId ? [swingIcon(inReach.gearId, sheet), el('div', {},
          el('small', {}, `Against ${equipped.weapon ? GEAR[equipped.weapon].name : 'your fists'}`),
          changeTags(offerChanges(sheet, inReach.gearId)))] : []));
        more.textContent = inReach.desk ? `${use}  see what is on the desk` : takeWords(inReach, equipped);
        return;
      }
      against.replaceChildren();
      name.textContent = (reading ?? inReach).name;
      text.textContent = reading?.text ?? '';
      if (reading?.answers) more.textContent = `${use}  leave it`;
      else if (reading) more.textContent = `${use}  ${reading.line + 1 < reading.of ? 'more' : 'close'}`;
      else more.textContent = `${use}  ${inReach.does ?? { sign: 'read', find: 'take' }[inReach.kind] ?? 'talk'}`;
    },
  };
}
