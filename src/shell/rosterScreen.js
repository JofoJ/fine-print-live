// Contestants on File: pick who goes, and start the floor.

import { LOOK_PARTS } from '../game/looks.js';
import { RACES } from '../game/races.js';
import { MAX_CONTESTANTS, checkLook, checkRace } from '../game/validation.js';
import { button, el, heading, pressOnly } from './dom.js';

const TOP_COLORS = LOOK_PARTS.find(({ key }) => key === 'color').colors;

/**
 * Why a contestant cannot go to the floor, or null. The server and the page are put up separately,
 * so a file can hold a race or a look that this page has never heard of.
 */
export function unfitReason({ race, look }) {
  const unknown = (checkRace(race) && 'race') || (checkLook(look) && 'look');
  return unknown ? `The Show’s catalog has no such ${unknown}. Try reloading the page.` : null;
}

/**
 * `picked` is one of `contestants` that is fit to go, or null.
 * `message` is good news and `problem` is bad; there is one at most.
 * `portrait(contestant)` gives the address of its picture, or null where none can be drawn.
 */
export function rosterScreen({
  username, contestants, picked, seed, message, problem, portrait, onPick, onSeed, onNew, onSignOut, onStart,
}) {
  const note = el('p', { className: 'message', role: problem ? 'alert' : 'status', data: { ui: 'message' } }, problem || message);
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
    const picture = unfit ? null : portrait(contestant);
    const row = el('li', { data: { ui: 'contestant', id } },
      // The name is beside it, so it has no words of its own.
      ...(picture ? [el('img', { src: picture, alt: '', data: { ui: 'portrait' } })] : []),
      el('div', { className: 'contestant-name' },
        unfit ? name : `${name} · ${RACES[race].name}`,
        ...(unfit ? [el('small', {}, unfit)] : [])),
      pick);
    if (!unfit) row.style.setProperty('--top-color', TOP_COLORS[look.color]);
    return row;
  });

  const signOut = button('sign-out', 'Sign out', { className: 'quiet' });
  const newContestant = button('new-contestant', 'New contestant', { disabled: contestants.length >= MAX_CONTESTANTS });
  const seedField = el('input', {
    name: 'seed', value: seed, placeholder: 'blank for a new one', autocomplete: 'off', autocapitalize: 'none', spellcheck: false,
  });
  seedField.addEventListener('input', () => onSeed(seedField.value));
  signOut.addEventListener('click', onSignOut);
  newContestant.addEventListener('click', onNew);

  // A form, so Enter in the seed field presses Sign here, and does nothing while that is off.
  const signing = el('form', { className: 'panel signing', noValidate: true },
    el('label', {}, el('span', { className: 'field-label' }, 'Seed'), seedField),
    signHere,
    note);
  signing.addEventListener('submit', (event) => {
    event.preventDefault();
    onStart();
  });

  const title = heading('CONTESTANTS ON FILE');
  const section = el('section', { className: 'roster', data: { screen: 'roster' } },
    el('header', {},
      title,
      el('p', { className: 'account' },
        el('span', { data: { ui: 'signed-in-as' } }, `signed in as ${username}`), signOut)),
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
