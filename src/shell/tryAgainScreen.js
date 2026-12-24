// What a signed-in player sees when their contestants cannot be loaded or shown.

import { button, el, heading, whileBusy } from './dom.js';

/** `onRetry` gives a promise that settles once a screen is up, which may be this one again. */
export function tryAgainScreen({ message, onRetry, onSignOut }) {
  const tryAgain = button('try-again', 'Try again', { className: 'primary' });
  const signOut = button('sign-out', 'Sign out');
  const section = el('section', { className: 'try-again', data: { screen: 'try-again' } },
    heading('FILE UNAVAILABLE'),
    el('div', { className: 'panel' },
      el('p', { className: 'message', role: 'alert', data: { ui: 'message' } }, message),
      el('p', {}, 'You are still signed in, and nothing has left your file.'),
      el('div', { className: 'actions' }, tryAgain, signOut)),
    el('p', { className: 'fine-print' }, 'The Show regrets the delay and admits no part in it.'));
  tryAgain.addEventListener('click', () => whileBusy(section, onRetry));
  signOut.addEventListener('click', onSignOut);
  return { section, focus: tryAgain };
}
