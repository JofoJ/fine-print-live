// What is read at the desk of a cleared room in The Season: whose it is, what it is about, and for each thing
// on it what it does and what becomes of what is held already. Pure words, for the prompt and the panel.

import { SKILLS } from '../game/content/index.js';
import { RARITIES, addendumById, readAddendum } from '../game/content/live/addenda.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { skillDoes, skillPrice } from './panels/words.js';

/** A desk that is nobody's, by what is on it. */
const NOBODYS = Object.freeze({
  upgrade: Object.freeze({ name: 'Upgrade', theme: 'One of yours, rarer', line: 'The wording has improved in your favor. Clause would like to know how.' }),
  coaching: Object.freeze({ name: 'Coaching', theme: 'A skill for the rest of the run', line: 'Three lessons. You have been judged able to follow one.' }),
});

/** Whose desk this is: { sponsor, name, theme, line }, where `sponsor` is a record or null, and `line` is null for a sponsor's. */
export function deskOf(offers) {
  const { from, skillId } = offers[0];
  const sponsor = SPONSORS[from] ?? null;
  return sponsor ? { sponsor, name: sponsor.name, theme: sponsor.theme, line: null } : { sponsor, ...NOBODYS[skillId ? 'coaching' : 'upgrade'] };
}

/** What each ailment and help does, for whoever is about to choose one, in the order they are looked for. */
const NOTES = Object.freeze({
  Soaked: 'cannot burn, and shock deals half as much again.',
  Poisoned: 'loses 6% of its Health every 3 seconds. Fire deals 40% more.',
  Bleeding: 'loses 5% of its Health every 3 seconds. Sharp hits deal 30% more.',
  Burning: 'loses 8% of its Health every 3 seconds.',
  Flagged: 'takes 25% more from everything.',
  Demoralized: 'deals 25% less.',
  Taunted: 'comes for whoever taunted it.',
  Shielded: 'you take 30% less.',
  Overkill: 'a last hit worth twice the Health it had left.',
});

/** What the words in capitals mean that these texts use: [word, meaning] pairs, three at most. */
export function notesFor(texts) {
  const all = texts.join(' ');
  return Object.entries(NOTES).filter(([word]) => new RegExp(`\\b${word}`, 'i').test(all)).slice(0, 3);
}

/** A text in pieces: every other one, from the second on, is a number with what it counts. */
export const numbersApart = (text) => text.split(/(\d[\d.]*(?:%| seconds?| metres?)?)/);

/** What is different between two rarities of one Addendum, as '4 seconds to 6 seconds', or null where more than its numbers is. */
function raisedBy(from, to) {
  const [before, after] = [from, to].map(numbersApart);
  if (before.length !== after.length || before.some((part, i) => i % 2 === 0 && part !== after[i])) return null;
  return before.flatMap((part, i) => (part === after[i] ? [] : [`${part} to ${after[i]}`])).join(', ');
}

/** What signing does to what is held: { tag, text } with `tag` one of 'new', 'raise' or 'swap'. */
export function changeWords({ id, rarity }, held = {}) {
  const { slot, endorsement } = addendumById(id);
  const old = held[slot];
  if (!old) {
    if (endorsement) return { tag: 'new', text: 'Takes no slot. Adds to all you have.' };
    if (rarity >= RARITIES.length) return { tag: 'new', text: 'Takes no slot of yours. One a run.' };
    return { tag: 'new', text: `Fills your empty ${readAddendum({ id, rarity }).slot} slot.` };
  }
  const { name, rarity: was, does } = readAddendum(old);
  if (old.id === id) return { tag: 'raise', text: `Yours is ${was}. Goes from ${raisedBy(does, readAddendum({ id, rarity }).does) ?? `this: ${does.replace(/\.$/, '')}`}.` };
  return { tag: 'swap', text: `Replaces ${name}: ${does}` };
}

/** What a card says of a skill: its price, and what it does. */
export function skillWords(skillId) {
  const { cost, cooldown } = skillPrice(skillId);
  return { name: SKILLS[skillId].name, does: skillDoes(skillId), price: `${cost}, every ${cooldown}` };
}
