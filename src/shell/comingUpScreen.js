// Coming Up Next: the card the studio holds up while the floor is being made, so the press
// on Sign here is answered at once and the wait is not a black screen.

import { raceById } from '../game/races.js';
import { el, heading } from './dom.js';

/** `contestant` is { name, race }; a race the page does not know is left out. */
export function comingUpScreen({ contestant }) {
  const race = raceById(contestant.race)?.name;
  const title = heading(contestant.name);
  const section = el('section', { className: 'coming-up', data: { screen: 'coming-up' } },
    el('div', { className: 'chyron', role: 'status' },
      el('span', { className: 'chyron-tag' }, 'Up next'),
      el('div', { className: 'chyron-body' },
        title,
        el('p', {}, [race, 'Floor 1 · Orientation'].filter(Boolean).join(' · ')))),
    el('p', { className: 'tagline' }, 'Clause: “Please remain seated while the floor is prepared. Or don’t. It is your liability.”'));
  return { section, focus: title };
}
