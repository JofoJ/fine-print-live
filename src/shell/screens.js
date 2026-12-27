// The screens before the floor, and the way between them. The first one lets a walk-on
// through with no account, by way of New Contestant. With one it is Sign in, then Contestants on
// File, with New Contestant beside it, and File Unavailable for when the list cannot be had.
// Every change of screen is made here. What is on file is kept by `accountFile.js`, and
// the browser's Back and Forward are heard through `historyStep.js`.

import { MAX_CONTESTANTS } from '../game/validation.js';
import { createAccountFile } from './accountFile.js';
import { el } from './dom.js';
import { createHistoryStep } from './historyStep.js';
import { createModelPreview } from './modelPreview.js';
import { newContestantScreen } from './newContestantScreen.js';
import { rosterScreen, unfitReason } from './rosterScreen.js';
import { signInScreen } from './signInScreen.js';
import { tryAgainScreen } from './tryAgainScreen.js';
import { createWalkOn, numberedName } from './walkOn.js';

/** How large the model stands on New Contestant, in CSS pixels. */
const MODEL = Object.freeze({ width: 300, height: 410 });

/**
 * Settles once, on "Sign here" or for a walk-on: { seed, contestant: { name, race, look } }. A blank `seed` asks for a new one.
 * `startNew` opens on New Contestant for somebody with no account, who has just finished with the last one.
 */
export function runScreens({ root, api, initialSeed, storage = null, startNew = false, onSeason = null, onReel = null, onFriend = null }) {
  return new Promise((resolve) => {
    const file = createAccountFile(api);
    let picked = null;
    let seed = initialSeed;
    const walkOn = createWalkOn(storage);
    let walkingOn = false; // New Contestant is for somebody with no account
    let creating = false; // a new contestant is out and its answer is not in

    /** The one preview, which takes a moment to make: not before there is somebody to draw. Null if it cannot be made. */
    let preview;
    function modelPreview() {
      if (preview === undefined) {
        try {
          preview = createModelPreview(MODEL);
        } catch (error) {
          console.error(error);
          preview = null;
        }
      }
      return preview;
    }

    function portrait({ look, race }) {
      try {
        return modelPreview()?.portrait({ look, race }) ?? null;
      } catch (error) {
        console.error(error);
        return null;
      }
    }

    /** A screen is { section, focus }, where `focus` is what has the focus when it opens. */
    function show({ section, focus }) {
      root.replaceChildren(section);
      root.scrollTop = 0;
      focus.focus();
    }
    const isOpen = (name) => root.firstElementChild?.dataset.screen === name;

    const step = createHistoryStep({
      onBack() {
        // While a contestant is being made its answer comes first, and `onCreate` goes back then.
        if (isOpen('new-contestant') && !creating) leaveNewContestant();
      },
      onForward() {
        if (isOpen('roster') && file.contestants.length < MAX_CONTESTANTS) showNewContestant();
        // Anywhere else the step leads nowhere, so it is taken back.
        else if (!isOpen('new-contestant')) step.leave();
      },
    });

    /** Asks the server for the file and shows it, or what went wrong. `quiet` is for a player who has pressed nothing. */
    async function openFile({ quiet = false } = {}) {
      walkingOn = false;
      const result = await file.load();
      picked = null;
      if (result.ok) showRoster();
      else if (result.error === 'bad_token') showSignIn(quiet ? '' : result.message);
      else showTryAgain(result.message);
    }

    function signOut() {
      // The page has forgotten the sign-in already; the server can take its time.
      api.logout();
      showSignIn();
    }

    /** To the floor, with nothing sent to the server. */
    function goOn({ seed: chosen, contestant, known = false }) {
      step.end();
      preview?.dispose(); // the floor has a renderer of its own
      resolve({ seed: chosen, contestant, known });
    }

    function showSignIn(message = '') {
      walkingOn = false;
      const last = walkOn.last();
      show(signInScreen({
        message,
        last,
        portrait,
        onAgain: () => goOn({ seed: null, contestant: last, known: true }),
        onPlay: walkOnAnew,
        onSeason,
        onReel,
        onFriend,
        /** `how` is 'login' or 'register'. Gives the message to show, or null once the next screen is up. */
        async onSubmit(how, name, password) {
          const result = await api[how](name, password);
          if (!result.ok) return result.message;
          await openFile();
          return null;
        },
      }));
    }

    function showTryAgain(message) {
      show(tryAgainScreen({ message, onRetry: () => openFile(), onSignOut: signOut }));
    }

    /** `message` is good news and `problem` is bad; there is one at most. */
    function showRoster({ message = '', problem = '' } = {}) {
      try {
        // The list may have been read again since the pick, and then its contestants are new objects.
        picked = file.contestants.find(({ id }) => id === picked?.id) ?? null;
        show(rosterScreen({
          username: file.username,
          contestants: file.contestants,
          picked,
          seed,
          message,
          problem,
          portrait,
          onPick(contestant) { picked = contestant; },
          onSeed(text) { seed = text; },
          onNew: showNewContestant,
          onSignOut: signOut,
          onStart() {
            const { name, race, look } = picked;
            goOn({ seed: seed.trim(), contestant: { name, race, look } });
          },
        }));
      } catch (error) {
        console.error(error);
        showTryAgain('Something went wrong.');
      }
    }

    /** Back to where New Contestant was opened from. */
    function leaveNewContestant() {
      if (walkingOn) showSignIn();
      else showRoster();
    }

    function showNewContestant() {
      show(newContestantScreen({
        preview: modelPreview(),
        portrait,
        walkOn: walkingOn,
        async onBack() {
          await step.leave();
          leaveNewContestant();
        },
        /** Gives the message to show, or null once another screen is up. */
        async onCreate(choices) {
          if (walkingOn) {
            const contestant = { ...choices, name: choices.name || numberedName(Math.random) };
            walkOn.keep(contestant);
            goOn({ seed: null, contestant });
            return null;
          }
          creating = true;
          const result = await file.add(choices);
          const signedOut = result.error === 'bad_token';
          // Not made: stay with the choices, unless the player has gone back meanwhile.
          const stays = !result.ok && !signedOut && step.isHere();
          if (!stays) await step.leave();
          creating = false;
          if (stays) return result.message;

          if (result.ok) {
            picked = unfitReason(result.value) ? null : result.value;
            showRoster({ message: `${result.value.name} is on file.` });
          } else if (signedOut) {
            showSignIn(result.message);
          } else {
            showRoster({ problem: result.message });
          }
          return null;
        },
      }));
      step.enter();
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

    function walkOnAnew() {
      walkingOn = true;
      showNewContestant();
    }

    async function open() {
      if (api.hasToken()) {
        root.replaceChildren(el('p', { className: 'screen-note', role: 'status' }, 'Finding your file…'));
      }
      // A reload on New Contestant keeps its step but not its screen.
      await step.leave();
      if (api.hasToken()) await openFile({ quiet: true });
      else if (startNew) walkOnAnew();
      else showSignIn();
    }
    open();
  });
}
