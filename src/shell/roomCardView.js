// The card at a door: what is behind the Curtain, before anybody signs for it. In a season it is
// the contract on the door.

import { SPONSORS } from '../game/content/live/sponsors.js';
import { rewardName } from '../game/objective.js';
import { CLAUSES } from '../game/content/live/clauses.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { ROYALTIES } from '../game/seasonFile.js';
import { CROWD_ACTS } from '../game/content/live/crowdActs.js';
import { GOALS } from '../game/content/live/goals.js';
import { foesInside } from '../game/roomCard.js';
import { CLASSES, PARCELS, SKILLS } from '../game/content/index.js';
import { firstAidOf, parcelOf } from '../game/season.js';
import { cssColor } from '../render/crests.js';
import { el } from './dom.js';
import { crestIcon, itemIcon, keyFor, nameOf, skillIcon } from './panels/kit.js';
import { skillDoes } from './panels/words.js';

const chips = (label, types, className) => (types.length === 0 ? [] : [
  el('span', { className: `chips ${className}` }, `${label} `,
    ...types.map((type) => el('b', { data: { type } }, type))),
]);

/** Which way the lever of a room is, in the words of the notice beside the first one. */
const LEVER = Object.freeze({ light: 'down', heavy: 'up' });

function foeRow({ recordId, name, count, boss, weak, resist, softer = null, rider = null }, i, foes) {
  // One with a Rider comes first, and others of its kind below. What the kind is weak to is said once.
  const said = foes.slice(0, i).some((other) => other.recordId === recordId);
  return el('li', { className: boss ? 'foe boss' : rider ? 'foe rider' : 'foe' },
    el('span', { className: 'count' }, boss ? '★' : `${count}×`),
    el('div', {},
      el('strong', {}, name),
      ...(rider ? [el('p', { className: 'terms' }, el('b', {}, rider.name), ` ${rider.does}`)] : []),
      ...(said ? [] : [el('div', { className: 'facts' },
        ...chips('Weak to', weak, 'weak'), ...chips('Resists', resist, 'resist'),
        ...(softer ? [el('span', { className: 'chips lever' }, 'Hurt more: switch ', el('b', {}, LEVER[softer]))] : []),
        ...(weak.length + resist.length === 0 ? [el('span', { className: 'chips' }, 'Nothing on file')] : []))])));
}

/** Whose door it is, and what they are about. */
function backer(sponsor) {
  const head = el('div', { className: 'backer' }, crestIcon(sponsor), el('h2', {}, sponsor.name), el('b', {}, sponsor.theme));
  head.style.setProperty('--accent', cssColor(sponsor.colors.accent));
  return head;
}

/** What a contract pays, and for what: `room` is the name of the next one. Fine print raises it. */
function terms({ reward, premium, venture, room, deals = null }) {
  const pays = {
    gold: premium ? 'Paid in gold, with extra on top' : 'Paid in gold',
    first_aid: `${Math.round(firstAidOf({ premium }) * 100)}% of your Health back`,
    addendum: `Your pick of three Addenda${premium ? `, each ${premium > 1 ? 'two rarities' : 'a rarity'} up` : ''}`,
    upgrade: premium ? 'One of your Addenda made as rare as they get' : 'One of your Addenda made rarer',
    coaching: `Your pick of three skills${premium ? `, ${premium > 1 ? 'two levels' : 'a level'} up` : ''}`,
    parcel: `${/^[AEIOU]/.test(PARCELS[parcelOf({ premium })].name) ? 'An' : 'A'} ${PARCELS[parcelOf({ premium })].name}, for the mail slot in the next safe room`,
  }[reward.kind];
  if (reward.kind === 'rest') {
    return [el('h2', {}, room), el('p', { className: 'small' }, 'Nobody inside. A cot for 30% of your Health, once, a shop that takes gold, and a mail slot for Parcels.')];
  }
  if (reward.kind === 'release') return [el('h2', {}, room), el('p', { className: 'small' }, 'The last room. Clear it and the run is yours.')];
  return [
    reward.sponsor ? backer(SPONSORS[reward.sponsor]) : el('h2', {}, rewardName(reward)),
    el('p', { className: 'small' }, `${pays}, once you have cleared ${room}`),
    ...(deals ? [el('p', { className: 'small deals' }, deals)] : []),
    ...(venture ? [el('p', { className: 'venture' }, 'One will be a Joint Venture')] : []),
    // Fighting the way it likes makes its next Addenda rarer.
    ...(reward.kind === 'addendum' ? [el('p', { className: 'small likes' }, `Likes: ${SPONSORS[reward.sponsor].likes}`)] : []),
  ];
}

/** What is said where no clause is on offer: on the ways to a safe room, the last boss, and any other boss. */
const PLAIN = Object.freeze({
  rest: 'breaks are recorded.',
  release: 'none. Clause has nothing to add to what is in there.',
  review: 'none. Attendance is mandatory, which was in the large print.',
});

