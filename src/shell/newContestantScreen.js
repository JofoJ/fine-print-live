// New Contestant: a race, a look and a name.

import { LOOK_PARTS, fullLook, randomLook } from '../game/looks.js';
import { RACES, RACE_IDS } from '../game/races.js';
import { checkContestantName, checkRace } from '../game/validation.js';
import { button, el, heading, pressOnly, whileBusy } from './dom.js';
import { raceCard } from './raceCard.js';

function cardLines(race) {
  const card = raceCard(race);
  const lines = [
    ['card-text', card.text],
    ['card-stats', card.statLine],
    ['card-perk', `Perk — ${card.perkName}: ${card.perkText}`],
    ['card-skill', card.skillName && `Starts with ${card.skillName}.`],
    ['card-clause', `Clause: “${card.clause}”`],
  ];
  return lines.filter(([, text]) => text).map(([className, text]) => el('p', { className }, text));
}

/** One part's row: { row, press(choice) }. */
function partRow({ key, label, kind, names, colors }, onChoose) {
  const labelId = `part-${key}`;
  const choices = names.map((name, choice) => {
    const data = { part: key, choice };
    const each = kind === 'color'
      ? el('button', { type: 'button', className: 'swatch', title: name, 'aria-label': name, data })
      : el('button', { type: 'button', data }, name);
    if (kind === 'color') each.style.setProperty('--swatch', colors[choice]);
    each.addEventListener('click', () => onChoose(key, choice));
    return each;
  });
  // A swatch's name shows only under a mouse, so the row says which one is on.
  const chosen = el('span', { className: 'part-chosen', 'aria-hidden': 'true' });
  return {
    row: el('div', { className: 'part', role: 'group', 'aria-labelledby': labelId },
      el('div', { className: 'part-label' }, el('span', { id: labelId }, label), chosen),
      el('div', { className: 'choices' }, ...choices)),
    press(choice) {
      pressOnly(choices, choices[choice]);
      if (kind === 'color') chosen.textContent = names[choice];
    },
  };
}

/**
 * `onCreate({ name, race, look })` gives a promise of the message to show, or null.
 * `onBack` gives a promise that settles once another screen is up.
 * `preview` draws the model, and is null where it cannot be drawn. `portrait` gives a face's address, or null.
 * `walkOn` is somebody with no account, who goes straight to the floor and need not give a name.
 */
export function newContestantScreen({ preview, portrait = () => null, walkOn = false, onCreate, onBack, createLabel = walkOn ? 'Walk on' : 'Create contestant' }) {
  let race = null;
  let look = fullLook({});
  const showModel = () => preview?.show({ look, race });

  const card = el('div', { className: 'race-card', 'aria-live': 'polite', data: { ui: 'race-card' } },
    el('p', { className: 'empty' }, 'No race chosen. Choose with care; Clause will not.'));
  const raceButtons = RACE_IDS.map((id) => {
    const each = el('button', { type: 'button', 'aria-pressed': 'false', data: { race: id } });
    const picture = portrait({ race: id, look: fullLook({}) });
    each.append(...(picture ? [el('img', { src: picture, alt: '' })] : []),
      el('span', {}, el('strong', {}, RACES[id].name), el('small', {}, raceCard(id).gist)));
    each.addEventListener('click', () => {
      race = id;
      pressOnly(raceButtons, each);
      card.replaceChildren(...cardLines(id));
      showModel();
    });
    return each;
  });

  const parts = LOOK_PARTS.map((part) => [part.key, partRow(part, (key, choice) => setLook({ ...look, [key]: choice }))]);
  function setLook(next) {
    look = next;
    for (const [key, { press }] of parts) press(look[key]);
    showModel();
  }
  setLook(look);
  const surprise = button('surprise', 'Surprise me', { className: 'quiet' });
  surprise.addEventListener('click', () => setLook(randomLook(Math.random)));

  const name = el('input', {
    name: 'name', maxLength: 16, autocomplete: 'off', spellcheck: false, placeholder: walkOn ? 'Blank, and you get a number' : '1–16 letters, digits or spaces',
  });
  const note = el('p', { className: 'message', role: 'alert', data: { ui: 'message' } });
  const back = button('back', 'Back');
  back.addEventListener('click', () => whileBusy(section, onBack));

  const title = heading('NEW CONTESTANT');
  const form = el('form', { noValidate: true },
    el('div', { className: 'panel race', role: 'group', 'aria-labelledby': 'race-title' },
      el('h2', { id: 'race-title' }, 'Race'),
      el('div', { className: 'races' }, ...raceButtons),
      card),
    ...(preview ? [el('div', { className: 'stage' }, el('div', { className: 'beam' }), preview.canvas)] : []),
    el('div', { className: 'panel look', role: 'group', 'aria-labelledby': 'look-title' },
      el('div', { className: 'look-head' }, el('h2', { id: 'look-title' }, 'Look'), surprise),
      ...parts.map(([, { row }]) => row)),
    el('div', { className: 'panel signing' },
      el('label', {}, el('span', { className: 'field-label' }, 'Name'), name),
      button('create', createLabel, { type: 'submit', className: 'primary' }),
      back,
      note));
  const section = el('section', { className: 'new-contestant', data: { screen: 'new-contestant' } },
    el('header', {}, title), form);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    note.textContent = '';
    const problem = checkRace(race) ?? (walkOn && name.value.trim() === '' ? null : checkContestantName(name.value));
    note.textContent = problem
      ?? await whileBusy(section, () => onCreate({ name: name.value.trim(), race, look }))
      ?? '';
  });

  return { section, focus: title };
}
