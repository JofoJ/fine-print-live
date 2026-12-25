// Which races a contestant may be, in the order the screen shows them, and the colours of
// each one's own parts on the model (a Human has none), with a `skin` where the race and
// not the look decides it. The names, texts and stats are the
// copied record's; what a race is like to play is its perk, in perks.js. A race of the
// main game that is not here is in no list.

import { deepFreeze } from '../../../core/freeze.js';

const LIST = {
  human: null,
  mallrat: { main: '#eaa6a6', shade: '#a85c68' },
  gargoyle: { main: '#a2acb8', shade: '#66707e' },
  mothfolk: { main: '#fff0d0', shade: '#a07848' },
  bog_goblin: { main: '#5ac86e', shade: '#35914c' },
  animatronic: { main: '#d9b25a', shade: '#6d5a86', skin: '#c9cdd6' },
  trenchcoat_bees: { main: '#8fd8e8', shade: '#3f6d86', skin: '#a9b4c2' },
  stock_model: { main: '#7df3ff', shade: '#3fa9d6', skin: '#9fe9ff' },
  closet_skeleton: { main: '#f4ecd6', shade: '#3a3444', skin: '#f4ecd6' },
  potted_dryad: { main: '#7cc65a', shade: '#b8683f', skin: '#a9cf86' },
  off_brand_mascot: { main: '#c79ae0', shade: '#7a4f9e', skin: '#dcc0ec' },
  overdue_ghost: { main: '#d6ecff', shade: '#8fb0d8', skin: '#e4f1ff' },
};

export const RACE_LIVE = deepFreeze(Object.fromEntries(
  Object.entries(LIST).map(([id, tones], order) => [id, { starter: true, order, tones }]),
));
