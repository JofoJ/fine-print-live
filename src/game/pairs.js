// How well two classes go together, and why, read off the records of their skills and their
// countersigns: so a line on a pair is never wrong about it, and nobody writes 552 of them.
// It decides the order of the second table at the Career Fair, and nothing in a fight.

import { COMBOS } from './combos.js';
import { CLASSES, SKILLS } from './content/index.js';
import { COUNTERSIGNS } from './content/live/countersigns.js';

/** A countersign comes with every other skill; a status of a skill only with that one. */
const BY_SIGN = 3;
const BY_SKILL = 2;
/** What two classes make of a combo that one of them has alone already. */
const KNOWN_ALREADY = 0.4;
/** Skills past this many of one damage type add nothing. */
const ENOUGH = 3;
/** What a countersign's own part is worth to whoever's skill carries it, beside the combos. */
const HELP = Object.freeze({
  pull: 4, hasten: 3.8, flagged: 3.8, hyped: 3.4, mending: 3.2, shielded: 3, decoy: 3, bars: 2.8, share: 2.6, slow: 2.4, interrupt: 2.2, rush: 2,
});
/** With nothing else to say of them: what one kind of damage does not hurt, another may. */
const APART = 1;

const everyEffect = (value) => (Array.isArray(value) ? value.flatMap(everyEffect)
  : value && typeof value === 'object' ? [value, ...Object.values(value).flatMap(everyEffect)] : []);
const effectsOf = ({ effects, strikes }) => everyEffect([effects, strikes]).filter(({ kind }) => typeof kind === 'string');

/** What a record puts on foes, and the kinds of damage it deals. */
function partsOf(record) {
  const effects = effectsOf(record);
  return {
    puts: new Set(effects.filter(({ kind, to }) => kind === 'status' && to === 'target').map(({ id }) => id)),
    deals: new Set(effects.filter(({ kind, type }) => kind === 'damage' && type !== 'random').map(({ type }) => type)),
  };
}

/** What a countersign does for whoever carries it, as keys of `HELP`. */
function helpOf(record) {
  const kinds = {
    pull: ({ kind }) => kind === 'pull', hasten: ({ kind }) => kind === 'hasten', slow: ({ kind }) => kind === 'slow',
    interrupt: ({ kind }) => kind === 'interrupt', rush: ({ kind }) => kind === 'rush', decoy: ({ kind }) => kind === 'decoy',
    mending: ({ kind }) => kind === 'heal', share: ({ share }) => share > 0, bars: ({ kind, mp, sp }) => kind === 'restore' && (mp > 0 || sp > 0),
    flagged: ({ kind, id, to }) => kind === 'status' && id === 'flagged' && to === 'target',
    shielded: ({ kind, id, to }) => kind === 'status' && id === 'shielded' && to === 'self',
    hyped: ({ kind, id, to }) => kind === 'status' && id === 'hyped' && to === 'self',
  };
  const effects = effectsOf(record);
  return Object.keys(kinds).filter((key) => effects.some(kinds[key]));
}

const read = new Map();
/** A class as this file sees it: { sign, skills, help, deals }, `deals` how many of its skills deal each kind of damage. */
function classParts(cls) {
  if (!read.has(cls)) {
    const skills = CLASSES[cls].skills.filter((id) => SKILLS[id]).map((id) => partsOf(SKILLS[id]));
    const deals = {};
    for (const each of skills) for (const type of each.deals) deals[type] = (deals[type] ?? 0) + 1;
    read.set(cls, {
      sign: partsOf(COUNTERSIGNS[cls]), help: helpOf(COUNTERSIGNS[cls]), deals, puts: new Set(skills.flatMap(({ puts }) => [...puts])),
    });
  }
  return read.get(cls);
}

const putting = ({ sign, puts }, status) => (sign.puts.has(status) ? BY_SIGN : puts.has(status) ? BY_SKILL : 0);
const dealing = ({ sign, deals }, type) => Math.min(ENOUGH, (deals[type] ?? 0) + (sign.deals.has(type) ? 1 : 0));
const mainType = ({ deals }) => Object.keys(deals).sort((a, b) => deals[b] - deals[a])[0] ?? null;

/**
 * What there is to say for two classes, the best of it first: [{ kind, by, worth }]. `kind` is the
 * id of a combo, a key of `HELP`, or 'apart' with the two `types`. `by` is whose doing the first
 * half of it is: 'first' or 'second'.
 */
