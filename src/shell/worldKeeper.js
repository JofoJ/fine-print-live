// Files a visit's saves with the server and keeps the visit from lapsing. One save is out at a time and
// only the newest waits behind it. `state` is 'filed', 'filing', 'failing' or 'lost'; 'lost' is for good.

const RETRY_MS = 10_000;
/** Well inside the 90 seconds after which the server lets a visit lapse. */
const SPEAK_MS = 30_000;
/** The answers that say this page's visit is over. Any other failure is tried again. */
export const LOSES = ['replaced', 'no_world'];

export function createWorldKeeper({
  api, code, key, onChange, setTimer = setTimeout, clearTimer = clearTimeout,
}) {
  let state = 'filed';
  let newest = null; // { record } not yet filed.
  let out = false;
  let retrying = null;
  let speaking = null;
  let lostWith = null;
  let closing = null;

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

  function stop() {
    clearTimer(retrying);
    clearTimer(speaking);
  }

  function lose(answer) {
    lostWith = answer;
    stop();
    change('lost');
  }

  async function file() {
    clearTimer(retrying);
    const sending = newest;
    out = true;
    const answered = api.saveVisit({ code, key, save: sending.record });
    change('filing');
    const answer = await answered;
    out = false;
    if (over()) return;
    // 'old' says the server has this one or a later one.
    if (answer.ok || answer.error === 'old') {
      if (newest === sending) newest = null;
      if (newest) file();
      else change('filed');
    } else if (LOSES.includes(answer.error)) {
      lose(answer);
    } else {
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

  speaking = setTimer(speak, SPEAK_MS);

  return {
    get state() {
      return state;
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
        : api.endVisit({ code, key, save: record ?? newest?.record ?? null });
      return closing;
    },
  };
}
