// The contestant as a sheet: face, name, race, class, level, the five stats and what they come to.

import { attackName } from '../../game/derive.js';
import { xpToNext } from '../../game/sheet.js';
import { STAT_NAMES, dodgeCost } from '../../game/stats.js';
import { el } from '../dom.js';
import { bar, classNodes, classOf, raceOf, secondOf } from './kit.js';
import { STAT_WORDS, capital } from './words.js';

/** The rows of the five stats. `extra(name)` adds nodes to a row, and `plus` what is about to be added. */
export function statRows(stats, { extra = () => [], plus = {} } = {}) {
  return el('ul', { className: 'stats' }, ...STAT_NAMES.map((name) => el('li', { data: { stat: name } },
    el('b', {}, String(stats[name] + (plus[name] ?? 0))),
    el('span', { className: 'words' }, el('strong', {}, capital(name)), el('span', { className: 'does' }, STAT_WORDS[name])),
    ...extra(name))));
}

export function identity({ name, look, sheet }, { portrait }) {
  const race = raceOf(sheet);
  const cls = classOf(sheet);
  const face = portrait({ look, race: sheet.race });
  const need = xpToNext(sheet.level);
  const node = el('div', { className: 'identity' },
    face ? el('img', { src: face, alt: '', className: 'face' }) : el('span', { className: 'face' }),
    el('div', {},
      el('h2', {}, name ?? 'Contestant'),
      ...(secondOf(sheet) ? [el('p', { className: 'kind' }, race?.name ?? ''), el('p', { className: 'kind both' }, ...classNodes(sheet))]
        : [el('p', { className: 'kind' }, [race?.name, cls?.name ?? 'No class yet'].filter(Boolean).join(' · '))]),
      bar('xp', sheet.xp, need, `Level ${sheet.level} · ${sheet.xp}/${need} XP`)));
  if (cls?.color) node.style.setProperty('--class', cls.color);
  return node;
}

export function sheetColumn(contestant, { portrait }) {
  const { sheet, derived } = contestant;
  const { attack } = derived;
  const facts = [
    ['Health', derived.maxHp], ['Stamina', derived.maxStamina], ['MP', derived.maxMp],
    ['Dodge', `${Number(dodgeCost(derived.stats, derived.dodgeDiscount).toFixed(1))} Stamina`],
    ['Attack', `${attackName(attack)}, ${attack.type}`],
    ...(derived.resist.length ? [['Resists', derived.resist.join(', ')]] : []),
    ...(derived.weak.length ? [['Weak to', derived.weak.join(', ')]] : []),
  ];
  return el('div', { className: 'sheet' },
    identity(contestant, { portrait }),
    statRows(derived.stats),
    ...(sheet.unspent > 0 ? [el('p', { className: 'unspent' }, `${sheet.unspent} stat points to spend at a cot`)] : []),
    el('dl', {}, ...facts.flatMap(([label, value]) => [el('dt', {}, label), el('dd', {}, String(value))])));
}
