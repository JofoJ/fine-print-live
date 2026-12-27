// The Career Fair: five contracts on a table, and the signing of one. It fills the screen
// and holds every key, because it is chosen once and for good. From Floor 12 on it is as well
// the second table, Further Obligations: every other class there is, five to a page, for whoever has signed.

import { CLASSES, DEPTS, PERKS, SKILLS } from '../../game/content/index.js';
import { COUNTERSIGNS } from '../../game/content/live/countersigns.js';
import { TABLE_PAGE, classOffer, contractDue, deskFloor, reasonLine, secondTable } from '../../game/careers.js';
import { PROMOTION_LEVEL } from '../../game/derive.js';
import { CLASS_SKILL_LEVELS, secondSkillFloor } from '../../game/sheet.js';
import { STAT_NAMES } from '../../game/stats.js';
import { actionOf } from '../../input/keys.js';
import { articleFor, clauseLine } from '../clauseLines.js';
import { classTree } from '../classTree.js';
import { button, el } from '../dom.js';
import { createModelPreview } from '../modelPreview.js';
import { confetti, paint } from './flair.js';
import { classOf, cornerKey, keyFor, keysFor, markFor, priceTags, skillIcon } from './kit.js';
import { capital, perkFact, skillDoes } from './words.js';

const SLOT_WORDS = Object.freeze({ fit: 'Suits your file', sideways: 'Your stats, a different job', race: 'Reserved for your kind' });
/** When each part of the signing happens, in milliseconds from the press. */
const SIGNING = Object.freeze({ stamp: 1350, title: 2250, first: 3000, second: 3400, clause: 3800, done: 4150 });

const firstSkills = ({ skills }) => skills.filter((_, i) => CLASS_SKILL_LEVELS[i] === 1);
const laterSkills = ({ skills }) => skills.map((id, i) => ({ id, level: CLASS_SKILL_LEVELS[i] })).filter(({ level }) => level > 1)
  .map(({ id, level }) => ({ id, when: `Lv ${level}` }));
/** The same for a second contract, whose skills come by floor: all that is not taught at once on this one. */
const laterFloors = ({ skills }, floor) => skills.map((id, i) => ({ id, at: secondSkillFloor(i) }))
  .map(({ id, at }) => ({ id, when: at <= floor ? 'Now' : `Fl ${at}` })).slice(2);
/** What tops the card of a class on the first page of the second table. */
const pickOf = (cls) => `Our pick from ${DEPTS[cls.dept].name}`;

/** One contract. `beside` is { first, floor } on the second table: the class signed for already, and the floor the desk is on. */
function contract({ cls: id, slot, reasons = [], line = null }, i, { beside = null, onPick, onSign, onTree }) {
  const cls = CLASSES[id];
  const why = beside ? (slot === 'dept' ? pickOf(cls) : `${DEPTS[cls.dept].name} division`) : SLOT_WORDS[slot];
  const bonus = STAT_NAMES.filter((name) => cls.stats[name]).map((name) => el('b', {}, `+${cls.stats[name]} ${capital(name)}`));
  const later = beside ? laterFloors(cls, beside.floor) : laterSkills(cls);
  const node = el('article', { className: 'contract', data: { class: id } },
    el('button', {
      type: 'button', className: 'contract-head', 'aria-pressed': 'false', 'aria-label': `${cls.name}, ${cls.role}`,
      data: { pick: id, key: `pick-${id}` }, onclick: () => onPick(i), onfocus: () => onPick(i),
    },
    skillIcon(cls.skills[0], 'emblem'),
    el('span', { className: 'contract-name' }, cls.name),
    el('span', { className: 'contract-role' }, cls.role)),
    el('div', { className: 'contract-brief' },
      el('p', { className: 'why' }, why),
      el('p', { className: 'gist' }, line ?? cls.plays ?? cls.text),
      el('div', { className: 'pair' }, ...firstSkills(cls).map((skillId) => skillIcon(skillId)))),
    el('div', { className: 'contract-full', data: { name: cls.name } },
      el('p', { className: 'plays' }, cls.plays ?? cls.text),
      el('p', { className: 'because' }, el('em', {}, beside ? `With your ${CLASSES[beside.first].name}: ` : `${why}. `), line ?? reasons.map(reasonLine).join(' ')),
      el('dl', {},
        el('dt', {}, 'Signing bonus'), el('dd', { className: 'bonus' }, ...bonus),
        el('dt', {}, beside ? 'Its perk' : 'Day-one perk'), el('dd', {}, el('strong', {}, `${PERKS[cls.perk].name}. `), `${perkFact(cls.perk)}.`),
        ...(beside ? [el('dt', {}, 'Countersigned'), el('dd', { className: 'signs' }, COUNTERSIGNS[id].does)] : [])),
      el('div', { className: 'now' }, ...firstSkills(cls).map((skillId) => el('div', { className: 'now-skill' },
        skillIcon(skillId), el('div', {}, el('strong', {}, SKILLS[skillId].name), priceTags(skillId), el('p', {}, skillDoes(skillId)))))),
      el('button', {
        type: 'button', className: 'later', 'aria-label': `The whole skill tree of ${cls.name}`, data: { ui: 'tree', key: `tree-${id}` }, onclick: () => onTree(i),
      }, ...later.map(({ id: skillId, when }) => el('span', { title: `${SKILLS[skillId].name}: ${skillDoes(skillId)}` },
        skillIcon(skillId), when)), beside ? null : el('span', { className: 'promotion', title: `${PERKS[cls.promotion].name}: ${perkFact(cls.promotion)}` }, el('b', {}, '★'), `Lv ${PROMOTION_LEVEL}`),
        el('strong', { className: 'read-all' }, keyFor('tree'), ' Read the whole skill tree')),
      el('div', { className: 'contract-foot' }, button('sign', 'Sign for this', {
        className: 'primary', data: { ui: 'sign', key: `sign-${id}` }, onclick: () => onSign(i),
      }))));
  paint(node, cls);
  return node;
}

