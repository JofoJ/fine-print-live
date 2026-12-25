// The Career Fair: five contracts on a table, and the signing of one. It fills the screen
// and holds every key, because it is chosen once and for good.

import { CLASSES, DEPTS, PERKS, SKILLS } from '../../game/content/index.js';
import { classOffer, reasonLine } from '../../game/careers.js';
import { PROMOTION_LEVEL } from '../../game/derive.js';
import { CLASS_SKILL_LEVELS } from '../../game/sheet.js';
import { STAT_NAMES } from '../../game/stats.js';
import { actionOf } from '../../input/keys.js';
import { articleFor, clauseLine } from '../clauseLines.js';
import { classTree } from '../classTree.js';
import { button, el } from '../dom.js';
import { createModelPreview } from '../modelPreview.js';
import { confetti, paint } from './flair.js';
import { cornerKey, keyFor, keysFor, priceTags, skillIcon } from './kit.js';
import { capital, perkFact, skillDoes } from './words.js';

const SLOT_WORDS = Object.freeze({ fit: 'Suits your file', sideways: 'Your stats, a different job', race: 'Reserved for your kind' });
/** When each part of the signing happens, in milliseconds from the press. */
const SIGNING = Object.freeze({ stamp: 1350, title: 2250, first: 3000, second: 3400, clause: 3800, done: 4150 });

const firstSkills = ({ skills }) => skills.filter((_, i) => CLASS_SKILL_LEVELS[i] === 1);
const laterSkills = ({ skills }) => skills.map((id, i) => ({ id, level: CLASS_SKILL_LEVELS[i] })).filter(({ level }) => level > 1);

function contract({ cls: id, slot, reasons }, i, { onPick, onSign, onTree }) {
  const cls = CLASSES[id];
  const bonus = STAT_NAMES.filter((name) => cls.stats[name]).map((name) => el('b', {}, `+${cls.stats[name]} ${capital(name)}`));
  const later = laterSkills(cls);
  const node = el('article', { className: 'contract', data: { class: id } },
    el('button', {
      type: 'button', className: 'contract-head', 'aria-pressed': 'false', 'aria-label': `${cls.name}, ${cls.role}`,
      data: { pick: id, key: `pick-${id}` }, onclick: () => onPick(i), onfocus: () => onPick(i),
    },
    skillIcon(cls.skills[0], 'emblem'),
    el('span', { className: 'contract-name' }, cls.name),
    el('span', { className: 'contract-role' }, cls.role)),
    el('div', { className: 'contract-brief' },
      el('p', { className: 'why' }, SLOT_WORDS[slot]),
      el('p', { className: 'gist' }, cls.plays ?? cls.text),
      el('div', { className: 'pair' }, ...firstSkills(cls).map((skillId) => skillIcon(skillId)))),
    el('div', { className: 'contract-full' },
      el('p', { className: 'plays' }, cls.plays ?? cls.text),
      el('p', { className: 'because' }, el('em', {}, `${SLOT_WORDS[slot]}. `), reasons.map(reasonLine).join(' ')),
      el('dl', {},
        el('dt', {}, 'Signing bonus'), el('dd', { className: 'bonus' }, ...bonus),
        el('dt', {}, 'Day-one perk'), el('dd', {}, el('strong', {}, `${PERKS[cls.perk].name}. `), `${perkFact(cls.perk)}.`)),
      el('div', { className: 'now' }, ...firstSkills(cls).map((skillId) => el('div', { className: 'now-skill' },
        skillIcon(skillId), el('div', {}, el('strong', {}, SKILLS[skillId].name), priceTags(skillId), el('p', {}, skillDoes(skillId)))))),
      el('button', {
        type: 'button', className: 'later', 'aria-label': `The whole skill tree of ${cls.name}`, data: { ui: 'tree', key: `tree-${id}` }, onclick: () => onTree(i),
      }, ...later.map(({ id: skillId, level }) => el('span', { title: `${SKILLS[skillId].name}: ${skillDoes(skillId)}` },
        skillIcon(skillId), `Lv ${level}`)), el('span', { className: 'promotion', title: `${PERKS[cls.promotion].name}: ${perkFact(cls.promotion)}` }, el('b', {}, '★'), `Lv ${PROMOTION_LEVEL}`),
        el('strong', { className: 'read-all' }, keyFor('tree'), ' Read the whole skill tree')),
      el('div', { className: 'contract-foot' }, button('sign', 'Sign for this', {
        className: 'primary', data: { ui: 'sign', key: `sign-${id}` }, onclick: () => onSign(i),
      }))));
  paint(node, cls);
  return node;
}

