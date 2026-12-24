// Who plays a monster that has no live record yet. A floor names its monsters by the main
// game's ids; one that Live cannot run is played by one of the office's. Each line stops
// mattering as its monster lands in content/live/monsters.js, and the file can go with the last.

import { LIVE_MONSTERS } from './content/live/monsters.js';

const STAND_INS = Object.freeze({
  sample_pusher: 'intern',
  hawker: 'reply_all',
  slush: 'toner_wraith',
  neon_sign: 'poster',
  pretzel: 'chair',
  fryer_sludge: 'shredder',
  mall_cop: 'performance_review',
  side_order: 'executive_assistant',
  combo_meal: 'regional_manager',
  ticket_taker: 'intern',
  prize_plush: 'shredder',
  fried_thing: 'toner_wraith',
  carousel_horse: 'chair',
  barker: 'icebreaker',
  reflection: 'discrepancy',
  ride_operator: 'suggestion_box',
  stilt_walker: 'executive_assistant',
  ringmaster: 'regional_manager',
});

/** The kind that stands where this one is asked for. */
export function standInFor(id) {
  return LIVE_MONSTERS[id] ? id : STAND_INS[id] ?? id;
}
