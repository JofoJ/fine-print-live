// Files a visit's saves with the server and keeps the visit from lapsing. One save is out at a time and
// only the newest waits behind it. `state` is 'filed', 'filing', 'failing' or 'lost'; 'lost' is for good.

const RETRY_MS = 10_000;
/** Well inside the 90 seconds after which the server lets a visit lapse. */
const SPEAK_MS = 30_000;
/** How long a save may be out before it counts as not filed. */
const SLOW_MS = 3_000;
/** The answers that say this page's visit is over. Any other failure is tried again. */
export const LOSES = ['replaced', 'no_world'];

/** `lastSave` is from lastSave.js, for the page after this one, or null. */
export function createWorldKeeper({
  api, code, key, onChange, lastSave = null, setTimer = setTimeout, clearTimer = clearTimeout,
}) {
  let state = 'filed';
  let problem = null; // The last failure's error, until a save is filed.
  let newest = null; // { record } not yet filed.
  let out = false;
  let slow = false; // The save that is out has been for SLOW_MS.
  let slowing = null;
  let retrying = null;
  let speaking = null;
  let lostWith = null;
  let closing = null;
  let lastSent = null; // the number of the save sent with the end of the visit

  const over = () => closing !== null || state === 'lost';

  function change(next) {
    if (next === state) return;
    state = next;
    // A fault in what is shown must not stop the filing.
    try {
      onChange(state);
    } catch (error) {
      console.error(error);
    }
  }

  /** The save that was out is answered, or no longer matters. */
  function endWait() {
    clearTimer(slowing);
    slow = false;
  }

  function stop() {
    endWait();
    clearTimer(retrying);
    clearTimer(speaking);
  }

  function lose(answer) {
    lostWith = answer;
    problem = null;
    stop();
    change('lost');
  }

  async function file() {
    clearTimer(retrying);
    const sending = newest;
    out = true;
    slowing = setTimer(() => { slow = true; }, SLOW_MS);
    const answered = api.saveVisit({ code, key, save: sending.record });
    change('filing');
    const answer = await answered;
    out = false;
    if (over()) return;
    endWait();
    // 'old' says the server has this one or a later one.
    if (answer.ok || answer.error === 'old') {
      problem = null;
      if (newest === sending) newest = null;
      if (newest) file();
      else change('filed');
    } else if (LOSES.includes(answer.error)) {
      lose(answer);
    } else {
      problem = answer.error;
      // Set before onChange hears of it, so that a close from there clears it.
      retrying = setTimer(file, RETRY_MS);
      change('failing');
    }
  }

  // On its own clock, whatever is being sent: a save that is turned away renews no visit.
  async function speak() {
    speaking = setTimer(speak, SPEAK_MS);
    const answer = await api.keepVisit({ code, key });
    if (!over() && !answer.ok && LOSES.includes(answer.error)) lose(answer);
  }

  /** The page may be gone before the answer comes, so the save is remembered first. */
  async function end(save) {
    if (save && lastSave) {
      lastSent = save.world.saves;
      lastSave.remember(code, lastSent);
    }
    const answer = await api.endVisit({ code, key, save });
    // After a refusal it stays: a page on its way out tells nobody, so the next one does.
    if (answer.ok || answer.error === 'old') letGo();
    return answer;
  }

  /** The next page has no need to ask for the last save. */
  function letGo() {
    if (lastSent !== null) lastSave.forget(code, lastSent);
  }

  speaking = setTimer(speak, SPEAK_MS);

  return {
    get state() {
      return state;
    },
    /** Whether something is not filed that should be. `state` does not say: each save made meanwhile is 'filing' at first. */
    get behind() {
      return slow || problem !== null;
    },
    /** Why the last save was not filed, as the server's error, or null. */
    get problem() {
      return problem;
    },

    save(record) {
      if (over()) return;
      newest = { record };
      if (!out) file();
    },

    /** Runs in `pagehide`, so the request is made before this returns. */
    close(record = null) {
      if (closing) return closing;
      stop();
      closing = state === 'lost'
        ? Promise.resolve(lostWith)
        : end(record ?? newest?.record ?? null);
      return closing;
    },

    /** The player has been told that the last save was not filed, so the next page does not say it again. */
    told: letGo,
  };
}
