// Every figure by its id, whichever floor it is of.

import { buildFrom, OFFICE_FIGURES } from './officeFigures.js';
import { FAIR_FIGURES } from './fairFigures.js';
import { SHIP_FIGURES } from './shipFigures.js';

const ALL = { ...OFFICE_FIGURES, ...SHIP_FIGURES, ...FAIR_FIGURES };

export const FIGURE_NAMES = Object.freeze(Object.keys(ALL));

export function buildFigure(name) {
  return buildFrom(ALL[name]());
}
