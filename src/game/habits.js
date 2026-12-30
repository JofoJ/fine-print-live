// What a contestant's file says about how it plays: its habits, counted from the uses of
// its skills and the sheet's counters. It reads the main game's own skill records, whose
// effects say what a skill is for, and not Live's.

import { SKILLS as COPIED } from './content/copied/skills.js';

/** By habit: how a reason names it after its count, the same after one, and the count that fills its meter. */
export const HABITS = Object.freeze({
  blunt: { name: 'blunt skills', one: 'blunt skill', fullAt: 40 },
  sharp: { name: 'sharp skills', one: 'sharp skill', fullAt: 40 },
  fire: { name: 'fire skills', one: 'fire skill', fullAt: 40 },
  shock: { name: 'shock skills', one: 'shock skill', fullAt: 40 },
  toxic: { name: 'toxic skills', one: 'toxic skill', fullAt: 40 },
  emotional: { name: 'emotional skills', one: 'emotional skill', fullAt: 40 },
  aoe: { name: 'area skills', one: 'area skill', fullAt: 40 },
  dot: { name: 'lingering damage', one: 'lingering damage', fullAt: 40 },
  weakens: { name: 'curses', one: 'curse', fullAt: 40 },
  slows: { name: 'delays', one: 'delay', fullAt: 40 },
  heals: { name: 'heals', one: 'heal', fullAt: 40 },
  revives: { name: 'revives', one: 'revive', fullAt: 10 },
  taunts: { name: 'taunts', one: 'taunt', fullAt: 40 },
  hastens: { name: 'pep talks', one: 'pep talk', fullAt: 40 },
  guards: { name: 'hits stopped', one: 'hit stopped', fullAt: 40 },
  chests: { name: 'chests opened', one: 'chest opened', fullAt: 8 },
  fled: { name: 'exits', one: 'exit', fullAt: 3 },
  saver: { name: 'gold banked', one: 'gold banked', fullAt: 200 },
  company: { name: 'recruits', one: 'recruit', fullAt: 2 },
  close_calls: { name: 'close calls', one: 'close call', fullAt: 3 },
  untouched: { name: 'clean wins', one: 'clean win', fullAt: 5 },
  items: { name: 'items used', one: 'item used', fullAt: 20 },
  breadth: { name: 'skills in rotation', one: 'skill in rotation', fullAt: 6 },
});

/** The uses that put a skill in rotation. */
const BREADTH_USES = 8;
const LINGERING = Object.freeze(['burning', 'poisoned', 'bleeding']);
const HELPFUL = Object.freeze(['shielded', 'hyped']);
const ENEMIES = Object.freeze(['enemy', 'all_enemies']);
const ALLIES = Object.freeze(['ally', 'all_allies', 'downed_ally', 'companion']);

/** Whom an effect of a skill lands on. */
function reach(skill, effect) {
  if (effect.on === 'self' || skill.target === 'self') return 'user';
  return ENEMIES.includes(skill.target) ? 'enemy' : 'ally';
}

const deals = (type) => (e) => e.kind === 'damage' && e.type === type;
const dealsDamage = (e) => e.kind === 'damage';
const taunts = (e, s) => e.kind === 'status' && e.status === 'taunted' && reach(s, e) === 'enemy';
const lingers = (e, s) => e.kind === 'status' && LINGERING.includes(e.status) && reach(s, e) === 'enemy';
const weakens = (e, s) => e.kind === 'status' && !LINGERING.includes(e.status) && e.status !== 'taunted'
  && reach(s, e) === 'enemy';
const slows = (e, s) => e.kind === 'gauge' && e.amount < 0 && reach(s, e) === 'enemy';
const hastens = (e, s) => e.kind === 'gauge' && e.amount > 0 && reach(s, e) === 'ally';
const shieldsUser = (e, s) => e.kind === 'status' && e.status === 'shielded' && reach(s, e) === 'user';
const helpsAlly = (e, s) => e.kind === 'status' && HELPFUL.includes(e.status) && reach(s, e) === 'ally';
const mendsAlly = (e, s) => ['heal', 'revive', 'cleanse', 'restore'].includes(e.kind) && ALLIES.includes(s.target);

/** A skill touches a department when any of its effects passes. */
const ROLE_TEST = Object.freeze({
  logistics: (e, s) => taunts(e, s) || shieldsUser(e, s),
  trades: (e, s) => dealsDamage(e, s) || lingers(e, s),
  office: (e, s) => weakens(e, s) || slows(e, s) || e.kind === 'strip' || (e.kind === 'row' && reach(s, e) === 'enemy'),
  wellness: mendsAlly,
  talent: (e, s) => hastens(e, s) || helpsAlly(e, s),
});

/** The habits counted by the uses of the skills with an effect that passes. */
const BY_USES = Object.freeze({
  blunt: deals('blunt'),
  sharp: deals('sharp'),
  fire: deals('fire'),
  shock: deals('shock'),
  toxic: deals('toxic'),
  emotional: deals('emotional'),
  aoe: (e, s) => s.target === 'all_enemies' && dealsDamage(e, s),
  dot: lingers,
  weakens,
  slows,
  heals: (e) => e.kind === 'heal',
  revives: (e) => e.kind === 'revive',
  taunts,
  hastens,
});

/** The habits that are a counter on the sheet. */
const BY_COUNTER = Object.freeze({
  guards: 'guards',
  chests: 'chests',
  fled: 'fled',
  saver: 'gold_banked',
  company: 'recruits',
  close_calls: 'won_low_hp',
  untouched: 'won_untouched',
  items: 'items_used',
});

/** Every habit's count, and for each department the uses of the skills that touch it. */
export function countHabits({ skills, counters }) {
  const practiced = Object.entries(skills)
    .filter(([id]) => Object.hasOwn(COPIED, id))
    .map(([id, uses]) => ({ skill: COPIED[id], uses }));
  const usesOf = (test) => practiced
    .filter(({ skill }) => skill.effects.some((effect) => test(effect, skill)))
    .reduce((total, { uses }) => total + uses, 0);
  const counter = (id) => counters[id] ?? 0;
  const habits = Object.fromEntries(Object.keys(HABITS).map((id) => {
    if (id === 'breadth') return [id, practiced.filter(({ uses }) => uses >= BREADTH_USES).length];
    return [id, BY_USES[id] ? usesOf(BY_USES[id]) : counter(BY_COUNTER[id])];
  }));
  const marks = Object.fromEntries(Object.entries(ROLE_TEST).map(([dept, test]) => (
    [dept, usesOf(test) + (dept === 'logistics' ? counter('guards') : 0)])));
  return { marks, habits };
}
