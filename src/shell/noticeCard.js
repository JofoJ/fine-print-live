// The Notice of Possession, on the screen for as long as one is served: the two greens that it names, the hands
// at each, what they come to without the contestants, and the clock. How each went stays up for a moment after.

import { handsNeeded } from '../game/holding.js';
import { isNamed } from '../render/holdingState.js';
import { el } from './dom.js';

const HANDS = 3; // the most there can be at a green
const HURRY = 15; // seconds
const STAYS = 5; // seconds that the outcome is up

const idOf = (named) => named?.roomId ?? named;
const SAID = Object.freeze({ contestants: 'Held. By you.', neighbours: 'Held. Without you.', lost: 'Received, with thanks.' });
const COUNT = Object.freeze(['No', 'One', 'Two', 'Three']);
const without = (short) => (short <= 0 ? 'Holds by itself.' : `${COUNT[short]} hand${short === 1 ? '' : 's'} short.`);

/**
 * What the card says, or null: `{ clock, share, hurry, rows: [{ roomId, name, hands, says, look }], foot }`.
 * `answered` is the green somebody has gone to, and `ends` how each of them went so far, by room.
 */
export function noticeCard({ holding, dungeon, seconds = 75, answered = null, ends = new Map() }) {
  const notice = holding?.notice;
  if (!notice) return null;
  const needed = handsNeeded(holding);
  const rows = notice.greens.map((named) => {
    const roomId = idOf(named);
    const green = holding.greens.find((each) => each.roomId === roomId);
    const hands = Math.max(0, Math.min(HANDS, green?.hands ?? 0));
    const end = ends.get(roomId);
    const look = end ? (end === 'lost' ? 'lost' : 'held') : answered === roomId ? 'answered' : hands >= needed ? 'holds' : 'short';
    return {
      roomId, name: dungeon.rooms[roomId]?.name ?? '', hands,
      says: end ? SAID[end] : answered === roomId ? 'You are answering here.' : without(needed - hands), look,
    };
  });
  const left = Math.max(0, notice.left ?? 0);
  return {
    clock: `${Math.ceil(left)} s`, share: Math.min(1, left / seconds), hurry: answered === null && left <= HURRY, rows,
    foot: answered === null ? `Attend one. The other needs ${COUNT[needed].toLowerCase()} hands.` : 'The other is answering for itself.',
  };
}

export function createNoticeCard(parent, { game, dungeonOf }) {
  const clock = el('b', { className: 'clock' });
  const bar = el('i');
  const rows = el('ul');
  const foot = el('p');
  const root = el('aside', { id: 'possession', hidden: true, 'aria-label': 'Notice of Possession', data: { ui: 'possession' } },
    el('div', { className: 'head' }, el('strong', {}, 'Notice of Possession'), clock), el('div', { className: 'bar' }, bar), rows, foot);
  parent.append(root);
  let seconds = 75;
  let answered = null;
  let last = null; // the holding as it was with the notice out
  let gone = null; // when that was over
  const ends = new Map();
  let shown = '';

  const { events } = game;
  events.on('noticeServed', (event) => { seconds = event.seconds ?? 75; answered = null; ends.clear(); });
  events.on('noticeAnswered', ({ roomId }) => { answered = roomId; });
  // It may come with the notice, or a moment after that is down.
  const ended = (roomId, how) => { if (isNamed(last ?? game.holding, roomId)) ends.set(roomId, how); };
  events.on('greenHeld', ({ roomId, by }) => ended(roomId, by === 'neighbours' ? 'neighbours' : 'contestants'));
  events.on('greenLost', ({ roomId }) => ended(roomId, 'lost'));

  return {
    sync(isPlaying) {
      const { holding, time } = game;
      if (holding?.notice) [last, gone] = [{ ...holding, notice: { ...holding.notice } }, null];
      else if (!holding || !last) last = null;
      else {
        gone ??= time;
        if (time < gone || time - gone > STAYS || ends.size === 0) [last, answered] = [null, null];
      }
      const dungeon = dungeonOf();
      const card = isPlaying && last && dungeon ? noticeCard({ holding: last, dungeon, seconds, answered, ends }) : null;
      root.hidden = !card;
      if (!card) return;
      const over = !holding.notice;
      const says = JSON.stringify([card.rows, card.foot, over]);
      if (says !== shown) {
        shown = says;
        rows.replaceChildren(...card.rows.map((row) => el('li', { className: row.look },
          el('span', { className: 'green' }, row.name), el('span', { className: 'hands', role: 'img', 'aria-label': `${row.hands} of ${HANDS} hands` }, ...Array.from({ length: HANDS }, (_, i) => el('i', { className: i < row.hands ? 'up' : '' }))),
          el('span', { className: 'says' }, row.says))));
        foot.textContent = over ? 'The matter is closed.' : card.foot;
      }
      root.classList.toggle('hurry', card.hurry && !over);
      const text = over ? '' : card.clock;
      if (clock.textContent !== text) clock.textContent = text;
      bar.style.width = `${over ? 0 : Math.round(card.share * 100)}%`;
    },
    text: () => (root.hidden ? null : root.textContent),
  };
}
