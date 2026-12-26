// Files a visit's saves with the server and keeps the visit from lapsing. One request is out at a time and
// only the newest save waits behind it. `state` is 'filed', 'filing', 'failing', 'held', 'idle' or 'lost'. 'idle' is after a
// claim granted with nothing to file, and 'lost' is for good.
// Two who play together share a visit and its key. When they part, whoever plays on claims it: the server
// gives it to the first who asks, under a key that page has made.

const RETRY_MS = 10_000;
/** Well inside the 90 seconds after which the server lets a visit lapse. */
const SPEAK_MS = 30_000;
/** How long a save or a claim may be out before it counts as not filed. */
const SLOW_MS = 3_000;
/**
 * How far above its own number a save is sent when the page closes with a claim not answered. The other page may
 * have filed a record or two of its own as they parted, and the server says 'old' to a number it has, which reads
 * as filed. This is above any it can have filed while it played, and far under the most the server lets one jump.
 */
const CLEAR_OF_OTHER = 10;
/** The answers that say this page's visit is over. Any other failure is tried again. */
export const LOSES = ['replaced', 'no_world'];

/** 18 bytes in base64url, as the server makes them. */
const makeKey = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))))
  .replaceAll('+', '-').replaceAll('/', '_');

const raised = (record, by) => ({ ...record, world: { ...record.world, saves: record.world.saves + by } });

/**
 * `key` is the visit's, and `shared` whether another page has it too. `lastSave` is from lastSave.js, for the
 * page after this one, or null.
 */
