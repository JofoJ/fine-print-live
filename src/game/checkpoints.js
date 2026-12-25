// When a saved world is filed. The rules say so, on a tick, so that two pages playing one
// game save at the same moment and write the same thing: nothing here asks whose page it is.
// `docs/superpowers/specs/2026-12-24-saved-worlds-design.md`, "When it saves".

import { fnv1a } from './stateHash.js';
import { saveOf } from './worldSave.js';

const LOOK_EVERY = 5; // seconds
const EPSILON = 1e-6; // Many small steps do not add up exactly.
/** What is a save of its own accord. */
const MOMENTS = Object.freeze(['roomCleared', 'segmentOver', 'contestantsWoke', 'floorCleared', 'floorChanged']);

/** Made once the first floor is built, which is not one of those moments. */
export function createCheckpoints(sim) {
  const { game, rooms } = sim;
  let due = false;
  let since = 0; // seconds since the record was last saved or looked at
  let last = null; // the hash of the record last saved: none yet, so the first look differs
  for (const moment of MOMENTS) game.events.on(moment, () => { due = true; });

  /**
   * Coming back undoes a fight, so nothing is saved in one, nor over the card of a lost one.
   * Results end the floor: a room left live behind them is not in the record, and waiting
   * for it would lose the finished floor.
   */
  const isHeld = () => game.gameState === 'deathCard'
    || (game.gameState !== 'results' && rooms.rooms.some(({ state }) => state === 'live'));

  /**
   * The record but for what differs between any two saves of the same thing. A revolve in a passage never stops, so how far
   * round one is is no news, and what lies on it counts as lying where it would at the first quarter. Nor does the tide,
   * and a switch that anybody can throw back is no news either: it goes with whatever is.
   */
  function hashRecord() {
    const { world: { saves, seconds, revolves, tide, gravity, ...world }, members } = saveOf(sim, (thing) => sim.revolves.unturned(thing));
    return fnv1a(JSON.stringify({ world, members }));
  }

  return {
    /** Runs after every other system, so that the save holds all that the step did. */
    update(dt) {
      since += dt;
      if (isHeld() || (!due && since < LOOK_EVERY - EPSILON)) return;
      const hash = hashRecord();
      const isNews = due || hash !== last;
      due = false;
      since = 0;
      if (!isNews) return;
      last = hash;
      game.saves += 1;
      game.events.emit('checkpoint', { number: game.saves });
    },
    /** The record for a page on its way out, numbered as the next save, or null. Changes nothing. */
    closingSave() {
      if (isHeld()) return null;
      const save = saveOf(sim);
      save.world.saves += 1;
      return save;
    },
    snapshot: () => ({ due, since, last }),
  };
}
