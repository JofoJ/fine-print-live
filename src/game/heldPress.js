// A key pressed a moment too early: while a swing, a roll, a cast or a hit still has the
// body. The press is kept for a short time and made again on the first step it can be answered,
// so that nothing a player asks for is lost. It is state like any other: plain, and the same on
// every screen.

import { SKILL_SLOTS } from '../core/intent.js';
import { encoreHolds, encoreMayStart } from './encore.js';
import { hasStatus } from './statuses.js';

/** How long a press is kept, in seconds, but for a cast that is still going: longer than any swing takes to land, any roll or any stagger. */
export const HOLD_SECONDS = 0.4;

/** What can be kept, the first of them first: a `field` of the Intent, and for a skill its slot. */
const PRESSES = Object.freeze([
  { field: 'encorePressed', slot: null },
  { field: 'dodgePressed', slot: null },
  ...Array.from({ length: SKILL_SLOTS }, (_, slot) => ({ field: 'skillPressed', slot })),
  { field: 'restorativePressed', slot: null },
  { field: 'gadgetPressed', slot: null },
  { field: 'attackPressed', slot: null },
]);
const isDodge = ({ field }) => field === 'dodgePressed';
const isEncore = ({ field }) => field === 'encorePressed';
const isAttack = ({ field }) => field === 'attackPressed';

const isPressed = (intent, { field, slot }) => (slot === null ? intent[field] : intent[field][slot]);

function setPress(intent, { field, slot }, pressed) {
  if (slot === null) intent[field] = pressed;
  else intent[field][slot] = pressed;
}

const isReeling = (body) => body.flinchTime > 0 || hasStatus(body, 'stunned');

/** Whether this press would be answered now. A swing that has landed gives way to anything but the next swing. */
function mayAnswer(contestant, press, dt) {
  const { body, cast } = contestant;
  if (isEncore(press)) return encoreMayStart(contestant); // It breaks off anything else, a stagger too.
  if (encoreHolds(contestant)) return false;
  if (isReeling(body) || body.dodge) return false;
  if (isDodge(press)) return body.canRollWithin(dt) && !body.swinging;
  // A press in a swing asks for the next one, and the body keeps that itself.
  if (isAttack(press)) return !cast;
  return !cast && !body.swinging;
}

/** Before anything reads the Intent this step: keep what came too early, or press again what has waited. */
export function holdPresses(contestant, dt) {
  const { body, intent } = contestant;
  if (!body.alive) {
    contestant.held = null;
    return;
  }
  // A hit makes them forget what they were about to do, but not what they ask for as they reel.
  const reeling = isReeling(body);
  if (reeling && contestant.held && !contestant.held.reeling) contestant.held = null;

  let press = PRESSES.find((each) => isPressed(intent, each)) ?? null;
  // An attack key is held down for whole fights, and is no reason to forget anything else.
  if (press && isAttack(press) && contestant.held && !isAttack(contestant.held)) press = null;
  if (press) {
    contestant.held = null;
    if (!mayAnswer(contestant, press, dt)) {
      contestant.held = { ...press, time: HOLD_SECONDS, reeling };
      // A roll is asked for all the same: it breaks off nothing, and a skill pressed with it gives way.
      if (!isDodge(press)) setPress(intent, press, false);
    }
  } else if (contestant.held) {
    if (!contestant.cast && !encoreHolds(contestant)) contestant.held.time -= dt; // Either ends by itself, and some take longer than that.
    if (contestant.held.time <= 0) {
      contestant.held = null;
    } else if (mayAnswer(contestant, contestant.held, dt)) {
      setPress(intent, contestant.held, true);
      contestant.held = null;
    }
  }
  // The next swing of a combo would keep anything else waiting until it was forgotten.
  if (contestant.held && !isAttack(contestant.held) && !isDodge(contestant.held)) {
    intent.attackPressed = false;
    if (body.attack) body.attack.queued = false;
  }
}
