// Two cards for a segment: at its sign, what it offers and what it risks; and while it is
// played, over the fight, what to do, the clock and how far along it is.

import { SEGMENTS, SEGMENT_TUNING as TUNING, byFloor, segmentWords } from '../game/content/live/segments.js';
import { el } from './dom.js';
import { keyFor } from './panels/kit.js';

const listed = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

/** With company: { mine, text }, whether this contestant has agreed to what is on at a sign, and who it waits for. Else null. */
export function agreementAt(sign, contestants, id) {
  if (contestants.length < 2 || SEGMENTS[sign.segment].each) return null;
  const others = contestants.filter((contestant) => contestant.id !== id);
  const [inIt, out] = [true, false].map((yes) => others.filter((other) => sign.agreed.includes(other.id) === yes));
  const names = (list) => listed(list.map(({ name }) => name ?? 'your partner'));
  const down = out.filter(({ body }) => !body.alive);
  const mine = sign.agreed.includes(id);
  const said = [
    mine ? `You are in. Waiting for ${names(out)}.`
      : inIt.length > 0 ? `${names(inIt)} ${inIt.length > 1 ? 'are' : 'is'} in. Waiting for ${listed(['you', ...out.map(({ name }) => name ?? 'your partner')])}.`
        : `It starts when you and ${names(others)} agree.`,
    down.length > 0 && `${names(down)} cannot agree while down.`,
  ];
  return { mine, text: said.filter(Boolean).join(' ') };
}

/** What the card at the sign says to this contestant, or null: { segment, name, offer, risk, care, agreed, press }. */
export function offerCard({ sign, floor, contestant: { id, body, sheet }, contestants = [] }) {
  if (!sign || body.dead || sign.closedTo.includes(id) || Math.hypot(body.x - sign.x, body.z - sign.z) > TUNING.near) return null;
  const { name, offer, risk } = segmentWords(sign.segment, floor);
  const agreement = agreementAt(sign, contestants, id);
  const broke = sign.segment === 'wager' && sheet.gold < byFloor(TUNING.wager.stake, floor);
  return {
    segment: sign.segment, name, offer, risk: broke ? `${risk} You are short: it takes what you have.` : risk,
    care: SEGMENTS[sign.segment].deal ? null : 'You are patched up before and after.',
    agreed: agreement?.text ?? null,
    press: agreement ? (agreement.mine ? 'Take it back. Or walk off.' : 'Agree. Or walk on.')
      : `${SEGMENTS[sign.segment].deal ? 'Sign' : 'Start'}. Or walk on.`,
  };
}

/** The clock, the count and the bar of a play of its own, by id. */
const PLAY_LINES = {
  delivery: ({ done, box }) => ({ count: `${done} of ${TUNING.delivery.count} delivered`, share: done / TUNING.delivery.count, hurry: !box.by }),
  rows: ({ beat, caught }) => {
    const { beats, misses } = TUNING.rows;
    return { clock: `${Math.min(beats, beat + 1)} of ${beats}`, count: caught === 0 ? 'Nobody caught' : `Caught ${caught}, and ${misses} is the most`, share: beat / beats, hurry: caught >= misses };
  },
  runner: ({ caught, runner }) => ({ count: `${caught} of ${TUNING.runner.need} catches`, share: caught / TUNING.runner.need, hurry: runner.breath <= 0 && runner.bolt <= 0 }),
  recital: ({ showing, order, step, round }) => ({
    goal: showing ? 'Watch the order' : 'Now step on them in that order', count: `Round ${Math.min(TUNING.recital.rounds.length, round + 1)} of ${TUNING.recital.rounds.length}`,
    share: showing ? 0 : step / order.length, hurry: false,
  }),
};

/** What the card over the fight says, or null: { segment, name, goal, clock, count, share }. `share` is how full its bar is. */
export function playCard({ segment, floor, alive }) {
  if (!segment) return null;
  const { id, phase, left } = segment;
  const { name, goal } = segmentWords(id, floor);
  const base = { segment: id, name, goal };
  if (phase === 'ready') return { ...base, clock: `Starts in ${Math.max(1, Math.ceil(left))}`, count: '', share: 0, hurry: false };
  const clock = `${Math.max(0, Math.ceil(left))} s`;
  if (PLAY_LINES[id]) return { ...base, clock, ...PLAY_LINES[id](segment) };
  if (id === 'wager') {
    const waiting = segment.next?.spots.length ?? 0;
    return { ...base, clock, count: `${alive + waiting} left`, share: 1 - (alive + waiting) / segment.sent, hurry: left < 8 };
  }
  if (id === 'hold') {
    return { ...base, clock, count: `${Math.floor(segment.held)} of ${TUNING.hold.need} s`, share: segment.held / TUNING.hold.need, hurry: !segment.inside };
  }
  return { ...base, clock: `Mark ${segment.lit} of ${TUNING.marks.count}`, count: `${segment.taken} hit`, share: segment.taken / TUNING.marks.count, hurry: false };
}

export function createSegmentCard(parent) {
  const offer = el('aside', { id: 'segment-offer', hidden: true, 'aria-label': 'What is on here', data: { ui: 'segment-offer' } });
  const [name, goal, clock, count] = [el('strong'), el('p'), el('b', { className: 'clock' }), el('span', { className: 'count' })];
  const bar = el('i');
  const play = el('div', { id: 'segment', hidden: true, role: 'status', data: { ui: 'segment' } },
    el('div', { className: 'head' }, name, clock), goal, el('div', { className: 'bar' }, bar), count);
  parent.append(offer, play);
  let shown = 'null';
  return {
    sync(offered, played) {
      const key = JSON.stringify(offered);
      if (key !== shown) {
        shown = key;
        offer.hidden = !offered;
        if (offered) {
          offer.style.setProperty('--own', SEGMENTS[offered.segment].color);
          offer.replaceChildren(
            el('h2', {}, offered.name), el('p', {}, offered.offer), el('p', { className: 'risk' }, offered.risk), ...(offered.care ? [el('p', {}, offered.care)] : []),
            ...(offered.agreed ? [el('p', { className: 'agreed' }, offered.agreed)] : []),
            el('p', { className: 'tip' }, keyFor('interact'), ` ${offered.press}`));
        }
      }
      play.hidden = !played;
      if (!played) return;
      play.style.setProperty('--own', SEGMENTS[played.segment].color);
      play.classList.toggle('hurry', played.hurry);
      for (const [node, text] of [[name, played.name], [goal, played.goal], [clock, played.clock], [count, played.count]]) {
        if (node.textContent !== text) node.textContent = text;
      }
      bar.style.width = `${Math.round(100 * Math.max(0, Math.min(1, played.share)))}%`;
    },
    text: () => ({ offer: offer.hidden ? null : offer.textContent, play: play.hidden ? null : play.textContent }),
  };
}
