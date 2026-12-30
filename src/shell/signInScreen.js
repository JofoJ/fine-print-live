// The first screen: play at once, as somebody new or as the last one who did, and beside it
// one form for both an old account and a new one.

import { RACES } from '../game/races.js';
import { SEASON_SAYS, button, el, heading, whileBusy } from './dom.js';
import { faceOf } from './faces.js';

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

/** What there is to press before anybody is asked for a password. */
function playPanel({ last, portrait, onAgain, onPlay, onSeason, onReel, onFriend, onSettings }) {
  const again = last && button('play-again', '', { className: 'primary play' });
  if (again) {
    // In a box of its own, which keeps its room where no face can be drawn.
    again.append(el('span', { className: 'face' }, faceOf(last, portrait)),
      el('span', {}, el('strong', {}, `Go on as ${last.name}`), el('small', {}, `${RACES[last.race].name}. The Show kept the file. It always does.`)));
    again.addEventListener('click', onAgain);
  }
  const play = button('play', '', { className: again ? 'play' : 'primary play' });
  play.append(el('span', {},
    el('strong', {}, again ? 'Go on as somebody new' : 'Play now, sign nothing'),
    el('small', {}, again ? 'A new race, a new face. No account.' : 'No account, no password. Pick a race and walk on.')));
  play.addEventListener('click', onPlay);
  const season = onSeason && button('season', '', { className: 'play', onclick: onSeason });
  season?.append(el('span', {}, el('strong', {}, 'The Season'), el('small', {}, SEASON_SAYS)));
  const more = [
    onReel && button('reel', 'The Highlight Reel', { onclick: onReel, title: 'Start at any boss with a finished build' }),
    onFriend && button('play-friend', 'Play with a friend', { onclick: onFriend }),
    button('settings', 'Settings', { onclick: onSettings }),
  ].filter(Boolean);
  return {
    first: again || play,
    node: el('div', { className: 'panel play-now' }, ...(again ? [again] : []), play, season,
      el('div', { className: 'more' }, ...more)),
  };
}

/**
 * `onSubmit('login' | 'register', username, password)` gives a promise of the message to show, or null.
 * `invited` is somebody with a link to a friend's world, which is no use without an account.
 * `last` is the walk-on this browser remembers, or null, and `portrait` draws a face, as `faceOf` asks.
 * `onSeason`, `onReel` and `onFriend` are null where there is no such thing.
 */
export function signInScreen({ message, invited = false, onSubmit, last = null, portrait = () => null, onAgain, onPlay, onSeason = null, onReel = null, onFriend = null, onSettings }) {
  const play = playPanel({ last, portrait, onAgain, onPlay, onSeason, onReel, onFriend, onSettings });
  const username = field({
    label: 'Username', name: 'username', autocomplete: 'username', autocapitalize: 'none',
    'aria-describedby': invited ? 'invited username-hint' : 'username-hint',
    hint: '3–20 letters, digits or underscores',
  });
  const password = field({
    label: 'Password', name: 'password', type: 'password', autocomplete: 'current-password',
    hint: '8–72 characters',
  });
  const note = el('p', { className: 'message', role: 'alert', data: { ui: 'message' } }, message);
  const createAccount = button('create-account', 'Create account');

  // The server's own messages say what is missing or wrong, so the browser's bubbles stay out of it.
  const form = el('form', { className: 'panel account-form', noValidate: true },
    el('div', { className: 'doc-head' },
      el('h2', {}, 'Have a file with us?'),
      el('span', { className: 'doc-number' }, 'Form 9412 · p. 1 of 9,412')),
    invited ? el('p', { id: 'invited' }, 'You are invited into a friend’s world. A world is kept on file, so joining one needs an account.') : null,
    username.row,
    password.row,
    el('div', { className: 'actions' },
      button('sign-in', 'Sign in', { type: 'submit' }),
      createAccount),
    note);

  const section = el('section', { className: 'sign-in', data: { screen: 'sign-in' } },
    el('header', {},
      heading('FINE PRINT: ', el('span', { className: 'on-air' }, 'LIVE')),
      el('p', { className: 'tagline' }, 'You clicked “I agree.” This is what you agreed to.')),
    el('div', { className: 'ways-in' }, play.node, form),
    el('p', { className: 'fine-print' },
      'By signing in you accept all terms, including clause 9,412, which you have not read. '
      + 'The Show thanks you for not reading it.'),
    el('p', { className: 'fine-print credit' }, 'Built on the work of orlie.'));

  async function submit(how) {
    note.textContent = '';
    note.textContent = await whileBusy(section, () => onSubmit(how, username.control.value, password.control.value)) ?? '';
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit('login');
  });
  createAccount.addEventListener('click', () => submit('register'));

  // After a refused sign-in the form is where they were, and it is what a friend's link is for.
  return { section, focus: message || invited ? username.control : play.first };
}
