// Floor 2, the Lido Deck: the Non-Refundable, a budget cruise ship.
// For now a sketch: an entrance, one room of each kind, and the stairs.

import { LIDO_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROOMS = Object.freeze([
  { name: 'Guest Services', x: 1, z: 1, role: 'start', rows: [
      '.b.T.$.L.P.C1',
      '.............',
      '.............',
      '.............',
      '.............',
      '.............',
      '.............',
      '.............',
      '.............',
    ] },
  {
    name: 'The Dining Room', x: 18, z: 1, monsters: ['sample_pusher', 'hawker', 'slush'],
    loot: { gold: 25, items: { healing_potion: 1 } },
    rows: [
      '..............',
      '..............',
      '..............',
      '....*....*....',
      '..............',
      '..............',
      '..............',
      '....*....*....',
      '..............',
      '............X.',
    ],
  },
  { name: 'Interior Stateroom', x: 36, z: 2, role: 'safe', rows: [
      '.b.T.$.L.P',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      '........D.',
      '..........',
    ] },
  { name: 'The Pool', x: 18, z: 15, role: 'key', monsters: ['mall_cop'], rows: [
      '..............',
      '..............',
      '..............',
      '.......*......',
      '..............',
      '..............',
      '....*.........',
      '..............',
      '..............',
      '..............',
      '..............',
    ] },
  { name: 'The Bridge', x: 36, z: 14, role: 'exit', monsters: ['side_order', 'combo_meal', 'side_order'], rows: [
      '.................',
      '........E........',
      '.................',
      '.................',
      '........*........',
      '.................',
      '.................',
      '....*.......*....',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
    ] },
]);

const HALLS = Object.freeze([
  { x: 14, z: 4, rows: [',,,,', ',,,,'] },
  { x: 32, z: 5, rows: [',,,,', ',,,,'] },
  { x: 24, z: 11, rows: [',,', ',,', ',,', ',,'] },
  { x: 32, z: 20, rows: [',,,,', ',,,,'] },
]);

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  E: { kind: 'stairs' },
  1: {
    kind: 'sign', id: 'f2_sign_promenade', name: 'Deck Plan',
    lines: ['YOU ARE HERE. So is the ship. It has been here for some time, and has no plans to be anywhere else.'],
  },
  D: {
    kind: 'person', id: 'f2_steward', name: 'The Cabin Steward', facing: Math.PI,
    lines: ["Hi, sorry, don't mind the towels. I folded them into animals, to be nice, and they took it badly."],
  },
});

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildLidoDeck = drawnFloor({
  number: 2, theme: LIDO_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: {},
});
