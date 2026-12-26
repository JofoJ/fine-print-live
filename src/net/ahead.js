// Drawing only, and only in a game for two. A player's key is played a few ticks after it is read,
// and until then is known to their own page alone. This says where that page may draw its own
// contestant meanwhile: where those keys will have taken it, by the body's own rules, on a copy.
// The game never hears of the copy. It cannot know what a monster is about to do, so in anything
// but a walk or a roll the contestant is drawn as played.

import { createIntent } from '../core/intent.js';
import { FIXED_STEP } from '../core/loop.js';
import { ContestantBody } from '../game/contestantBody.js';
import { canPay } from '../game/costs.js';
import { holdPresses } from '../game/heldPress.js';
import { isOnRevolve, turnIn, turnedAbout } from '../game/revolve.js';
import { carry } from '../game/shapes.js';
import { skillById } from '../game/skills.js';
import { hasStatus } from '../game/statuses.js';
import { currentAt } from '../game/tide.js';
import { stepWalkways } from '../game/walkways.js';
import { unpackIntent } from './wire.js';

const HITCH = 0.1; // seconds: a frame as long as this was no moment to guess in
const FAR = 0.5; // metres: a guess this wrong is not followed by another for a while
const REST = 0.5; // seconds
const SLIDE = 6; // metres a second at which a wrong guess is put right
const PUT = 0.4; // metres in a tick: more than it goes by itself, or in a roll with the current, so the game has put it there
const CATCH_UP = 2; // how fast time may pass for the figure as it gets ahead, but in a roll, which is fast enough,
const FALL_BACK = 0.5; // and as it is caught up with

/** What is not copied: the walls, which are shared, and all that would let the copy tell anybody or hit anybody. */
const OWN = new Set(['collision', 'ctx', 'events', 'onTorchSweep']);
const copyOf = (value) => (value !== null && typeof value === 'object' && !Array.isArray(value) ? { ...value } : value);
const between = (a, b, share) => a + (b - a) * share;

/** Whether what a contestant is in the middle of leaves its next steps to its keys alone. */
function isFree({ body, cast, held }) {
  return !body.dead && !body.attack && !body.hold && !cast && !held
    && body.flinchTime <= 0 && !hasStatus(body, 'stunned') && !(body.slowed > 0);
}

/** Take a body along as the floor under it will in the step that ends `seconds` from now: as sim.js does after its own step. */
export function carryOn({ game, floor, collision }, body, seconds) {
  stepWalkways(floor.walkways, [body], collision, FIXED_STEP);
  for (const revolve of game.revolves) {
    const angle = turnIn(revolve, seconds, FIXED_STEP);
    if (angle !== 0 && isOnRevolve(revolve, body)) Object.assign(body, turnedAbout(revolve, body, angle));
  }
  const current = currentAt(game.tide, floor.dungeon?.tidal ?? [], body, seconds);
  if (current) carry(body, current.x * FIXED_STEP, current.z * FIXED_STEP, collision);
}

export class Ahead {
  /** `carryAlong(body, seconds)` moves a body as the floor will, so many seconds from now. */
  constructor(contestant, carryAlong = () => {}) {
    const { id, body: { collision, x, z } } = contestant;
    this.contestant = contestant;
    this.carryAlong = carryAlong;
    this.copy = new ContestantBody({ id, collision, x, z });
    this.intent = createIntent();
    this.reset();
  }

  /** The contestant has been put somewhere: begin again from there. */
  reset() {
    this.played = []; // where the body stood after the last few ticks, the latest last
    this.at = null; // the moment drawn last, in ticks, and where the figure was then
    this.offX = 0; // how far from there it was drawn, while a wrong guess is put right
    this.offZ = 0;
    this.rest = 0;
  }

  /** After each tick. */
  note(tick) {
    const { x, z } = this.contestant.body;
    const before = this.played.at(-1);
    // Clear of a shutting door, say. That is no wrong guess: the figure is put as far, at once.
    if (before && Math.hypot(x - before.x, z - before.z) > PUT) {
      const [byX, byZ] = [x - before.x, z - before.z];
      for (const place of [...this.played, this.at]) if (place) Object.assign(place, { x: place.x + byX, z: place.z + byZ });
    }
    this.played.push({ tick, x, z });
    if (this.played.length > 40) this.played.shift();
  }

