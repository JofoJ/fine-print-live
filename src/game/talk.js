// Who says what, and when. A person's lines are groups in content/live/people, each with a
// plain-data condition, `when`, and the first group that holds is said. Everything here is
// read from facts and changes nothing: people.js does what a word leads to.
//
// A person is { id, name, from, groups, idle, moves }. A group is
//
//   { id, when, once, reply, lines, answers, pays, gives, writes }
//
// `once` is said once a floor to each contestant, and a `reply` only when an answer leads to
// it. Nothing is said twice running while there is anything else to say. `pays` hands over
// what a favour earned, and such a group goes before every other. `gives` is a present,
// { gold, items, gear, xp }, and `writes` an entry of the record without its floor:
// 'told:marrow'. An answer is
//
//   { text, when, takes, spends, to, say, gives, writes }
//
// where `takes` is a favour, `spends` an item handed over from the pack, `to` the group that
// comes next and `say` lines said in reply. It is not among the answers while the favour
// cannot be taken, or the pack holds none of the item.
// When no group holds, one of `idle` is said, a different one each time: lines, or
// { when, line } for one with a condition.
//
// A condition holds when every key of it does:
//
//   record, cleared    an entry of the record; a room of this floor, by name. A list is all of them
//   light              a room of this floor, by name, whose gravity switch is down
//   green              { machine: state } or { machine: [states] }, of the green that machine stands on:
//                      'new', 'held' or 'lost' (holding.js). On a floor with no greens none is in any state
//   notice             a machine whose green the Notice of Possession that is out now names
//   manned             a machine whose green has the hands to be held by itself, by that notice
//   act                { act: side } or { act: [sides] }, of the running order: 'open', 'ours' or 'theirs' (billing.js).
//                      On a floor with no such order no act is on any side
//   bill               { ours: least, theirs: least }, either or both: how many acts each show has, at the least
//   lamps              the least number of lamps that are lit on this floor (growth.js). With none of them it is 0
//   floor              the floor's number
//   race, cls, holds   an id, or a list of which one will do; `cls: null` is nobody's class yet.
//   second             the same of a second class: `second: null` is whoever has signed for one or none
//                      `holds` is an item in the pack or a piece of gear
//   healthBelow        a share of all Health
//   talked             [least, most] times this contestant has talked to them on this floor
//   favour             { id: state } or { id: [states] }: see favours.js
//   moved              whether the person has gone somewhere else since
//   company            whether there is more than one contestant
//   deaths             the least number of times everyone has gone down in this run
//   fell               the least number of times they have on this floor, since the show was last put on
//   not, any           a condition that must not hold; a list of which one must

import { hasId } from './content/index.js';
import { PEOPLE } from './content/live/people/index.js';
import { OWED } from './favours.js';

const list = (value) => (Array.isArray(value) ? value : [value]);

const TESTS = Object.freeze({
  record: (ids, { record }) => list(ids).every((id) => record.includes(id)),
  cleared: (names, { isCleared }) => list(names).every((name) => isCleared(name)),
  light: (name, { isLight }) => isLight(name),
  green: (wanted, { greenOf }) => Object.entries(wanted).every(([machine, states]) => list(states).includes(greenOf(machine)?.state)),
  notice: (machine, { greenOf }) => greenOf(machine)?.named === true,
  manned: (machine, { greenOf }) => greenOf(machine)?.manned === true,
  act: (wanted, { sideOf }) => Object.entries(wanted).every(([act, sides]) => list(sides).includes(sideOf(act))),
  bill: (wanted, { actsOf }) => Object.entries(wanted).every(([side, least]) => actsOf(side) >= least),
  lamps: (least, { lamps }) => lamps >= least,
  floor: (floors, { floor }) => list(floors).includes(floor),
  race: (ids, { race }) => list(ids).includes(race),
  cls: (ids, { cls }) => list(ids).includes(cls),
  second: (ids, { second }) => list(ids).includes(second),
  holds: (ids, { held }) => list(ids).some((id) => held.includes(id)),
  healthBelow: (share, { health }) => health < share,
  talked: ([least, most = Infinity], { talked }) => talked >= least && talked <= most,
  favour: (wanted, { favourState }) => Object.entries(wanted).every(([id, states]) => list(states).includes(favourState(id))),
  moved: (is, { moved }) => moved === is,
  company: (is, { company }) => company === is,
  deaths: (least, { deaths }) => deaths >= least,
  fell: (least, { fell }) => fell >= least,
  not: (when, facts) => !holds(when, facts),
  any: (whens, facts) => whens.some((when) => holds(when, facts)),
});
export const CONDITIONS = Object.freeze(Object.keys(TESTS));
/** What a condition may ask when nobody in particular is asking: whether a person moves. */
export const CONDITIONS_OF_THE_FLOOR = Object.freeze(['record', 'cleared', 'floor', 'deaths', 'not', 'any']);

