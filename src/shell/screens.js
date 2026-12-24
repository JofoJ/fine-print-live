// The screens before the floor, and the way between them:
// Sign in, then Contestants on File, with New Contestant beside it.

import { el } from './dom.js';
import { createModelPreview } from './modelPreview.js';
import { newContestantScreen } from './newContestantScreen.js';
import { rosterScreen } from './rosterScreen.js';
import { signInScreen } from './signInScreen.js';

/** Settles once, on "Sign here": { seed, contestant: { name, race, look } }. A blank `seed` asks for a new one. */
export function runScreens({ root, api, initialSeed }) {
  return new Promise((resolve) => {
    let username = '';
    let contestants = [];
    let picked = null;
    let seed = initialSeed;

    /** The one preview, which takes a moment to make: not before there is somebody to draw. Null if it cannot be made. */
    let preview;
    function modelPreview() {
      if (preview === undefined) preview = createModelPreview();
      return preview;
    }

    /** A screen is { section, focus }, where `focus` is what has the focus when it opens. */
    function show({ section, focus }) {
      root.replaceChildren(section);
      root.scrollTop = 0;
      focus.focus();
    }

    async function loadRoster() {
      const result = await api.listContestants();
      if (result.ok) {
        ({ username, contestants } = result.value);
        picked = null;
        showRoster();
      }
      return result;
    }

    function showSignIn(message = '') {
      show(signInScreen({
        message,
        /** `how` is 'login' or 'register'. Gives the message to show, or null once the next screen is up. */
        async onSubmit(how, name, password) {
          let result = await api[how](name, password);
          if (result.ok) result = await loadRoster();
          return result.ok ? null : result.message;
        },
      }));
    }

    function showRoster(message = '') {
      show(rosterScreen({
        username,
        contestants,
        picked,
        seed,
        message,
        portrait: ({ look, race }) => modelPreview()?.portrait({ look, race }) ?? null,
        onPick(contestant) { picked = contestant; },
        onSeed(text) { seed = text; },
        onNew: showNewContestant,
        onSignOut() {
          // The page has forgotten the sign-in already; the server can take its time.
          api.logout();
          showSignIn();
        },
        onStart() {
          preview?.dispose(); // the floor has a renderer of its own
          const { name, race, look } = picked;
          resolve({ seed: seed.trim(), contestant: { name, race, look } });
        },
      }));
    }

    function showNewContestant() {
      show(newContestantScreen({
        preview: modelPreview(),
        onBack: () => showRoster(),
        /** Gives the message to show, or null once another screen is up. */
        async onCreate(choices) {
          const result = await api.createContestant(choices);
          if (result.ok) {
            picked = result.value;
            contestants = [...contestants, picked];
            showRoster(`${picked.name} is on file.`);
            return null;
          }
          if (result.error === 'bad_token') {
            api.logout();
            showSignIn(result.message);
            return null;
          }
          return result.message;
        },
      }));
    }

    // The second press of a double click must not land on the screen the first one opened.
    let clickedOn = null;
    root.addEventListener('click', (event) => {
      if (event.detail <= 1) {
        clickedOn = root.firstChild;
      } else if (clickedOn !== root.firstChild) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);

    if (!api.hasToken()) {
      showSignIn();
      return;
    }
    root.replaceChildren(el('p', { className: 'screen-note', role: 'status' }, 'Finding your file…'));
    loadRoster().then((result) => {
      if (!result.ok) showSignIn(result.error === 'bad_token' ? '' : result.message);
    });
  });
}
