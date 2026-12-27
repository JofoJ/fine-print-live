// Which events are worth a notice, and what each says.

import { ITEMS, SKILLS } from '../game/content/index.js';
import { readAddendum } from '../game/content/live/addenda.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { MACHINES } from '../game/content/live/holding.js';
import { FAVOURS, PEOPLE } from '../game/content/live/people/index.js';
import { nameFor } from '../input/keys.js';
import { perksOf } from '../game/subscriberPerks.js';
import { crestIcon, itemIcon, nameOf, parcelIcon, skillIcon } from './panels/kit.js';
import { gearLines } from './panels/words.js';
import { SEGMENTS, SEGMENT_TUNING, segmentWords } from '../game/content/live/segments.js';

/** Where a piece of gear is chosen with its facts in view, so that a notice would only repeat them. */
const SEEN_ALREADY = Object.freeze(['choice', 'shop']);

const betterThan = (worn) => `Better for you than the ${nameOf(worn)}. Press ${nameFor('prep')} to change.`;

const upTo = (list, most) => (list.length > most ? [...list.slice(0, most), `${list.length - most} more`] : list);

/** Listen for the local contestant's news. `isMe(event)` tells whose it is. */
export function listenForNews({ game, notices, isMe }) {
  const on = (type, make) => game.events.on(type, (event) => {
    if (!isMe(event)) return;
    const notice = make(event);
    if (notice) notices.push(notice);
  });

  on('levelUp', ({ level }) => {
    const { unspent } = game.local().sheet;
    return {
      kind: 'level', title: `Level ${level}`, join: () => ({}),
      text: game.season ? 'Three points went where your class needs them.' : unspent > 0 ? `${unspent} points to spend at a cot.` : 'The paperwork now says so.',
    };
  });
  /** What to do about a skill just learned: one that took an empty slot is ready. */
  const whereIs = (skillId) => {
    const { loadout, spare } = game.local().sheet;
    if (loadout.includes(skillId)) return `It is on key ${nameFor(`skill${loadout.indexOf(skillId) + 1}`)}.`;
    return spare.includes(skillId) ? `It is on your other bar: ${nameFor('swap')}, then ${nameFor(`skill${spare.indexOf(skillId) + 1}`)}.` : `${nameFor('prep')}, then ${nameFor('skill1')}, ${nameFor('skill2')}, ${nameFor('skill3')} or ${nameFor('skill4')}, puts it on a key.`;
  };
  on('skillLearned', ({ skillId }) => ({
    kind: 'skill', title: `Learned: ${SKILLS[skillId].name}`, icon: () => skillIcon(skillId), text: whereIs(skillId),
  }));
  on('skillLevelUp', ({ skillId, level }) => ({
    kind: 'practice', title: `${SKILLS[skillId].name} is level ${level}`, icon: () => skillIcon(skillId), text: 'Practice counts here. So does everything else.',
  }));
  on('gearGained', ({ gearId, worn, from, over = null }) => (SEEN_ALREADY.includes(from) && !over ? null : {
    kind: 'gear', title: nameOf(gearId), icon: () => itemIcon(gearId), seconds: over ? 5 : 3.4,
    text: `${gearLines(gearId).join(' \u00b7 ')}. ${worn ? 'You have it on.' : over ? betterThan(over) : `Press ${nameFor('prep')} to try it on.`}`,
  }));
  // A piece that was in the pack all along, and is worth a look now.
  on('gearAdvice', ({ gearId, over }) => ({
    kind: 'advice', title: nameOf(gearId), icon: () => itemIcon(gearId), seconds: 6,
    text: `${gearLines(gearId).join(' \u00b7 ')}. ${betterThan(over)}`,
  }));
  // The ceremony has shown the class's first two skills already.
  on('classSigned', () => { notices.drop('skill'); });
  on('milestoneReached', ({ at }) => ({
    kind: 'milestone', title: `${at.toLocaleString('en-US')} subscribers`, text: game.season ? 'Pick a perk in the next safe room.' : 'Pick a perk at a cot.',
  }));
  on('parcelGranted', ({ tier }) => ({
    kind: 'parcel', title: 'A Parcel for you', icon: () => parcelIcon(tier), text: game.season ? 'Open it in the next safe room.' : 'Open it at a mail slot.',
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
  // Said once a run: after that the light on the bar will do.
  let toldOfEncore = false;
  game.events.on('runStarted', () => { toldOfEncore = false; });
  on('encoreReady', () => {
    if (toldOfEncore) return null;
    toldOfEncore = true;
    const { addenda } = game.local().sheet;
    return {
      kind: 'reward', title: 'Encore ready', seconds: 4,
      text: `Press ${nameFor('encore')} in a fight${addenda?.encore ? ` for ${readAddendum(addenda.encore).name}` : ': it hurts, stops and throws back everyone near'}.`,
    };
  });
  const whoAsked = (favourId) => PEOPLE[FAVOURS[favourId].from];
  /** What was handed over, in a few words. Gear has a notice of its own. */
  const inHand = ({ gold = 0, items = {}, xp = 0 }) => [
    gold > 0 && `${gold} gold`, xp > 0 && `${xp} XP`, ...Object.entries(items).map(([id, n]) => (n > 1 ? `${n} \u00d7 ` : '') + ITEMS[id].name),
  ].filter(Boolean).join(' \u00b7 ');
  on('favourTaken', ({ favourId, met }) => (met ? null : {
    kind: 'favour', title: FAVOURS[favourId].name, text: `For ${whoAsked(favourId).name}. It is written under your objective.`, seconds: 3,
  }));
  on('favourReady', ({ favourId }) => ({
    kind: 'favour', title: `Done: ${FAVOURS[favourId].name}`, text: `${whoAsked(favourId).name} is waiting to hear.`, seconds: 3,
  }));
  on('favourPaid', ({ favourId, sent, pay }) => ({
    kind: 'paid', title: `${FAVOURS[favourId].name}: settled`, seconds: 3,
    text: [inHand(pay), sent && `sent on by ${whoAsked(favourId).name}`].filter(Boolean).join(', ') || 'Paid in kind.',
  }));
  on('personGave', ({ personId, gives }) => (inHand(gives) ? { kind: 'paid', title: `From ${PEOPLE[personId].name}`, text: inHand(gives), seconds: 2.6 } : null));
  // Off the belt in a fight, by somebody who means well.
  on('carriedOff', ({ itemId = null }) => (itemId === null ? null : {
    kind: 'offer', title: `${ITEMS[itemId].name}: carried off`, text: 'Beat the Porter who has it, and it is yours again.', seconds: 4,
  }));
  on('refreshed', () => ({ kind: 'paid', title: 'Refreshed', text: 'You will be Hyped and Shielded as your next fight begins.', seconds: 3 }));
  // Clause has a word about it. This is what it does.
  game.events.on('machineStarted', ({ machine }) => notices.push({ kind: 'paid', title: MACHINES[machine].name, text: MACHINES[machine].does, seconds: 5 }));
  // What a deal leaves hanging. Only the signer of Mutual Liability is in it; a debt on Unclaimed Property is everybody's.
  // A partner's yes, wherever this contestant is. By the sign its card says so already; and a yes taken back is no news.
  game.events.on('segmentAgreed', (event) => {
    const { body } = game.local();
    if (isMe(event) || Math.hypot(body.x - event.x, body.z - event.z) <= SEGMENT_TUNING.near) return;
    const { name } = game.contestants.find(({ id }) => id === event.id);
    notices.push({
      kind: 'agree', title: `${name ?? 'Your partner'} is in. Are you?`, seconds: 4.5, join: () => ({}),
      text: `${SEGMENTS[event.segment].name}, in ${event.room}. It takes your agreement at the sign.`,
    });
  });
  for (const type of ['segmentWithdrawn', 'segmentStarted']) game.events.on(type, () => notices.drop('agree'));
  game.events.on('segmentStarted', (event) => {
    const { deal, name } = SEGMENTS[event.segment];
    if (deal && (event.segment === 'property' || isMe(event))) notices.push({ kind: 'offer', title: name, text: `${segmentWords(event.segment, game.floorNumber).goal}.`, seconds: 4 });
  });
  game.events.on('segmentOver', ({ segment, gold, won, parcel }) => {
    const paid = [gold > 0 && `${gold} gold each`, parcel && 'a Parcel'].filter(Boolean).join(' \u00b7 ');
    notices.push({ kind: won ? 'paid' : 'offer', title: `${SEGMENTS[segment].name}: ${won ? 'won' : 'over'}`, text: paid || 'Nothing owed. Nothing paid.', seconds: 3 });
  });
  game.events.on('roomPaid', ({ xp = 0, gold = 0, items = [] }) => {
    const names = items.map((id) => ITEMS[id]?.name ?? nameOf(id));
    const paid = [xp > 0 && `${xp} XP`, gold > 0 && `${gold} gold`, ...upTo(names, 2)].filter(Boolean);
    if (paid.length > 0) notices.push({ kind: 'paid', title: 'Room paid', text: paid.join(' \u00b7 '), seconds: 2.2 });
  });
}

