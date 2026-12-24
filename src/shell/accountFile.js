// The signed-in account's contestants, as far as this page has heard. It outlives any one screen.

import { LOOK_KEYS } from '../game/looks.js';

/** `choices` has a whole look; what is on file may be from another version of the game. */
function isSame(contestant, choices) {
  return contestant.name === choices.name && contestant.race === choices.race
    && LOOK_KEYS.every((key) => contestant.look?.[key] === choices.look[key]);
}

/** Both calls answer as `api` does: { ok: true, value } or { ok: false, error, message }. */
export function createAccountFile(api) {
  let username = '';
  let contestants = [];
  /** A contestant was sent and no answer came, so the server may have it. */
  let inDoubt = false;

  async function load() {
    const result = await api.listContestants();
    if (result.ok) {
      ({ username, contestants } = result.value);
      inDoubt = false;
    }
    return result;
  }

  return {
    get username() { return username; },
    get contestants() { return contestants; },
    load,

    /** Nobody can delete a contestant, so one that may have been made already is looked for before it is sent again. */
    async add(choices) {
      if (inDoubt) {
        const known = new Set(contestants.map(({ id }) => id));
        const loaded = await load();
        if (!loaded.ok) return loaded;
        const made = contestants.find((each) => !known.has(each.id) && isSame(each, choices));
        if (made) return { ok: true, value: made };
      }
      const result = await api.createContestant(choices);
      if (result.ok) contestants = [...contestants, result.value];
      else if (result.error === 'offline') inDoubt = true;
      return result;
    },
  };
}
