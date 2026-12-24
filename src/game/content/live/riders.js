// Riders: terms the show attaches to one ordinary monster of a room, which change how that
// monster is fought. They are the show's and not the floor's, so any of them goes on any floor.
// What each does is a rule in ../../riders.js; which rooms have one is drawn there too.
//
// `terms` is what hangs over the monster's head, and `does` what the card at the door says.

import { deepFreeze } from '../../../core/freeze.js';

export const RIDERS = deepFreeze({
  underwriter: {
    id: 'underwriter', name: 'Underwriter', color: '#7fd0ff', crest: 'shield',
    terms: 'Shields the others', does: 'Shields the others for as long as it stands. Settle with it first.',
  },
  duplicate: {
    id: 'duplicate', name: 'In Duplicate', color: '#c79bff', crest: 'pages',
    terms: 'Gets up again as two', does: 'Falls once and gets up again as two small ones. Keep a swing back.',
  },
  severance: {
    id: 'severance', name: 'Severance Package', color: '#ff8a3c', crest: 'fuse',
    terms: 'Goes off where it falls', does: 'Goes off a moment after it falls, at whoever is near. Its friends count.',
  },
  penalty: {
    id: 'penalty', name: 'Penalty Rate', color: '#ff5470', crest: 'clock',
    terms: 'Quickens when hurt', does: 'Moves and swings faster once it is hurt. Start it only if you can finish it.',
  },
  repossessor: {
    id: 'repossessor', name: 'Repossessor', color: '#ffd24a', crest: 'coin',
    terms: 'Takes your gold', does: 'Each hit takes some of your gold. Beat it, and it all comes back double.',
  },
});

export const RIDER_IDS = Object.freeze(Object.keys(RIDERS));

/** What a rider does to any monster, and what the monster is then worth: how many times the usual. */
export const RIDER_TUNING = deepFreeze({
  health: 1.15,
  xp: 2,
  gold: 3,
  mends: 0.15, // of maximum Health, for each contestant in the room as it is settled with
  /** How many of a floor's rooms have one: the least and the most. */
  rooms: { 1: [1, 1], 2: [2, 2], 3: [2, 3] },
  cover: { again: 1.5, seconds: 600 },
  copies: { count: 2, share: 0.25 },
  blast: { radius: 2.3, delay: 1.1, base: 13, perLevel: 1.3, toMonsters: 8 },
  penalty: { below: 0.6, rush: 0.4 },
  taken: { share: 0.08, least: 2, back: 2 },
});
