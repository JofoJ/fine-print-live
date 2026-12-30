// What somebody is saying, or a sign says, along the bottom of the screen, and the key
// that starts it.

import { GEAR, RACES, SKILLS } from '../game/content/index.js';
import { addendumById, readAddendum } from '../game/content/live/addenda.js';
import { RETAINERS } from '../game/content/live/retainers.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { suitsRace } from '../game/gearDrops.js';
import { el } from './dom.js';
import { gearLines, skillDoes, skillPrice } from './panels/words.js';

/** What the prompt says of a piece on offer: whose it is best for, and what it does. */
export function offerWords({ gearId }, race) {
  const does = gearLines(gearId).join(' · ');
  return suitsRace(gearId, race) ? `★ Best for a ${RACES[race].name}. ${does}` : does;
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
    sync(reading, inReach, { race = null, addenda = {} } = {}, press = 'E') {
      const key = reading ? `${reading.id}:${reading.line}` : inReach?.id ?? '';
      if (`${press} ${key}` === shown) return;
      shown = `${press} ${key}`;
      root.hidden = key === '';
      const offered = !reading && inReach?.kind === 'offer';
      root.classList.toggle('hint', !reading && !offered);
      root.classList.toggle('best', offered && Boolean(inReach.gearId) && suitsRace(inReach.gearId, race));
      delete name.dataset.rarity;
      if (root.hidden) return;
      if (offered) {
        const words = inReach.redraw ? redrawWords(inReach) : inReach.addendum ? addendumWords(inReach, addenda) : inReach.skillId ? skillWords(inReach) : { name: GEAR[inReach.gearId].name, text: offerWords(inReach, race) };
        name.textContent = words.name;
        text.textContent = words.text;
        if (words.rarity) name.dataset.rarity = words.rarity;
        more.textContent = inReach.redraw ? `${press}  swap them all` : `${press}  take, and leave the others`;
        return;
      }
      name.textContent = (reading ?? inReach).name;
      text.textContent = reading?.text ?? '';
      if (reading) more.textContent = reading.line + 1 < reading.of ? `${press}  more` : `${press}  close`;
      else more.textContent = inReach.kind === 'sign' ? `${press}  read` : `${press}  talk`;
    },
  };
}
