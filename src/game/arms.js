// Which weapons a run is shown, and in what order of kinds: pure functions of the run's
// seed and of what a contestant has.

import { RNG, deriveSeed } from '../core/rng.js';
import { GEAR } from './content/index.js';
import { ARMS, WEAPON_STYLES } from './content/live/earlyArms.js';
import { RACE_WEAPONS } from './content/live/floorGear.js';

/** How many of the kinds that nobody was offered the first shop has on its stall. */
const STALL = 2;

const kindOfWeapon = (id) => GEAR[id]?.attack?.kind ?? null;

/**
 * How a floor's weapons fall in a run, each as a list of ids, or null for a floor that has
 * none to deal. `rack` and `choice` have one of each style and no kind twice between them;
 * what is left goes to the shop's `stall` and to `rooms`.
 */
export function armsOf(runSeed, floor) {
  const styles = Object.keys(WEAPON_STYLES).map((style) => ARMS[floor]?.[style]);
  if (!styles.every(Boolean)) return null;
  const rng = new RNG(deriveSeed(runSeed, 'arms', floor));
  const dealt = styles.map((ids) => rng.shuffle([...ids]));
  const left = rng.shuffle(dealt.flatMap((ids) => ids.slice(2)));
  return {
    rack: dealt.map(([first]) => first),
    choice: dealt.map(([, second]) => second),
    stall: left.slice(0, STALL),
    rooms: left.slice(STALL),
  };
}

/** Whether a weapon is of the style that makes the most of what a race is born with. */
export function suitsRace(gearId, race) {
  const style = Object.values(WEAPON_STYLES).find((kinds) => kinds.includes(kindOfWeapon(gearId)));
  return Boolean(race && style?.includes(RACE_WEAPONS[race]));
}

/**
 * Whether this would be the third weapon of one kind running to come to somebody who has
 * this `gear`, a sheet's: its ids stand in the order they first came. What was sold is forgotten.
 */
export function thirdOfAKind(gear, gearId) {
  const kind = kindOfWeapon(gearId);
  const last = Object.keys(gear).filter((id) => gear[id] > 0 && kindOfWeapon(id)).slice(-2);
  return kind !== null && last.length === 2 && last.every((id) => kindOfWeapon(id) === kind);
}
