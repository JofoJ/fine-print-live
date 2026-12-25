// The card at a door: what is behind the Curtain, before anybody signs for it. In a season it is
// the contract on the door.

import { SPONSORS } from '../game/content/live/sponsors.js';
import { rewardName } from '../game/objective.js';
import { CLAUSES } from '../game/content/live/clauses.js';
import { foesInside } from '../game/roomCard.js';
import { firstAidOf } from '../game/season.js';
import { el } from './dom.js';

const chips = (label, types, className) => (types.length === 0 ? [] : [
  el('span', { className: `chips ${className}` }, `${label} `,
    ...types.map((type) => el('b', { data: { type } }, type))),
]);

function foeRow({ name, count, boss, weak, resist }) {
  return el('li', { className: boss ? 'foe boss' : 'foe' },
    el('span', { className: 'count' }, boss ? '★' : `${count}×`),
    el('div', {},
      el('strong', {}, name),
      el('div', { className: 'facts' },
        ...chips('Weak to', weak, 'weak'), ...chips('Resists', resist, 'resist'),
        ...(weak.length + resist.length === 0 ? [el('span', { className: 'chips' }, 'Nothing on file')] : []))));
}

/** What a contract pays, and for what: `room` is the name of the next one. Fine print raises it. */
function terms({ reward, clause, room }) {
  const pays = {
    gold: clause ? 'Half as much gold again' : 'Paid in gold',
    first_aid: `${Math.round(firstAidOf({ clause }) * 100)}% of your Health back`,
    addendum: clause ? 'Your pick of three Addenda, each a rarity up' : 'Your pick of three Addenda',
    upgrade: clause ? 'One of your Addenda made two rarities rarer' : 'One of your Addenda made rarer',
  }[reward.kind];
  return [
    el('h2', {}, SPONSORS[reward.sponsor]?.name ?? rewardName(reward)),
    el('p', { className: 'small' }, `${pays}, once you have cleared ${room}`),
    // Fighting the way it likes makes its next Addenda rarer.
    ...(reward.kind === 'addendum' ? [el('p', { className: 'small likes' }, `Likes: ${SPONSORS[reward.sponsor].likes}`)] : []),
  ];
}

/** The small letters: Clause's sentence, what it does, and who comes late. */
function finePrint({ clause, later }) {
  if (!clause) return [el('p', { className: 'fine-print' }, 'Fine print: none. Clause has asked twice.')];
  const { fine, text } = CLAUSES[clause];
  return [el('div', { className: 'fine-print signed' },
    el('p', {}, `Fine print: “${fine}”`),
    el('p', { className: 'does' }, `${text}.`),
    ...(later.length === 0 ? [] : [el('p', {}, `Arriving late: ${foesInside(later).map(({ name, count }) => `${count}× ${name}`).join(', ')}`)]))];
}

export function createRoomCardView(parent) {
  const root = el('aside', { id: 'room-card', hidden: true, 'aria-label': 'What is in the next room', data: { ui: 'room-card' } });
  parent.append(root);
  let shown = 'null';
  return {
    /**
     * `card` is roomCard's, or null. `title` is the room's name, if it has one. A season's card is
     * { foes, contract: { reward, clause, later, room, key } }, with the key that signs it.
     */
    sync(card, title = null) {
      const key = JSON.stringify([card, title]);
      if (key === shown) return;
      shown = key;
      root.hidden = !card;
      if (!card) return;
      root.classList.toggle('terms', Boolean(card.contract));
      if (card.contract) {
        root.replaceChildren(
          ...terms(card.contract),
          ...finePrint(card.contract),
          el('ul', {}, ...card.foes.map(foeRow)),
          el('p', { className: 'tip' }, el('kbd', {}, card.contract.key), ' Sign'),
        );
        return;
      }
      root.replaceChildren(
        el('h2', {}, title ?? 'Next room'),
        el('p', { className: 'small' }, 'Disclosed under protest'),
        el('ul', {}, ...card.foes.map(foeRow)),
        ...(card.hazards.length === 0 ? [] : [el('ul', { className: 'hazards' },
          ...card.hazards.map(({ name, type, count }) => el('li', {}, `${count}× ${name} `, el('b', { data: { type } }, type))))]),
        ...(card.placed.length === 0 ? [] : [el('p', { className: 'placed' },
          `Yours, inside: ${card.placed.map(({ name, count }) => (count > 1 ? `${name} ×${count}` : name)).join(', ')}`)]),
        ...(card.noEscape ? [el('p', { className: 'no-escape' }, 'No early exit from this room.')] : []),
        el('p', { className: 'tip' }, el('kbd', {}, 'Tab'), ' Prepare'),
      );
    },
    /** What it says, a string for each piece of text; nothing while it is away. */
    text: () => (root.hidden ? [] : [...root.querySelectorAll('h2, strong, .chips, .hazards li, .placed, .no-escape, .fine-print')]
      .map((node) => node.textContent)),
  };
}
