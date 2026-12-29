// Commercial Break: the menu Escape (or Start on a pad) opens over the floor. The Show
// cuts away, the floor waits, and the contestant can change the settings, read the
// controls or forfeit. The menu owns no rules: it says when it opens and closes, and the
// shell stops stepping the floor while it is open.

import { el } from './dom.js';
import { SETTINGS, shown, stepped } from './settings.js';

const FORFEIT_ARMED_MS = 3000;
const FORFEIT_MIN_GAP_MS = 250;

/** What each control does, as the floor reads it. */
const KEYS = Object.freeze([
  ['Move', 'W A S D or the arrows'],
  ['Attack', 'J, F or left click'],
  ['Dodge', 'Space'],
  ['Restorative', 'Q'],
  ['Interact', 'E'],
  ['Skills', '1 2 3 4'],
  ['Gadget', '5'],
  ['Commercial break', 'Esc'],
]);
const PAD = Object.freeze([
  ['Move', 'Left stick or d-pad'],
  ['Attack', 'A / Cross'],
  ['Dodge', 'B / Circle'],
  ['Restorative', 'X / Square'],
  ['Interact', 'Y / Triangle'],
  ['Commercial break', 'Start / Options'],
]);

/** Standard-layout pad buttons the menu reads. */
const PAD_BUTTON = Object.freeze({ confirm: 0, back: 1, up: 12, down: 13, left: 14, right: 15, start: 9 });

function menuButton(ui, text, props = {}) {
  return el('button', { type: 'button', className: 'pause-row', data: { ui }, ...props }, text);
}

/**
 * `canPause()` says whether the floor can be paused now; `onChange(open)` hears every
 * opening and closing; `onForfeit()` leaves the floor. `now()` is the wall clock in ms.
 */
