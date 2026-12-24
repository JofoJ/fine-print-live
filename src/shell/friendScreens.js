// The screens of a game for two: start one or join one by its code, say who you are, and
// wait at the table until both are ready. Nobody needs an account.

import { LOOK_PARTS } from '../game/looks.js';
import { RACES } from '../game/races.js';
import { CANNOT_REACH, createTable, relayUrl } from '../net/table.js';
import { button, el, heading } from './dom.js';
import { createModelPreview } from './modelPreview.js';
import { newContestantScreen } from './newContestantScreen.js';

const TOP_COLORS = LOOK_PARTS.find(({ key }) => key === 'color').colors;
const CODE_LENGTH = 5;

/** Which build this page is: two different ones would not play the same game. */
function buildOf(document) {
  const text = [...document.scripts].map((script) => script.textContent).join('');
  // Not `crypto.subtle`, which a page on a plain address in a home network does not have.
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}-${(hash >>> 0).toString(16)}`;
}

const friendSection = (screen, ...parts) => el('section', { className: 'friend', data: { screen } }, ...parts);

/** Start a game, or type a friend's code. */
function doorScreen({ code, problem, onStart, onJoin, onBack }) {
  const field = el('input', {
    name: 'code', value: code, maxLength: CODE_LENGTH, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'e.g. K7PXM',
  });
  const note = el('p', { className: 'message', role: 'alert', data: { ui: 'message' } }, problem);
  const start = button('start-table', 'Start a game', { className: 'primary' });
  const back = button('back', 'Back');
  start.addEventListener('click', onStart);
  back.addEventListener('click', onBack);
  const form = el('form', { noValidate: true },
    el('label', {}, el('span', { className: 'field-label' }, 'A friend’s code'), field),
    button('join-table', 'Join', { type: 'submit' }));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const typed = field.value.trim().toUpperCase();
    note.textContent = typed.length === CODE_LENGTH ? '' : `A code is ${CODE_LENGTH} letters and numbers.`;
    if (!note.textContent) onJoin(typed);
  });
  const title = heading('JOINT LIABILITY');
  return {
    section: friendSection('friend',
      el('header', {}, title, el('p', { className: 'tagline' }, 'Two contestants, one contract. Each of you is responsible for the other.')),
      el('div', { className: 'panel' }, el('p', {}, 'Get a code to send to a friend.'), start, el('hr'), form, note, back),
      el('p', { className: 'fine-print' }, 'No account is needed. The Show notes that friendship is not a recognized defense.')),
    focus: code || problem ? field : start,
  };
}

/** The table: who is here, the code to send, and Ready. */
function tableScreen({ seat, code, link, onReady, onLeave }) {
  const slots = [0, 1].map((index) => el('li', { data: { ui: 'seat', seat: index } }));
  const ready = button('ready', 'Ready', { className: 'primary', 'aria-pressed': 'false' });
  const leave = button('leave-table', 'Leave');
  const copy = button('copy-link', 'Copy link');
  const address = el('input', { name: 'link', value: link, readOnly: true, 'aria-label': 'Link for your friend' });
  const invite = el('div', { className: 'invite' },
    el('p', { className: 'code', data: { ui: 'code' } }, code),
    el('p', {}, 'Send your friend this link, or read them the code.'),
    el('div', { className: 'link' }, address, copy));
  const status = el('p', { className: 'empty', role: 'status', data: { ui: 'table-status' } });
  let isReady = false;

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link);
      copy.textContent = 'Copied';
    } catch {
      address.select(); // No clipboard on a plain address: one key does the rest.
      copy.textContent = 'Press copy';
    }
  });
  address.addEventListener('focus', () => address.select());
  ready.addEventListener('click', () => {
    isReady = !isReady;
    ready.setAttribute('aria-pressed', String(isReady));
    onReady(isReady);
  });
  leave.addEventListener('click', onLeave);

  const title = heading('CO-SIGNERS');
  const section = friendSection('table',
    el('header', {}, title),
    el('div', { className: 'panel' }, invite, el('ul', { className: 'seats' }, ...slots), status,
      el('div', { className: 'actions' }, ready, leave)),
    el('p', { className: 'fine-print' }, 'The floor does not stop for anybody while two are on it. Read your pockets somewhere safe.'));

  function show(players) {
    players.forEach((player, index) => {
      const slot = slots[index];
      slot.className = player ? '' : 'nobody';
      if (!player) {
        slot.replaceChildren('An empty chair');
        return;
      }
      const race = RACES[player.race]?.name;
      slot.style.setProperty('--top-color', TOP_COLORS[player.look.color]);
      slot.replaceChildren(
        el('span', {}, `${player.name}${race ? ` · ${race}` : ''}${index === seat ? ' (you)' : ''}`),
        el('strong', {}, player.ready ? 'READY' : 'reading the terms'));
    });
    const friend = players[1 - seat];
    invite.hidden = Boolean(friend);
    ready.disabled = !friend;
    if (!friend) {
      isReady = false;
      ready.setAttribute('aria-pressed', 'false');
    }
    if (!friend) status.textContent = 'Waiting for a friend to sign.';
    else if (!isReady) status.textContent = `${friend.name} is here. Press Ready when you are.`;
    else status.textContent = `Waiting for ${friend.name} to be ready.`;
  }
  return { section, focus: title, show };
}

/** Settles once, when both are ready: { seed, contestants, seat, table }. `code` is from a friend's link, or null. */
export function runFriendScreens({ root, code: linked, seed, location }) {
  return new Promise((resolve) => {
    let code = linked?.trim().toUpperCase() || null;
    let me = null;
    let table = null;
    const build = buildOf(document);
    let preview;
    const url = relayUrl(location);

    function modelPreview() {
      if (preview !== undefined) return preview;
      try {
        preview = createModelPreview();
      } catch (error) {
        console.error(error);
        preview = null;
      }
      return preview;
    }

    function show({ section, focus }) {
      root.replaceChildren(section);
      root.scrollTop = 0;
      focus.focus();
    }

    /** Back to the page for one, which is another address: this one has its own arithmetic. */
    const toFirstScreen = () => location.assign(location.pathname);

    function showDoor(problem = url ? '' : `${CANNOT_REACH} Open the game from its server’s address to play with a friend.`) {
      show(doorScreen({
        code: code ?? '',
        problem,
        onStart() { code = null; identify(); },
        onJoin(typed) { code = typed; identify(); },
        onBack: toFirstScreen,
      }));
    }

    /** Who one is, asked once. */
    function identify() {
      if (!url) {
        showDoor();
        return;
      }
      if (me) {
        sitDown();
        return;
      }
      show(newContestantScreen({
        preview: modelPreview(),
        portrait({ look, race }) {
          try {
            return modelPreview()?.portrait({ look, race }) ?? null;
          } catch (error) {
            console.error(error);
            return null; // The button has its words.
          }
        },
        createLabel: code ? 'Join the game' : 'Get a code',
        async onCreate(choices) {
          me = choices;
          sitDown();
          return null;
        },
        async onBack() { showDoor(''); },
      }));
    }

    function sitDown() {
      root.replaceChildren(el('p', { className: 'screen-note', role: 'status' }, 'Finding you both a table…'));
      let view = null;
      const stop = (problem) => {
        table?.leave();
        table = null;
        showDoor(problem);
      };
      table = createTable({
        url,
        build,
        me,
        on: {
          seated({ code: given, seat }) {
            const link = new URL(location.pathname, location.href);
            link.search = `?join=${given}`;
            view = tableScreen({
              seat, code: given, link: link.href, onReady: (on) => table.ready(on), onLeave: () => stop(''),
            });
            show(view);
          },
          lobby: (players) => view?.show(players),
          refused: stop,
          lost: stop,
          start({ seed: agreed, seat, players }) {
            preview?.dispose(); // the floor has a renderer of its own
            resolve({ seed: agreed, contestants: players, seat, table });
          },
        },
      });
      if (code) table.join(code);
      else table.host(seed || undefined);
    }

    if (code) identify();
    else showDoor();
  });
}
