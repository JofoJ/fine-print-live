// Opens and shuts the panels over the floor: one at a time, never while the room is live,
// shut by Esc, by walking off and by whatever makes them unlawful. A panel reads state and
// sends commands; it never changes state. The clock runs on behind it.

import { actionOf, nameFor } from '../../input/keys.js';
import { el } from '../dom.js';
import { ARROWS, moveFocus } from '../moveFocus.js';

/** How far a contestant may stand from a station before its panel shuts, in metres. */
const STATION_REACH = 2.5;
const MOVES = Object.freeze(['up', 'left', 'down', 'right']);
const WAYS = Object.freeze({ up: ARROWS.ArrowUp, left: ARROWS.ArrowLeft, down: ARROWS.ArrowDown, right: ARROWS.ArrowRight });
const AIMS = Object.freeze([...MOVES, 'attack', 'interact', 'dodge']);

const isTyping = (node) => node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement;

/**
 * `makers` is by name: a function of what a panel is given, that returns
 *   title           what it is called, for a screen reader
 *   data()          everything it shows, as plain data; it is drawn again when that changes
 *   draw(data)      the nodes inside it
 *   first           optional selector of what has the focus when it opens
 *   modal           true to hold every key and cover the floor
 *   holds           true to hold every key with the floor in view: the ones for walking move in it
 *   escape()        optional: true if it had something of its own to back out of
 *   key(event)      optional: true if it used the key
 *   aiming()        optional: true while the controls aim something over the floor (see InputController.aimWith)
 *   onDone, onRefused   optional: a command of the local contestant's was carried out, or was not
 *   step(seconds)   optional, every frame
 *   close()         optional
 */
