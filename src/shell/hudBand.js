// The band along the bottom of the screen, round the skill bar the canvas draws: the bars and
// statuses in the left corner, the five stats and the contestant's face up against the skills,
// what is counted on the right, and the dial in the right corner that says how far this has
// got. It reads state and draws only what has changed. What a sheet has in hand, the XP, the
// belt and the Encore, is hudStrip.js's, which puts its parts in the places made here.

import { STAT_NAMES } from '../game/stats.js';
import { HUD_ICON_SIZE, drawHudIcon } from '../render/hudIcons.js';
import { countText } from '../render/audienceHud.js';
import { isLowHealth, localBars, statusLines } from '../render/hud/vitals.js';
import { FLOORS } from '../world/floors/index.js';
import { el } from './dom.js';
import { image, picture } from './panels/kit.js';
import { STAT_WORDS } from './panels/words.js';

const LAST_FLOOR = Math.max(...Object.keys(FLOORS).map(Number));
const TIP_FROM = 0.3; // The part of the screen, from its foot, where the mouse can be on the band.

/** What the left end of the band needs beside the skills, in em of #ui's size (band.css): all of it, and without the stats. */
const LEFT_NEEDS = Object.freeze({ stats: 32.1, face: 21 });
const STACKED_UNDER = 12.5; // Less than this, and there is no room for the bars either: they go over the skills.
const RIGHT_EDGES = 2; // em: what is round the parts at the right end
const DIAL = 4.8; // em, with what is between it and the counts

/**
 * What has no room beside the skills, as the classes that take it away or move it. `left` and `right` are what
 * is free on each side of them, `handy` how wide the Encore and the belt are and `counts` the counters, all in em.
 */
export function squeeze({ left, right, handy, counts }) {
  const stacked = left < STACKED_UNDER;
  const spare = right - handy - RIGHT_EDGES;
  return {
    stacked,
    'no-stats': stacked || left < LEFT_NEEDS.stats,
    'no-face': stacked || left < LEFT_NEEDS.face,
    'counts-up': !stacked && spare < DIAL + counts,
    'no-dial': stacked || spare < DIAL,
  };
}

const capital = (word) => word[0].toUpperCase() + word.slice(1);
const hudIcon = (name) => image(picture(`hud:${name}`, (ctx) => drawHudIcon(ctx, name, 4), { size: HUD_ICON_SIZE * 4 }), 'hud-icon');

/** A count that stays within five letters: '9,999', '12.3k', '1.2M'. */
export function shortCount(count) {
  const whole = Math.round(count);
  if (whole < 10_000) return countText(whole);
  // Rounded down, so that nobody is told of more than they have.
  const [unit, letter] = whole < 1_000_000 ? [1000, 'k'] : [1_000_000, 'M'];
  const tenths = Math.floor((whole / unit) * 10) / 10;
  return `${tenths < 100 ? tenths : Math.floor(tenths)}${letter}`;
}

/** How far the contestant has got: { at, of, number, unit, title }. `of` lamps, the first `at` of them lit. */
export function progressOf({ season, floorNumber }) {
  if (season?.backstage) return { at: 0, of: season.places, number: '\u2605', unit: '', title: 'Backstage' };
  const { name } = FLOORS[floorNumber] ?? {};
  if (season) return { at: season.place, of: season.places, number: String(season.place), unit: 'Room', title: `Room ${season.place} of ${season.places}${name ? `, Floor ${floorNumber}: ${name}` : ''}` };
  return { at: floorNumber, of: LAST_FLOOR, number: String(floorNumber), unit: 'Floor', title: `Floor ${floorNumber} of ${LAST_FLOOR}${name ? `: ${name}` : ''}` };
}

/** Calls `draw(says)` only when `says` is not what it was. */
export function onChange(draw) {
  let shown;
  return (says) => {
    const now = JSON.stringify(says);
    if (now === shown) return;
    shown = now;
    draw(says);
  };
}

/** A number over its picture. */
function tally(name, { title, ui = name }) {
  const number = el('b', {});
  const extra = el('small', { hidden: true });
  const root = el('span', { className: 'tally', title, data: { tally: ui } }, extra, number, hudIcon(name));
  return {
    root,
    /** `more` is what is still to come, over the number, and `trend` which way it is going. */
    set: onChange(({ text, title: says = title, more = '', trend = 0, shown = true }) => {
      number.textContent = text;
      extra.textContent = more;
      extra.hidden = !more;
      root.title = says;
      root.hidden = !shown;
      root.classList.toggle('up', trend > 0);
      root.classList.toggle('falling', trend < 0);
    }),
  };
}

