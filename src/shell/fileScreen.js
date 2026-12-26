// Your File: a page of Backstage, with what the runs so far came to and what Royalties buy. It is worked
// with the arrows and one key, or a controller, like the rest of Backstage.

import { CLASSES, SKILLS } from '../game/content/index.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { RETAINERS } from '../game/content/live/retainers.js';
import { SEASON_CLASSES } from '../game/content/live/seasonClasses.js';
import { WARES, bring, buy, finishesOf, knownTo, setStart, startOf, whyNotBuy } from '../game/seasonFile.js';
import { SEASON_STOPS } from '../game/season.js';
import { button, el, heading } from './dom.js';
import { itemIcon, nameOf, skillIcon } from './panels/kit.js';

const MOST = 3; // how many of those who downed them are named

/** What is said where a ware cannot be had. */
const refusal = (file, { id, price }) => ({
  short: `${price - file.royalties} more ${price - file.royalties === 1 ? 'Royalty' : 'Royalties'} needed.`,
  untaught: 'Learn a skill by Coaching first.',
}[whyNotBuy(file, id)]);

function facts(file) {
  const { runs, furthest, streak, downs } = file;
  const by = Object.entries(downs).sort(([, a], [, b]) => b - a).slice(0, MOST).map(([kind, times]) => `${LIVE_MONSTERS[kind].name.replace(/^The /, '')} ×${times}`);
  return [
    ['Royalties', file.royalties], ['Runs', runs], ['Finished', finishesOf(file)], ['Furthest', furthest > 0 ? `${furthest} of ${SEASON_STOPS}` : '–'],
    ['Lost in a row', streak], ...(by.length > 0 ? [['Downed by', by.join(', ')]] : []),
  ];
}

/** Draw the page in `root`. `change(file)` keeps a new one, and `onBack()` leaves. */
export function drawFile({ root, file: first, change, onBack }) {
  let file = first;
  let said = 'Royalties are paid at the end of every run, won or lost: 1 for every 100 subscribers.';

  function set(next, words) {
    said = words;
    file = next;
    change(file);
  }
  /** Buy it, or say why not. */
  function ask(ware, bought) {
    const next = buy(file, ware.id);
    if (next) set(next, bought);
    else said = refusal(file, ware);
  }

  function ware(id, { icon = null, name, text, state, price = null, press, on = false }) {
    const short = price !== null && whyNotBuy(file, id.split(':')[0]) !== null;
    const node = el('button', { type: 'button', className: `ware${short ? ' short' : ''}`, 'aria-pressed': String(on), data: { ui: `ware-${id}` } },
      icon, el('strong', {}, name), el('small', {}, text), el('b', { className: 'state' }, price !== null ? `${price} Royalties` : state));
    node.addEventListener('click', () => { press(); draw(`ware-${id}`); });
    return node;
  }

  const retainers = () => Object.values(RETAINERS).map(({ id, name, text, aside, price }) => {
    if (!file.owned.includes(id)) return ware(id, { name, text, price, press: () => ask(WARES[id], `${name} is yours, and comes along. ${aside}`) });
    const on = file.retainer === id;
    return ware(id, {
      name, text, on, state: on ? 'Comes along' : 'Bring this one',
      press: () => set(bring(file, on ? null : id), on ? `${name} stays here.` : `${name} comes along. One at a time.`),
    });
  });

  function startsOf(cls) {
    const { weapon: usual, other } = SEASON_CLASSES[cls];
    const [weapon, skills] = [WARES[`weapon_${cls}`], WARES[`skills_${cls}`]];
    const { weapon: held, skills: pair } = startOf(file, cls);
    const known = knownTo(file, cls);
    const title = CLASSES[cls].name;
    const arms = file.owned.includes(weapon.id)
      ? ware(weapon.id, {
        icon: itemIcon(held), name: nameOf(held), text: 'Begins with this', on: held === other, state: 'Change',
        press: () => set(setStart(file, cls, { weapon: held !== other }), `The ${title} begins with the ${nameOf(held === other ? usual : other)}.`),
      })
      : ware(weapon.id, { icon: itemIcon(other), name: nameOf(other), text: `Instead of the ${nameOf(usual)}`, price: weapon.price, press: () => ask(weapon, `The ${title} begins with the ${nameOf(other)}.`) });
    /** The next skill that is not in the other place. */
    const turn = (slot) => {
      const after = known.slice(known.indexOf(pair[slot]) + 1).concat(known).find((id) => id !== pair[1 - slot]);
      const next = pair.map((id, i) => (i === slot ? after : id));
      set(setStart(file, cls, { skills: next }), `The ${title} begins with ${next.map((id) => SKILLS[id].name).join(' and ')}.`);
    };
    const taught = file.owned.includes(skills.id)
      ? pair.map((id, slot) => ware(`${skills.id}:${slot}`, { icon: skillIcon(id), name: SKILLS[id].name, text: `One of the ${known.length} it knows`, state: 'Change', press: () => turn(slot) }))
      : [ware(skills.id, { name: 'Pick both skills', text: `From the usual two and any that Coaching has taught: ${known.length - 2} so far`, price: skills.price, press: () => ask(skills, `Press a skill of the ${title}’s to change it.`) })];
    return el('div', { className: 'way-in', role: 'group', 'aria-label': title }, el('h2', {}, title), arms, ...taught);
  }

  function draw(focus) {
    root.replaceChildren(el('section', { className: 'backstage your-file', data: { screen: 'your-file' } },
      heading('YOUR FILE'),
      el('dl', {}, ...facts(file).map(([what, value]) => el('div', {}, el('dt', {}, what), el('dd', {}, String(value))))),
      el('p', { className: 'tagline' }, 'Retainers. Own them all, bring one.'),
      el('div', { className: 'wares', role: 'group', 'aria-label': 'Retainers' }, ...retainers()),
      el('p', { className: 'tagline' }, 'Another way to start'),
      el('div', { className: 'ways-in' }, ...Object.keys(SEASON_CLASSES).map(startsOf)),
      el('p', { className: 'said', role: 'status', data: { ui: 'file-said' } }, said),
      el('div', { className: 'foot' }, button('back', 'Back', { onclick: onBack }))));
    (root.querySelector(`[data-ui="${focus}"]`) ?? root.querySelector(`[data-ui="${focus}:0"]`) ?? root.querySelector('.ware')).focus();
  }
  draw(null);
}
