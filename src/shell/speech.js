// What somebody is saying, or a sign says, along the bottom of the screen, and the key
// that starts it. A question has its answers under it, each with the key that gives it.

import { GEAR, RACES, SKILLS } from '../game/content/index.js';
import { addendumById, readAddendum } from '../game/content/live/addenda.js';
import { RETAINERS } from '../game/content/live/retainers.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { suitsRace } from '../game/arms.js';
import { nameFor } from '../input/keys.js';
import { articleFor } from './clauseLines.js';
import { el } from './dom.js';
import { changeTags, keyFor, swingIcon } from './panels/kit.js';
import { gearLines, offerChanges, skillDoes, skillPrice } from './panels/words.js';

/** What the prompt says of a piece on offer: whose it is best for, and what it does. */
export function offerWords({ gearId }, race) {
  const does = gearLines(gearId).join(' · ');
  return suitsRace(gearId, race) ? `★ Best for ${articleFor(RACES[race].name)} ${RACES[race].name}. ${does}` : does;
}

/** What the key does. At the rack, that going without is a way to play too, and why. */
export function takeWords({ rack = false }, equipped) {
  return `${nameFor('interact')}  ${rack && !equipped.weapon ? 'take one, or walk on: Fisticuffs gets stronger the more you punch' : 'take, and leave the others'}`;
}

/** What the prompt says of an Addendum on offer, over what is held: { name, rarity, text }. */
export function addendumWords({ addendum }, held = {}) {
  const { name, rarity, kind, does } = readAddendum(addendum);
  const old = held[addendumById(addendum.id).slot];
  const over = !old ? '' : old.id === addendum.id ? ` Yours is ${readAddendum(old).rarity}.` : ` Replaces ${readAddendum(old).name}.`;
  return { name, rarity, text: `${kind}. ${does}${over}` };
}

/** And of a skill: what it costs, and what it does. */
export function skillWords({ skillId }) {
  const { cost, cooldown } = skillPrice(skillId);
  return { name: SKILLS[skillId].name, text: `${skillDoes(skillId)} ${cost}, every ${cooldown}.` };
}

/** And of a Second Reading: whose Addenda it brings instead. */
export const redrawWords = ({ redraw }) => ({ name: RETAINERS.second_reading.name, text: `Send these back, for three from ${SPONSORS[redraw.sponsor].short}. Once a run.` });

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
      const { race = null, equipped = {}, addenda = {} } = sheet ?? {};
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
      delete name.dataset.rarity;
      if (root.hidden) return;
      showAnswers(reading?.answers ?? []);
      if (offered) {
        const words = inReach.redraw ? redrawWords(inReach) : inReach.addendum ? addendumWords(inReach, addenda) : inReach.skillId ? skillWords(inReach) : { name: GEAR[inReach.gearId].name, text: offerWords(inReach, race) };
        name.textContent = words.name;
        text.textContent = words.text;
        if (words.rarity) name.dataset.rarity = words.rarity;
        against.replaceChildren(...(inReach.gearId ? [swingIcon(inReach.gearId, sheet), el('div', {},
          el('small', {}, `Against ${equipped.weapon ? GEAR[equipped.weapon].name : 'your fists'}`),
          changeTags(offerChanges(sheet, inReach.gearId)))] : []));
        more.textContent = inReach.redraw ? `${use}  swap them all` : takeWords(inReach, equipped);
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
