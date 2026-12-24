// The cot: stat points to spend, each stat saying what it does, with the sum shown before it is signed for.

import { STAT_NAMES, dodgeCost } from '../../game/stats.js';
import { allocateStats } from '../../game/sheet.js';
import { derive } from '../../game/derive.js';
import { button, el } from '../dom.js';
import { key } from './kit.js';
import { statRows } from './sheetColumn.js';
import { capital, plural } from './words.js';

const none = () => Object.fromEntries(STAT_NAMES.map((name) => [name, 0]));

/** What the points about to be spent come to: [{ label, from, to }] for each number that changes. */
export function pointsPreview(sheet, points) {
  const next = allocateStats(sheet, points)?.sheet;
  if (!next) return [];
  const before = derive(sheet);
  const after = derive(next);
  return [
    { label: 'Health', from: before.maxHp, to: after.maxHp },
    { label: 'Stamina', from: before.maxStamina, to: after.maxStamina },
    { label: 'MP', from: before.maxMp, to: after.maxMp },
    { label: 'Dodge cost', from: dodgeCost(before.stats, before.dodgeDiscount), to: dodgeCost(after.stats, after.dodgeDiscount) },
    ...after.known.filter((id) => !before.known.includes(id)).map((id) => ({ label: 'New skill', skill: id })),
  ].filter(({ from, to, skill }) => skill || from !== to);
}

export function cotPanel({ me, send, close, refresh, play, perks = () => [], skillName = (id) => id }) {
  let points = none();
  const total = () => STAT_NAMES.reduce((sum, name) => sum + points[name], 0);
  const change = (name, by) => () => {
    points = { ...points, [name]: points[name] + by };
    play('press');
    refresh();
  };
  return {
    title: 'The cot',
    first: 'button[data-plus]:enabled',
    data() {
      const { sheet, derived } = me();
      if (total() > sheet.unspent) points = none();
      return { points, unspent: sheet.unspent, stats: derived.stats, sheet, perks: perks(me()) };
    },
    draw({ unspent, stats, sheet, perks: perkNodes }) {
      const left = unspent - total();
      const gains = pointsPreview(sheet, points);
      return [
        el('header', {}, el('h2', {}, 'The cot'), el('p', { className: 'clause' }, 'Rested. Everything you had back, you have back.'),
          el('button', { type: 'button', className: 'shut', data: { ui: 'close', key: 'close' }, onclick: () => close() }, key('Esc'), ' Get up')),
        el('div', { className: 'cot-points' },
          el('h3', {}, el('b', { data: { ui: 'unspent' } }, String(left)), ` ${left === 1 ? 'point' : 'points'} to spend`),
          statRows(stats, {
            plus: points,
            extra: (name) => [el('span', { className: 'steps' },
              el('button', { type: 'button', 'aria-label': `Take a point from ${capital(name)}`, disabled: points[name] === 0, data: { minus: name, key: `minus-${name}` }, onclick: change(name, -1) }, '−'),
              el('button', { type: 'button', 'aria-label': `Put a point in ${capital(name)}`, disabled: left === 0, data: { plus: name, key: `plus-${name}` }, onclick: change(name, 1) }, '+'))],
          }),
          el('div', { className: 'sum' },
            gains.length === 0
              ? el('p', { className: 'does' }, unspent === 0 ? 'Nothing to spend. Each level brings three points.' : 'Put points in and see what they come to.')
              : el('ul', { className: 'gains' }, ...gains.map(({ label, from, to, skill }) => el('li', {}, skill ? `New skill: ${skillName(skill)}` : `${label} ${from} → ${to}`))),
            button('confirm-points', total() > 0 ? `Sign for ${plural(total(), 'point')}` : 'Sign', {
              className: 'primary', disabled: total() === 0, data: { ui: 'confirm-points', key: 'confirm-points' },
              onclick: () => { send({ type: 'spendPoints', points: { ...points } }); },
            }))),
        ...perkNodes,
      ];
    },
    onDone({ type }) {
      if (type !== 'spendPoints') return;
      points = none();
      play('stamp');
    },
  };
}
