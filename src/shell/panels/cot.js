// The cot: stat points to spend, each stat saying what it does, with the sum shown before it is signed for.

import { STAT_NAMES, dodgeCost } from '../../game/stats.js';
import { allocateStats } from '../../game/sheet.js';
import { derive } from '../../game/derive.js';
import { milestonesOf } from '../../game/subscriberPerks.js';
import { FORMATS } from '../../game/content/live/formats.js';
import { button, el } from '../dom.js';
import { panelHead } from './kit.js';
import { statRows } from './sheetColumn.js';
import { attackScore, capital, perkFact, plural } from './words.js';

const none = () => Object.fromEntries(STAT_NAMES.map((name) => [name, 0]));

/** What the points about to be spent come to: [{ label, from, to }], or { label, by } in percent, for each number that changes. */
export function pointsPreview(sheet, points) {
  const next = allocateStats(sheet, points)?.sheet;
  if (!next) return [];
  const before = derive(sheet);
  const after = derive(next);
  const swing = Math.round((attackScore(after) / attackScore(before) - 1) * 100);
  return [
    ...(swing ? [{ label: 'Attack', by: swing }] : []),
    { label: 'Health', from: before.maxHp, to: after.maxHp },
    { label: 'Stamina', from: before.maxStamina, to: after.maxStamina },
    { label: 'MP', from: before.maxMp, to: after.maxMp },
    { label: 'Dodge cost', from: dodgeCost(before.stats, before.dodgeDiscount), to: dodgeCost(after.stats, after.dodgeDiscount) },
    ...after.known.filter((id) => !before.known.includes(id)).map((id) => ({ label: 'New skill', skill: id })),
  ].filter(({ from, to, by, skill }) => by || skill || from !== to);
}

/** What each milestone gave or gives a choice of. The next one is shown shut, to be looked forward to, if there is another cot `ahead`. */
function perkRows(sheet, onPick, { ahead = true } = {}) {
  const all = milestonesOf(sheet);
  const next = ahead && all.find(({ reached }) => !reached);
  const open = all.filter(({ reached, picked }) => reached && !picked);
  const shown = [...open, ...(next && open.length < 2 ? [next] : [])];
  const had = all.filter(({ picked }) => picked).map(({ picked, perks }) => perks.find(({ id }) => id === picked));
  return el('div', { className: 'milestones' },
    el('h3', {}, 'What your Subscribers voted for', el('small', {}, `${sheet.subscribers.toLocaleString('en-US')} Subscribers`)),
    ...shown.map(({ at, reached, perks }) => el('div', { className: 'milestone', data: { milestone: at } },
      el('p', { className: reached ? 'open' : '' }, el('b', {}, at.toLocaleString('en-US')), reached ? ' Pick one. The others go back.' : ' Subscribers. Not yet.'),
      ...perks.map(({ id, name }) => el('button', {
        type: 'button', className: Object.hasOwn(FORMATS, id) ? 'row format' : 'row', disabled: !reached, data: { perk: id, key: `perk-${id}` }, onclick: () => onPick(id),
      }, el('span', { className: 'words' }, ...(Object.hasOwn(FORMATS, id) ? [el('small', {}, 'Format Change')] : []), el('strong', {}, name), el('span', { className: 'does' }, `${perkFact(id)}.`)))))),
    ...(had.length ? [el('ul', { className: 'had' }, ...had.map(({ id, name }) => el('li', { title: perkFact(id) }, el('strong', {}, name), ` ${perkFact(id)}.`)))] : []));
}

export function cotPanel({ game, me, send, close, refresh, play, skillName = (id) => id }) {
  let points = none();
  const total = () => STAT_NAMES.reduce((sum, name) => sum + points[name], 0);
  const change = (name, by) => () => {
    points = { ...points, [name]: points[name] + by };
    play('press');
    refresh();
  };
  const pick = (perkId) => {
    send({ type: 'pickPerk', perkId });
    play('stamp');
  };
  // Nobody spends points by hand in a season, and its one cot is the last chance for a perk.
  if (game?.season) {
    return {
      title: 'The cot',
      first: 'button[data-perk]:enabled',
      data: () => ({ sheet: me().sheet }),
      draw: ({ sheet }) => [
        panelHead({ title: 'The cot', line: 'One rest each. Perks are yours until the run is over.', close, out: 'Get up' }),
        perkRows(sheet, pick, { ahead: false }),
      ],
    };
  }
  return {
    title: 'The cot',
    first: 'button[data-plus]:enabled',
    data() {
      const { sheet, derived } = me();
      if (total() > sheet.unspent) points = none();
      return { points, unspent: sheet.unspent, stats: derived.stats, sheet };
    },
    draw({ unspent, stats, sheet }) {
      const left = unspent - total();
      const gains = pointsPreview(sheet, points);
      return [
        panelHead({ title: 'The cot', line: 'Rested. You have been restored to factory settings.', close, out: 'Get up' }),
        el('div', { className: 'halves cot-halves' }, el('div', { className: 'cot-points' },
          el('h3', {}, el('b', { data: { ui: 'unspent' } }, String(left)), ` ${left === 1 ? 'point' : 'points'} to spend`),
          statRows(stats, {
            plus: points,
            extra: (name) => [el('span', { className: 'steps' },
              el('button', { type: 'button', 'aria-label': `Take a point from ${capital(name)}`, disabled: points[name] === 0, data: { minus: name, key: `minus-${name}` }, onclick: change(name, -1) }, '−'),
              el('button', { type: 'button', 'aria-label': `Put a point in ${capital(name)}`, disabled: left === 0, data: { plus: name, key: `plus-${name}` }, onclick: change(name, 1) }, '+'))],
          }),
          el('div', { className: 'sum' },
            gains.length === 0
              ? el('p', { className: 'does' }, unspent === 0 ? 'Nothing to spend. Each level brings three points.' : total() ? 'Shows in prices and performance, not in a number here.' : 'Put points in and see what they come to.')
              : el('ul', { className: 'gains' }, ...gains.map(({ label, from, to, by, skill }) => el('li', {}, skill ? `New skill: ${skillName(skill)}` : by ? `${label} +${by}%` : `${label} ${from} → ${to}`))),
            button('confirm-points', total() > 0 ? `Sign for ${plural(total(), 'point')}` : 'Sign', {
              className: 'primary', disabled: total() === 0, data: { ui: 'confirm-points', key: 'confirm-points' },
              onclick: () => { send({ type: 'spendPoints', points: { ...points } }); },
            }))),
        perkRows(sheet, pick)),
      ];
    },
    onDone({ type }) {
      if (type !== 'spendPoints') return;
      points = none();
      play('stamp');
    },
  };
}
