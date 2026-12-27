// Your File, at the desk Backstage: what the runs so far came to and what Royalties buy, opened on the class that whoever
// sits down is. It is worked with the arrows and one key, or a controller, like every panel of a season.

import { CLASSES, SKILLS } from '../../game/content/index.js';
import { ADDENDA } from '../../game/content/live/addenda.js';
import { LIVE_MONSTERS } from '../../game/content/live/monsters.js';
import { RETAINERS } from '../../game/content/live/retainers.js';
import { SEASON_CLASSES } from '../../game/content/live/seasonClasses.js';
import { SEASON_STOPS } from '../../game/season.js';
import { WARES, careerOf, finishesOf, firstSkills, startOf, whyNotBuy } from '../../game/seasonFile.js';
import { el } from '../dom.js';
import { itemIcon, nameOf, panelHead, skillIcon } from './kit.js';
import { plural } from './words.js';

const MOST = 3; // how many of those who downed them are named

const furthestOf = (furthest) => (furthest > 0 ? `${furthest} of ${SEASON_STOPS}` : '–');

function facts(file) {
  const { runs, furthest, streak, downs } = file;
  const by = Object.entries(downs).sort(([, a], [, b]) => b - a).slice(0, MOST).map(([kind, times]) => `${LIVE_MONSTERS[kind].name.replace(/^The /, '')} ×${times}`);
  return [
    ['Runs', runs], ['Finished', finishesOf(file)], ['Furthest', furthestOf(furthest)], ['Lost in a row', streak], ...(by.length > 0 ? [['Downed by', by.join(', ')]] : []),
  ];
}

