// What the panels are built from: pictures, rows and small marks that look the same in all of them.

import { CLASSES, GEAR, ITEMS, RACES, SKILLS, hasId } from '../../game/content/index.js';
import { ICON_SIZE, drawSkillIcon, iconFor } from '../../render/skillIcons.js';
import { drawItemIcon } from '../../render/itemIcons.js';
import { readAddendum } from '../../game/content/live/addenda.js';
import { SPONSORS } from '../../game/content/live/sponsors.js';
import { PICTURE_SIZE, drawSwings } from '../../render/swingPicture.js';
import { classColor } from '../../render/classColors.js';
import { drawCrest, drawParcel } from '../../render/crests.js';
import { PORTRAIT_SIZE, drawPortrait } from '../../render/sponsorPortraits.js';
import { nameFor, namesFor, shortNameFor } from '../../input/keys.js';
import { el } from '../dom.js';
import { derive } from '../../game/derive.js';
import { gearChanges, gearLines, skillDoes, skillPrice } from './words.js';

const pictures = new Map(); // key -> data URL

const blank = (size, options) => el('canvas', { width: size, height: size }).getContext('2d', options);
let easel = null;

/**
 * The picture `draw(ctx)` makes, `size` pixels each way, as a data URL. It is made once for each `key`.
 * `solid` is a picture of whole pixels with nothing see-through. Those share one canvas that is kept where it
 * is read: reading back a new one, or copying another onto it, costs far more than drawing on it. The others
 * would come out a little different there, so each has a canvas of its own.
 */
export function picture(key, draw, { solid = false, size = ICON_SIZE * 4 } = {}) {
  if (!pictures.has(key)) {
    if (solid) easel ??= blank(size, { willReadFrequently: true });
    const ctx = solid ? easel : blank(size);
    if (solid) Object.assign(ctx.canvas, { width: size, height: size }); // This wipes it.
    draw(ctx);
    pictures.set(key, ctx.canvas.toDataURL('image/png'));
  }
  return pictures.get(key);
}

/** A picture beside words that say the same, so it says nothing itself. */
export const image = (src, className) => el('img', { src, className: `icon ${className}`, alt: '', draggable: false });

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
    if (!drawSkillIcon(ctx, id, 0, 0, 4, { once: true })) drawPlainSkill(ctx, id);
  }, { solid: iconFor(id) !== null }), className);
}

export function itemIcon(id, className = '') {
  if (!id) return el('span', { className: `icon empty ${className}` });
  return image(picture(`item:${id}`, (ctx) => drawItemIcon(ctx, id, 0, 0, 4), { solid: true }), className);
}

/** What a weapon's swings cover, from above, over the outline of those of whatever this sheet has in hand. */
export function swingIcon(id, sheet = null) {
  const { kind } = GEAR[id].attack;
  const held = sheet && sheet.equipped.weapon !== id ? derive(sheet).attack.kind : null;
  return el('img', {
    src: picture(`swing:${kind}:${held}`, (ctx) => {
      ctx.scale(ctx.canvas.width / PICTURE_SIZE, ctx.canvas.height / PICTURE_SIZE);
      drawSwings(ctx, kind, held);
    }),
    className: 'icon swing', alt: 'What its swings reach, from above', draggable: false,
  });
}

