// What the panels are built from: pictures, rows and small marks that look the same in all of them.

import { CLASSES, GEAR, ITEMS, RACES, SKILLS, hasId } from '../../game/content/index.js';
import { ICON_SIZE, drawSkillIcon } from '../../render/skillIcons.js';
import { drawItemIcon } from '../../render/itemIcons.js';
import { el } from '../dom.js';
import { gearChanges, gearLines, skillDoes, skillPrice } from './words.js';

const pictures = new Map(); // key -> data URL

function picture(key, draw) {
  if (!pictures.has(key)) {
    const canvas = el('canvas', { width: ICON_SIZE * 4, height: ICON_SIZE * 4 });
    const ctx = canvas.getContext('2d');
    draw(ctx);
    pictures.set(key, canvas.toDataURL('image/png'));
  }
  return pictures.get(key);
}

/** A picture beside words that say the same, so it says nothing itself. */
const image = (src, className) => el('img', { src, className: `icon ${className}`, alt: '', draggable: false });

const TYPE_BACKS = Object.freeze({
  blunt: '#5a4e38', sharp: '#6a5638', fire: '#7a3414', shock: '#1e4a78', toxic: '#33561c', emotional: '#5e2a5a',
});

/** A skill nobody has drawn yet: a burst in the colour of its damage. */
function drawPlainSkill(ctx, id) {
  const type = SKILLS[id]?.effects?.find(({ kind }) => kind === 'damage')?.type;
  ctx.fillStyle = TYPE_BACKS[type] ?? '#2c4a4a';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(255,244,214,0.85)';
  for (const [x, y, w, h] of [[28, 8, 8, 48], [8, 28, 48, 8], [20, 20, 24, 24]]) ctx.fillRect(x, y, w, h);
}

export function skillIcon(id, className = '') {
  if (!id) return el('span', { className: `icon empty ${className}` });
  return image(picture(`skill:${id}`, (ctx) => {
    if (!drawSkillIcon(ctx, id, 0, 0, 4)) drawPlainSkill(ctx, id);
  }), className);
}

export function itemIcon(id, className = '') {
  if (!id) return el('span', { className: `icon empty ${className}` });
  return image(picture(`item:${id}`, (ctx) => drawItemIcon(ctx, id, 0, 0, 4)), className);
}

export const nameOf = (id) => (hasId(ITEMS, id) ? ITEMS[id] : hasId(GEAR, id) ? GEAR[id] : null)?.name ?? id;
export const classOf = (sheet) => (sheet.cls ? CLASSES[sheet.cls] : null);
export const raceOf = (sheet) => (sheet.race ? RACES[sheet.race] : null);

/** '10 MP' and '4 s' as two small tags. */
export function priceTags(id) {
  const { cost, cooldown } = skillPrice(id);
  return el('span', { className: 'tags' }, el('span', { className: 'cost' }, cost), el('span', {}, `${cooldown} rest`));
}

/** A skill's picture, name and what it does, in one block. */
export function skillBlock(id, { level = 1, extra = [] } = {}) {
  return [
    skillIcon(id),
    el('span', { className: 'words' },
      el('strong', {}, SKILLS[id].name, ...(level > 1 ? [el('em', {}, ` Lv ${level}`)] : [])),
      priceTags(id),
      el('span', { className: 'does' }, skillDoes(id)),
      ...extra),
  ];
}

export function bar(className, value, max, text) {
  const fill = el('i');
  fill.style.width = `${Math.max(0, Math.min(1, value / Math.max(1, max))) * 100}%`;
  return el('div', { className: `bar ${className}`, role: 'img', 'aria-label': text }, fill, el('span', {}, text));
}

export function changeTags(changes) {
  if (!changes || changes.length === 0) return el('span', { className: 'changes' }, el('span', {}, 'No change'));
  return el('span', { className: 'changes' }, ...changes.map(({ label, by, unit = '' }) => el('b',
    { className: by > 0 ? 'up' : 'down' }, `${by > 0 ? '▲' : '▼'} ${Math.abs(by)}${unit} ${label}`)));
}

/** A piece of gear: picture, name in its rarity's colour, what it does, and what changes if it goes in `slot`. */
export function gearBlock(id, { sheet = null, slot = null, extra = [] } = {}) {
  const { name, rarity } = GEAR[id];
  return [
    itemIcon(id),
    el('span', { className: 'words' },
      el('strong', { data: { rarity } }, name, el('em', {}, ` ${rarity}`)),
      el('span', { className: 'does' }, gearLines(id).join(' · ')),
      ...(slot ? [changeTags(gearChanges(sheet, slot, id))] : []),
      ...extra),
  ];
}

/** A key as it is drawn on a keyboard. */
export const key = (text) => el('kbd', {}, text);