  /** The keys not yet played, on the copy: a place for each, and the last tick that can be drawn from them. */
  #play(frames, tick) {
    const { contestant, copy, intent } = this;
    const { body, sheet, cast, cooldowns } = contestant;
    copy.collision = body.collision;
    for (const key of Object.keys(body)) if (!OWN.has(key)) copy[key] = copyOf(body[key]);
    const me = { body: copy, sheet, intent, cast, held: null };
    const places = [{ tick, x: body.x, z: body.z, pose: body.pose }];
    let casts = false;
    let isCut = false;
    for (const [index, frame] of frames.entries()) {
      unpackIntent(frame, intent);
      holdPresses(me, FIXED_STEP);
      const skill = skillById(sheet.loadout[intent.skillPressed.indexOf(true)]);
      if (skill && !(cooldowns[skill.id] > index * FIXED_STEP) && canPay(skill, me)) {
        casts = true;
        isCut = Boolean(skill.rooted);
      }
      // A swing turns to its foe, and lands on it, when it is played.
      if (isCut || (intent.attackPressed && !copy.dodge && !copy.hold && !casts)) {
        isCut = true;
        break;
      }
      copy.update(FIXED_STEP, 0, intent);
      this.carryAlong(copy, (index + 1) * FIXED_STEP);
      places.push({ tick: tick + index + 1, x: copy.x, z: copy.z, pose: copy.pose });
    }
    return { places, casts, isCut };
  }

  /**
   * Where and how to draw the contestant, `dt` seconds after the last time, with `frames` read
   * and not yet played. Null is as played.
   */
  look(frames, tick, dt) {
    this.at ??= { tick, x: this.contestant.body.x, z: this.contestant.body.z };
    this.rest = dt >= HITCH ? REST : Math.max(0, this.rest - dt);
    const mayGuess = this.rest === 0 && isFree(this.contestant);
    const lead = Math.max(0, Math.ceil(this.at.tick) - tick);
    const { places, casts, isCut } = this.#play(mayGuess ? frames : frames.slice(0, lead), tick);

    // The moment drawn last, as it is known to be by now.
    const now = this.#placeAt(places, this.at.tick);
    const wrongX = this.at.x - now.x;
    const wrongZ = this.at.z - now.z;
    if (Math.hypot(wrongX, wrongZ) > FAR) this.rest = REST;
    this.offX += wrongX;
    this.offZ += wrongZ;
    const off = Math.hypot(this.offX, this.offZ);
    const keep = Math.max(0, 1 - (SLIDE * dt) / (off || 1));
    this.offX *= keep;
    this.offZ *= keep;

    const last = places.at(-1).tick;
    const wanted = mayGuess && !casts ? last : tick;
    const ticks = dt / FIXED_STEP;
    const soon = this.#placeAt(places, this.at.tick + ticks * CATCH_UP);
    const rolls = [now, soon].some(({ pose }) => pose?.action === 'roll');
    const most = this.at.tick + ticks * (rolls ? 1 : CATCH_UP);
    const next = Math.min(last, Math.max(wanted, this.at.tick + ticks * FALL_BACK), most);
    const drawn = Math.max(tick, next);
    const { x, z, pose } = this.#placeAt(places, drawn);
    this.at = { tick: drawn, x, z };
    if (drawn === tick && Math.hypot(this.offX, this.offZ) < 0.001) {
      this.offX = 0;
      this.offZ = 0;
      return null;
    }
    const stands = isCut && drawn === last;
    return {
      x: x + this.offX, z: z + this.offZ, pose: stands ? { speed: 0, action: 'idle', facing: pose.facing } : pose,
    };
  }

  /** A place on the way the body has gone and is to go. */
  #placeAt(places, tick) {
    const way = tick < places[0].tick ? this.played : places;
    const after = way.find((place) => place.tick >= tick) ?? way.at(-1) ?? places[0];
    const before = way[way.indexOf(after) - 1] ?? after;
    const share = after === before ? 1 : 1 - Math.min(1, after.tick - tick);
    return { x: between(before.x, after.x, share), z: between(before.z, after.z, share), pose: after.pose };
  }
}
