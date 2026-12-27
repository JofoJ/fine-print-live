// Backstage, the room a run of The Season is begun from. It is the show's own place and on no floor: the boards of a
// stage, with a mark for each class, a desk, a clock and a door for each sponsor, and past the edge of it the dark.
//
//   1-8  a class's mark    F  the desk Your File is on    K  the clock
//
// Marks stand clear of each other, so that a press is never for two of them. A press goes to a shut door before anything
// else, so the desk and the clock are out of reach of all of them. The way from the wings to a door is open.

import { deepFreeze } from '../../core/freeze.js';
import { STAGE_THEME } from '../themes.js';

const ROWS = [
  '........................h',
  '.........................',
  '.........................',
  '.........................',
  '......1...2...3...4......',
  '.........................',
  '.........................',
  '.........................',
  '......5...6...7...8......',
  '.........................',
  '.........................',
  'v..F................K...h',
];

/** Facing the camera, a little to the middle of the stage. */
const mark = (cls, facing) => ({ kind: 'station', station: 'mark', cls, facing });
const [LEFT, RIGHT] = [0.62, 0.3];

export const STAGE = deepFreeze({
  theme: STAGE_THEME,
  map: ROWS,
  rooms: [{ name: 'Backstage', style: 'stage', x: 0, z: 0, width: ROWS[0].length, depth: ROWS.length }],
  objects: {
    1: mark('bouncer', LEFT),
    2: mark('pyrotechnician', LEFT),
    3: mark('stunt_double', RIGHT),
    4: mark('courier', RIGHT),
    5: mark('grief_counselor', LEFT),
    6: mark('lifeguard', LEFT),
    7: mark('roadie', RIGHT),
    8: mark('process_server', RIGHT),
    F: { kind: 'station', station: 'file' },
    K: { kind: 'station', station: 'clock' },
  },
  furniture: {
    h: { type: 'spotlight', solid: { radius: 0.34 } },
    v: { type: 'roadCase', solid: { halfX: 0.42, halfZ: 0.36 } },
  },
});
