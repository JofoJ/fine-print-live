// Contestants on File: pick who goes, into a new world or a friend's.

import { LOOK_PARTS } from '../game/looks.js';
import { RACES } from '../game/races.js';
import { MAX_CONTESTANTS, checkLook, checkRace } from '../game/validation.js';
import { checkSeed } from '../game/worldSave.js';
import { accountHeader, button, el, pressOn, pressOnly } from './dom.js';
import { faceOf } from './faces.js';
import { allOf, floorName } from './worldsScreen.js';

const TOP_COLORS = LOOK_PARTS.find(({ key }) => key === 'color').colors;

/**
 * Why a contestant cannot go to the floor, or null. The server and the page are put up separately,
 * so a file can hold a race or a look that this page has never heard of.
 */
export function unfitReason({ race, look }) {
  const unknown = (checkRace(race) && 'race') || (checkLook(look) && 'look');
  return unknown ? `The Show’s catalog has no such ${unknown}. Try reloading the page.` : null;
}

/** What is being joined, in place of the seed, which is the friend's. */
function joiningLine({ floor, names }) {
  const place = floorName(floor);
  const where = floor === null ? '' : ` on ${place === `Floor ${floor}` ? place : `Floor ${floor}, ${place}`}`;
  return el('p', { className: 'joining', data: { ui: 'joining' } },
    `You are joining ${allOf(names)}${where}. Your pick is binding in that world. Two of you can go in together.`);
}

/**
 * `picked` is one of `contestants` that is fit to go, or null.
 * `message` is good news and `problem` is bad; there is one at most.
 * `portrait(contestant)` draws its picture, as `faceOf` asks.
 * `joining` is the friend's world to sign for, { code, floor, names }, or null for a new one.
 * `onStart` and `onBack` give a promise of the message to show, or null once another screen is up.
 */
export function rosterScreen({
  username, contestants, picked, seed, joining, message, problem, portrait, onPick, onSeed, onNew, onSignOut, onSettings, onStart, onBack,
}) {
  const note = el('p', { id: 'signing-note', className: 'message', role: problem ? 'alert' : 'status', data: { ui: 'message' } }, problem || message);
  const signHere = button('sign-here', 'Sign here', { type: 'submit', className: 'primary', disabled: picked === null });

  const picks = [];
  const rows = contestants.map((contestant) => {
    const { id, name, race, look } = contestant;
    const unfit = unfitReason(contestant);
    const pick = button('pick', 'Pick', {
      'aria-pressed': String(contestant === picked), 'aria-label': `Pick ${name}`, disabled: unfit !== null,
    });
    pick.addEventListener('click', () => {
      pressOnly(picks, pick);
      signHere.disabled = false;
      onPick(contestant);
    });
    picks.push(pick);
    const row = el('li', { className: unfit ? 'unfit' : '', data: { ui: 'contestant', id } },
      // The name is beside it, so it has no words of its own.
      ...(unfit ? [] : [faceOf(contestant, portrait, { data: { ui: 'portrait' } })]),
      el('div', { className: 'contestant-name' },
        unfit ? name : `${name} · ${RACES[race].name}`,
        ...(unfit ? [el('small', {}, unfit)] : [])),
      pick);
    if (!unfit) row.style.setProperty('--top-color', TOP_COLORS[look.color]);
    return row;
  });

  const newContestant = button('new-contestant', 'New contestant', { disabled: contestants.length >= MAX_CONTESTANTS });
  const seedField = el('input', {
    name: 'seed', value: seed, placeholder: 'blank for a new one', autocomplete: 'off', autocapitalize: 'none', spellcheck: false,
    'aria-describedby': note.id,
  });
  seedField.addEventListener('input', () => onSeed(seedField.value));
  newContestant.addEventListener('click', onNew);

  const press = (work) => pressOn(section, note, work);
  const back = button('back', 'Back');
  back.addEventListener('click', () => press(onBack));

  // A form, so Enter in the seed field presses Sign here, and does nothing while that is off.
  const signing = el('form', { className: 'panel signing', noValidate: true },
    joining ? joiningLine(joining) : el('label', {}, el('span', { className: 'field-label' }, 'Seed'), seedField),
    signHere,
    back,
    note);
  signing.addEventListener('submit', (event) => {
    event.preventDefault();
    // A blank one is the server's to pick.
    const wrong = !joining && seedField.value.trim() !== '' ? checkSeed(seedField.value.trim()) : null;
    seedField.setAttribute('aria-invalid', String(wrong !== null));
    if (wrong !== null) seedField.focus();
    press(async () => wrong ?? onStart());
  });

  const { header, title } = accountHeader('CONTESTANTS ON FILE', username, { onSignOut, onSettings });
  const section = el('section', { className: 'roster', data: { screen: 'roster' } },
    header,
    el('div', { className: 'panel' },
      el('div', { className: 'doc-head' },
        el('span', { className: 'doc-title' }, 'Schedule A'),
        el('span', { className: 'doc-number' }, 'Annexed to Form 9412')),
      rows.length > 0
        ? el('ul', { className: 'contestants' }, ...rows)
        : el('p', { className: 'empty' }, 'Nobody is on file. The Show considers this temporary.'),
      el('div', { className: 'roster-foot' },
        newContestant,
        el('span', { data: { ui: 'used' } }, `${contestants.length} of ${MAX_CONTESTANTS} used`))),
    signing,
    el('p', { className: 'fine-print' },
      'Signing here admits the picked contestant to the floor. Leaving the floor is covered by a separate agreement.'));

  return { section, focus: title };
}
