// Worlds Under Contract: the saved worlds of whoever is signed in, and the ways into one.

import { FLOORS } from '../world/floors/index.js';
import { copyLink } from './copyLink.js';
import { accountHeader, button, el, pressOn } from './dom.js';

const CODE_LENGTH = 6;

/** The page may be older than the server, and then has no name for a floor. */
export const floorName = (floor) => FLOORS[floor]?.name ?? `Floor ${floor}`;

/** "Ana", "Ana and Dov" or "Ana, Dov and Cy". */
export function allOf(names) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** What has been done in a world. A floor the server could not read is null, and one with no name is the title already. */
function progress({ floor, finished, cleared }) {
  if (finished) return 'Finished';
  const rooms = `${cleared} ${cleared === 1 ? 'room' : 'rooms'} cleared`;
  return FLOORS[floor] ? `Floor ${floor} · ${rooms}` : rooms;
}

/**
 * `worlds` is the server's list, the last played first. `focusOn` is the code of the one to show, or null, and `typed`
 * is what the code field starts with. `message` is good news and `problem` is bad; there is one at most.
 * `linkTo(code)` is the address that asks somebody into a world. `onSameSeed(seed)` and `onNew()` start a new one.
 * `onFriend(code)` goes to a world's table, or is null where there can be none.
 * `onSeason` goes Backstage. All the rest but it, `onSignOut` and `onSettings` give a promise of the message to show, or null once another screen is up.
 */
export function worldsScreen({
  username, worlds, focusOn = null, typed = '', message = '', problem = '',
  linkTo, onFriend = null, onEnter, onLeave, onSameSeed, onNew, onJoin, onSignOut, onSettings, onSeason = null,
}) {
  const note = el('p', { className: 'message', role: problem ? 'alert' : 'status', data: { ui: 'message' } }, problem || message);

  const press = (work) => pressOn(section, note, work);

  /**
   * What the last press opened on a row, and the parts of it that may still be pressed: { parts, shut }.
   * `asked` is the button that asked a question, which goes when the keyboard goes somewhere else.
   */
  let open = null;
  function shut() {
    open?.shut();
    open = null;
  }

  function worldRow(world) {
    const { code, seed, floor, finished, me, others, inUseBy } = world;
    const title = floor === null ? null : floorName(floor);
    const which = title === null ? `code ${code}` : `${title}, code ${code}`;
    /** The rows have the same buttons, so each says aloud which world it is for. */
    const label = (each, text) => {
      each.textContent = text;
      each.setAttribute('aria-label', `${text}: ${which}`);
      return each;
    };

    const goIn = !finished && label(button('go-in', '', { className: 'primary' }), 'Go in');
    if (goIn) goIn.addEventListener('click', () => press(() => onEnter(code)));
    const together = !finished && onFriend && label(button('with-friend', ''), 'With a friend');
    if (together) together.addEventListener('click', () => onFriend(code));
    const sameSeed = finished && seed !== null && label(button('same-seed', ''), 'Same seed, new world');
    if (sameSeed) sameSeed.addEventListener('click', () => press(() => onSameSeed(seed)));

    const copy = label(button('copy-world', ''), 'Copy link');
    const address = el('input', { name: 'link', value: linkTo(code), readOnly: true, 'aria-label': `Link: ${which}` });
    address.addEventListener('focus', () => address.select());
    copy.addEventListener('click', async () => {
      const said = await copyLink(address.value);
      shut();
      label(copy, said);
      open = { parts: [copy, address], shut() { label(copy, 'Copy link'); address.remove(); } };
      if (said === 'Copied') return;
      row.append(address);
      address.select();
    });

    // Neither a double click nor a held key must answer the question. It opens under the button and leaves the focus
    // alone, and its own button takes no second click, as the list may scroll under the pointer.
    const leave = label(button('leave-world', '', { className: 'quiet', 'aria-expanded': 'false' }), 'Leave this world');
    const sure = label(button('leave-world-sure', ''), 'Delete it and leave');
    sure.addEventListener('click', ({ detail }) => { if (detail <= 1) press(() => onLeave(code)); });
    const question = el('div', { className: 'world-question' },
      el('p', { role: 'alert' }, 'Your progress in this world will be deleted. Press anything else to stay under contract.'), sure);
    leave.addEventListener('click', () => {
      if (open) {
        shut();
        return;
      }
      row.append(question);
      leave.setAttribute('aria-expanded', 'true');
      question.scrollIntoView({ block: 'nearest' });
      open = { asked: leave, parts: [leave, question], shut() { question.remove(); leave.setAttribute('aria-expanded', 'false'); } };
    });

    const row = el('li', { tabIndex: -1, data: { ui: 'world', code } },
      title !== null ? el('strong', {}, title) : null,
      el('div', { className: 'world-done' },
        el('p', {}, progress(world)),
        el('p', {}, `${me.name}, level ${me.level} · ${others.length > 0 ? `with ${allOf(others)}` : 'alone'}`),
        inUseBy !== null ? el('p', { className: 'in-use' }, `${inUseBy} is in there now.`) : null),
      el('div', { className: 'world-ids' },
        el('p', {}, 'code ', el('span', {}, code)),
        seed !== null ? el('p', {}, 'seed ', el('span', {}, seed)) : null),
      el('div', { className: 'world-actions' }, goIn || null, together || null, sameSeed || null, finished ? null : copy, leave));
    return row;
  }

  const rows = worlds.map(worldRow);
  const newWorld = button('new-world', 'New world', { className: worlds.length > 0 ? '' : 'primary' });
  newWorld.addEventListener('click', () => press(onNew));
  const field = el('input', {
    name: 'world-code', value: typed, placeholder: 'e.g. K7PXMR', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false,
    data: { ui: 'world-code' },
  });

  // A form, so Enter in the field presses Join.
  const bar = el('form', { className: 'panel signing', noValidate: true },
    newWorld,
    el('label', {}, el('span', { className: 'field-label' }, 'A friend’s code'), field),
    button('join-world', 'Join', { type: 'submit' }),
    note);
  bar.addEventListener('submit', (event) => {
    event.preventDefault();
    press(async () => (field.value.replace(/[\s-]/g, '').length === CODE_LENGTH
      ? onJoin(field.value) : `A code is ${CODE_LENGTH} letters and numbers.`));
  });

  const { header, title } = accountHeader('WORLDS UNDER CONTRACT', username, { onSignOut, onSettings, onSeason });
  const section = el('section', { className: 'worlds', data: { screen: 'worlds' } },
    header,
    el('div', { className: 'panel' }, rows.length > 0
      ? el('ul', {}, ...rows)
      : el('p', { className: 'empty' }, 'No worlds are under contract. The Show finds this hard to believe.')),
    bar,
    el('p', { className: 'fine-print' },
      'A world stays under contract until the last of its signatories has left. Whoever holds its code may sign.'));
  const isOutside = (target) => !open.parts.some((part) => part.contains(target));
  section.addEventListener('click', ({ target }) => {
    if (open && isOutside(target)) shut();
  }, true);
  // Not for the mouse, whose click shuts it above: the rows would move from under the pointer before it was let go.
  section.addEventListener('focusin', ({ target }) => {
    if (open?.asked && target.matches(':focus-visible') && isOutside(target)) shut();
  });
  section.addEventListener('keydown', ({ code }) => {
    if (code !== 'Escape' || !open?.asked) return;
    const { asked } = open;
    shut();
    asked.focus();
  });

  const shown = rows.find(({ dataset }) => dataset.code === focusOn);
  shown?.classList.add('shown');
  return { section, focus: shown ?? (typed ? field : title) };
}
