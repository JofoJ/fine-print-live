// A class with everything it will ever teach, to be read before anyone signs for it: its
// eight skills in the order they come, its perk and its promotion. The race screen opens it,
// and so does the Career Fair.

import { CLASSES, PERKS, SKILLS } from '../game/content/index.js';
import { COUNTERSIGNS } from '../game/content/live/countersigns.js';
import { PROMOTION_LEVEL } from '../game/derive.js';
import { CLASS_SKILL_LEVELS, secondSkillFloor } from '../game/sheet.js';
import { STAT_NAMES } from '../game/stats.js';
import { el } from './dom.js';
import { priceTags, skillIcon } from './panels/kit.js';
import { capital, perkFact, skillDoes } from './panels/words.js';
import { paint } from './panels/flair.js';

const tag = (text) => el('span', { className: 'at-level' }, text);
const levelTag = (level) => tag(level === 1 ? 'At signing' : `Level ${level}`);

const starRow = (name, when, does) => el('li', { className: 'tree-perk' },
  el('b', { className: 'icon star', 'aria-hidden': 'true' }, '§'),
  el('div', {}, el('p', { className: 'tree-line' }, el('strong', {}, name), when), el('p', { className: 'tree-does' }, does)));

const perkRow = (id, label, level) => el('li', { className: 'tree-perk', data: { perk: id } },
  el('b', { className: 'icon star', 'aria-hidden': 'true' }, '★'),
  el('div', {},
    el('p', { className: 'tree-line' }, el('strong', {}, PERKS[id].name), levelTag(level)),
    el('p', { className: 'tree-does' }, `${label}. ${perkFact(id)}.`)));

/**
 * `foot` are the buttons under it. `level` is the reader's, to mark what they would have at once. As a second
 * contract, signed for on the `floor` given, its skills come by floor and it has no promotion.
 */
export function classTree(id, { level = 1, floor = null, foot = [] } = {}) {
  const cls = CLASSES[id];
  const second = floor !== null;
  const isDue = (i) => (second ? secondSkillFloor(i) <= floor : CLASS_SKILL_LEVELS[i] <= level);
  const whenOf = (i) => (second ? tag(isDue(i) ? 'At signing' : `Floor ${secondSkillFloor(i)}`) : levelTag(CLASS_SKILL_LEVELS[i]));
  const bonus = STAT_NAMES.filter((name) => cls.stats[name]).map((name) => `+${cls.stats[name]} ${capital(name)}`).join('  ');
  const node = el('div', { className: 'class-tree', role: 'dialog', 'aria-label': `${cls.name}: the whole skill tree`, data: { tree: id } },
    el('header', {},
      skillIcon(cls.skills[0], 'emblem'),
      el('div', {}, el('h3', {}, cls.name), el('p', {}, `${cls.role}. ${cls.plays ?? cls.text}`)),
      el('p', { className: 'tree-bonus' }, bonus)),
    el('ol', {},
      ...cls.skills.map((skillId, i) => el('li', {
        className: isDue(i) ? 'ready' : '', data: { treeSkill: skillId },
      },
      skillIcon(skillId),
      el('div', {},
        el('p', { className: 'tree-line' }, el('strong', {}, SKILLS[skillId].name), whenOf(i)),
        priceTags(skillId),
        el('p', { className: 'tree-does' }, skillDoes(skillId))))),
      perkRow(cls.perk, 'Perk', 1),
      second ? starRow('Countersigned', tag('At signing'), `With a skill of your first contract, while its glow is on your hands. ${COUNTERSIGNS[id].does}`)
        : perkRow(cls.promotion, 'Promotion', PROMOTION_LEVEL),
      second ? starRow('No promotion', '', 'That clause is in the first contract. It did not agree to share.') : null),
    el('div', { className: 'tree-foot' }, ...foot));
  paint(node, cls);
  return node;
}
