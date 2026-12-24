// A dodge or a skill pressed a moment too early: while a swing, a roll or a cast still has the
// body. The press is kept for a short time and made again on the first step it can be answered,
// so that nothing a player asks for is lost. It is state like any other: plain, and the same on
// every screen.

import { hasStatus } from './statuses.js';

/** How long a press is kept, in seconds: longer than any swing but the slowest takes to land. */
export const HOLD_SECONDS = 0.4;

/** Whether a roll could start now: nothing has the body, or a swing that has landed does. */
function mayRoll({ body }, dt) {
  const { attack, dodge } = body;
  if (dodge || !body.canRollWithin(dt)) return false;
  return !attack || attack.time >= attack.record.windup + attack.record.active;
}

const mayCast = ({ cast, body }) => !cast && !body.attack && !body.dodge;

/** Before anything reads the Intent this step: keep what came too early, or press again what has waited. */
export function holdPresses(contestant, dt) {
  const { body, intent } = contestant;
  if (!body.alive || body.flinchTime > 0 || hasStatus(body, 'stunned')) {
    contestant.held = null;
    return;
  }
  const slot = intent.skillPressed.indexOf(true);
  if (intent.dodgePressed) {
    contestant.held = mayRoll(contestant, dt) ? null : { slot: null, time: HOLD_SECONDS };
  } else if (slot >= 0) {
    contestant.held = null;
    if (!mayCast(contestant)) {
      contestant.held = { slot, time: HOLD_SECONDS };
      intent.skillPressed.fill(false);
    }
  } else if (contestant.held) {
    contestant.held.time -= dt;
    const { slot: wanted, time } = contestant.held;
    if (time <= 0) {
      contestant.held = null;
    } else if (wanted === null ? mayRoll(contestant, dt) : mayCast(contestant)) {
      contestant.held = null;
      if (wanted === null) intent.dodgePressed = true;
      else intent.skillPressed[wanted] = true;
    }
  }
  // The next swing of a combo would keep a skill waiting until it was forgotten.
  if (contestant.held && contestant.held.slot !== null) {
    intent.attackPressed = false;
    if (body.attack) body.attack.queued = false;
  }
}
