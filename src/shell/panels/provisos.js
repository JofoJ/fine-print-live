// A level's pick in The Season: two Provisos side by side, each with the skill that it changes.

import { provisoById } from '../../game/provisos.js';
import { skillOf } from '../../game/skills.js';
import { el } from '../dom.js';
import { panelHead, priceTags, skillIcon } from './kit.js';
import { plural } from './words.js';

/** How long two new ones are up before one can be taken, in milliseconds: whoever taps E twice has read nothing. */
const READING = 350;

export function provisosPanel({ me, send, close, play }) {
  let since = performance.now();
  return {
    title: 'Pick a Proviso',
    first: 'button[data-proviso]',
    data: () => ({ provisos: me().sheet.provisos }),
    draw({ provisos: { offer, owed } }) {
      if (!offer) return [];
      return [
        panelHead({
          title: 'Pick a Proviso', close, out: 'Later',
          line: owed > 1 ? `${plural(owed, 'level')} to settle. One line each.` : 'You levelled up. One line of a skill may be amended.',
        }),
        el('div', { className: 'provisos', role: 'group', 'aria-label': 'Provisos on offer' }, ...offer.map((id) => {
          const { name, does, skillId } = provisoById(id);
          const skill = skillOf(me(), skillId);
          const slot = me().sheet.loadout.indexOf(skillId);
          return el('button', {
            type: 'button', className: 'proviso', data: { proviso: id, key: `proviso-${id}` },
            onclick: () => { if (performance.now() - since >= READING) send({ type: 'pickProviso', provisoId: id }); },
          }, el('span', { className: 'skill' }, skillIcon(skillId), el('span', { className: 'words' }, el('small', {}, slot < 0 ? 'Not on a key' : 'Changes'), el('b', {}, skill.name), priceTags(skillId, skill))),
          el('strong', {}, name), el('span', { className: 'does' }, does));
        })),
        el('p', { className: 'tip' }, 'The other is struck out, and will not be offered again this run.'),
      ];
    },
    onDone({ type }) {
      if (type !== 'pickProviso') return;
      play('stamp');
      since = performance.now();
      if (!me().sheet.provisos.offer) close({ quiet: true });
    },
  };
}
