// The checks on what a player types or picks, so a screen and a server refuse the
// same things with the same words. Each returns null, or the message to show.

import { isLook } from './looks.js';
import { raceById } from './races.js';

export const MAX_CONTESTANTS = 8;

const USERNAME = /^[A-Za-z0-9_]{3,20}$/;
const CONTESTANT_NAME = /^[A-Za-z0-9 ]{1,16}$/;

export function checkUsername(value) {
  return typeof value === 'string' && USERNAME.test(value)
    ? null : 'Username must be 3–20 letters, digits or underscores.';
}

export function checkPassword(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 72
    ? null : 'Password must be 8–72 characters.';
}

export function checkContestantName(value) {
  return typeof value === 'string' && CONTESTANT_NAME.test(value.trim())
    ? null : 'Contestant name must be 1–16 letters, digits or spaces.';
}

export function checkRace(value) {
  return raceById(value) ? null : 'Pick a race.';
}

export function checkLook(value) {
  return isLook(value) ? null : 'Pick a valid look.';
}
