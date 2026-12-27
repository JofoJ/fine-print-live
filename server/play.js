// Where a browser connects to play with a friend: a WebSocket at /api/play. Checks who may
// connect and how much they may send; `rooms.js` has the games. Logs no message: one may hold
// a name or a sign-in.

import { createRooms, Refused } from './rooms.js';
import { createThrottle } from './throttle.js';
import { acceptWebSocket, refuseUpgrade } from './websocket.js';

export const PLAY_PATH = '/api/play';
/** The messages that give a code, which may be a guess. */
const WITH_CODE = new Set(['join', 'resume', 'table']);
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export const PLAY_LIMITS = Object.freeze({
  connections: 250,
  perAddress: 24, // a room full of people may share one
  wrongCodes: 20, // a minute, for one address
  perSecond: 150, // messages, over a while
  burst: 400,
  quietMs: 45_000,
  pingMs: 15_000,
  sweepMs: 1000,
});

/** Only a page this server served, or one on this computer, may connect. A browser always says which page it is. */
export function originAllowed({ origin, host }) {
  if (!origin) return false;
  try {
    const page = new URL(origin);
    return /^https?:$/.test(page.protocol) && (page.host === host || LOCAL_HOSTS.has(page.hostname));
  } catch {
    return false;
  }
}

/** Input and hashes, which come many times a second and are not JSON. */
const isPlay = (text) => text[0] === 'I' || text[0] === 'H';

/** Whether a message gives a code. */
function givesCode(text) {
  try {
    return WITH_CODE.has(JSON.parse(text)?.t);
  } catch {
    return false; // `rooms.js` refuses it.
  }
}

function addressOf(req) {
  return req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress;
}

/** Answer upgrades on an HTTP server. Gives { rooms, close() }. `worlds` is as `createRooms` takes it. */
export function attachPlay(server, {
  now = Date.now, limits: asked = {}, worlds = null, rooms = createRooms({ now, worlds }),
  wrongCodes = createThrottle({ limit: asked.wrongCodes ?? PLAY_LIMITS.wrongCodes }),
} = {}) {
  const limits = { ...PLAY_LIMITS, ...asked };
  const open = new Map(); // connection -> address

  function onUpgrade(req, socket, head) {
    const address = addressOf(req);
    if (req.url.split('?')[0] !== PLAY_PATH) return refuseUpgrade(socket, 404, 'Not Found');
    if (!originAllowed(req.headers)) return refuseUpgrade(socket, 403, 'Forbidden');
    const fromHere = [...open.values()].filter((each) => each === address).length;
    if (open.size >= limits.connections || fromHere >= limits.perAddress) {
      return refuseUpgrade(socket, 503, 'Service Unavailable');
    }
    const connection = acceptWebSocket(req, socket, head);
    if (!connection) return undefined;
    open.set(connection, address);
    let allowance = limits.burst;
    let countedAt = now();

    connection.onText = (text) => {
      const at = now();
      allowance = Math.min(limits.burst, allowance + ((at - countedAt) / 1000) * limits.perSecond) - 1;
      countedAt = at;
      if (allowance < 0) {
        connection.close(1008, 'too many messages');
        return;
      }
      try {
        // `blocked` looks through every address with a wrong code, so not for each tick of play.
        if (!isPlay(text) && wrongCodes.blocked(address, at) && givesCode(text)) {
          throw new Refused('rate_limited', 'Too many wrong codes. Try again in a minute.');
        }
        rooms.receive(connection, text);
      } catch (error) {
        if (!(error instanceof Refused)) console.error(error.stack?.split('\n').slice(0, 3).join('\n'));
        if (error.error === 'no_game') wrongCodes.fail(address, at);
        const told = error instanceof Refused ? error : new Refused('server_error', 'Something went wrong.');
        connection.send(JSON.stringify({ t: 'refused', error: told.error, message: told.message }));
        // A page that sends nonsense is out of step for good. The others may be put right.
        if (told.error === 'invalid' || told.error === 'server_error') connection.close(1008, told.error);
      }
    };
    connection.onClose = (how) => {
      open.delete(connection);
      rooms.gone(connection, how);
    };
    return undefined;
  }
  server.on('upgrade', onUpgrade);

  const timers = [
    setInterval(() => rooms.sweep(), limits.sweepMs),
    setInterval(() => {
      for (const connection of [...open.keys()]) {
        if (Date.now() - connection.heardAt > limits.quietMs) connection.drop();
        else connection.ping();
      }
    }, limits.pingMs),
  ];
  for (const timer of timers) timer.unref();

  return {
    rooms,
    connections: () => open.size,
    close() {
      for (const timer of timers) clearInterval(timer);
      server.off('upgrade', onUpgrade);
      for (const connection of [...open.keys()]) connection.drop();
    },
  };
}
