// When a saved world is filed. The rules say so, on a tick, so that two pages playing one
// game save at the same moment and write the same thing: nothing here asks whose page it is.
// `docs/superpowers/specs/2026-12-24-saved-worlds-design.md`, "When it saves".

import { fnv1a } from './stateHash.js';
import { contestantId, saveOf } from './worldSave.js';

const LOOK_EVERY = 5; // seconds
const EPSILON = 1e-6; // Many small steps do not add up exactly.
/** What is a save of its own accord. Whoever plays on when the other has left begins with a whole record. */
const MOMENTS = Object.freeze([
  'roomCleared', 'segmentOver', 'offerTaken', 'contestantsWoke', 'floorCleared', 'floorChanged', 'contestantLeft',
]);

const hashOf = (value) => fnv1a(JSON.stringify(value));
/** The hash of each contestant's sheet in a save, by id. */
const hashSheets = ({ members }) => Object.fromEntries(members.map(({ number, sheet }) => [contestantId(number), hashOf(sheet)]));

/** Made once the first floor is built, which is not one of those moments. */
export function createCheckpoints(sim) {
  const { game, rooms } = sim;
  let due = false;
  let since = 0; // seconds since the record was last saved or looked at
  let last = null; // the hash of the record last saved: none yet, so the first look differs
  let sheets = {}; // the hashes of the sheets in that record
  for (const moment of MOMENTS) game.events.on(moment, () => { due = true; });
  // The last look before a fight, taken in the middle of the step while the room is still as it was. Whoever
  // drops out of the fight keeps this sheet, and the world must not say that they took what is not on it.
  game.events.on('roomGoingLive', () => look());
  let leaving = []; // the ids of those who say on this step that they leave, told and forgotten at its end

  // Read as the step begins: a card that comes up in it clears every Intent. Whoever is alone files their own last save.
  sim.onBeforeStep(() => {
    if (game.contestants.length < 2) return;
    leaving = game.contestants.filter(({ intent }) => intent.leavePressed).map(({ id }) => id);
    if (leaving.length > 0) due = true;
  });

  /**
   * Coming back undoes a fight, so nothing is saved in one, nor over the card of a lost one.
   * Results end the floor: a room left live behind them is not in the record, and waiting
   * for it would lose the finished floor.
   */
  const isHeld = () => game.gameState === 'deathCard'
    || (game.gameState !== 'results' && rooms.rooms.some(({ state }) => state === 'live'));

  /**
   * A save but for what differs between any two of the same thing. A revolve in a passage never stops, so how far
   * round one is is no news, and what lies on it counts as lying where it would at the first quarter. Nor does the tide,
   * and a switch that anybody can throw back is no news either: it goes with whatever is.
   */
  const hashRecord = ({ world: { saves, seconds, revolves, tide, gravity, ...world }, members }) => hashOf({ world, members });

  /** Saves if there is anything new, or if one is due. */
  function look() {
    if (isHeld()) return;
    const save = saveOf(sim, (thing) => sim.revolves.unturned(thing));
    const hash = hashRecord(save);
    const isNews = due || hash !== last;
    due = false;
    since = 0;
    if (!isNews) return;
    last = hash;
    sheets = hashSheets(save);
    game.saves += 1;
    game.events.emit('checkpoint', { number: game.saves });
  }

  return {
    /** Runs after every other system, so that the save holds all that the step did. */
    update(dt) {
      since += dt;
      if (due || since >= LOOK_EVERY - EPSILON) look();
      if (leaving.length === 0) return;
      // With the save made, or none to be had: whoever leaves need not wait for more. `filed` is whether
      // their sheet is on file as it stands. In a fight what they did since the last save is not.
      const now = hashSheets(saveOf(sim));
      for (const id of leaving.splice(0)) game.events.emit('contestantLeaving', { id, filed: now[id] === sheets[id] });
    },
    /** The record for a page on its way out, numbered as the next save, or null. Changes nothing. */
    closingSave() {
      if (isHeld()) return null;
      const save = saveOf(sim);
      save.world.saves += 1;
      return save;
    },
    snapshot: () => ({ due, since, last, sheets: { ...sheets } }),
  };
}
