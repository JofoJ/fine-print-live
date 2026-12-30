// Imported before everything else, since a rule file may work a number out as it loads.
// A page for one keeps the browser's own `Math`.

import { installExactMath } from './exactMath.js';

const params = new URLSearchParams(window.location.search);

/** Whether this page is for playing with a friend: to start a game, or to join the one with this code. */
export const forTwo = params.get('play') === 'friend' || params.has('join');
if (forTwo) installExactMath();
