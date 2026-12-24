// A class with everything it will ever teach, to be read before anyone signs for it: its
// eight skills in the order they come, its perk and its promotion. The race screen opens it,
// and so does the Career Fair.

import { CLASSES, PERKS, SKILLS } from '../game/content/index.js';
import { PROMOTION_LEVEL } from '../game/derive.js';
import { CLASS_SKILL_LEVELS } from '../game/sheet.js';
import { STAT_NAMES } from '../game/stats.js';
import { el } from './dom.js';
import { priceTags, skillIcon } from './panels/kit.js';
import { capital, perkFact, skillDoes } from './panels/words.js';
import { paint } from './panels/flair.js';

const levelTag = (level) => el('span', { className: 'at-level' }, level === 1 ? 'At signing' : `Level ${level}`);

const perkRow = (id, label, level) => el('li', { className: 'tree-perk', data: { perk: id } },
  el('b', { className: 'icon star', 'aria-hidden': 'true' }, '★'),
  el('div', {},
    el('p', { className: 'tree-line' }, el('strong', {}, PERKS[id].name), levelTag(level)),
    el('p', { className: 'tree-does' }, `${label}. ${perkFact(id)}.`)));

/** `foot` are the buttons under it. `level` is the reader's, to mark what they would have at once. */
export function classTree(id, { level = 1, foot = [] } = {}) {
  const cls = CLASSES[id];
  const bonus = STAT_NAMES.filter((name) => cls.stats[name]).map((name) => `+${cls.stats[name]} ${capital(name)}`).join('  ');
  const node = el('div', { className: 'class-tree', role: 'dialog', 'aria-label': `${cls.name}: the whole skill tree`, data: { tree: id } },
    el('header', {},
      skillIcon(cls.skills[0], 'emblem'),
      el('div', {}, el('h3', {}, cls.name), el('p', {}, `${cls.role}. ${cls.plays ?? cls.text}`)),
      el('p', { className: 'tree-bonus' }, bonus)),
    el('ol', {},
      ...cls.skills.map((skillId, i) => el('li', {
        className: CLASS_SKILL_LEVELS[i] <= level ? 'ready' : '', data: { treeSkill: skillId },
      },
      skillIcon(skillId),
      el('div', {},
        el('p', { className: 'tree-line' }, el('strong', {}, SKILLS[skillId].name), levelTag(CLASS_SKILL_LEVELS[i])),
        priceTags(skillId),
        el('p', { className: 'tree-does' }, skillDoes(skillId))))),
      perkRow(cls.perk, 'Perk', 1),
      perkRow(cls.promotion, 'Promotion', PROMOTION_LEVEL)),
    el('div', { className: 'tree-foot' }, ...foot));
  paint(node, cls);
  return node;
}
