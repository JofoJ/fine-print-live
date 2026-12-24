// Sign in: one form for both an old account and a new one.

import { boot } from './bootOptions.js';
import { button, el, heading, whileBusy } from './dom.js';

function field({ label, hint, ...input }) {
  const hintId = `${input.name}-hint`;
  const control = el('input', { required: true, spellcheck: false, 'aria-describedby': hintId, ...input });
  return {
    control,
    row: el('div', { className: 'field' },
      el('label', {}, el('span', { className: 'field-label' }, label), control),
      el('small', { id: hintId }, hint)),
  };
}

/** `onSubmit('login' | 'register', username, password)` gives a promise of the message to show, or null. */
export function signInScreen({ message, onSubmit }) {
  const username = field({
    label: 'Username', name: 'username', autocomplete: 'username', autocapitalize: 'none',
    hint: '3–20 letters, digits or underscores',
  });
  const password = field({
    label: 'Password', name: 'password', type: 'password', autocomplete: 'current-password',
    hint: '8–72 characters',
  });
  const note = el('p', { className: 'message', role: 'alert', data: { ui: 'message' } }, message);
  const createAccount = button('create-account', 'Create account');

  // The server's own messages say what is missing or wrong, so the browser's bubbles stay out of it.
  const form = el('form', { className: 'panel', noValidate: true },
    username.row,
    password.row,
    el('div', { className: 'actions' },
      button('sign-in', 'Sign in', { type: 'submit', className: 'primary' }),
      createAccount),
    note);

  const friend = button('play-friend', 'Play with a friend', { className: 'quiet', hidden: !boot.friends });
  const section = el('section', { className: 'sign-in', data: { screen: 'sign-in' } },
    el('header', {},
      heading('FINE PRINT: ', el('span', { className: 'on-air' }, 'LIVE')),
      el('p', { className: 'tagline' }, 'You clicked “I agree.” This is what you agreed to.')),
    form,
    friend,
    el('p', { className: 'fine-print' },
      'By signing in you accept all terms, including clause 9,412, which you have not read. '
      + 'The Show thanks you for not reading it.'));

  // Another address, so that nothing of a game for two is in the page for one.
  friend.addEventListener('click', () => window.location.assign(`${window.location.pathname}?play=friend`));
  async function submit(how) {
    note.textContent = '';
    note.textContent = await whileBusy(section, () => onSubmit(how, username.control.value, password.control.value)) ?? '';
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit('login');
  });
  createAccount.addEventListener('click', () => submit('register'));

  return { section, focus: username.control };
}
