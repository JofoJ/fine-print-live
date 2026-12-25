// The signed-in account's worlds, as far as this page has heard, and the way into one of them.

import { checkLook } from '../game/validation.js';
import { readSave, readSheet } from '../game/worldSave.js';
import { FLOORS } from '../world/floors/index.js';

export const TOO_NEW = Object.freeze({ ok: false, error: 'newer', message: 'Reload the page to go in.' });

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

/** Every call answers as `api` does: { ok: true, value } or { ok: false, error, message }. */
export function createWorldFile(api) {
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

    /** Gives the Visit to play. One this page cannot read is ended, so that nobody waits for it to lapse. */
    async enter(code) {
      const result = await api.enterWorld(code);
      if (!result.ok) return result;
      const visit = readVisit(result.value);
      if (visit) return { ok: true, value: visit };
      api.endVisit({ code: result.value.code, key: result.value.key, save: null });
      return TOO_NEW;
    },
  };
}
