// The signed-in account's worlds, as far as this page has heard, and the way into one of them.

import { checkLook } from '../game/validation.js';
import { readSave, readSheet } from '../game/worldSave.js';
import { FLOORS } from '../world/floors/index.js';

/** How often to ask whether the last save has landed, and how long after the first answer to go on. */
const ASK_MS = 500;
const WAIT_MS = 5_000;

export const TOO_NEW = Object.freeze({ ok: false, error: 'newer', message: 'Reload the page to go in.' });
const NEVER_CAME = Object.freeze({
  ok: false, error: 'wait', message: 'The last of that run never reached the server. Go in again to go on without it.',
});

/**
 * A visit with its world and its sheets read, or null. The server checked them, but it and the page
 * are put up separately, so either may know a floor or a race that the other does not.
 */
export function readVisit(visit) {
  const world = readSave(visit.world);
  // A finished world was let in because there is a further floor.
  if (!world || !Object.hasOwn(FLOORS, world.finished ? world.floor + 1 : world.floor)) return null;
  const members = visit.members.map((member) => ({ ...member, sheet: readSheet(member?.sheet, member?.race) }));
  if (members.some(({ look, sheet }) => !sheet || checkLook(look)) || !members[visit.local]) return null;
  return { ...visit, world, members };
}

/**
 * Every call answers as `api` does: { ok: true, value } or { ok: false, error, message }.
 * `lastSave` is from lastSave.js, `wait` gives a promise that settles so many milliseconds later, and `now` is
 * the clock.
 */
export function createWorldFile(api, {
  lastSave, wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); }), now = () => performance.now(),
}) {
  let username = '';
  let worlds = [];
  /** A new world was asked for and no answer came, so the server may have made it. */
  let inDoubt = false;

  async function load() {
    const result = await api.listWorlds();
    if (result.ok) {
      ({ username, worlds } = result.value);
      inDoubt = false;
    }
    return result;
  }

  /** Goes in once the last save this tab sent has landed. If it never does, that is said once and it is let go of. */
  async function enterAfterLast(code) {
    const after = lastSave.of(code);
    let result = await api.enterWorld(code, { after });
    const since = now();
    while (result.error === 'wait') {
      await wait(ASK_MS);
      if (now() - since >= WAIT_MS) {
        lastSave.forget(code, after);
        return NEVER_CAME;
      }
      result = await api.enterWorld(code, { after });
    }
    if (result.ok) lastSave.forget(code, after);
    return result;
  }

  return {
    get username() { return username; },
    get worlds() { return worlds; },
    load,

    /** Gives { code }. One that may have been made already is looked for before another is asked for. */
    async make({ contestant: { id, name }, seed }) {
      if (inDoubt) {
        const known = new Set(worlds.map(({ code }) => code));
        const loaded = await load();
        if (!loaded.ok) return loaded;
        const made = worlds.find((each) => !known.has(each.code) && each.me.name === name && (seed === '' || each.seed === seed));
        if (made) return { ok: true, value: { code: made.code } };
      }
      const result = await api.createWorld({ contestant: id, seed });
      if (result.error === 'offline') inDoubt = true;
      return result;
    },

    /** Whoever joins it again has nothing to wait for. */
    async leave(code) {
      const result = await api.leaveWorld(code);
      if (result.ok) lastSave.forget(code, lastSave.of(code));
      return result;
    },

    /** Gives the Visit to play. One this page cannot read is ended, so that nobody waits for it to lapse. */
    async enter(code) {
      const result = await enterAfterLast(code);
      if (!result.ok) return result;
      const visit = readVisit(result.value);
      if (visit) return { ok: true, value: visit };
      api.endVisit({ code: result.value.code, key: result.value.key, save: null });
      return TOO_NEW;
    },
  };
}
