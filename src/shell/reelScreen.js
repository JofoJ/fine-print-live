// The Highlight Reel: contestants part of the way through a run, and the places to
// drop one. It is a page of its own at ?reel=1, so the browser's Back works by itself.

import { CLASSES, SKILLS } from '../game/content/index.js';
import { RACES } from '../game/races.js';
import { button, el, heading, pressOnly } from './dom.js';
import { createModelPreview } from './modelPreview.js';
import { itemIcon, keyFor, nameOf, skillIcon, wordsWithKeys } from './panels/kit.js';
import { REEL_BUILDS, classNameOf, reelContestant, reelPlaces, wearingOf } from './reelBuilds.js';

const MODEL = Object.freeze({ width: 270, height: 370 });
/** The rows of the table. Who stands before the boss is not the same on every floor, so each place says that itself. */
const PLACE_KINDS = Object.freeze({ entrance: 'Entrance', keeper: 'Before the boss', boss: 'The boss' });
/** A name without its "The": there is a column for each floor, and they are narrow. */
const short = (name) => name.replace(/^The /, '');
const colorOf = ({ cls }) => (cls ? CLASSES[cls].color : '#a89f8e');

function makePreview() {
  try {
    return createModelPreview(MODEL);
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** A portrait is only a picture: without one the card has its words. */
function portraitOf(preview, contestant) {
  try {
    return preview?.portrait(contestant) ?? null;
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** What a build brings, in full. */
function rundown(build) {
  const { loadout, spare, belt, gear } = build;
  const keyed = (action, icon, name) => el('li', {}, keyFor(action), icon, el('span', {}, name));
  return [
    el('h2', {}, build.title),
    el('p', { className: 'who' }, `${build.name}, a level ${build.level} ${RACES[build.race].name}${build.cls ? '' : ', unsigned'}`),
    build.cls ? el('p', { className: 'plays' }, el('strong', {}, classNameOf(build)), ` ${CLASSES[build.cls].plays}`) : null,
    el('p', { className: 'try' }, el('strong', {}, 'Try this'), ' ', ...wordsWithKeys(build.show)),
    loadout ? el('ul', { className: 'keys' },
      ...loadout.map((id, slot) => keyed(`skill${slot + 1}`, skillIcon(id), SKILLS[id].name)),
      keyed('restorative', itemIcon(belt.restorative), nameOf(belt.restorative)),
      keyed('gadget', itemIcon(belt.gadget), nameOf(belt.gadget))) : null,
    spare ? el('p', { className: 'spare' }, keyFor('swap'), ' ', spare.map((id) => SKILLS[id].name).join(' \u00b7 ')) : null,
    gear.length > 0 ? el('p', { className: 'wearing' }, el('strong', {}, 'Wearing'), ` ${gear.map(nameOf).join(' \u00b7 ')}`) : null,
  ].filter(Boolean);
}

/** Settles once, on the button: { seed, contestant, start: { floor, startAt } }. */
export function runReel({ root, onBack }) {
  return new Promise((resolve) => {
    const preview = makePreview();
    let build = null;
    let place = null;

    const details = el('div', { className: 'panel rundown', 'aria-live': 'polite', data: { ui: 'rundown' } });
    const cards = REEL_BUILDS.map((each) => {
      const contestant = reelContestant(each);
      const picture = portraitOf(preview, { ...contestant, wearing: wearingOf(each) });
      const card = el('button', { type: 'button', 'aria-pressed': 'false', data: { build: each.id } },
        picture ? el('img', { src: picture, alt: '' }) : null,
        el('span', {}, el('strong', {}, each.title), el('small', { className: 'cls' }, classNameOf(each)), el('small', {}, `Level ${each.level}`)));
      card.style.setProperty('--on-air', colorOf(each));
      card.addEventListener('click', () => pick(each));
      return card;
    });

    const places = reelPlaces().map((each) => {
      const spot = el('button', { type: 'button', 'aria-pressed': 'false', data: { place: `${each.floor}-${each.startAt}` } },
        el('small', {}, each.kind ?? PLACE_KINDS[each.startAt]), el('strong', {}, short(each.name)));
      spot.addEventListener('click', () => put(each));
      return { ...each, spot };
    });

    function put({ floor, startAt }) {
      place = { floor, startAt };
      pressOnly(places.map(({ spot }) => spot), places.find((each) => each.floor === floor && each.startAt === startAt).spot);
    }

    function pick(next) {
      build = next;
      pressOnly(cards, cards[REEL_BUILDS.indexOf(next)]);
      details.style.setProperty('--on-air', colorOf(next));
      details.replaceChildren(...rundown(next));
      preview?.show({ ...reelContestant(next), wearing: wearingOf(next) });
      put(next);
    }

    const roll = button('roll', 'Roll it', { className: 'primary' });
    roll.addEventListener('click', () => {
      preview?.dispose(); // the floor has a renderer of its own
      resolve({ seed: null, contestant: reelContestant(build), start: place });
    });
    const back = button('back', 'Back', { onclick: onBack });

    const floors = [...new Set(places.map(({ floor }) => floor))];
    root.replaceChildren(el('section', { className: 'reel', data: { screen: 'reel' } },
      el('header', {}, heading('THE HIGHLIGHT REEL'),
        el('p', { className: 'tagline' }, 'Careers in progress. The boring parts were cut for time, and under protest.')),
      el('div', { className: 'reel-body' },
        el('div', { className: 'builds', role: 'group', 'aria-label': 'Contestant' }, ...cards),
        preview ? el('div', { className: 'stage' }, el('div', { className: 'beam' }), preview.canvas) : null,
        details),
      el('div', { className: 'panel places' },
        el('div', { className: 'kinds', 'aria-hidden': 'true' }, ...Object.values(PLACE_KINDS).map((kind) => el('span', {}, kind))),
        ...floors.map((floor) => {
          const here = places.filter((each) => each.floor === floor);
          return el('div', { role: 'group', 'aria-label': `Floor ${floor}` },
            el('h2', {}, el('span', {}, `Floor ${floor}`), ` ${short(here[0].floorName)}`), el('div', { className: 'spots' }, ...here.map(({ spot }) => spot)));
        }),
        el('div', { className: 'go' }, roll, back))));
    pick(REEL_BUILDS[0]);
    roll.focus();
  });
}
