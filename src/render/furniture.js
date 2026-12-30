// Every floor's furniture, as painted shapes. A piece faces +z, stands on the tiles its
// floor gives it, and keeps within what blocks. walkwayView.js draws what moves underfoot.

import { ARCHIVE_SHAPES } from './archiveFurniture.js';
import { BACKSTAGE_SHAPES } from './backstageFurniture.js';
import { BLOCKS_SHAPES } from './blocksFurniture.js';
import { BOOKED_SHAPES } from './bookedFurniture.js';
import { DEPARTURES_SHAPES } from './departuresFurniture.js';
import { ESTATE_SHAPES } from './estateFurniture.js';
import { FAIR_SHAPES } from './fairFurniture.js';
import { GLASSHOUSE_SHAPES } from './glasshouseFurniture.js';
import { HALL_SHAPES } from './hallFurniture.js';
import { HAVEN_SHAPES } from './havenFurniture.js';
import { HOLDING_SHAPES } from './holdingFurniture.js';
import { KITCHEN_SHAPES } from './kitchenFurniture.js';
import { LIDO_SHAPES } from './lidoFurniture.js';
import { OFFICE_SHAPES } from './officeFurniture.js';
import { ORBIT_SHAPES } from './orbitFurniture.js';
import { merged } from './paint.js';
import { STAGE_SHAPES } from './stageFurniture.js';
import { TOWN_SHAPES } from './townFurniture.js';
import { UNDERTOW_SHAPES } from './undertowFurniture.js';

const SHAPES = {
  ...OFFICE_SHAPES, ...LIDO_SHAPES, ...FAIR_SHAPES, ...ARCHIVE_SHAPES, ...DEPARTURES_SHAPES, ...ESTATE_SHAPES, ...BLOCKS_SHAPES, ...BACKSTAGE_SHAPES, ...HALL_SHAPES, ...HAVEN_SHAPES,
  ...TOWN_SHAPES, ...UNDERTOW_SHAPES, ...ORBIT_SHAPES, ...HOLDING_SHAPES, ...GLASSHOUSE_SHAPES, ...KITCHEN_SHAPES, ...STAGE_SHAPES, ...BOOKED_SHAPES,
};
/** Two that go by the size they are drawn at: the bell that sank has a frame of three tiles, and the telescope in orbit stands on two. */
const BIGGER = Object.freeze({ 'bellFrame:3': 'sunkenBell', 'telescope:2': 'observatory' });
const shapeOf = ({ type, width }) => SHAPES[BIGGER[`${type}:${width}`] ?? type];

export const FURNITURE = Object.freeze(Object.keys(SHAPES));
/** What goes round and round, and at how many radians a second. */
export const TURNING = Object.freeze({ carousel: 0.22, millRevolve: 0.3 });

/**
 * The merged shapes of a list of props, as { solid, glow }, each where its prop stands, or
 * null for none. `more` is parts to merge with them, already in their places.
 */
export function furnish(props, more = { solid: [], glow: [] }) {
  const solid = [...more.solid];
  const glow = [...more.glow];
  for (const prop of props) {
    const { x, z, runs } = prop;
    const n = Math.floor(x) * 7 + Math.floor(z) * 3;
    const shape = shapeOf(prop)(n, prop);
    for (const [parts, all] of [[shape.solid, solid], [shape.glow, glow]]) {
      for (const part of parts) {
        if (runs === 'z') part.rotateY(Math.PI / 2);
        all.push(part.translate(x, 0, z));
      }
    }
  }
  return { solid: solid.length ? merged(solid) : null, glow: glow.length ? merged(glow) : null };
}