export function createWorldKeeper({
  api, code, key, onChange, shared = false, newKey = makeKey, lastSave = null,
  setTimer = setTimeout, clearTimer = clearTimeout,
}) {
  // `visit`     what may be sent             under which key                    until
  // 'shared'    saves and the word           the one both have                 hold() or claim()
  // 'held'      the word                     the one both have                 claim()
  // 'claiming'  the claim, no save or word   the one both have, for `ownKey`   the claim is granted
  // 'alone'     saves and the word           this page's own                   the end
  // close() ends the visit from any of them, under the same key and with the last save; held, with none. With a
  // claim in doubt it sends `ownKey` along. After it, or once the world is lost, nothing more is sent.
  let visit = shared ? 'shared' : 'alone';
  let ownKey = null; // Set while a claim is in doubt: sent, and not heard to be granted. Either key may be the visit's.
  let onFile = null; // The number of the save on file as the claim was granted.
  let ahead = null; // What is added to each number since, once there is a first.
  let state = 'filed';
  let problem = null; // The last failure's error, until a save is filed.
  let newest = null; // { record } not yet filed.
  let out = false;
  let slow = false; // What is out has been for SLOW_MS.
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

  /** What was out is answered, or no longer matters. */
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

  /** Gives the answer to a save or a claim, or null if the visit is over. */
  async function answerTo(request) {
    clearTimer(retrying);
    out = true;
    slowing = setTimer(() => { slow = true; }, SLOW_MS);
    const answered = request();
    change('filing');
    const answer = await answered;
    out = false;
    if (over()) return null;
    endWait();
    if (!LOSES.includes(answer.error)) return answer;
    lose(answer);
    return null;
  }

  /** Sends what is to go next, once nothing is out. A claim goes before any save. */
  function goOn() {
    if (visit === 'held') return;
    if (visit === 'claiming') claimIt();
    else if (newest) file();
    else change('filed');
  }

  function tryAgain() {
    // Set before onChange hears of it, so that a close from there clears it.
    retrying = setTimer(goOn, RETRY_MS);
    change('failing');
  }

  async function file() {
    const sending = newest;
    const answer = await answerTo(() => api.saveVisit({ code, key, save: numbered(sending.record) }));
    if (!answer) return;
    // 'old' says the server has this one or a later one.
    if (answer.ok || answer.error === 'old') {
      problem = null;
      if (newest === sending) newest = null;
      goOn();
    } else if (visit !== 'held') { // Held, it waits for the claim, and nobody is told that it is tried again.
      problem = answer.error;
      if (visit === 'claiming') goOn();
      else tryAgain();
    }
  }

  /** Always with the same new key: the server may have granted a claim whose answer never came. */
  async function claimIt() {
    ownKey ??= newKey();
    const answer = await answerTo(() => api.claimVisit({ code, key, next: ownKey }));
    if (!answer) return;
    if (answer.ok) {
      visit = 'alone';
      key = ownKey;
      ownKey = null;
      onFile = answer.value.saves;
      if (newest) {
        goOn();
      } else {
        problem = null;
        change('idle');
      }
    } else {
      problem = answer.error;
      tryAgain();
    }
  }

  /**
   * The record as it is sent. The two pages may have parted some ticks from each other, so a number on file may
   * be another record's. The first save since the claim goes above it, and those after it by as much. Until the
   * claim is answered that number is not known, and only a page that closes sends a save.
   */
  function numbered(record) {
    if (visit === 'claiming') return raised(record, CLEAR_OF_OTHER);
    if (onFile === null) return record;
    ahead ??= Math.max(0, onFile + 1 - record.world.saves);
    return raised(record, ahead);
  }

  /** What goes with the end of the visit, or null. Held, the player has been told that nothing is saved. */
  function lastOf(record) {
    const last = record ?? newest?.record ?? null;
    return last === null || visit === 'held' ? null : numbered(last);
  }

  // On its own clock, whatever is being sent: a save that is turned away renews no visit.
  async function speak() {
    speaking = setTimer(speak, SPEAK_MS);
    // The server may have granted the claim already, and to the old key it says 'replaced'.
    if (visit === 'claiming') return;
    const spokenWith = key;
    const answer = await api.keepVisit({ code, key });
    if (over() || visit === 'claiming' || key !== spokenWith) return;
    if (LOSES.includes(answer.error)) lose(answer);
  }

  /** The page may be gone before the answer comes, so the save is remembered first. */
  async function end(save) {
    if (save && lastSave) {
      lastSent = save.world.saves;
      lastSave.remember(code, lastSent);
    }
    // With a claim in doubt both keys go, as a page on its way out may get no second request.
    const answer = await api.endVisit({ code, key, ...(ownKey !== null && { next: ownKey }), save });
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
    /** While held it says nothing of the saves, not even of one that was out and has landed. */
    get state() {
      return state;
    },
    /** Whether something is not filed that should be. `state` does not say: each save made meanwhile is 'filing' at first. */
    get behind() {
      return visit !== 'held' && (slow || problem !== null);
    },
    /** Whether another page has the visit too, until a claim is granted. */
    get shared() {
      return visit !== 'alone';
    },
    /** Why the last save was not filed, as the server's error, or null. */
    get problem() {
      return problem;
    },

    save(record) {
      if (over()) return;
      newest = { record };
      if (!out && (visit === 'alone' || visit === 'shared')) file();
    },

    /** The two games have come apart: no save is sent until `claim`. The player is told so, and nothing is behind. */
    hold() {
      if (over() || visit !== 'shared') return;
      visit = 'held';
      problem = null;
      clearTimer(retrying);
      change('held');
    },

    /** Asks for the visit under a key of this page's own, then files the newest record. */
    claim() {
      if (over() || (visit !== 'shared' && visit !== 'held')) return;
      visit = 'claiming';
      if (out) change('filing'); // It goes once that is answered.
      else claimIt();
    },

    /** Runs in `pagehide`, so the request is made before this returns. */
    close(record = null) {
      if (closing) return closing;
      stop();
      closing = state === 'lost'
        ? Promise.resolve(lostWith)
        : end(lastOf(record));
      return closing;
    },

    /** The player has been told that the last save was not filed, so the next page does not say it again. */
    told: letGo,
  };
}
