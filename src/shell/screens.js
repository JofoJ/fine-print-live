// The screens before the floor, and the way between them. The first one lets a walk-on
// through with no account, by way of New Contestant. With one it is Sign in, then Worlds Under
// Contract. A new world, or a friend's, goes on to Contestants on File, with New Contestant beside
// it. File Unavailable is for when a list cannot be had. Every change of screen is made here. What
// is on file is kept by `worldFile.js` and `accountFile.js`, and the browser's Back and Forward are
// heard through `historyStep.js`.

import { MAX_CONTESTANTS } from '../game/validation.js';
import { createAccountFile } from './accountFile.js';
import { linkToWorld } from './copyLink.js';
import { el } from './dom.js';
import { showFinding } from './friendScreens.js';
import { createHistoryStep } from './historyStep.js';
import { createLastSave } from './lastSave.js';
import { createModelPreview } from './modelPreview.js';
import { newContestantScreen } from './newContestantScreen.js';
import { rosterScreen, unfitReason } from './rosterScreen.js';
import { signInScreen } from './signInScreen.js';
import { tabStorage } from './storage.js';
import { tryAgainScreen } from './tryAgainScreen.js';
import { createWalkOn, numberedName } from './walkOn.js';
import { createWorldFile } from './worldFile.js';
import { worldsScreen } from './worldsScreen.js';

/** How large the model stands on New Contestant, in CSS pixels. */
const MODEL = Object.freeze({ width: 300, height: 410 });

/**
 * Settles once, on going into a world or for a walk-on: { seed, contestant: { name, race, look }, known, world }.
 * `world` is the Visit, or null for a walk-on, whose null `seed` asks for a new one.
 * `startNew` opens on New Contestant for somebody with no account, who has just finished with the last one.
 * `worldCode` is a friend's, from a link, or null.
 * `onTable(code)` goes to a saved world's table, which is another page.
 */
