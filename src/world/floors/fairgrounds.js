// Floor 3, the Fairgrounds: a county fair stuck at midnight.
// For now a sketch: an entrance, one room of each kind, and the stairs.

import { FAIR_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROOMS = Object.freeze([
  { name: 'The Career Fair', x: 1, z: 1, role: 'start', rows: [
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
    name: 'The Midway', x: 18, z: 1, monsters: ['ticket_taker', 'prize_plush', 'fried_thing'],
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
  { name: 'First Aid', x: 36, z: 2, role: 'safe', rows: [
      '.b.T.$.L.P',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      '........D.',
      '..........',
    ] },
  { name: 'The Rides', x: 18, z: 15, role: 'key', monsters: ['ride_operator'], rows: [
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
  { name: 'The Big Top', x: 36, z: 14, role: 'exit', monsters: ['stilt_walker', 'ringmaster', 'stilt_walker'], rows: [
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
    kind: 'sign', id: 'f3_sign_midway', name: 'Midway',
    lines: ['WELCOME TO THE FAIR. It is midnight. It was midnight yesterday. Gates close at dawn, so take your time.'],
  },
  D: {
    kind: 'person', id: 'pie_judge', name: 'The Pie Judge', facing: Math.PI,
    lines: ["Mind the table. That's where I fell. Rhubarb, second slice. I'd given it a seven."],
  },
});

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildFairgrounds = drawnFloor({
  number: 3, theme: FAIR_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: {},
});
