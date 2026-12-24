// The bank: what is carried, what is safe, and moving gold between them.

import { button, el } from '../dom.js';
import { panelHead } from './kit.js';

const SOME = 50;

export function bankPanel({ me, send, close, play }) {
  const move = (type, amount) => () => {
    send({ type, amount });
    play('coins');
  };
  /** One side: its gold, and the buttons that move it to the other. */
  const side = ({ ui, title, text, amount, type, verb }) => el('section', { className: `purse ${ui}` },
    el('h3', {}, title),
    el('b', { className: 'pile', data: { ui } }, String(amount)),
    el('p', { className: 'does' }, text),
    button(`${type}-all`, `${verb} all`, { className: 'primary', disabled: amount === 0, data: { ui: `${type}-all`, key: `${type}-all` }, onclick: move(type, amount) }),
    button(`${type}-some`, `${verb} ${Math.min(SOME, Math.max(1, amount))}`, {
      disabled: amount === 0, data: { ui: `${type}-some`, key: `${type}-some` }, onclick: move(type, Math.min(SOME, amount)),
    }));
  return {
    title: 'The bank',
    first: '.primary:enabled',
    data: () => ({ carried: me().sheet.gold, banked: me().sheet.banked }),
    draw: ({ carried, banked }) => [
      panelHead({ title: 'The bank', line: 'Insured against everything the Show does to you. Not by the Show.', close, out: 'Leave' }),
      el('div', { className: 'purses' },
        side({ ui: 'carried', title: 'On you', text: 'Go down, and all of this is gone.', amount: carried, type: 'deposit', verb: 'Bank' }),
        side({ ui: 'banked', title: 'In the bank', text: 'Safe from everything, including you.', amount: banked, type: 'withdraw', verb: 'Take' })),
    ],
  };
}