export function runScreens({
  root, api, initialSeed, storage = null, startNew = false, worldCode = null, onSeason = null, onReel = null, onFriend = null, onTable, onSettings,
}) {
  return new Promise((resolve) => {
    const file = createAccountFile(api);
    const worldFile = createWorldFile(api, { lastSave: createLastSave(tabStorage()) });
    let picked = null;
    let seed = initialSeed;
    const walkOn = createWalkOn(storage);
    let walkingOn = false; // New Contestant is for somebody with no account
    let creating = false; // a new contestant is out and its answer is not in
    let asking = false; // Contestants on File has a request out
    let waiting = worldCode; // the code of a friend's world to join, which outlasts a sign-in
    let joining = null; // that world, { code, floor, names }, once the server has been asked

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
        return modelPreview()?.face({ look, race }) ?? null;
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
        if (isOpen('roster') && !asking && file.contestants.length < MAX_CONTESTANTS) showNewContestant();
        // Anywhere else the step leads nowhere, so it is taken back.
        else if (!isOpen('new-contestant')) step.leave();
      },
    });

    /** What a player sees on signing in. `quiet` is for one who has pressed nothing. */
    async function openFirst({ quiet = false } = {}) {
      if (!waiting) {
        await openWorlds({ quiet });
        return;
      }
      const code = waiting;
      const refused = await openWaiting({ quiet });
      if (refused?.error === 'offline') {
        showTryAgain(refused.message, openFirst);
      } else if (refused) {
        letGo();
        await openWorlds({ typed: code, problem: refused.message });
      }
    }

    /** Nobody is waiting to join any more. */
    function letGo() {
      waiting = null;
      joining = null;
    }

    /** Asks the server for the worlds and shows them, or what went wrong. `shown` is what goes to `worldsScreen` with them. */
    async function openWorlds({ quiet = false, ...shown } = {}) {
      walkingOn = false;
      const result = await worldFile.load();
      if (result.ok) showWorlds(shown);
      else if (result.error === 'bad_token') showSignIn(quiet ? '' : result.message);
      else showTryAgain(result.message, () => openWorlds({ focusOn: shown.focusOn, typed: shown.typed }));
    }

    /** The table is another page, and one without the sign-in would ask for it and lead back here, round and round. */
    const canSit = () => api.isStored();

    /** To a world's table. Nothing on this page may be pressed while the browser is on its way. */
    function sitDown(code) {
      if (!canSit()) {
        waiting = code; // As with a friend's link, the sign-in leads on to it.
        showSignIn('This browser no longer has your sign-in. Sign in again to sit down.', { invited: false });
        return;
      }
      showFinding(root);
      onTable(code);
    }

    /**
     * Looks the waiting code up: a member goes to its table if somebody waits there, and else is shown the world on
     * the list. Anybody else picks who joins it.
     * `problem` is what to say to whoever picks. Gives the refusal, or null once another screen is up.
     */
    async function openWaiting({ quiet = false, problem = '' } = {}) {
      const result = await api.lookUpWorld(waiting);
      if (result.error === 'bad_token') {
        showSignIn(quiet ? '' : result.message);
        return null;
      }
      if (!result.ok) return result;
      const { code, floor, names, finished, member, table } = result.value;
      // To sign for it would put a world on the list that has no way in.
      if (finished && !member) return { ok: false, error: 'finished', message: 'That world is finished.' };
      if (member) {
        letGo();
        if (table && !finished && canSit()) sitDown(code);
        else await openWorlds({ focusOn: code });
      } else {
        joining = { code, floor, names };
        await openFile({ problem });
      }
      return null;
    }

    /** Asks the server for the contestants and shows them, or what went wrong. `problem` is what to say with them. */
    async function openFile({ problem = '' } = {}) {
      walkingOn = false;
      const result = await file.load();
      picked = null;
      if (result.ok) showRoster({ problem });
      else if (result.error === 'bad_token') showSignIn(result.message);
      else showTryAgain(result.message, openFile);
    }

    /** Goes into a world this account has signed for. Gives the refusal, or null once another screen is up. */
    async function goIn(code) {
      const result = await worldFile.enter(code);
      if (result.ok) {
        const { world, members, local } = result.value;
        const { name, race, look } = members[local];
        goOn({ seed: world.seed, contestant: { name, race, look }, world: result.value });
      } else if (result.error === 'bad_token') {
        showSignIn(result.message);
      } else {
        return result;
      }
      return null;
    }

    /** Signs the picked contestant for a new world, or the friend's, and goes in. Gives the message to show, or null. */
    async function sign() {
      const signed = joining
        ? await api.joinWorld({ code: joining.code, contestant: picked.id })
        : await worldFile.make({ contestant: picked, seed: seed.trim() });
      if (signed.ok) {
        const { code } = signed.value;
        const isFriends = joining !== null;
        letGo();
        // Whoever sent the link may be waiting.
        if (isFriends && canSit() && (await api.lookUpWorld(code)).value?.table) {
          sitDown(code);
          return null;
        }
        const refused = await goIn(code);
        // It is on the list by now. Here a second press would make a second one.
        if (refused) await openWorlds({ focusOn: code, problem: refused.message });
        return null;
      }
      if (signed.error === 'bad_token') {
        showSignIn(signed.message);
        return null;
      }
      // Perhaps joined already, and the answer was lost. If not, the pick is no good.
      if (joining && signed.error === 'invalid') return (await openWaiting({ problem: signed.message }))?.message ?? null;
      return signed.message;
    }

    function signOut() {
      // The page has forgotten the sign-in already; the server can take its time.
      api.logout();
      showSignIn();
    }

    /** To the floor. */
    function goOn({ seed: chosen, contestant, known = false, world = null }) {
      step.end();
      preview?.dispose(); // the floor has a renderer of its own
      resolve({ seed: chosen, contestant, known, world });
    }

    function showSignIn(message = '', { invited = waiting !== null } = {}) {
      walkingOn = false;
      const last = walkOn.last();
      show(signInScreen({
        message,
        invited,
        last,
        portrait,
        onAgain: () => goOn({ seed: null, contestant: last, known: true }),
        onPlay: walkOnAnew,
        onSeason,
        onReel,
        onFriend,
        onSettings,
        /** `how` is 'login' or 'register'. Gives the message to show, or null once the next screen is up. */
        async onSubmit(how, name, password) {
          const result = await api[how](name, password);
          if (!result.ok) return result.message;
          await openFirst();
          return null;
        },
      }));
    }

    /** `retry` gives a promise that settles once a screen is up. */
    function showTryAgain(message, retry) {
      show(tryAgainScreen({ message, onRetry: () => retry(), onSignOut: signOut }));
    }

    /** `shown` is { focusOn, typed, message, problem }, each as `worldsScreen` has it. */
    function showWorlds(shown) {
      /** Contestants on File, for a new world. */
      async function startWorld(chosen) {
        letGo();
        seed = chosen;
        await openFile();
        return null;
      }
      /** The message to show for a refusal. A world left or finished somewhere else is put right on the list too. */
      async function heard(code, refused) {
        if (!['no_world', 'finished'].includes(refused?.error)) return refused?.message ?? null;
        await openWorlds({ focusOn: code, problem: refused.message });
        return null;
      }
      try {
        show(worldsScreen({
          ...shown,
          username: worldFile.username,
          worlds: worldFile.worlds,
          linkTo: linkToWorld,
          onFriend: canSit() ? sitDown : null,
          onNew: () => startWorld(initialSeed),
          onSameSeed: startWorld,
          onSignOut: signOut,
          onSettings,
          onSeason,
          onEnter: async (code) => heard(code, await goIn(code)),
          async onLeave(code) {
            const result = await worldFile.leave(code);
            if (result.ok) await openWorlds({ message: `You have left ${code}. The Show has stopped forwarding your mail.` });
            else if (result.error === 'bad_token') showSignIn(result.message);
            else return heard(code, result);
            return null;
          },
          async onJoin(code) {
            waiting = code;
            const refused = await openWaiting();
            if (refused) letGo(); // It is in the field still.
            return refused?.message ?? null;
          },
        }));
      } catch (error) {
        console.error(error);
        showTryAgain('Something went wrong.', openWorlds);
      }
    }

    /** Contestants on File waits for `work`, and the browser's Forward leads nowhere meanwhile. */
    const asked = (work) => async () => {
      asking = true;
      try {
        return await work();
      } finally {
        asking = false;
      }
    };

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
          joining,
          message,
          problem,
          portrait,
          onPick(contestant) { picked = contestant; },
          onSeed(text) { seed = text; },
          onNew: showNewContestant,
          onSignOut: signOut,
          onSettings,
          onStart: asked(sign),
          onBack: asked(async () => {
            letGo();
            await openWorlds();
            return null;
          }),
        }));
      } catch (error) {
        console.error(error);
        showTryAgain('Something went wrong.', openFile);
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
      letGo();
      walkingOn = true;
      showNewContestant();
    }

    async function open() {
      if (api.hasToken()) {
        root.replaceChildren(el('p', { className: 'screen-note', role: 'status' }, 'Finding your file…'));
      }
      // A reload on New Contestant keeps its step but not its screen.
      await step.leave();
      if (api.hasToken()) await openFirst({ quiet: true });
      else if (startNew && !waiting) walkOnAnew();
      else showSignIn();
    }
    open();
  });
}