/** What a door asks for besides a clear room: the price of signing, a rated group, or a goal. And what the crowd sends in. */
function asks({ goal, price, rated, rematch, crowd }) {
  return [
    ...(price ? [el('p', { className: price.short ? 'price short' : 'price' }, el('b', {}, `Costs ${price.text}`), price.short ? '. You do not have it.' : ', on signing.')] : []),
    ...(rematch ? [el('p', { className: 'goal rematch' }, el('b', {}, 'Rematch'), `. ${LIVE_MONSTERS[rematch].name} downed you. Beat one for ${ROYALTIES.rematch} Royalties.`)] : []),
    ...(rated ? [el('p', { className: 'goal' }, el('b', {}, 'Rated'), '. Worse company, better pay.')] : []),
    ...(goal ? [el('p', { className: 'goal' }, el('b', {}, GOALS[goal].name), `. ${GOALS[goal].text}.`)] : []),
    ...(crowd ? [el('p', { className: `goal ${CROWD_ACTS[crowd].side}` }, el('b', {}, `The Vote: ${CROWD_ACTS[crowd].name}`), `. ${CROWD_ACTS[crowd].text}.`)] : []),
  ];
}

/** The small letters: Clause's sentence, what it does, and who comes late. */
function finePrint({ reward, premium, price, rated, clause, later }) {
  const plain = PLAIN[reward.kind] ?? (premium && !clause && !price && !rated ? PLAIN.review : null);
  if (plain) return [el('p', { className: 'fine-print' }, `Fine print: ${plain}`)];
  if (!clause && (price || rated)) return [];
  if (!clause) return [el('p', { className: 'fine-print' }, 'Fine print: none. Clause has asked twice.')];
  const { fine, text } = CLAUSES[clause];
  return [el('div', { className: 'fine-print signed' },
    el('p', {}, `Fine print: “${fine}”`),
    el('p', { className: 'does' }, `${text}.`),
    ...(later.length === 0 ? [] : [el('p', {}, `Arriving late: ${foesInside(later).map(({ name, count }) => `${count}× ${name}`).join(', ')}`)]))];
}

/** The card at a class's mark Backstage: how it plays, what it goes on with, and what has come of it so far. */
function part({ cls, weapon, skills, career: { runs, finishes, furthest }, own }) {
  const { name, plays } = CLASSES[cls];
  const row = (action, icon, title, does = null) => el('li', {}, keyFor(action), icon, el('span', {}, el('strong', {}, title), does && el('small', {}, does)));
  const past = runs === 0 ? 'No runs as this one yet' : `${runs} ${runs === 1 ? 'run' : 'runs'}, ${finishes} finished, furthest room ${furthest}`;
  return [
    el('h2', {}, name), el('p', { className: 'plays' }, plays),
    el('ul', { className: 'part' }, row('attack', itemIcon(weapon), nameOf(weapon)), ...skills.map((id, i) => row(`skill${i + 1}`, skillIcon(id), SKILLS[id].name, skillDoes(id)))),
    el('p', { className: 'small career' }, `${past}.`),
    el('p', { className: 'tip' }, ...(own ? ['This is who you are tonight.'] : [keyFor('interact'), ' Be this one'])),
  ];
}

export function createRoomCardView(parent) {
  const root = el('aside', { id: 'room-card', hidden: true, 'aria-label': 'What is in the next room', data: { ui: 'room-card' } });
  parent.append(root);
  let shown = 'null';
  return {
    /**
     * `card` is roomCard's, or null. `title` is the room's name, if it has one. A season's card is
     * { part } for a class's mark, or { foes, contract: { reward, premium, venture, clause, later, goal, price, rated, rematch, crowd, room, deals } }.
     */
    sync(card, title = null) {
      const key = JSON.stringify([card, title]);
      if (key === shown) return;
      shown = key;
      root.hidden = !card;
      if (!card) return;
      root.classList.toggle('terms', Boolean(card.contract));
      root.classList.toggle('part-card', Boolean(card.part));
      if (card.part) {
        root.replaceChildren(...part(card.part));
        return;
      }
      if (card.contract) {
        root.replaceChildren(
          ...terms(card.contract),
          ...asks(card.contract),
          ...finePrint(card.contract),
          el('ul', {}, ...card.foes.map(foeRow)),
          el('p', { className: 'tip' }, keyFor('interact'), card.contract.reward.kind === 'rest' || card.contract.reward.kind === 'release' ? ' Go on' : ' Sign'),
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
        el('p', { className: 'tip' }, keyFor('prep'), ' Prepare'),
      );
    },
    /** What it says, a string for each piece of text; nothing while it is away. */
    text: () => (root.hidden ? [] : [...root.querySelectorAll('h2, strong, .terms, .chips, .hazards li, .placed, .no-escape, .price, .goal, .fine-print, .plays, .deals, .career, .tip')]
      .map((node) => node.textContent)),
  };
}
