// The locker: what is left here, what is carried, and the videos to watch.

import { ITEMS, SKILLS, hasId } from '../../game/content/index.js';
import { MAX_CARRIED } from '../../game/pack.js';
import { nameFor } from '../../input/keys.js';
import { button, el } from '../dom.js';
import { itemIcon, nameOf, panelHead, skillIcon } from './kit.js';
import { itemDoes } from './words.js';

export function lockerPanel({ me, send, close, play }) {
  let learned = null; // the skill of the last video watched
  let watching = null;
  const move = (type, itemId) => () => {
    if (type === 'watch') watching = ITEMS[itemId].teaches;
    send({ type, itemId });
    play('slot');
  };
  const line = (type, [id, count]) => el('div', { className: 'keep' },
    el('button', { type: 'button', className: 'row', data: { [type]: id, key: `${type}-${id}` }, onclick: move(type, id) },
      itemIcon(id), el('span', { className: 'words' }, el('strong', {}, nameOf(id), el('em', {}, ` ×${count}`)), el('span', { className: 'does' }, itemDoes(id)))),
    ...(type === 'stow' && ITEMS[id].teaches ? [button(`watch-${id}`, 'Watch', { className: 'primary', data: { watch: id, key: `watch-${id}` }, onclick: move('watch', id) })] : []));
  const side = (type, title, tip, items, empty) => el('section', {},
    el('h3', {}, title, el('small', {}, tip)),
    el('div', { className: 'list', data: { scroll: type } },
      ...(items.length ? items.map((entry) => line(type, entry)) : [el('p', { className: 'empty' }, empty)])));
  return {
    title: 'The locker',
    first: '[data-watch], [data-stow], [data-take]',
    data: () => ({ items: me().sheet.items, locker: me().sheet.locker, learned }),
    draw({ items, locker }) {
      const held = (record) => Object.entries(record).filter(([id]) => hasId(ITEMS, id));
      return [
        panelHead({ title: 'The locker', line: 'The Show is not responsible for items left in it. It does look through them.', close, out: 'Shut it' }),
        ...(learned ? [el('p', { className: 'learned' }, skillIcon(learned), el('span', {}, el('strong', {}, `You have learned ${SKILLS[learned].name}.`), ` Put it in a slot from the sheet, on ${nameFor('prep')}.`))] : []),
        el('div', { className: 'halves' },
          side('stow', 'On you', `Press to leave it here. You carry ${MAX_CARRIED} of a kind.`, held(items), 'Your pack is empty. It has never been lighter.'),
          side('take', 'In here', 'Press to take it.', held(locker), 'Nothing. What your pack cannot hold is sent here.')),
      ];
    },
    onDone({ type }) {
      if (type !== 'watch') return;
      learned = watching;
      play('stamp');
    },
  };
}
