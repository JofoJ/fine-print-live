// What the HUD says of the local contestant's body and purse, as plain data. The band along
// the bottom (src/shell/hudBand.js) draws it in HTML, and the canvas HUD reports it.

import { STATUS_COLORS } from '../combatView.js';
import { localEntry } from './local.js';

const LOW_HEALTH = 0.25;

/** The three bars of the local contestant: { label, value, max, text }. */
export function localBars(state) {
  const entry = localEntry(state);
  if (!entry) return [];
  const { hp, maxHp, stamina, maxStamina, mp, maxMp } = entry;
  return [
    { label: 'HP', value: hp, max: maxHp },
    { label: 'ST', value: stamina, max: maxStamina },
    { label: 'MP', value: mp, max: maxMp },
  ].map((bar) => ({ ...bar, text: `${bar.label} ${Math.floor(bar.value)}/${Math.floor(bar.max)}` }));
}

/** One line per status on a combatant, with the whole seconds left. */
export function statusLines(body) {
  return Object.entries(body?.statuses ?? {}).map(([id, { time }]) => ({
    text: `${id.toUpperCase()} ${Math.ceil(time - 1e-6)}`, color: STATUS_COLORS[id],
  }));
}

/** The purse, what the bank holds if it holds anything, and the count of the fallen. */
export function purseLines(state) {
  return [`GOLD ${state.gold}`, ...(state.banked > 0 ? [`BANKED ${state.banked}`] : []), `SLAIN ${state.slain}`];
}

export function isLowHealth(state) {
  const entry = localEntry(state);
  return Boolean(entry) && state.gameState === 'playing' && entry.hp > 0 && entry.hp <= entry.maxHp * LOW_HEALTH;
}
