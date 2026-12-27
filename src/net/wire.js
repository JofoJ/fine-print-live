// What two browsers send each other, as text. The relay reads it with the same code,
// so it passes on nothing a browser would not take. No timer, socket or DOM is used here.
//
// Every number is rounded before it is sent, and a contestant is moved by what was sent
// even in its own browser, so both simulations read exactly the same Intents.

import { normalizeMove } from '../core/intent.js';

const MOVE_STEPS = 127;
const AIM_STEPS = 256; // to a metre: a power of two, so nothing is lost on the way back
const AIM_LIMIT = 999_999;
const MAX_COMMAND_CHARS = 1000;
export const MAX_FRAMES = 60; // in one message
export const MAX_MESSAGE_CHARS = 4000;

/** The yes-or-no fields of an Intent, each a bit. `skillPressed` follows them, a bit a slot. */
const FLAGS = Object.freeze([
  'hasAim', 'attackPressed', 'dodgePressed', 'restorativePressed', 'gadgetPressed', 'interactPressed',
  'encorePressed',
  'swapPressed', 'leavePressed',
]);
const FRAME = /^(-?\d{1,3}),(-?\d{1,3}),(-?\d{1,6}),(-?\d{1,6}),(\d{1,5})(?:,(\{.*\}))?$/;
const COMMAND_TYPE = /^[A-Za-z]{1,40}$/;

const finite = (value) => (Number.isFinite(value) ? value : 0);
/** `+ 0` turns -0 to 0: the two read the same as text and would not be the same number. */
const steps = (value, scale, limit) => Math.max(-limit, Math.min(limit, Math.round(finite(value) * scale))) + 0;

export function packIntent(intent) {
  const move = normalizeMove(intent.moveX, intent.moveZ);
  let flags = 0;
  FLAGS.forEach((name, bit) => { if (intent[name]) flags |= 1 << bit; });
  intent.skillPressed.forEach((pressed, slot) => { if (pressed) flags |= 1 << (FLAGS.length + slot); });
  const numbers = [
    steps(move.x, MOVE_STEPS, MOVE_STEPS), steps(move.z, MOVE_STEPS, MOVE_STEPS),
    steps(intent.aimX, AIM_STEPS, AIM_LIMIT), steps(intent.aimZ, AIM_STEPS, AIM_LIMIT), flags,
  ].join(',');
  if (!intent.command) return numbers;
  const command = JSON.stringify(intent.command);
  // Refused here and not only at the relay, which would close the connection over it.
  return checkCommand(command) ? `${numbers},${command}` : numbers;
}

function checkCommand(text) {
  if (text.length > MAX_COMMAND_CHARS || text.includes('__proto__')) return null;
  try {
    const command = JSON.parse(text);
    return typeof command.type === 'string' && COMMAND_TYPE.test(command.type) ? command : null;
  } catch {
    return null;
  }
}

/** The fields of a frame, or null if it is not one. */
function readFrame(text) {
  const match = FRAME.exec(text);
  if (!match) return null;
  const [moveX, moveZ, aimX, aimZ, flags] = match.slice(1, 6).map(Number);
  if (Math.abs(moveX) > MOVE_STEPS || Math.abs(moveZ) > MOVE_STEPS) return null;
  const command = match[6] === undefined ? null : checkCommand(match[6]);
  if (match[6] !== undefined && !command) return null;
  return { moveX, moveZ, aimX, aimZ, flags, command };
}

export const isFrame = (text) => readFrame(text) !== null;

/** Write a frame over an Intent: everything on it comes from the frame. */
export function unpackIntent(text, intent) {
  const frame = readFrame(text);
  if (!frame) throw new TypeError('Not a frame');
  const move = normalizeMove(frame.moveX / MOVE_STEPS, frame.moveZ / MOVE_STEPS);
  intent.moveX = move.x;
  intent.moveZ = move.z;
  intent.aimX = frame.aimX / AIM_STEPS;
  intent.aimZ = frame.aimZ / AIM_STEPS;
  FLAGS.forEach((name, bit) => { intent[name] = Boolean(frame.flags & (1 << bit)); });
  for (let slot = 0; slot < intent.skillPressed.length; slot += 1) {
    intent.skillPressed[slot] = Boolean(frame.flags & (1 << (FLAGS.length + slot)));
  }
  intent.command = frame.command;
  return intent;
}

export const EMPTY_FRAME = '0,0,0,0,0';

const INPUT_HEAD = /^I(\d{1,8})\|(\d{1,8})\|(-?\d{1,4})\|(-?\d{1,4})$/;

/**
 * A run of frames: `first` is the tick of the first. `at` is the tick its sender has got to,
 * `lead` how far that is past the last the sender heard of the other, and `peak` the most it has been.
 */
export function packInput({ first, at, lead, peak, frames }) {
  return [`I${first}|${at}|${Math.round(lead)}|${Math.round(peak)}`, ...frames].join('\n');
}

export function readInput(text) {
  const [head, ...frames] = text.split('\n');
  const match = INPUT_HEAD.exec(head);
  if (!match || frames.length === 0 || frames.length > MAX_FRAMES || !frames.every(isFrame)) return null;
  const [first, at, lead, peak] = match.slice(1).map(Number);
  return { first, at, lead, peak, frames };
}

const HASH = /^H(\d{1,8})\|([0-9a-f]{8})$/;
export const packHash = (tick, hash) => `H${tick}|${hash}`;
export function readHash(text) {
  const match = HASH.exec(text);
  return match && { tick: Number(match[1]), hash: match[2] };
}