/** `again` opens the desk afresh, for whoever has another contract to sign straight after the first. */
export function careersPanel({ game, me, send, close, refresh, play, makePreview = createModelPreview, say = () => {}, again = close }) {
  const floor = deskFloor(game);
  const second = contractDue(me().sheet, floor) === 'second';
  const offers = second ? secondTable(me().sheet) : classOffer(me().sheet);
  const beside = second ? { first: me().sheet.cls, floor } : null;
  const pages = Math.ceil(offers.length / TABLE_PAGE);
  const signer = me().name ?? 'Contestant';
  let at = 0; // of all that are offered, whatever page it is on
  let page = 0;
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
    preview?.show({ look: look ?? {}, race: sheet.race, wearing: { sheet: { ...sheet, ...(second ? { second: cls } : { cls }) }, derived } });
  }

  const cards = offers.map((offer, i) => contract(offer, i, { beside, onPick: pick, onSign: ask, onTree: openTree }));
  const stage = el('div', { className: 'fair-stage' }, el('div', { className: 'beam' }), ...(preview ? [preview.canvas] : []),
    el('p', { className: 'party' }, el('small', {}, 'Party of the first part'), signer));
  const table = el('div', { className: 'contracts' }, ...cards.slice(0, TABLE_PAGE));
  const pageWords = el('span', { className: 'page-of', 'aria-live': 'polite' });
  const turner = pages < 2 ? null : el('div', { className: 'pages', role: 'group', 'aria-label': 'Pages' },
    el('button', { type: 'button', 'aria-label': 'The page before', data: { ui: 'page-back', key: 'page-back' }, onclick: () => turnTo(page - 1) }, '◀'),
    pageWords,
    el('button', { type: 'button', data: { ui: 'page-on', key: 'page-on' }, onclick: () => turnTo(page + 1) }, keyFor('swap'), ' More ▶'));
  const question = el('div', { className: 'binding', role: 'alertdialog', hidden: true });
  const reading = el('div', { className: 'binding reading', hidden: true });
  const fair = el('div', { className: 'fair' },
    el('header', {}, el('h2', {}, second ? 'Further Obligations' : 'The Career Fair'),
      el('p', { className: 'clause' }, clauseLine(second ? 'careersSecond' : 'careersOpen')),
      el('button', { type: 'button', className: 'shut', data: { ui: 'close', key: 'close' }, onclick: () => close() }, keyFor('back'), ' Think about it')),
    stage, table,
    el('footer', {}, keysFor('sides'), ' Read ', keyFor('tree'), ' Whole tree', keyFor('press'), ' Sign', turner,
      el('span', { className: 'aside' }, second ? 'Two is the limit. No exchanges, on either.' : 'One class. No exchanges. Clause has read all five so that you need not.')),
    question, reading);

  /** Everything a class will ever teach, over the table. */
  function openTree(i) {
    pick(i);
    reading.replaceChildren(classTree(offers[at].cls, {
      level: me().sheet.level,
      floor: second ? floor : null,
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

  /** The page a contract is on, laid out. */
  function lay(next) {
    page = next;
    table.replaceChildren(...cards.slice(page * TABLE_PAGE, (page + 1) * TABLE_PAGE));
    pageWords.textContent = `Page ${page + 1} of ${pages}`;
  }
  /** Another page, from its first contract. After the last comes the first. */
  function turnTo(next) {
    if (phase !== 'choose' || asking || pages < 2) return;
    const first = ((next + pages) % pages) * TABLE_PAGE;
    pick(first);
    cards[first].querySelector('[data-pick]').focus();
  }

  function pick(i) {
    if (phase !== 'choose' || asking) return;
    if (i !== at) play('press');
    at = i;
    if (Math.floor(i / TABLE_PAGE) !== page) lay(Math.floor(i / TABLE_PAGE));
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
      el('h3', {}, `Sign for ${cls.name}${second ? ' as well' : ''}?`),
      el('p', { className: 'clause' }, second ? 'This is binding, and so is the other one. Where the two disagree, you are at fault.' : 'This is binding. The Show does not do take-backs, transfers or sequels.'),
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
        el('small', {}, `${DEPTS[cls.dept].name} division`), el('h3', {}, second ? 'Further Obligations' : 'Contract of Service'),
        el('p', {}, second ? `The undersigned, who should have known better by now, is from this moment also ${articleFor(cls.name)}`
          : `The undersigned, being of sound enough mind, is from this moment ${articleFor(cls.name)}`),
        el('strong', { className: 'deed-class' }, cls.name),
        el('p', {}, 'and accepts every monster that comes with it.'),
        el('div', { className: 'signature' }, el('span', {}, signer), el('i', { className: 'pen' })),
        el('small', { className: 'under' }, 'Signature. Clause is watching.'),
        el('div', { className: 'stamp' }, 'Binding')),
      el('div', { className: 'reveal' },
        el('p', { className: 'reveal-name' }, signer),
        el('h2', {}, cls.name),
        el('p', { className: 'reveal-role' }, ...(second ? ['And still ', markFor('round', classOf(me().sheet)), classOf(me().sheet).name] : [cls.role]))),
      el('div', { className: 'drop' }, second ? el('span', { className: 'drop-bar' }, keyFor('swap'), ' Second bar') : null, ...[0, 1, 2, 3].map((slot) => el('span', { className: 'drop-slot', data: { slot } }, cornerKey(`skill${slot + 1}`)))),
      el('p', { className: 'reveal-clause' }, clauseLine(second ? 'classSignedSecond' : 'classSigned', at, { name: signer, cls: cls.name })),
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
    after(SIGNING.clause, () => { stepOn('spoken'); say(second ? 'classSignedSecond' : 'classSigned', { cls: cls.name }); });
    after(SIGNING.done, () => { phase = 'signed'; stepOn('over'); });
  }

  /** The skill falls into the slot it now has. */
  function drop(skillId) {
    const { loadout, spare } = me().sheet;
    const slots = spare.includes(skillId) ? spare : loadout;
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

  lay(0);
  pick(0);
  return {
    title: second ? 'Further Obligations' : 'The Career Fair',
    first: '[data-pick]',
    modal: true,
    // The table and the deed change by themselves: putting them in again would start every motion over.
    data: () => null,
    draw: () => [fair, ceremony],
    key(event) {
      const { code, repeat } = event;
      if (phase === 'signed') {
        if (!repeat) (contractDue(me().sheet, floor) ? again : close)();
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
      if (scroll) { // Down the contract that is open, and up again: from its head to where one signs, and then the pages.
        const stops = [cards[at].querySelector('[data-pick]'), cards[at].querySelector('[data-ui="tree"]'), cards[at].querySelector('[data-ui="sign"]'), turner?.lastChild].filter(Boolean);
        const from = stops.indexOf(document.activeElement);
        const next = stops[from < 0 ? 0 : Math.max(0, Math.min(stops.length - 1, from + scroll))];
        next.focus();
        if (next === stops[0]) cards[at].querySelector('.contract-full').scrollTop = 0;
        else next.scrollIntoView({ block: 'nearest' });
        return true;
      }
      if (pages > 1 && (actionOf(code) === 'swap' || code === 'PageDown' || code === 'PageUp')) {
        if (!repeat) {
          turnTo(page + (code === 'PageUp' ? -1 : 1));
          if (!reading.hidden) openTree(at);
        }
        return true;
      }
      const step = { ArrowLeft: -1, ArrowRight: 1 }[code] ?? { left: -1, right: 1 }[actionOf(code)];
      const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(code);
      if (!step && digit < 0) return false;
      const next = digit >= 0 ? page * TABLE_PAGE + digit : (at + step + cards.length) % cards.length; // Past the edge of a page is the next.
      if (!cards[next]) return true;
      pick(next);
      cards[next].querySelector('[data-pick]').focus();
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
