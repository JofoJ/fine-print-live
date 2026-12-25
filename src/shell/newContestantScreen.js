// New Contestant, in two steps: the race, which is the first choice of a run and has the
// screen to itself, and then a look and a name.

import { LOOK_PARTS, fullLook, randomLook } from '../game/looks.js';
import { RACES, RACE_IDS } from '../game/races.js';
import { checkContestantName, checkRace } from '../game/validation.js';
import { articleFor } from './clauseLines.js';
import { classTree } from './classTree.js';
import { button, el, heading, pressOnly, whileBusy } from './dom.js';
import { raceCard } from './raceCard.js';

const line = (className, ...words) => el('p', { className }, ...words);

/** Everything the choice is made on: what it is, what it is good at, and what that costs. */
function raceSheet(race, { onTree }) {
  const { name, text, statLine, perkName, perkText, drawback, skillName, cls, clause } = raceCard(race);
  return [
    el('h2', { className: 'race-name' }, name),
    line('card-text', text),
    line('card-stats', statLine),
    el('div', { className: 'card-perk' }, el('strong', {}, perkName), line('', perkText)),
    el('div', { className: 'card-drawback' }, el('strong', {}, 'The catch'), line('', drawback)),
    ...(skillName ? [line('card-skill', `Starts with ${skillName}.`)] : []),
    cls
      ? el('div', { className: 'card-class' },
        el('strong', {}, `Only ${articleFor(name)} ${name} may sign for ${cls.name}`),
        line('', cls.plays),
        button('own-tree', 'See its skill tree', { onclick: () => onTree(cls.id) }))
      : el('div', { className: 'card-class' }, el('strong', {}, 'No class of its own'),
        line('', 'Nobody has reserved one. You are offered one more of the others at the Career Fair.')),
    line('card-clause', `Clause: “${clause}”`),
  ];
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
  const title = heading('NEW CONTESTANT');

  // ---- What they are -----------------------------------------------------------
  const card = el('div', { className: 'race-card', 'aria-live': 'polite', data: { ui: 'race-card' } },
    el('p', { className: 'empty' }, 'No race chosen. It is the first thing you sign for, and it cannot be changed later. Choose with care; Clause will not.'));
  const next = button('next', 'Choose a race', { className: 'primary' });
  const raceNote = line('message');
  Object.assign(raceNote.dataset, { ui: 'race-message' });
  raceNote.setAttribute('role', 'alert');
  const raceButtons = RACE_IDS.map((id) => {
    const each = el('button', { type: 'button', 'aria-pressed': 'false', data: { race: id } });
    const picture = portrait({ race: id, look: fullLook({}) });
    each.append(...(picture ? [el('img', { src: picture, alt: '' })] : []),
      el('span', {}, el('strong', {}, RACES[id].name), el('small', {}, raceCard(id).gist)));
    each.addEventListener('click', () => pick(id, each));
    each.addEventListener('dblclick', () => { if (race === id) showStep('look'); });
    return each;
  });
  function pick(id, pressed) {
    race = id;
    pressOnly(raceButtons, pressed);
    card.replaceChildren(...raceSheet(id, { onTree: openTree }));
    next.textContent = `Go on as ${articleFor(RACES[id].name)} ${RACES[id].name}`;
    raceNote.textContent = '';
    parts.find(([key]) => key === 'skin')[1].row.hidden = Boolean(RACES[id].tones?.skin);
    showModel();
  }

  // ---- What they wear ------------------------------------------------------------
  const parts = LOOK_PARTS.map((part) => [part.key, partRow(part, (key, choice) => setLook({ ...look, [key]: choice }))]);
  function setLook(changed) {
    look = changed;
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
  const chosen = el('p', { className: 'chosen-race' });

  // ---- The two steps ---------------------------------------------------------------
  const stage = preview ? el('div', { className: 'stage' }, el('div', { className: 'beam' }), preview.canvas) : null;
  const leave = button('back', 'Back');
  leave.addEventListener('click', () => whileBusy(section, onBack));
  const again = button('change-race', 'Change race');
  again.addEventListener('click', () => showStep('race'));
  next.addEventListener('click', () => {
    raceNote.textContent = checkRace(race) ?? '';
    if (race) showStep('look');
  });

  const raceStep = el('div', { className: 'race-step' },
    el('div', { className: 'panel race', role: 'group', 'aria-labelledby': 'race-title' },
      el('h2', { id: 'race-title' }, 'First, what are you?'),
      el('div', { className: 'races' }, ...raceButtons)),
    el('div', { className: 'panel race-sheet' }, card),
    el('div', { className: 'panel signing' }, el('p', { className: 'step-words' }, 'Your race is for the whole run. A class comes later, on Floor 3.'), next, leave, raceNote));
  const lookStep = el('form', { className: 'look-step', noValidate: true },
    el('div', { className: 'panel look', role: 'group', 'aria-labelledby': 'look-title' },
      el('div', { className: 'look-head' }, el('h2', { id: 'look-title' }, 'Look'), chosen, surprise),
      ...parts.map(([, { row }]) => row)),
    el('div', { className: 'panel signing' },
      el('label', {}, el('span', { className: 'field-label' }, 'Name'), name),
      button('create', createLabel, { type: 'submit', className: 'primary' }),
      again,
      note));
  const section = el('section', { className: 'new-contestant', data: { screen: 'new-contestant' } }, el('header', {}, title), raceStep, lookStep);

  /** One model for both steps: it stands in whichever is up. */
  function showStep(step) {
    section.dataset.step = step;
    raceStep.hidden = step !== 'race';
    lookStep.hidden = step !== 'look';
    if (stage) (step === 'race' ? raceStep : lookStep).insertBefore(stage, (step === 'race' ? raceStep : lookStep).children[step === 'race' ? 1 : 0]);
    showModel();
    if (step === 'look') {
      chosen.textContent = RACES[race].name;
      name.focus({ preventScroll: true });
    } else if (race) next.focus({ preventScroll: true });
  }

  let tree = null;
  function openTree(id) {
    const shut = button('close-tree', 'Back to the races', { className: 'primary', onclick: closeTree });
    tree = el('div', { className: 'tree-over', onclick: (event) => { if (event.target === tree) closeTree(); } }, classTree(id, { foot: [shut] }));
    section.append(tree);
    shut.focus();
  }
  function closeTree() {
    tree?.remove();
    tree = null;
    card.querySelector('[data-ui="own-tree"]')?.focus();
  }
  section.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !tree) return;
    event.stopPropagation();
    closeTree();
  });

  lookStep.addEventListener('submit', async (event) => {
    event.preventDefault();
    note.textContent = '';
    const problem = checkRace(race) ?? (walkOn && name.value.trim() === '' ? null : checkContestantName(name.value));
    note.textContent = problem
      ?? await whileBusy(section, () => onCreate({ name: name.value.trim(), race, look }))
      ?? '';
  });

  showStep('race');
  return { section, focus: title };
}