export function createPauseMenu({
  settings, canPause, onChange = () => {}, onForfeit = () => {}, now = () => performance.now(), parent = document.body,
}) {
  const view = el('div', { className: 'pause-body' });
  const title = el('h2', { id: 'pause-title' }, 'Commercial Break');
  const foot = el('p', { className: 'pause-foot' });
  const root = el('div', {
    id: 'pause', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pause-title', data: { ui: 'pause' },
  },
  el('div', { className: 'pause-card' },
    el('div', { className: 'pause-chyron' },
      el('span', { className: 'pause-tag' }, 'Off air'),
      title),
    view,
    foot));
  parent.append(root);

  let open = false;
  let screen = 'main';
  let forfeitArmedAt = null;
  let lastFocus = { main: 0, settings: 0 };
  let padHeld = [];

  const rows = () => [...view.querySelectorAll('.pause-row')];

  function focusRow(index) {
    const all = rows();
    if (all.length === 0) return;
    const at = ((index % all.length) + all.length) % all.length;
    all[at].focus();
    lastFocus[screen] = at;
  }

  function focusedIndex() {
    return rows().indexOf(document.activeElement);
  }

  function showMain() {
    screen = 'main';
    forfeitArmedAt = null;
    const resume = menuButton('resume', 'Back to the show', { className: 'pause-row primary' });
    const settingsButton = menuButton('settings', 'Settings');
    const controls = menuButton('controls', 'Controls');
    const forfeit = menuButton('forfeit', 'Forfeit the episode', { className: 'pause-row danger' });
    resume.addEventListener('click', () => close());
    settingsButton.addEventListener('click', () => showSettings());
    controls.addEventListener('click', () => showControls());
    forfeit.addEventListener('click', () => {
      const time = now();
      const gap = forfeitArmedAt === null ? 0 : time - forfeitArmedAt;
      // A second press, not the same one held: it must come a moment after the first.
      if (forfeitArmedAt !== null && gap >= FORFEIT_MIN_GAP_MS && gap <= FORFEIT_ARMED_MS) {
        onForfeit();
        return;
      }
      forfeitArmedAt = time;
      forfeit.textContent = 'Press again to forfeit';
      forfeit.dataset.armed = 'true';
      setTimeout(() => {
        if (forfeitArmedAt === time && forfeit.isConnected) {
          forfeitArmedAt = null;
          forfeit.textContent = 'Forfeit the episode';
          delete forfeit.dataset.armed;
        }
      }, FORFEIT_ARMED_MS);
    });
    view.replaceChildren(
      el('p', { className: 'pause-clause' }, 'Clause: “The floor will wait. The audience will not.”'),
      el('div', { className: 'pause-rows' }, resume, settingsButton, controls, forfeit));
    foot.textContent = 'Esc  back to the show  ·  ↑ ↓  choose  ·  Enter  select';
    focusRow(lastFocus.main);
  }

  function settingRow(setting) {
    const value = el('span', { className: 'pause-value', data: { ui: 'setting-value' } });
    const row = menuButton('setting', '', { data: { ui: 'setting', key: setting.key } });
    const less = el('span', { className: 'pause-step', data: { step: '-1' }, 'aria-hidden': 'true' }, '◀');
    const more = el('span', { className: 'pause-step', data: { step: '1' }, 'aria-hidden': 'true' }, '▶');
    row.append(el('span', { className: 'pause-label' }, setting.label), el('span', { className: 'pause-control' }, less, value, more));
    function draw() {
      const text = shown(setting.key, settings.get(setting.key));
      value.textContent = text;
      row.setAttribute('aria-label', `${setting.label}: ${text}`);
    }
    row.step = (direction) => {
      settings.set(setting.key, stepped(setting.key, settings.get(setting.key), direction));
      draw();
    };
    row.addEventListener('click', (event) => {
      const at = event.target.closest?.('[data-step]');
      row.step(at ? Number(at.dataset.step) : 1);
    });
    draw();
    return row;
  }

  function backButton() {
    const back = menuButton('back', 'Back');
    back.addEventListener('click', () => showMain());
    return back;
  }

  function showSettings() {
    screen = 'settings';
    const note = settings.saved ? [] : [el('p', { className: 'pause-note', role: 'status' },
      'This browser keeps no settings, so these last until the page is closed.')];
    view.replaceChildren(
      el('h3', {}, 'Settings'),
      el('div', { className: 'pause-rows' }, ...SETTINGS.map(settingRow), backButton()),
      ...note);
    foot.textContent = 'Esc  back  ·  ↑ ↓  choose  ·  ← →  change';
    focusRow(lastFocus.settings);
  }

  function table(caption, entries) {
    return el('table', { className: 'pause-keys' },
      el('caption', {}, caption),
      el('tbody', {}, ...entries.map(([what, keys]) => el('tr', {}, el('th', { scope: 'row' }, what), el('td', {}, keys)))));
  }

  function showControls() {
    screen = 'controls';
    view.replaceChildren(
      el('h3', {}, 'Controls'),
      el('div', { className: 'pause-tables' }, table('Keyboard and mouse', KEYS), table('Controller', PAD)),
      el('div', { className: 'pause-rows' }, backButton()));
    foot.textContent = 'Esc  back';
    focusRow(0);
  }

  function show() {
    if (open || !canPause()) return false;
    open = true;
    root.hidden = false;
    lastFocus = { main: 0, settings: 0 };
    showMain();
    onChange(true);
    return true;
  }

  function close() {
    if (!open) return false;
    open = false;
    root.hidden = true;
    forfeitArmedAt = null;
    document.activeElement?.blur?.();
    onChange(false);
    return true;
  }

  /** Escape, or B on a pad: a level back, and out from the top. */
  function back() {
    if (screen === 'main') close();
    else showMain();
  }

  function step(direction) {
    const row = rows()[focusedIndex()];
    row?.step?.(direction);
  }

  function onKeyDown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    // A held key acts once: auto-repeat would open and close the break, or click on.
    if (event.repeat && (event.code === 'Escape' || (open && (event.code === 'Enter' || event.code === 'Space' || event.code === 'NumpadEnter')))) {
      event.preventDefault();
      return;
    }
    if (open && event.code === 'Tab') {
      // The break is modal: Tab goes round its own rows.
      event.preventDefault();
      const at = focusedIndex();
      focusRow(at < 0 ? 0 : at + (event.shiftKey ? -1 : 1));
      return;
    }
    if (event.code === 'Escape') {
      event.preventDefault();
      if (open) back();
      else show();
      return;
    }
    if (!open) return;
    const moves = { ArrowUp: -1, ArrowDown: 1 };
    if (event.code in moves) {
      event.preventDefault();
      const at = focusedIndex();
      focusRow(at < 0 ? 0 : at + moves[event.code]);
    } else if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
      step(event.code === 'ArrowLeft' ? -1 : 1);
    }
  }
  // In the capture phase, so a repeated Enter is stopped before the focused button clicks.
  window.addEventListener('keydown', onKeyDown, true);

  /** Reads the pad once a frame: Start opens and closes, and the d-pad and face buttons drive the menu. */
  function pollPad(pad) {
    const pressed = (index) => Boolean(pad?.buttons?.[index]?.pressed);
    const fresh = (index) => pressed(index) && !padHeld[index];
    const edges = {};
    for (const [name, index] of Object.entries(PAD_BUTTON)) edges[name] = fresh(index);
    padHeld = Array.from(pad?.buttons ?? [], (button) => Boolean(button?.pressed));
    if (edges.start) {
      if (open) close();
      else show();
      return;
    }
    if (!open) return;
    if (edges.back) back();
    else if (edges.up || edges.down) {
      const at = focusedIndex();
      focusRow(at < 0 ? 0 : at + (edges.up ? -1 : 1));
    } else if (edges.left || edges.right) step(edges.left ? -1 : 1);
    else if (edges.confirm) rows()[focusedIndex()]?.click();
  }

  return {
    open: show,
    close,
    back,
    pollPad,
    get isOpen() {
      return open;
    },
    getInfo: () => ({ open, screen, settings: settings.all(), saved: settings.saved }),
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      root.remove();
    },
  };
}