export function filePanel({ me, send, close, play }) {
  let said = 'Every run pays, won or lost: 1 Royalty for every 100 subscribers.';
  let bought = null; // what is said once the command that is out has been carried out

  /** Ask for it, or say why not without asking. */
  const ask = (command, words) => {
    bought = words;
    send(command);
  };
  function buy({ id, price }, words) {
    const { file } = me();
    const why = whyNotBuy(file, id);
    if (!why) return ask({ type: 'buyWare', ware: id }, words);
    said = why === 'short' ? `${plural(price - file.royalties, 'more Royalty', 'more Royalties')} needed.` : 'Learn a skill by Coaching first.';
    play('refused');
    return undefined;
  }

  function ware(file, id, { icon = null, name, text, state, price = null, press, on = false }) {
    const short = price !== null && whyNotBuy(file, id) !== null;
    return el('button', { type: 'button', className: `ware${short ? ' short' : ''}`, 'aria-pressed': String(on), data: { ui: `ware-${id}`, key: `ware-${id}` }, onclick: press },
      icon, el('span', { className: 'words' }, el('strong', {}, name), el('span', { className: 'does' }, text)), el('b', { className: 'state' }, price !== null ? plural(price, 'Royalty', 'Royalties') : state));
  }

  const retainers = (file) => Object.values(RETAINERS).map(({ id, name, text, aside, price }) => {
    if (!file.owned.includes(id)) return ware(file, id, { name, text, price, press: () => buy(WARES[id], `${name} is yours, and comes along. ${aside}`) });
    const on = file.retainer === id;
    return ware(file, id, {
      name, text, on, state: on ? 'Comes along' : 'Bring this one',
      press: () => ask({ type: 'bringRetainer', retainer: on ? null : id }, on ? `${name} stays here.` : `${name} comes along. One at a time.`),
    });
  });

  /** The two things about a class that can be other than usual. */
  function startsOf(file, cls) {
    const { weapon: usual, other, lessText = '' } = SEASON_CLASSES[cls];
    const [weapon, skill] = [WARES[`weapon_${cls}`], WARES[`skill_${cls}`]];
    const { weapon: held, skills: [first, second] } = startOf(file, cls);
    const open = firstSkills(file, cls);
    const title = CLASSES[cls].name;
    const beside = `Goes with ${SKILLS[second].name}`;
    return [
      file.owned.includes(weapon.id)
        ? ware(file, weapon.id, {
          icon: itemIcon(held), name: nameOf(held), text: held === other && lessText ? `Begins with this. ${lessText}` : 'Begins with this', on: held === other, state: 'Change',
          press: () => ask({ type: 'setStart', cls, weapon: held !== other }, `The ${title} begins with the ${nameOf(held === other ? usual : other)}.`),
        })
        : ware(file, weapon.id, { icon: itemIcon(other), name: nameOf(other), text: `Instead of the ${nameOf(usual)}${lessText && `. ${lessText}`}`, price: weapon.price, press: () => buy(weapon, `The ${title} begins with the ${nameOf(other)}.`) }),
      file.owned.includes(skill.id)
        ? ware(file, skill.id, {
          icon: skillIcon(first), name: SKILLS[first].name, text: `${beside}. One of ${open.length}`, on: first !== open[0], state: 'Change',
          press: () => {
            const next = open[(open.indexOf(first) + 1) % open.length];
            ask({ type: 'setStart', cls, skill: next }, `The ${title} begins with ${SKILLS[next].name} and ${SKILLS[second].name}.`);
          },
        })
        : ware(file, skill.id, {
          icon: skillIcon(first), name: 'Pick the first skill', text: `${beside}. ${open.length > 1 ? `${open.length - 1} more to pick from so far` : 'No other learned so far'}`, price: skill.price,
          press: () => buy(skill, `Press it again to change the ${title}’s first skill.`),
        }),
    ];
  }

  /** The Addendum that is on offer again in the first room. Each press is for another that was held. */
  function rerunOf(file) {
    const { lost, rerun } = file;
    if (lost.length === 0) return [];
    const next = lost[(lost.indexOf(rerun) + 1) % lost.length];
    return [ware(file, 'rerun', {
      name: `Rerun: ${ADDENDA[rerun].name}`, text: 'On offer again in the first room', state: lost.length > 1 ? 'Change' : 'Set',
      press: () => { if (lost.length > 1) ask({ type: 'rerun', addendum: next }, `${ADDENDA[next].name} is on offer again.`); },
    })];
  }

  const careers = (file, own) => el('table', { className: 'careers-kept' },
    el('thead', {}, el('tr', {}, ...['As the', 'Runs', 'Finished', 'Furthest'].map((text) => el('th', { scope: 'col' }, text)))),
    el('tbody', {}, ...Object.keys(SEASON_CLASSES).map((cls) => {
      const { runs, finishes, furthest } = careerOf(file, cls);
      return el('tr', { className: cls === own ? 'own' : '' }, el('th', { scope: 'row' }, CLASSES[cls].name), ...[runs, finishes, furthestOf(furthest)].map((value) => el('td', {}, String(value))));
    })));

  return {
    title: 'Your File',
    first: '.ware',
    data: () => ({ file: me().file, cls: me().sheet.cls, said }),
    draw: ({ file, cls }) => [
      panelHead({ title: 'Your File', line: 'Everything here is on the record.', close, out: 'Get up', aside: [el('b', { className: 'purse', data: { ui: 'royalties' } }, plural(file.royalties, 'Royalty', 'Royalties'))] }),
      el('dl', { className: 'record' }, ...facts(file).map(([what, value]) => el('div', {}, el('dt', {}, what), el('dd', {}, String(value))))),
      el('div', { className: 'halves file-halves' },
        el('div', { className: 'choices' },
          el('h3', {}, `Another way to start, as the ${CLASSES[cls].name}`), ...startsOf(file, cls), ...rerunOf(file), careers(file, cls)),
        el('div', { className: 'choices' }, el('h3', {}, 'Retainers. Own them all, bring one'), ...retainers(file))),
      el('p', { className: 'said', role: 'status', data: { ui: 'file-said' } }, said),
    ],
    onDone() {
      if (!bought) return;
      said = bought;
      bought = null;
      play('stamp');
    },
  };
}
