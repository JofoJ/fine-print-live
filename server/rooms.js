// Games for two: made with a short code, joined by it, and then a relay. No rule of the game
// runs here. Each browser runs the whole game, and this passes each one's Intents to the other.
// Two members of a saved world meet at its table instead, a game under the world's own code.
// Nothing here is written to disk or logged. `now` is milliseconds, given by the caller.
//
// A link is one connection: { send(text), close(code, reason) }. Lobby messages are JSON with
// a type `t`; input and hashes are the short texts of `src/net/wire.js`.

import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

import { checkContestantName, checkLook, checkRace } from '../src/game/validation.js';
import { fullLook } from '../src/game/looks.js';
import { packInput, readHash, readInput } from '../src/net/wire.js';

/** No 0, O, 1, I or L, and no U, which keeps most words out. */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const CODE_LENGTH = 5;
const WORLD_CODE_LENGTH = 6; // As `worlds.js` makes them.
const SEATS = 2;
/** How far one browser may get ahead of the other: it cannot step without the other's input. */
const MAX_AHEAD = 120;
const MAX_TRACE_CHARS = 3500;

export const LIMITS = Object.freeze({
  games: 100,
  keptFrames: 1800, // 30 s of each seat's input, for one who comes back
  awayMs: 20_000, // a dropped connection keeps its seat this long
  lobbyMs: 30 * 60_000,
  gameMs: 4 * 60 * 60_000,
});

export class Refused extends Error {
  constructor(error, message) {
    super(message);
    this.error = error;
  }
}

const refuse = (error, message) => { throw new Refused(error, message); };
const BROKEN = () => refuse('invalid', 'That message made no sense.');
/** A bad sign-in, a wrong code and a world of others are all told this, so that none learns which it is. */
export const notYours = () => refuse('no_game', 'No world of yours has that code.');

/** A contestant's setup as the game takes it: nothing else from the message goes on. */
function readSetup(me) {
  if (me === null || typeof me !== 'object') BROKEN();
  const { name, race, look } = me;
  const problem = checkContestantName(name) ?? (race === null ? null : checkRace(race)) ?? checkLook(look);
  if (problem) refuse('invalid', problem);
  return { name: name.trim(), race, look: fullLook(look) };
}