export function careersPanel({ me, send, close, refresh, play, makePreview = createModelPreview, say = () => {} }) {
  const offers = classOffer(me().sheet);
  const signer = me().name ?? 'Contestant';
  let at = 0;
  let asking = false; // the last question before it is binding
  let phase = 'choose'; // then 'signing', and 'signed' once any key leaves
  let sent = false;
  const timers = [];
  const after = (ms, fn) => timers.push(setTimeout(fn, ms));

  const unit = Math.max(14, Math.min(32, Math.min(window.innerWidth * 0.0125, window.innerHeight * 0.02222)));
  let preview = null;
  try {
    preview = makePreview({ width: Math.round(17 * unit), height: Math.round(27 * unit) });
    dressFor(offers[0].cls);
  } catch (error) {
    console.warn('The model could not be drawn.', error);
  }

  /** The signer as they would look: in the garb of the contract being read, with their own weapon. */
  function dressFor(cls) {
    const { look, sheet, derived } = me();
    preview?.show({ look: look ?? {}, race: sheet.race, wearing: { sheet: { ...sheet, cls }, derived } });
  }

  const cards = offers.map((offer, i) => contract(offer, i, { onPick: pick, onSign: ask, onTree: openTree }));
  const stage = el('div', { className: 'fair-stage' }, el('div', { className: 'beam' }), ...(preview ? [preview.canvas] : []),
    el('p', { className: 'party' }, el('small', {}, 'Party of the first part'), signer));
  const table = el('div', { className: 'contracts' }, ...cards);
  const question = el('div', { className: 'binding', role: 'alertdialog', hidden: true });
  const reading = el('div', { className: 'binding reading', hidden: true });
  const fair = el('div', { className: 'fair' },
    el('header', {}, el('h2', {}, 'The Career Fair'),
      el('p', { className: 'clause' }, clauseLine('careersOpen')),
      el('button', { type: 'button', className: 'shut', data: { ui: 'close', key: 'close' }, onclick: () => close() }, keyFor('back'), ' Think about it')),
    stage, table,
    el('footer', {}, keysFor('sides'), ' Read ', keyFor('tree'), ' Whole tree', keyFor('press'), ' Sign', el('span', {}, 'One class. No exchanges. Clause has read all five so that you need not.')),
    question, reading);

  /** Everything a class will ever teach, over the table. */
  function openTree(i) {
    pick(i);
    reading.replaceChildren(classTree(offers[at].cls, {
      level: me().sheet.level,
      foot: [
        button('tree-back', 'Back to the table', { onclick: closeTree }),
        button('tree-sign', 'Sign for this', { className: 'primary', onclick: () => { closeTree(); ask(at); } }),
      ],
    }));
    reading.hidden = false;
    reading.querySelector('button').focus();
    play('press');
  }
  function closeTree() {
    reading.hidden = true;
    cards[at].querySelector('[data-ui="tree"]').focus();
  }

  function pick(i) {
    if (phase !== 'choose' || asking) return;
    if (i !== at) play('press');
    at = i;
    cards.forEach((card, j) => {
      card.classList.toggle('open', j === i);
      card.querySelector('[data-pick]').setAttribute('aria-pressed', String(j === i));
    });
    paint(fair, CLASSES[offers[i].cls]);
    dressFor(offers[i].cls);
  }

  function ask(i) {
    pick(i);
    asking = true;
    const cls = CLASSES[offers[at].cls];
    question.replaceChildren(el('div', {},
      el('h3', {}, `Sign for ${cls.name}?`),
      el('p', { className: 'clause' }, 'This is binding. The Show does not do take-backs, transfers or sequels.'),
      el('div', { className: 'actions' },
        button('sign-here', `Sign here, ${signer}`, { className: 'primary', onclick: sign }),
        button('not-yet', 'Not yet', { onclick: unask }))));
    question.hidden = false;
    question.querySelector('button').focus();
    play('press');
  }
  function unask() {
    asking = false;
    question.hidden = true;
    cards[at].querySelector('[data-ui="sign"]').focus();
  }

  // ---- The signing -------------------------------------------------------------
  const ceremony = el('div', { className: 'ceremony', hidden: true });
  const stepOn = (name) => ceremony.classList.add(name);

  function sign() {
    if (phase !== 'choose') return;
    phase = 'signing';
    asking = false;
    question.hidden = true;
    const { cls: id } = offers[at];
    const cls = CLASSES[id];
    const skills = firstSkills(cls);
    ceremony.className = 'ceremony';
    paint(ceremony, cls);
    ceremony.replaceChildren(
      el('div', { className: 'rays' }),
      el('div', { className: 'deed' },
        el('small', {}, `${DEPTS[cls.dept].name} division`), el('h3', {}, 'Contract of Service'),
        el('p', {}, `The undersigned, being of sound enough mind, is from this moment ${articleFor(cls.name)}`),
        el('strong', { className: 'deed-class' }, cls.name),
        el('p', {}, 'and accepts every monster that comes with it.'),
        el('div', { className: 'signature' }, el('span', {}, signer), el('i', { className: 'pen' })),
        el('small', { className: 'under' }, 'Signature. Clause is watching.'),
        el('div', { className: 'stamp' }, 'Binding')),
      el('div', { className: 'reveal' },
        el('p', { className: 'reveal-name' }, signer),
        el('h2', {}, cls.name),
        el('p', { className: 'reveal-role' }, cls.role)),
      el('div', { className: 'drop' }, ...[0, 1, 2, 3].map((slot) => el('span', { className: 'drop-slot', data: { slot } }, cornerKey(`skill${slot + 1}`)))),
      el('p', { className: 'reveal-clause' }, clauseLine('classSigned', at, { name: signer, cls: cls.name })),
      el('p', { className: 'go-on' }, keyFor('press'), ' Back to the show'));
    ceremony.hidden = false;
    ceremony.tabIndex = -1;
    ceremony.focus();
    play('pen');
    after(SIGNING.stamp, () => {
      stepOn('stamped');
      play('stamp');
      sent = true;
      send({ type: 'signClass', cls: id });
    });
    after(SIGNING.title, () => {
      if (phase !== 'signing') return;
      if (preview) ceremony.querySelector('.reveal').prepend(preview.canvas);
      preview?.spin(3);
      ceremony.append(...confetti(cls.color ?? '#d6a060'));
      stepOn('titled');
      play('cheer');
    });
    skills.forEach((skillId, i) => after(i === 0 ? SIGNING.first : SIGNING.second, () => drop(skillId)));
    after(SIGNING.clause, () => { stepOn('spoken'); say('classSigned', { cls: cls.name }); });
    after(SIGNING.done, () => { phase = 'signed'; stepOn('over'); });
  }

  /** The skill falls into the slot it now has. */
  function drop(skillId) {
    const slots = me().sheet.loadout;
    for (const node of ceremony.querySelectorAll('.drop-slot')) {
      const id = slots[Number(node.dataset.slot)];
      if (id && id !== skillId && !node.querySelector('.icon') && !firstSkills(CLASSES[offers[at].cls]).includes(id)) node.append(skillIcon(id, 'old'));
    }
    const slot = ceremony.querySelector(`.drop-slot[data-slot="${Math.max(0, slots.indexOf(skillId))}"]`);
    slot.querySelector('.icon')?.remove();
    slot.append(skillIcon(skillId, 'fallen'), el('span', {}, SKILLS[skillId].name));
    stepOn('dropped');
    play('slot');
  }

  pick(0);
  return {
    title: 'The Career Fair',
    first: '[data-pick]',
    modal: true,
    // The table and the deed change by themselves: putting them in again would start every motion over.
    data: () => null,
    draw: () => [fair, ceremony],
    key(event) {
      const { code, repeat } = event;
      if (phase === 'signed') {
        if (!repeat) close();
        return true;
      }
      if (phase === 'signing') return true;
      if (asking) return false;
      if (code === 'KeyT') {
        if (!repeat) (reading.hidden ? () => openTree(at) : closeTree)();
        return true;
      }
      const scroll = { ArrowUp: -1, ArrowDown: 1 }[code];
      if (scroll && !reading.hidden) {
        reading.querySelector('ol').scrollBy({ top: scroll * 90 });
        return true;
      }
      const step = { ArrowLeft: -1, ArrowRight: 1 }[code] ?? { left: -1, right: 1 }[actionOf(code)];
      const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(code);
      if (!step && digit < 0) return false;
      const next = digit >= 0 ? digit : (at + step + cards.length) % cards.length;
      cards[next].querySelector('[data-pick]').focus();
      pick(next);
      if (!reading.hidden) openTree(next); // The next one's, page for page.
      return true;
    },
    /** Esc in the last question goes back to the table; while the ink is wet there is no way out. */
    escape() {
      if (phase === 'signing') return true;
      if (!reading.hidden) {
        closeTree();
        return true;
      }
      if (!asking) return false;
      unask();
      return true;
    },
    onRefused({ type }) {
      if (type !== 'signClass' || !sent) return null;
      for (const timer of timers.splice(0)) clearTimeout(timer);
      phase = 'choose';
      sent = false;
      ceremony.hidden = true;
      refresh();
      return 'The ink did not take. Nothing has been signed.';
    },
    close() {
      for (const timer of timers) clearTimeout(timer);
      preview?.dispose();
    },
  };
}
