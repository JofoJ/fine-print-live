// Which events are worth a notice, and what each says.

import { ITEMS, SKILLS } from '../game/content/index.js';
import { readAddendum } from '../game/content/live/addenda.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { provisoById } from '../game/provisos.js';
import { perksOf } from '../game/subscriberPerks.js';
import { crestIcon, itemIcon, nameOf, parcelIcon, skillIcon } from './panels/kit.js';
import { gearLines } from './panels/words.js';

/** Where a piece of gear is chosen with its facts in view, so that a notice would only repeat them. */
const SEEN_ALREADY = Object.freeze(['choice', 'shop']);

const betterThan = (worn) => `Better for you than the ${nameOf(worn)}. Press Tab to change.`;

const upTo = (list, most) => (list.length > most ? [...list.slice(0, most), `${list.length - most} more`] : list);

/** Listen for the local contestant's news. `isMe(event)` tells whose it is. */
export function listenForNews({ game, notices, isMe, slotKeys = () => ['1', '2', '3', '4'], keyNames = () => ({ encore: 'R' }) }) {
  const on = (type, make) => game.events.on(type, (event) => {
    if (!isMe(event)) return;
    const notice = make(event);
    if (notice) notices.push(notice);
  });

  on('levelUp', ({ level }) => {
    const { unspent, provisos } = game.local().sheet;
    return {
      kind: 'level', title: `Level ${level}`, join: () => ({}),
      text: game.season ? (provisos.owed > 0 ? `A skill is to be changed. Press ${keyNames().interact ?? 'E'} to pick how.` : 'Three points went where your class needs them.') : unspent > 0 ? `${unspent} points to spend at a cot.` : 'The paperwork now says so.',
    };
  });
  /** What to do about a skill just learned: one that took an empty slot is ready. */
  const whereIs = (skillId) => {
    const slot = game.local().sheet.loadout.indexOf(skillId);
    return slot >= 0 ? `It is on key ${slotKeys()[slot]}.` : 'Press Tab to put it on a key.';
  };
  on('skillLearned', ({ skillId }) => ({
    kind: 'skill', title: `Learned: ${SKILLS[skillId].name}`, icon: () => skillIcon(skillId), text: whereIs(skillId),
  }));
  on('skillLevelUp', ({ skillId, level }) => ({
    kind: 'practice', title: `${SKILLS[skillId].name} is level ${level}`, icon: () => skillIcon(skillId), text: 'Practice counts here. So does everything else.',
  }));
  on('gearGained', ({ gearId, worn, from, over = null }) => (SEEN_ALREADY.includes(from) && !over ? null : {
    kind: 'gear', title: nameOf(gearId), icon: () => itemIcon(gearId), seconds: over ? 5 : 3.4,
    text: `${gearLines(gearId).join(' \u00b7 ')}. ${worn ? 'You have it on.' : over ? betterThan(over) : 'Press Tab to try it on.'}`,
  }));
  // A piece that was in the pack all along, and is worth a look now.
  on('gearAdvice', ({ gearId, over }) => ({
    kind: 'advice', title: nameOf(gearId), icon: () => itemIcon(gearId), seconds: 6,
    text: `${gearLines(gearId).join(' \u00b7 ')}. ${betterThan(over)}`,
  }));
  // The ceremony has shown the class's first two skills already.
  on('classSigned', () => { notices.drop('skill'); });
  on('milestoneReached', ({ at }) => ({
    kind: 'milestone', title: `${at.toLocaleString('en-US')} subscribers`, text: game.season ? 'Pick a perk in the Break Room.' : 'Pick a perk at a cot.',
  }));
  on('parcelGranted', ({ tier }) => ({
    kind: 'parcel', title: 'A Parcel for you', icon: () => parcelIcon(tier), text: game.season ? 'Open it in the Break Room.' : 'Open it at a mail slot.',
    join: ({ title }) => ({ title: title === 'A Parcel for you' ? 'Two Parcels for you' : 'A pile of Parcels' }),
  }));
  on('sponsorOffer', () => ({ kind: 'offer', title: 'Sponsors want you', text: 'Three contracts wait at a mail slot.', join: () => ({}) }));
  on('sponsorSigned', () => null);
  on('sponsorDelivery', () => null); // Its Parcel has a notice of its own.
  // What the contract on the door said the room would pay.
  on('rewardPaid', ({ kind, amount }) => ({
    kind: 'reward', title: kind === 'gold' ? `${amount} gold` : amount > 0 ? `First Aid: ${amount} Health` : 'First Aid, unused',
    text: kind === 'gold' ? 'As signed for.' : amount > 0 ? 'As signed for. Hold still.' : 'You were not hurt. The Show keeps the bandage.', seconds: 2.4,
  }));
  on('rested', ({ amount }) => (amount === undefined ? null : {
    kind: 'reward', title: amount > 0 ? `Rested: ${amount} Health` : 'Rested', text: 'MP and Stamina are full. One each, says the sign.', seconds: 2.4,
  }));
  // With perks at the cot, whoever comes back to it comes for those.
  on('restRefused', () => (perksOf(game.local().sheet).picked + perksOf(game.local().sheet).waiting > 0 ? null : { kind: 'reward', title: 'One rest each', text: 'You have had yours. It has been recorded.', join: () => ({}), seconds: 2.4 }));
  on('addendumSigned', ({ addendum, replaced }) => {
    const { name, sponsor, kind, rarity } = readAddendum(addendum);
    const raised = replaced?.id === addendum.id;
    const over = raised ? `Now ${rarity}.` : `${kind}.${replaced ? ` ${readAddendum(replaced).name} is void.` : ''}`;
    return { kind: 'reward', title: name, text: `${over} The doors are open.`, icon: () => crestIcon(SPONSORS[sponsor]), seconds: 2.4 };
  });
  on('provisoTaken', ({ provisoId, skillId }) => {
    const { name, does } = provisoById(provisoId);
    return { kind: 'reward', title: `${SKILLS[skillId].name}: ${name}`, icon: () => skillIcon(skillId), text: does, seconds: 2.4 };
  });
  // Said once a run: after that the light on the bar will do.
  let toldOfEncore = false;
  game.events.on('runStarted', () => { toldOfEncore = false; });
  on('encoreReady', () => {
    if (toldOfEncore) return null;
    toldOfEncore = true;
    const { addenda } = game.local().sheet;
    return {
      kind: 'reward', title: 'Encore ready', seconds: 4,
      text: `Press ${keyNames().encore} in a fight${addenda?.encore ? ` for ${readAddendum(addenda.encore).name}` : ': it hurts, stops and throws back everyone near'}.`,
    };
  });
  game.events.on('roomPaid', ({ xp = 0, gold = 0, items = [] }) => {
    const names = items.map((id) => ITEMS[id]?.name ?? nameOf(id));
    const paid = [xp > 0 && `${xp} XP`, gold > 0 && `${gold} gold`, ...upTo(names, 2)].filter(Boolean);
    if (paid.length > 0) notices.push({ kind: 'paid', title: 'Room paid', text: paid.join(' \u00b7 '), seconds: 2.2 });
  });
}

