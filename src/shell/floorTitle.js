// The name of a floor, for a moment, as a contestant arrives on it.

import { FLOORS } from '../world/floors/index.js';
import { el } from './dom.js';

const SECONDS = 3.4;
const ROOM_SECONDS = 1.6;
const ARRIVAL_SECONDS = 2.6;
const FEET = Object.freeze({
  1: 'Attendance is mandatory. Survival is a stretch goal.',
  2: 'All inclusive. That includes you.',
  3: 'Every game is winnable. Ask to see the odds.',
});

export function createFloorTitle(parent) {
  const root = el('div', { id: 'floor-title', hidden: true, data: { ui: 'floor-title' } });
  parent.append(root);
  let until = 0;
  let from = 0;
  function put(seconds, small, strong, foot, stay) {
    from = seconds;
    until = seconds + stay;
    root.replaceChildren(el('small', {}, small), el('strong', {}, strong), el('em', {}, foot));
    root.hidden = false;
  }
  return {
    get up() { return !root.hidden; },
    show(number, seconds) {
      const floor = FLOORS[number];
      if (floor) put(seconds, `Floor ${number}`, floor.name, FEET[number] ?? '', SECONDS);
    },
    /** A room of a season: `place` of `places` on its floor, and what it pays. Shorter, as the room is live already. The first of a floor names the floor. */
    showRoom({ place, places, floor }, name, pays, seconds) {
      if (place === 1) put(seconds, `Floor ${floor}: ${FLOORS[floor].name}`, name, pays, ARRIVAL_SECONDS);
      else put(seconds, `Floor ${floor}, room ${place} of ${places}`, name, pays, ROOM_SECONDS);
    },
    sync(seconds, playing) {
      if (root.hidden) return;
      if (!playing || seconds >= until || seconds < from) root.hidden = true;
      root.classList.toggle('leaving', until - seconds < 0.4);
    },
  };
}