/** Whether a condition holds. None at all always does. */
export function holds(when, facts) {
  return Object.entries(when ?? {}).every(([key, value]) => {
    if (!Object.hasOwn(TESTS, key)) throw new TypeError(`No such condition: ${key}`);
    return TESTS[key](value, facts);
  });
}

/**
 * What a person says next, as { group } or, when nothing is left to say, { idle } with one
 * line; or null for somebody with nothing at all. `said` has the ids of what was said once,
 * `last` that of the group said last, and `times` how often they have talked.
 */
export function nextWords({ groups = [], idle = [] }, facts, { said = [], last = null, times = 0 } = {}) {
  const small = idle.filter((entry) => typeof entry === 'string' || holds(entry.when, facts))
    .map((entry) => entry.line ?? entry);
  const open = groups.filter((group) => !group.reply && !(group.once && said.includes(group.id)) && holds(group.when, facts));
  const group = open.find(({ pays }) => pays && OWED.includes(facts.favourState(pays)))
    ?? open.find(({ id, pays }) => !pays && (id !== last || small.length === 0));
  if (group) return { group };
  return small.length > 0 ? { idle: small[times % small.length] } : null;
}

/** Whether an answer may be given now. */
export const mayGive = ({ when, takes, spends }, facts) => holds(when, facts)
  && (!takes || ['open', 'met'].includes(facts.favourState(takes))) && (!spends || facts.held.includes(spends));

/** The answers of a group that may be given now, as [{ choice, text }]: `choice` is its place in the group's list. */
export function answersOf(group, facts) {
  return (group?.answers ?? []).flatMap((answer, choice) => (mayGive(answer, facts) ? [{ choice, text: answer.text }] : []));
}

/**
 * What a sign says that tells how things stand, as lines: each is a list of parts, a text or { when, line, else },
 * which is `line` while its condition holds, and `else` may be such a part itself. For the menu of Floor 14, whose
 * courses are crossed off it, and the running order of Floor 15.
 */
export const wordsNow = (now, facts) => {
  const said = (part) => (typeof part === 'string' ? part : said(holds(part.when, facts) ? part.line : part.else));
  return now.map((parts) => parts.map(said).join(' '));
};

/** A line with the listener's name in it, where it asks for one. */
export const spoken = (line, name) => line.replaceAll('{name}', name ?? 'contestant');

/** A sheet's `talks` as they come from a save: { id: { times, said, last } }, or null for a wrong type. */
export function readTalks(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const isText = (value) => typeof value === 'string';
  const talks = Object.entries(raw).map(([id, talk]) => [id, talk && { times: talk.times, said: talk.said, last: talk.last }]);
  const ok = talks.every(([, talk]) => talk && Number.isSafeInteger(talk.times) && talk.times >= 0
    && Array.isArray(talk.said) && talk.said.every(isText) && (talk.last === null || isText(talk.last)));
  return ok ? Object.fromEntries(talks.filter(([id]) => hasId(PEOPLE, id)).map(([id, talk]) => [id, { ...talk, said: [...talk.said] }])) : null;
}