function barOf(kind) {
  const ghost = el('i', { className: 'ghost' });
  const fill = el('i', { className: 'fill' });
  const words = el('span', {});
  const root = el('div', { className: `vital ${kind}`, role: 'img', data: { vital: kind } }, ghost, fill, words);
  return {
    root,
    set: onChange(({ share, text, title }) => {
      for (const each of [ghost, fill]) each.style.width = `${(share * 100).toFixed(1)}%`;
      words.textContent = text;
      root.title = title;
      root.setAttribute('aria-label', title);
    }),
  };
}

/** What the thing under the mouse is, for pictures with no word beside them. Any part of `within` with a title has one. */
function createTip(parent, within) {
  const root = el('div', { id: 'hud-tip', hidden: true });
  parent.append(root);
  let at = null;
  window.addEventListener('pointermove', ({ pointerType, clientX: x, clientY: y }) => { at = pointerType === 'touch' ? null : { x, y }; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { at = null; });
  const under = () => {
    if (!at || at.y < window.innerHeight * (1 - TIP_FROM)) return null;
    for (const node of within.flatMap((part) => [...part.querySelectorAll('[title]')])) {
      const { left, right, top, bottom } = node.getBoundingClientRect(); // All noughts when it is hidden.
      if (node.title && at.x >= left && at.x < right && at.y >= top && at.y < bottom) return { text: node.title, middle: (left + right) / 2, top };
    }
    return null;
  };
  return {
    sync(free) {
      const found = free ? under() : null;
      root.hidden = !found;
      if (!found) return;
      if (root.textContent !== found.text) root.textContent = found.text;
      const half = root.offsetWidth / 2 + 8;
      root.style.left = `${Math.round(Math.max(half, Math.min(window.innerWidth - half, found.middle)))}px`;
      root.style.bottom = `${Math.round(window.innerHeight - found.top + 6)}px`;
    },
    get text() { return root.hidden ? null : root.textContent; },
  };
}

/** `portraitOf` takes the picture of a contestant, and `audience` is the HUD's reading of who is watching. */
export function createHudBand({ parent, game, audience, portraitOf }) {
  const statuses = el('div', { id: 'statuses', data: { ui: 'statuses' } });
  const [hp, stamina, mp] = ['hp', 'stamina', 'mp'].map(barOf);
  const vitals = el('div', { id: 'vitals', data: { ui: 'vitals' } }, hp.root, stamina.root, mp.root);
  const corner = el('div', { id: 'corner' }, statuses, vitals);

  const stats = STAT_NAMES.map((name) => ({ name, ...tally(name, { title: `${capital(name)}: ${STAT_WORDS[name]}` }) }));
  const face = el('div', { id: 'face', data: { ui: 'face' } });
  const sheetSide = el('div', { id: 'sheet-side' }, el('div', { id: 'stats', data: { ui: 'stats' } }, ...stats.map(({ root }) => root)), face);

  const gold = tally('gold', { title: 'Gold on you' });
  const banked = tally('banked', { title: 'Gold in the bank' });
  const slain = tally('slain', { title: 'Slain' });
  const viewers = tally('viewers', { title: 'Viewers' });
  const subscribers = tally('subscribers', { title: 'Subscribers' });
  const counters = el('div', { id: 'counters', data: { ui: 'counters' } }, ...[gold, banked, slain, viewers, subscribers].map(({ root }) => root));

  const number = el('b', {});
  const unit = el('small', {});
  const lamps = el('span', { className: 'lamps' });
  const dial = el('div', { id: 'dial', data: { ui: 'dial' } }, lamps, el('span', { className: 'face' }, number, unit));
  const rightCorner = el('div', { id: 'right-corner' }, counters, dial);

  const rightOfBar = el('div', { id: 'right-of-bar' });
  parent.append(corner, sheetSide, rightOfBar, rightCorner);
  const tip = createTip(parent, [corner, sheetSide, rightOfBar, rightCorner]);

  const drawStatuses = onChange((lines) => statuses.replaceChildren(...lines.map(({ text, color }) => {
    const chip = el('span', {}, text);
    chip.style.setProperty('--tint', color);
    return chip;
  })));
  const drawDial = onChange(({ at, of, number: says, unit: what, title }) => {
    number.textContent = says;
    unit.textContent = what;
    dial.title = title;
    lamps.replaceChildren(...Array.from({ length: of }, (_, i) => {
      const lamp = el('i', { className: i < at ? 'lit' : '' });
      lamp.style.setProperty('--turn', `${(360 / of) * i}deg`);
      return lamp;
    }));
  });

  /** Measuring makes the page lay itself out, so it is done only after a part or the window has changed its size. */
  let unmeasured = true;
  const sizes = new ResizeObserver(() => { unmeasured = true; });
  for (const part of [parent, corner, rightOfBar, counters]) sizes.observe(part);
  let measured = '';
  function fit(sides) {
    const now = sides.join();
    if (!unmeasured && now === measured) return;
    [unmeasured, measured] = [false, now];
    const em = parseFloat(getComputedStyle(parent).fontSize);
    const gone = squeeze({ left: sides[0] / em, right: (parent.clientWidth - sides[1]) / em, handy: rightOfBar.offsetWidth / em, counts: counters.offsetWidth / em });
    for (const [name, on] of Object.entries(gone)) parent.classList.toggle(name, on);
    parent.style.setProperty('--corner-tall', `${corner.offsetHeight}px`); // what is said on a phone goes over it
  }

  /** Taking the picture holds the page up for a moment, so it waits for one with nothing else to do. */
  let sitting = null;
  function drawFace({ look, sheet: { race } }) {
    const sitter = JSON.stringify([look, race]);
    if (sitter === sitting) return;
    sitting = sitter;
    const take = () => {
      if (sitting !== sitter) return;
      const src = portraitOf({ look, race });
      face.replaceChildren(...(src ? [el('img', { src, alt: '', draggable: false })] : []));
    };
    if (window.requestIdleCallback) window.requestIdleCallback(take, { timeout: 2000 });
    else setTimeout(take, 200);
  }

  return {
    corner,
    vitals,
    rightOfBar,
    /** `sides` are the left and right edges of the skill bar and `foot` how far its slots are off the bottom, in pixels; `counting` is whether there is a show to keep count of. */
    sync({ state, sides, foot, counting, covered }) {
      parent.style.setProperty('--slot-foot', `${foot}px`);
      parent.style.setProperty('--bar-left', `${sides[0]}px`);
      parent.style.setProperty('--bar-right', `${sides[1]}px`);
      const me = game.local();
      const bars = localBars(state);
      bars.forEach(({ label, value, max, text }, i) => [hp, stamina, mp][i].set({
        share: Math.max(0, Math.min(1, value / Math.max(1, max))),
        text: i === 0 ? `${Math.floor(value)}/${Math.floor(max)}` : `${label} ${Math.floor(value)}`,
        title: text,
      }));
      const low = isLowHealth(state);
      for (const part of [vitals, face]) part.classList.toggle('low', low);
      face.classList.toggle('down', Boolean(me.body.dead));
      drawStatuses(statusLines(me.body));
      for (const { name, set } of stats) set({ text: String(me.derived.stats[name]) });
      drawFace(me);

      rightCorner.hidden = !counting;
      if (counting) {
        gold.set({ text: shortCount(state.gold), title: `Gold on you: ${countText(state.gold)}` });
        banked.set({ text: shortCount(state.banked), title: `Gold in the bank: ${countText(state.banked)}`, shown: state.banked > 0 });
        slain.set({ text: shortCount(state.slain) });
        const watched = audience.readout(state);
        const { viewers: watching = 0, subscribers: kept = 0, waiting = 0 } = watched?.counts ?? {};
        viewers.set({ text: shortCount(watching), title: `Viewers: ${countText(watching)}`, trend: watched?.trend ?? 0, shown: watched !== null });
        subscribers.set({
          text: shortCount(kept), more: waiting > 0 ? `+${shortCount(waiting)}` : '', shown: watched !== null,
          title: `Subscribers: ${countText(kept)}${waiting > 0 ? `, and ${countText(waiting)} once the room is cleared` : ''}`,
        });
        drawDial(progressOf(state));
      }
      fit(sides);
      tip.sync(!covered);
    },
    getInfo: () => ({
      vitals: [hp, stamina, mp].map(({ root }) => root.textContent),
      statuses: [...statuses.children].map(({ textContent }) => textContent),
      stats: Object.fromEntries(stats.map(({ name, root }) => [name, root.querySelector('b').textContent])),
      counters: rightCorner.hidden ? {} : Object.fromEntries([...counters.children].filter(({ hidden }) => !hidden).map((node) => [node.dataset.tally, node.querySelector('b').textContent])),
      dial: rightCorner.hidden ? null : { title: dial.title, lit: lamps.querySelectorAll('.lit').length, of: lamps.children.length },
      face: Boolean(face.firstChild),
      tip: tip.text,
    }),
  };
}