export function createPanelHost({ parent, sim, input, makers, toast, play = () => {} }) {
  const { game } = sim;
  const root = el('div', { id: 'panels' });
  parent.append(root);
  let open = null; // { name, panel, station, frame, body, shown }
  let pointerDown = false;
  let refused = null; // what the last refused command says
  let gearNews = null; // the piece that came to the pack since the last look at it, the last or one better than what is worn
  let gearBetter = false;
  let skillNews = null; // a skill just learned that no key was free for

  const me = () => game.local();
  /** Whether a panel may be open here and now. */
  const lawful = () => game.gameState === 'playing' && !me().body.dead && !sim.rooms.isLive(me().body);

  function near(station) {
    const { body } = me();
    return !station || Math.hypot(station.x - body.x, station.z - body.z) <= STATION_REACH;
  }

  const send = (command) => {
    refused = null;
    input.queueCommand(command);
  };

  function close({ quiet = false } = {}) {
    if (!open) return;
    const { panel, frame } = open;
    open = null;
    panel.close?.();
    frame.remove();
    if (!quiet) play('close');
  }

  const firstIn = (panel, body) => body.querySelector(panel.first ?? 'button:enabled') ?? body.querySelector('button:enabled');

  function draw(force = false) {
    const { panel, body } = open;
    const data = panel.data();
    const key = JSON.stringify([data, refused, nameFor('prep')]);
    // A press that has begun must end on the button it began on.
    if (!force && (key === open.shown || pointerDown)) return;
    open.shown = key;
    const focused = body.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const scrolled = Object.fromEntries([...body.querySelectorAll('[data-scroll]')].map((node) => [node.dataset.scroll, node.scrollTop]));
    body.replaceChildren(...panel.draw(data), el('p', { className: 'message', role: 'alert', data: { ui: 'message' } }, refused ?? ''));
    for (const node of body.querySelectorAll('[data-scroll]')) node.scrollTop = scrolled[node.dataset.scroll] ?? 0;
    if (!focused) return;
    const again = body.querySelector(`[data-key="${CSS.escape(focused)}"]`);
    // What had it may be gone. A panel that has every key goes back to its start then, and in a season, where E presses what has the focus, any does.
    (again ?? (panel.holds || game.season ? firstIn(panel, body) : null))?.focus({ preventScroll: true });
  }

  /** Open a panel in place of any other; `false`, and why on the HUD, when it may not be. */
  function show(name, { station = null, ...given } = {}) {
    if (!makers[name]) return false;
    if (!lawful()) {
      if (game.gameState === 'playing' && !me().body.dead) toast('NOT WHILE THE ROOM IS LIVE');
      return false;
    }
    close({ quiet: true });
    refused = null;
    pointerDown = false;
    if (name === 'prep' && given.skill) skillNews = null;
    else if (name === 'prep') [gearNews, gearBetter] = [null, false];
    const panel = makers[name]({ sim, game, me, send, close, station, refresh: () => { if (open) open.shown = null; }, play, input, ...given });
    const body = el('div', { className: 'panel-body' });
    const frame = el('section', {
      className: `panel-frame ${panel.modal ? 'modal' : ''} ${name}`, role: 'dialog', 'aria-label': panel.title, data: { ui: 'panel', panel: name },
    }, body);
    open = { name, panel, station, frame, body, shown: null };
    root.append(frame);
    draw(true);
    firstIn(panel, body)?.focus({ preventScroll: true });
    play('open');
    return true;
  }

  /** Runs before the game hears a key. What a panel uses, and what would play the game behind it, stops here. */
  function onKeyDown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const { code } = event;
    const action = actionOf(code);
    if (!open) {
      // On the pause card that is Tab, which goes from button to button.
      if (action !== 'prep' || parent.querySelector('#pause:not([hidden])') || game.mode !== 'player' || game.gameState !== 'playing') return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) show('prep', skillNews ? { tab: 'skills', skill: skillNews } : gearNews ? { tab: 'gear', piece: gearNews } : {});
      return;
    }
    const typing = isTyping(event.target);
    if (open.panel.aiming?.() && AIMS.includes(action)) return;
    if (!open.panel.modal && !open.panel.holds && !typing && !ARROWS[code] && MOVES.includes(action)) return;
    event.stopPropagation();
    if (open.panel.key?.(event)) {
      event.preventDefault();
      return;
    }
    // In a season interact chooses, as it does on every other screen of one. On the show's floors it shuts what it opened.
    const chosen = document.activeElement;
    if (action === 'interact' && game.season && !typing && chosen?.tagName === 'BUTTON' && open.body.contains(chosen)) {
      event.preventDefault();
      if (!event.repeat) chosen.click();
      return;
    }
    if (code === 'Escape' || (!typing && !event.repeat && (action === 'prep' || action === 'interact'))) {
      event.preventDefault();
      if (!open.panel.escape?.()) close();
      return;
    }
    if (code === 'Tab') event.preventDefault();
    const way = ARROWS[code] ?? (open.panel.holds && WAYS[action]);
    if (way && !typing) {
      event.preventDefault();
      moveFocus(open.body, way);
    }
  }
  function onKeyUp(event) {
    // Letting go of a key held since before the panel opened must still reach the game.
    if (open && (event.code === 'Space' || event.code === 'Enter')) event.stopPropagation();
  }
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  root.addEventListener('pointerdown', () => { pointerDown = true; });
  // The click comes after the pointer is up, so the hold ends a moment later.
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => setTimeout(() => { pointerDown = false; }));

  // A piece waits in the pack: the next look opens on it, once. A better one comes before any other.
  const waits = ({ id, gearId, worn = false, over }) => {
    if (id !== game.localId || worn || (gearBetter && !over)) return;
    [gearNews, gearBetter] = [gearId, Boolean(over)];
  };
  game.events.on('gearGained', waits);
  game.events.on('gearAdvice', waits);

  // A skill without a key is in hand at the next look, before any gear: a skill key puts it on one.
  const keyed = ({ loadout, spare }, id) => loadout.includes(id) || spare.includes(id);
  game.events.on('skillLearned', ({ id, skillId }) => {
    if (id === game.localId && !keyed(me().sheet, skillId)) skillNews = skillId;
  });

  const mine = (handler) => (event) => {
    if (open && event.id === game.localId) handler(event);
  };
  game.events.on('commandDone', mine((event) => { open.panel.onDone?.(event); }));
  game.events.on('commandRejected', mine((event) => {
    refused = open.panel.onRefused?.(event) ?? refusalWords(event.reason);
    play('refused');
  }));

  return {
    root,
    show,
    close,
    get name() { return open?.name ?? null; },
    get modal() { return Boolean(open?.panel.modal); },
    /** Every frame, after the steps. */
    sync(seconds) {
      if (!open) return;
      if (!lawful() || !near(open.station)) {
        close();
        return;
      }
      open.panel.step?.(seconds);
      if (open) draw();
    },
  };
}

const REFUSALS = Object.freeze({
  live: 'Not while the room is live.',
  casting: 'Finish the cast first.',
  slots: 'That is not something you can put there.',
  gear: 'You do not have that to wear.',
  signed: 'You have already signed.',
  class: 'There is no such position.',
  not_offered: 'That one was not offered to you.',
  no_such: 'There is no such thing on file.',
  away: 'You have to be standing at it.',
  points: 'There are not that many points to spend.',
  amount: 'There is not that much gold.',
  gold: 'Not enough gold.',
  known: 'You already know that.',
  not_sold: 'That is not for sale here.',
  none: 'You do not have one.',
  worn: 'Take it off first.',
  no_price: 'Nobody here will buy that.',
  pack_full: 'Your pack holds no more of those.',
  not_video: 'There is nothing on it to watch.',
  wrong_slot: 'It does not go in that slot.',
  not_placed: 'That is not something to lob.',
  no_door: 'Stand at an open door with the Curtain up.',
  too_far: 'Too far. Aim nearer the door.',
  outside: 'Aim past the Curtain, inside the room.',
  blocked: 'Something is in the way there.',
  not_yet: 'Not enough Subscribers yet.',
  picked: 'That one is already picked.',
  owned: 'That is yours already.',
  untaught: 'Learn a skill by Coaching first.',
  short: 'Not enough Royalties.',
  no_slot: 'Every sponsor slot is taken. Drop one first.',
});

/** Why a command was refused, in plain words. */
export function refusalWords(reason) {
  return REFUSALS[reason] ?? 'Clause declines. No reason was given.';
}
