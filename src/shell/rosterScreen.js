// Contestants on File: pick who goes, and start the floor.

import { LOOK_PARTS } from '../game/looks.js';
import { RACES } from '../game/races.js';
import { MAX_CONTESTANTS } from '../game/validation.js';
import { button, el, heading, pressOnly } from './dom.js';

const TOP_COLORS = LOOK_PARTS.find(({ key }) => key === 'color').colors;

/** `portrait(contestant)` gives the address of its picture, or null where none can be drawn. */
export function rosterScreen({
  username, contestants, picked, seed, message, portrait, onPick, onSeed, onNew, onSignOut, onStart,
}) {
  const note = el('p', { className: 'message', role: 'status', data: { ui: 'message' } }, message);
  const signHere = button('sign-here', 'Sign here', { className: 'primary', disabled: picked === null });

  const picks = [];
  const rows = contestants.map((contestant) => {
    const { id, name, race, look } = contestant;
    const pick = button('pick', 'Pick', { 'aria-pressed': String(contestant === picked), 'aria-label': `Pick ${name}` });
    pick.addEventListener('click', () => {
      pressOnly(picks, pick);
      signHere.disabled = false;
      note.textContent = '';
      onPick(contestant);
    });
    picks.push(pick);
    const picture = portrait(contestant);
    const row = el('li', { data: { ui: 'contestant', id } },
      // The name is beside it, so it has no words of its own.
      ...(picture ? [el('img', { src: picture, alt: '', data: { ui: 'portrait' } })] : []),
      el('span', { className: 'contestant-name' }, `${name} · ${RACES[race].name}`), pick);
    row.style.setProperty('--top-color', TOP_COLORS[look.color]);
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
  signHere.addEventListener('click', onStart);

  const title = heading('CONTESTANTS ON FILE');
  const section = el('section', { className: 'roster', data: { screen: 'roster' } },
    el('header', {},
      title,
      el('p', { className: 'account' },
        el('span', { data: { ui: 'signed-in-as' } }, `signed in as ${username}`), signOut)),
    el('div', { className: 'panel' },
      rows.length > 0
        ? el('ul', { className: 'contestants' }, ...rows)
        : el('p', { className: 'empty' }, 'Nobody is on file. The Show considers this temporary.'),
      el('div', { className: 'roster-foot' },
        newContestant,
        el('span', { data: { ui: 'used' } }, `${contestants.length} of ${MAX_CONTESTANTS} used`))),
    el('div', { className: 'panel signing' },
      el('label', {}, el('span', { className: 'field-label' }, 'Seed'), seedField),
      signHere),
    note,
    el('p', { className: 'fine-print' },
      'Signing here admits the picked contestant to the floor. Leaving the floor is covered by a separate agreement.'));

  return { section, focus: title };
}