export function pairFacts(first, second) {
  const sides = [['first', classParts(first), classParts(second)], ['second', classParts(second), classParts(first)]];
  const facts = [];
  for (const [by, maker, user] of sides) {
    for (const { id, type, on, factor } of COMBOS) {
      const worth = factor < 1 ? 0 : putting(maker, on) * dealing(user, type) * factor;
      const alone = [maker, user].some((one) => putting(one, on) > 0 && dealing(one, type) > 0);
      if (worth > 0) facts.push({ kind: id, by, worth: worth * (alone ? KNOWN_ALREADY : 1) });
    }
    for (const kind of maker.help) facts.push({ kind, by, worth: HELP[kind] });
  }
  const types = [mainType(classParts(first)), mainType(classParts(second))];
  if (types[0] && types[1] && types[0] !== types[1]) facts.push({ kind: 'apart', by: 'second', types, worth: APART });
  return facts.sort((a, b) => b.worth - a.worth);
}

/** How well two classes go together: their best three facts. */
export const pairWorth = (first, second) => pairFacts(first, second).slice(0, 3).reduce((sum, { worth }) => sum + worth, 0);

/** Each fact twice: when the offered contract does the first half of it, and when the one already signed does. */
const LINES = Object.freeze({
  conducted: ['It soaks them. Your lightning likes that.', 'You soak them. Its lightning likes that.'],
  flare_up: ['It poisons them. Your fire does the rest.', 'You poison them. Its fire does the rest.'],
  reopened: ['It makes them bleed. Your blades know where to look.', 'You make them bleed. Its blades know where to look.'],
  kicked_while_down: ['It stuns them. You kick them while they are down.', 'You stun them. It kicks them while they are down.'],
  piling_on: ['It breaks their heart. You go on talking.', 'You break their heart. It goes on talking.'],
  infected: ['It makes them bleed. Your poison finds the way in.', 'You make them bleed. Its poison finds the way in.'],
  overdose: ['It poisons them. Yours is one dose too many.', 'You poison them. Its is one dose too many.'],
  pull: ['It drags them into a heap. You have uses for a heap.', 'You drag them into a heap. It has uses for a heap.'],
  hasten: ['It takes time off your cooldowns. Spend it on somebody.', 'You take time off its cooldowns. It has not said thank you.'],
  flagged: ['It flags them. All you do to them counts for more.', 'You flag them. All it does to them counts for more.'],
  hyped: ['It has you hit harder. You were going to hit them anyway.', 'You hit harder for a while. Its skills are included.'],
  mending: ['It heals the ground you stand on. You may stand still, once.', 'You heal where you stand. It would like you to stand closer.'],
  shielded: ['It shields you while you work. It does not cover the work.', 'You are shielded as you sign. It takes the credit.'],
  decoy: ['It gives them somebody else to hit. You hit them meanwhile.', 'You give them somebody else to hit. It hits them meanwhile.'],
  bars: ['It gives back some of what your skills cost. Keep the receipt.', 'You get some of its costs back. Keep the receipt.'],
  share: ['It takes a little out of them, and you are given it.', 'You take a little out of them. It takes the rest.'],
  slow: ['It slows them down. You need not hurry either.', 'You slow them down. It is in no hurry either.'],
  interrupt: ['It stops what they were about to do. You do yours.', 'You stop what they were about to do. It does its own.'],
  rush: ['It has you at a run. Run at them.', 'You arrive at a run. It arrives with you.'],
});
const TYPE_WORDS = Object.freeze({ blunt: 'blows', sharp: 'blades', fire: 'fire', shock: 'lightning', toxic: 'poison', emotional: 'words' });

/** A fact in plain words, to whoever has signed for the first of the two. */
export function factLine({ kind, by, types }) {
  if (kind === 'apart') return `What shrugs off your ${TYPE_WORDS[types[0]]} may mind its ${TYPE_WORDS[types[1]]}.`;
  return LINES[kind][by === 'second' ? 0 : 1];
}

/** The line on a pair: its best fact that is not among those `said`, or its best if they all are. Null if there is none at all. */
export function pairLine(first, second, said = []) {
  const lines = pairFacts(first, second).map(factLine);
  return lines.find((line) => !said.includes(line)) ?? lines[0] ?? null;
}
