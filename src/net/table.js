// The page's end of a game for two: the connection to the relay, from meeting the other
// player to the end of the run. It says hello again by itself when the connection drops.
// The socket class and the timers are passed in, so it runs in Node.

import { contentMark } from '../game/contentMark.js';

const PING_MS = 2000;
const QUIET_MS = 8000; // nothing heard for this long is a dropped connection
const RETRY_MS = 1000;
const LASTED_MS = 10_000; // a connection that closes sooner is not made again at once, or it could go round and round
const GIVE_UP_MS = 18_000; // a little before the relay lets the seat go

export const CANNOT_REACH = 'The server cannot be reached.';

/** Where the relay is for a page at `location`, or null where no server is: a page opened from disk. */
export function relayUrl({ protocol, host }) {
  if (protocol === 'https:') return `wss://${host}/api/play`;
  return protocol === 'http:' ? `ws://${host}/api/play` : null;
}

/**
 * `on` has a function for each thing the lobby shows: `seated({ code, seat })`,
 * `lobby(players)`, `problem(message)`, `start({ seed, seat, players, world })`, `refused(message, error)`
 * and `lost(message)`, the last two each the end of it. After a `problem` nobody is ready, and both may try
 * again. `world` is the visit of a saved world's table. `build` is the page's version: both must have the same.
 */
export function createTable({ url, build, me, on, Socket = globalThis.WebSocket, now = () => performance.now(), random = Math.random }) {
  let socket = null;
  let seat = null; // { code, seat, key }
  let playing = false;
  let over = false;
  let heardAt = 0;
  let lostAt = null; // when the connection dropped, in play
  let backAt = -Infinity; // when the relay last took us back
  let retry = null; // the next try, while it waits
  let game = null; // what plays: see `play`
  const early = []; // what came before the floor was up
  const pingedAt = []; // when each ping of the lobby went out that has no answer yet
  let roundTrip = null; // milliseconds, the least of them: a busy page or server only ever adds

  const say = (message) => {
    if (message.t === 'ping' && !playing && socket?.readyState === 1) pingedAt.push(now());
    sendText(JSON.stringify(message));
  };

  function sendText(text) {
    if (socket?.readyState === 1) socket.send(text);
  }

  function open(hello) {
    let mine;
    try {
      mine = new Socket(url);
    } catch {
      dropped();
      return;
    }
    socket = mine;
    heardAt = now();
    mine.onopen = () => mine === socket && say(hello());
    mine.onmessage = ({ data }) => {
      if (mine !== socket || typeof data !== 'string') return;
      heardAt = now();
      hear(data);
    };
    mine.onclose = () => mine === socket && dropped();
    mine.onerror = () => {};
  }

  function end() {
    over = true;
    clearInterval(pings);
    clearTimeout(retry);
    const last = socket;
    socket = null;
    last?.close(1000);
  }

  function dropped() {
    socket = null;
    if (over) return;
    if (!playing) {
      end();
      on.lost?.(CANNOT_REACH);
      return;
    }
    if (retry !== null) return; // It was the try made at once, and the next one waits already.
    const isFirst = lostAt === null;
    lostAt ??= now();
    if (now() - lostAt > GIVE_UP_MS) {
      goOnAlone();
      return;
    }
    // One wait is shorter by chance. So when a server has turned everybody away, not all ask again in the same moments.
    const isSpread = !isFirst && now() - lostAt < RETRY_MS * 1.5;
    retry = setTimeout(() => { retry = null; resume(); }, isSpread ? RETRY_MS * (1 - random() / 2) : RETRY_MS);
    if (isFirst && now() - backAt > LASTED_MS) resume();
  }

  /** Ask for our seat on a new connection. The try made at once may still hang, and makes way. */
  function resume() {
    const old = socket;
    socket = null;
    old?.close(4000); // Not 1000, which would give up the seat.
    open(() => ({ t: 'resume', code: seat.code, key: seat.key, have: game?.have() ?? 0 }));
  }

  /** The relay has no place for us any more, so neither page waits for the other. */
  function goOnAlone() {
    end();
    deliver({ t: 'left', tick: null });
  }

  /** To the floor, or kept until it is up. */
  function deliver(message) {
    if (game) game.hear(message);
    else early.push(message);
  }

  function hear(text) {
    if (text[0] !== '{') {
      deliver(text);
      return;
    }
    const message = JSON.parse(text);
    switch (message.t) {
      case 'seated':
        seat = { code: message.code, seat: message.seat, key: message.key };
        say({ t: 'ping' }); // A friend may be ready before the next one is due.
        on.seated?.(seat);
        break;
      case 'lobby':
        on.lobby?.(message.players);
        break;
      case 'problem':
        on.problem?.(message.message);
        break;
      case 'start':
        playing = true;
        on.start?.(message);
        break;
      case 'resumed':
        lostAt = null;
        backAt = now();
        clearTimeout(retry);
        retry = null;
        for (const frames of game?.framesAfter(message.have) ?? []) sendText(frames);
        break;
      case 'refused':
        if (playing) {
          goOnAlone();
        } else {
          end();
          on.refused?.(message.message, message.error);
        }
        break;
      case 'left':
        deliver(message);
        end();
        break;
      case 'away':
      case 'back':
      case 'trace':
        deliver(message);
        break;
      case 'pong':
        if (pingedAt.length) roundTrip = Math.min(roundTrip ?? Infinity, now() - pingedAt.shift());
        break;
      default:
    }
  }

  const pings = setInterval(() => {
    if (!socket) return;
    if (now() - heardAt > QUIET_MS) {
      const old = socket;
      dropped();
      old.close(4000); // Not 1000, which would give up the seat.
      return;
    }
    say({ t: 'ping' });
  }, PING_MS);

  return {
    host: (seed) => open(() => ({ t: 'host', me, build, ...(seed && { seed }) })),
    join: (code) => open(() => ({ t: 'join', code, me, build })),
    /** The table of a saved world, whose code and sign-in say who one is. */
    atWorld: (code, token) => open(() => ({ t: 'table', code, token, build, mark: contentMark() })),
    ready: (isReady) => say({ t: 'ready', on: isReady }),
    /** An Intent or a hash. None before `resumed`: the relay takes no gap, and `framesAfter` gives them again. */
    send: (text) => { if (lostAt === null) sendText(text); },
    trace: (data) => say({ t: 'trace', data }),
    /**
     * The floor is up. `hear(message)` gets every text of input or hash, and { t } of 'away',
     * 'back', 'trace' and 'left'; `have()` is the last tick of the other's it has, and
     * `framesAfter(tick)` its own since then.
     */
    play(plays) {
      game = plays;
      for (const message of early.splice(0)) game.hear(message);
    },
    /** Milliseconds to the relay and back, as the lobby found it, or null. */
    roundTrip: () => roundTrip,
    /** Leave for good, and say so. Gives when the relay has heard it, as it answers the close; at once if there is no line to it. */
    leave() {
      const last = socket?.readyState === 1 ? socket : null;
      if (last) say({ t: 'leave' });
      end();
      return new Promise((resolve) => {
        if (last) last.onclose = resolve;
        else resolve();
      });
    },
    /** Whether the connection is down for now. */
    isLost: () => lostAt !== null && !over,
    /** For a test: pull the plug. */
    drop: () => socket?.close(4000),
  };
}
