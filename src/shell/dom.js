// Building blocks for the screens. Text goes in as text nodes, so a name can never be markup.

/** `props` are the element's own properties, except `data`, `role` and `aria-*`. A child that is null is left out. */
export function el(tag, { data = {}, ...props } = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node.dataset, data);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'role' || key.startsWith('aria-')) node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

export function button(ui, text, props = {}) {
  return el('button', { type: 'button', data: { ui }, ...props }, text);
}

/** A screen's heading, which can take the focus when the screen opens. */
export function heading(...children) {
  return el('h1', { tabIndex: -1 }, ...children);
}

/** What The Season is, wherever it is on offer. */
export const SEASON_SAYS = 'Three floors, one class, one life. Mind the bosses.';

/** The top of a screen for somebody signed in: { header, title }. `onSeason` is null where The Season is not to be had. */
export function accountHeader(text, username, { onSignOut, onSettings, onSeason = null }) {
  const title = heading(text);
  const signOut = button('sign-out', 'Sign out', { className: 'quiet' });
  signOut.addEventListener('click', onSignOut);
  const header = el('header', {},
    title,
    el('p', { className: 'account' },
      el('span', { data: { ui: 'signed-in-as' } }, `signed in as ${username}`),
      onSeason ? button('season', 'The Season', { className: 'quiet', onclick: onSeason, title: SEASON_SAYS }) : null,
      button('settings', 'Settings', { className: 'quiet', onclick: onSettings }), signOut));
  return { header, title };
}

/** Presses one of a row of choices and lets the others go. */
export function pressOnly(buttons, pressed) {
  for (const each of buttons) each.setAttribute('aria-pressed', String(each === pressed));
}

/** Does what a button of a screen is for, and puts the message it gives in the screen's note. */
export async function pressOn(screen, note, work) {
  note.setAttribute('role', 'alert');
  note.textContent = '';
  note.textContent = await whileBusy(screen, work) ?? '';
}

/** Turns every button on the screen off while `work` is out, so nothing is sent twice. */
export async function whileBusy(screen, work) {
  const focused = document.activeElement;
  const buttons = [...screen.querySelectorAll('button')].filter(({ disabled }) => !disabled);
  for (const each of buttons) each.disabled = true;
  try {
    return await work();
  } finally {
    for (const each of buttons) each.disabled = false;
    // A button loses the focus when it is turned off.
    if (screen.contains(focused)) focused.focus();
  }
}
