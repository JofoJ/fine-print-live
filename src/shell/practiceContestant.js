// What the practice room's address asks for: a race, a class, a second one, a level, gear and
// monsters. An address can hold anything, so what is not understood is left out.

import { CLASSES, GEAR, RACES, hasId, liveRecord } from '../game/content/index.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { raceById } from '../game/races.js';
import { MAX_LEVEL } from '../game/sheet.js';
import { MAX_MONSTERS } from '../game/sim.js';

const WHOLE = /^[+-]?\d+$/;

/** The text as a whole number held to the range, or `otherwise` when it is not one. */
function whole(text, min, max, otherwise) {
  return WHOLE.test(text ?? '') ? Math.min(max, Math.max(min, Number(text))) : otherwise;
}

/** `params` is URLSearchParams. Never throws. */
export function practiceContestant(params) {
  const id = (key) => (params.get(key) ?? '').trim();
  const race = id('race');
  const cls = liveRecord(CLASSES, id('class')) ? id('class') : null;
  const second = id('second');
  return {
    race: raceById(race) && liveRecord(RACES, race) ? race : null,
    cls,
    second: cls && second !== cls && liveRecord(CLASSES, second) ? second : null,
    level: whole(params.get('level'), 1, MAX_LEVEL, 1),
    gear: id('gear').split(',').map((part) => part.trim()).filter((part) => liveRecord(GEAR, part)),
    monsters: whole(params.get('monsters'), 0, MAX_MONSTERS, 0),
    foes: id('foe').split(',').map((part) => part.trim()).filter((part) => hasId(LIVE_MONSTERS, part)).slice(0, MAX_MONSTERS),
  };
}
