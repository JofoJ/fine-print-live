// Every figure by its id, whichever floor it is of.

import { buildFrom, OFFICE_FIGURES } from './officeFigures.js';
import { ARCHIVE_FIGURES } from './archiveFigures.js';
import { BACKSTAGE_FIGURES } from './backstageFigures.js';
import { BLOCKS_FIGURES } from './blocksFigures.js';
import { BOOKED_FIGURES } from './bookedFigures.js';
import { DEPARTURES_FIGURES } from './departuresFigures.js';
import { ESTATE_FIGURES } from './estateFigures.js';
import { EVICTION_FIGURES } from './evictionFigures.js';
import { FAIR_FIGURES } from './fairFigures.js';
import { GLASSHOUSE_FIGURES } from './glasshouseFigures.js';
import { HOLDING_FIGURES } from './holdingFigures.js';
import { KITCHEN_FIGURES } from './kitchenFigures.js';
import { ORBIT_FIGURES } from './orbitFigures.js';
import { SHIP_FIGURES } from './shipFigures.js';
import { UNDERTOW_FIGURES } from './undertowFigures.js';

const ALL = { ...OFFICE_FIGURES, ...SHIP_FIGURES, ...FAIR_FIGURES, ...ARCHIVE_FIGURES, ...DEPARTURES_FIGURES, ...ESTATE_FIGURES, ...BLOCKS_FIGURES, ...BACKSTAGE_FIGURES, ...EVICTION_FIGURES, ...UNDERTOW_FIGURES, ...ORBIT_FIGURES, ...HOLDING_FIGURES, ...GLASSHOUSE_FIGURES, ...KITCHEN_FIGURES, ...BOOKED_FIGURES };

export const FIGURE_NAMES = Object.freeze(Object.keys(ALL));

export function buildFigure(name) {
  const figure = buildFrom(ALL[name]());
  colors.set(name, sampled(figure.solid));
  return figure;
}

const colors = new Map(); // name -> a few of its colours, from when it was first built

/** Six of the colours a figure is painted in, from all over it. */
function sampled({ attributes: { color } }) {
  return Array.from({ length: 6 }, (_, i) => {
    const at = Math.floor(((i + 0.5) / 6) * color.count);
    return Object.freeze({ r: color.getX(at), g: color.getY(at), b: color.getZ(at) });
  });
}

/** What a figure is painted in, in linear light, or null for one nobody has drawn. */
export const figureColors = (name) => colors.get(name) ?? null;