export const nameOf = (id) => (hasId(ITEMS, id) ? ITEMS[id] : hasId(GEAR, id) ? GEAR[id] : null)?.name ?? id;
export const classOf = (sheet) => (sheet.cls ? CLASSES[sheet.cls] : null);
/** The second class of a sheet that has signed for two, or null. */
export const secondOf = (sheet) => (sheet.second ? CLASSES[sheet.second] : null);
/** The mark of a contract, 'round' for the first and 'cornered' for the second, in its class's colour. */
export function markFor(shape, { id }) {
  const mark = el('i', { className: `contract-mark ${shape}`, 'aria-hidden': 'true' });
  mark.style.setProperty('--mark', classColor(id) ?? 'currentColor');
  return mark;
}
/** The names of what a sheet has signed for, as words: 'Bouncer', 'Bouncer and Electrician', or null. */
export const classWords = (sheet) => [classOf(sheet), secondOf(sheet)].filter(Boolean).map(({ name }) => name).join(' and ') || null;
/** The same as nodes, each name by its contract's mark once there are two. */
export const classNodes = (sheet) => (secondOf(sheet)
  ? [['round', classOf(sheet)], ['cornered', secondOf(sheet)]].map(([shape, cls]) => el('span', { className: 'signed-as' }, markFor(shape, cls), cls.name))
  : [el('span', { className: 'signed-as' }, classOf(sheet)?.name ?? '')]);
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
      el('span', { className: 'feel' },
        ...(GEAR[id].attack ? [swingIcon(id, sheet)] : []),
        ...(slot ? [changeTags(gearChanges(sheet, slot, id))] : [])),
      ...extra),
  ];
}

export const crestIcon = (sponsor, className = '') => image(picture(`crest:${sponsor.id}`, (ctx) => drawCrest(ctx, sponsor, 4), { solid: true }), className);
export const portraitIcon = (sponsor) => image(picture(`portrait:${sponsor.id}`, (ctx) => drawPortrait(ctx, sponsor, 4), { size: PORTRAIT_SIZE * 4 }), 'portrait');
export const parcelIcon = (tier, { open = false, className = '' } = {}) => (
  image(picture(`parcel:${tier}:${open}`, (ctx) => drawParcel(ctx, tier, 4, { open }), { solid: true }), `parcel-art ${className}`));

/** An Addendum: whose it is, its name in its rarity's colour, its slot and what it does. */
export function addendumBlock(addendum) {
  const { name, sponsor, slot, rarity, does, aside } = readAddendum(addendum);
  return [crestIcon(SPONSORS[sponsor]), el('span', { className: 'words' },
    el('strong', { data: { rarity } }, name, rarity === 'joint' ? null : el('em', {}, ` ${rarity}`)),
    el('span', { className: 'does' }, `${slot}. ${does}`), el('em', {}, aside))];
}

/** The top of a panel: its name, Clause's word on it, what is told on the right, and the way out. */
export function panelHead({ title, line, close, out, aside = [] }) {
  return el('header', {}, el('h2', {}, title), el('p', { className: 'clause' }, line), ...aside,
    el('button', { type: 'button', className: 'shut', data: { ui: 'close', key: 'close' }, onclick: () => close() }, keyFor('back'), ` ${out}`));
}

/** Gold, as a number with the word. */
export const gold = (amount, props = {}) => el('b', { className: 'gold', ...props }, `${amount.toLocaleString('en-US')} gold`);

/** A key as it is drawn on a keyboard. */
export const key = (text) => el('kbd', {}, text);

/** The player's own key for an action. `relabelKeys` keeps it right. */
export const keyFor = (action) => el('kbd', { data: { does: action } }, nameFor(action));

/** The same for the corner of a picture, in three letters or fewer. */
export const cornerKey = (action) => el('kbd', { data: { does: action, corner: '' } }, shortNameFor(action));

/** Those for an action or a group of them: 'moves', 'attacks', 'skills' or 'sides'. */
export const keysFor = (what) => el('span', { className: 'keys-for', data: { does: what } }, ...namesFor(what).map(key));

/** Words with their actions in braces, as in 'Press {swap}', as nodes. */
export const wordsWithKeys = (text) => text.split(/\{(\w+)\}/)
  .map((part, i) => (i % 2 === 0 ? part : el('b', { data: { does: part } }, nameFor(part))));

/** Every key on the page, written again after a change. */
export function relabelKeys() {
  for (const node of document.querySelectorAll('[data-does]')) {
    if (node.className === 'keys-for') node.replaceChildren(...namesFor(node.dataset.does).map(key));
    else node.textContent = ('corner' in node.dataset ? shortNameFor : nameFor)(node.dataset.does);
  }
}