function sameKey(given, kept) {
  const a = Buffer.from(String(given));
  const b = Buffer.from(kept);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The code of a game or of a saved world's table, or null. */
export function readCode(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  const fits = code.length === CODE_LENGTH || code.length === WORLD_CODE_LENGTH;
  return fits && [...code].every((letter) => CODE_LETTERS.includes(letter)) ? code : null;
}

/**
 * `worlds` is what `worldsForPlay` gives, or null where no world is saved: `seat(token, code, mark)` gives
 * { accountId, me }, and `enter(code, accountIds)` the visit. Both throw `Refused`.
 */
export function createRooms({ now = Date.now, limits: asked = {}, worlds = null } = {}) {
  const limits = { ...LIMITS, ...asked };
  const games = new Map(); // code -> game
  const places = new Map(); // link -> { game, seat }

  const say = (seat, message) => seat?.link?.send(JSON.stringify(message));
  const otherOf = ({ game, seat }) => game.seats[1 - seat];

  function newCode() {
    for (;;) {
      const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
      if (!games.has(code)) return code;
    }
  }

  function needRoom() {
    if (games.size >= limits.games) refuse('full', 'Every stage is taken. Try again in a few minutes.');
  }

  function needBuild(build) {
    if (typeof build !== 'string' || build.length > 40) BROKEN();
  }

  function open(code, build, more) {
    const game = { code, build, isTable: false, playing: false, seats: Array(SEATS).fill(null), since: now(), ...more };
    games.set(code, game);
    return game;
  }

  /** `accountId` is for a table alone, and is told to nobody. */
  function sit(game, seat, link, me, accountId = null) {
    game.seats[seat] = {
      me, accountId, link, ready: false, key: randomBytes(18).toString('base64url'), last: 0, frames: [], awaySince: null,
    };
    places.set(link, { game, seat });
    say(game.seats[seat], { t: 'seated', code: game.code, seat, key: game.seats[seat].key });
    tellLobby(game);
  }

  function tellLobby(game) {
    const players = game.seats.map((seat) => seat && { ...seat.me, ready: seat.ready });
    for (const seat of game.seats) say(seat, { t: 'lobby', players });
  }

  /** Empty a seat. A game with nobody in it is gone. */
  function leave(game, seat) {
    const gone = game.seats[seat];
    if (!gone) return;
    places.delete(gone.link);
    game.seats[seat] = null;
    if (game.seats.every((each) => !each)) {
      games.delete(game.code);
    } else if (game.playing) {
      game.departed = gone; // for the other, should its own connection be down just now
      // Everything it sent has gone out before this, so the other knows its last Intent.
      say(game.seats[1 - seat], { t: 'left', tick: gone.last + 1 });
    } else {
      tellLobby(game);
    }
  }

  /** The empty chair in a game that has not started, for a page of this build. */
  function chairAt(game, build) {
    const seat = game.seats.indexOf(null);
    if (game.playing || seat < 0) refuse('taken', 'That game already has two contestants.');
    if (build !== game.build) refuse('build', 'The two pages are different versions. Reload both.');
    return seat;
  }

  /**
   * One visit for the two at a table, or null if it is refused. Then both are told why and stay seated, neither
   * of them ready, so that they may try again. A fault is told to both too, and thrown on: `play.js` logs it
   * and closes the connection of the one who pressed last.
   */
  function goIn(game) {
    try {
      return worlds.enter(game.code, game.seats.map(({ accountId }) => accountId));
    } catch (error) {
      const isRefusal = error instanceof Refused;
      const message = isRefusal ? error.message : 'Something went wrong.';
      for (const seat of game.seats) seat.ready = false;
      for (const seat of game.seats) say(seat, { t: 'problem', message });
      tellLobby(game);
      if (!isRefusal) throw error;
      return null;
    }
  }

  const lobby = {
    host(link, { me, build, seed }) {
      needRoom();
      const setup = readSetup(me);
      needBuild(build);
      if (seed !== undefined && (typeof seed !== 'string' || !/^[\w -]{1,40}$/.test(seed))) BROKEN();
      sit(open(newCode(), build, { seed: seed ?? String(randomInt(2 ** 32)) }), 0, link, setup);
    },

    join(link, { code, me, build }) {
      const game = games.get(readCode(code));
      if (!game || game.isTable) refuse('no_game', 'No game has that code. It may have ended.');
      const seat = chairAt(game, build);
      sit(game, seat, link, readSetup(me));
    },

    /** Sit down at a saved world's table. The first to come opens it. */
    table(link, { code: typed, token, build, mark }) {
      if (!worlds) notYours();
      // Asked before all else, so that a stranger learns nothing. The token is used here and not kept.
      const { accountId, me } = worlds.seat(token, typed, mark);
      const code = readCode(typed.replace(/[\s-]/g, '')); // `worlds.js` takes one with spaces and hyphens too.
      const game = games.get(code);
      // A connection that died unseen holds its chair until `play.js` finds it quiet.
      if (game?.seats.some((each) => each?.accountId === accountId)) {
        refuse('taken', 'You are at that table already. Close the other page, or wait a minute.');
      }
      if (game) {
        sit(game, chairAt(game, build), link, me, accountId);
        return;
      }
      needRoom();
      needBuild(build);
      sit(open(code, build, { isTable: true }), 0, link, me, accountId);
    },

    /** Take a seat back after a dropped connection. `have` is the last tick of the other's it has. */
    resume(link, { code, key, have }) {
      const game = games.get(readCode(code));
      const seat = game?.playing ? game.seats.findIndex((each) => each && sameKey(key, each.key)) : -1;
      if (seat < 0) refuse('no_game', 'The game went on without you.');
      if (!Number.isSafeInteger(have) || have < 0) BROKEN();
      const mine = game.seats[seat];
      const present = game.seats[1 - seat];
      const other = present ?? game.departed;
      const missing = other.last - have;
      if (missing < 0) BROKEN();
      if (missing > other.frames.length) refuse('no_game', 'The game went on without you.');
      const old = mine.link;
      if (old) {
        places.delete(old);
        old.close(1000, 'taken over');
      }
      Object.assign(mine, { link, awaySince: null });
      places.set(link, { game, seat });
      say(mine, { t: 'resumed', have: mine.last });
      for (let i = other.frames.length - missing; i < other.frames.length;) i += resend(link, other, i);
      if (present) say(present, { t: 'back' });
      else say(mine, { t: 'left', tick: other.last + 1 });
    },
  };

  /** Send a run of a seat's kept frames, from the one at `index`; gives how many went. */
  function resend(link, { frames, last }, index) {
    const run = [];
    for (let size = 0; index + run.length < frames.length && run.length < 60; ) {
      size += frames[index + run.length].length + 1;
      if (size > 3000 && run.length) break;
      run.push(frames[index + run.length]);
    }
    link.send(packInput({ first: last - frames.length + 1 + index, at: 0, lead: 0, peak: 0, frames: run }));
    return run.length;
  }

  const seated = {
    ready({ game, seat }, { on }) {
      if (game.playing) return;
      game.seats[seat].ready = on === true;
      if (!game.seats.every((each) => each?.ready)) {
        tellLobby(game);
        return;
      }
      const world = game.isTable ? goIn(game) : null;
      if (game.isTable && !world) return;
      game.playing = true;
      game.since = now();
      const players = game.seats.map(({ me }) => me);
      const start = { t: 'start', seed: world?.world.seed ?? game.seed, players, ...(world && { world }) };
      game.seats.forEach((each, seatNumber) => say(each, { ...start, seat: seatNumber }));
    },

    leave({ game, seat }) {
      leave(game, seat);
    },

    /** What a page sends the other when their games have come apart, for the console. */
    trace(place, { data }) {
      if (typeof data !== 'string' || data.length > MAX_TRACE_CHARS) BROKEN();
      say(otherOf(place), { t: 'trace', data });
    },
  };

  /** One seat's Intents, each for the tick after the one before. */
  function relayInput(place, text) {
    const { game, seat } = place;
    const mine = game.seats[seat];
    const other = otherOf(place);
    const input = readInput(text);
    if (!input || !game.playing) BROKEN();
    // Those it sent again, after coming back, and that got here the first time.
    const known = mine.last + 1 - input.first;
    if (known < 0) BROKEN();
    const frames = input.frames.slice(known);
    if (!frames.length) return;
    if (other && mine.last + frames.length > other.last + MAX_AHEAD) BROKEN();
    const first = mine.last + 1;
    mine.last += frames.length;
    mine.frames.push(...frames);
    if (mine.frames.length > limits.keptFrames * 1.2) mine.frames.splice(0, mine.frames.length - limits.keptFrames);
    other?.link?.send(packInput({ ...input, first, frames }));
  }

  return {
    /** One message from a link. Throws `Refused` with what to tell it. */
    receive(link, text) {
      const place = places.get(link);
      if (text[0] === 'I') {
        if (!place) BROKEN();
        relayInput(place, text);
        return;
      }
      if (text[0] === 'H') {
        if (!place || !readHash(text)) BROKEN();
        otherOf(place)?.link?.send(text);
        return;
      }
      let message;
      try {
        message = JSON.parse(text);
      } catch {
        BROKEN();
      }
      const type = message?.t;
      if (type === 'ping') link.send('{"t":"pong"}');
      else if (place && Object.hasOwn(seated, type)) seated[type](place, message);
      else if (!place && Object.hasOwn(lobby, type)) lobby[type](link, message);
      else BROKEN();
    },

    /** A link has ended. One that dropped in play keeps its seat for a while. */
    gone(link, { clean }) {
      const place = places.get(link);
      if (!place) return;
      const { game, seat } = place;
      if (clean || !game.playing || !otherOf(place)) {
        seated.leave(place);
        return;
      }
      places.delete(link);
      Object.assign(game.seats[seat], { link: null, awaySince: now() });
      say(otherOf(place), { t: 'away' });
    },

    /** Let go of whoever has been away too long, and of old games. Called about once a second. */
    sweep() {
      const at = now();
      for (const game of [...games.values()]) {
        const old = at - game.since > (game.playing ? limits.gameMs : limits.lobbyMs);
        game.seats.forEach((each, seat) => {
          if (!each) return;
          if (old) {
            each.link?.close(1000, 'time is up');
            seated.leave({ game, seat });
          } else if (each.awaySince !== null && at - each.awaySince > limits.awayMs) {
            seated.leave({ game, seat });
          }
        });
      }
    },

    /** Whether another member could sit down at this world's table now. */
    hasTable(code) {
      const game = games.get(readCode(code));
      return Boolean(game?.isTable && !game.playing && game.seats.includes(null));
    },

    /** How many games there are, tables among them. */
    size: () => games.size,
  };
}
