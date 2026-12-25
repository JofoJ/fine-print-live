// The routes: the accounts, contestants and saved worlds at /api, and the built page at /.
// Request bodies and Authorization headers hold secrets, so nothing here logs them.

import { readFile } from 'node:fs/promises';

import { accountForToken, login, logout, register } from './accounts.js';
import { addContestant, listContestants } from './roster.js';
import { createThrottle } from './throttle.js';
import {
  claimVisit, createWorld, endVisit, enterWorld, joinWorld, keepVisit, leaveWorld, listWorlds, lookUpWorld, saveVisit,
} from './worlds.js';

const MAX_BODY_BYTES = 10 * 1024;
/** For the two routes that carry a save. */
const MAX_SAVE_BYTES = 32 * 1024;
export const STATUS_OF = {
  invalid: 400, bad_credentials: 401, username_taken: 409, contestant_limit: 409,
  no_world: 404, full: 409, in_use: 409, world_limit: 409, replaced: 409, old: 409, newer: 409, finished: 409,
  other_account: 409, wait: 409,
};

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
/** Vercel serves the page itself, so `vercel.json` sends the framing rule and `nosniff` too. */
const PAGE_HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'content-security-policy': "frame-ancestors 'none'",
};

/** A request that is turned away, with what the player is told. */
class Refusal extends Error {
  constructor(status, error, message) {
    super(message);
    this.status = status;
    this.error = error;
  }
}

function notFound() {
  throw new Refusal(404, 'not_found', 'No such route.');
}

async function readBody(req, limit = MAX_BODY_BYTES) {
  const chunks = [];
  let size = 0;
  // An oversized body is read to its end but not kept, so the client can still hear the answer.
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= limit) chunks.push(chunk);
  }
  if (size > limit) throw new Refusal(413, 'too_large', 'Request body is too large.');
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    // The parser's own message quotes the body, so it goes no further.
    throw new Refusal(400, 'invalid', 'Request body must be valid JSON.');
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new Refusal(400, 'invalid', 'Request body must be a JSON object.');
  }
  return body;
}

async function readCredentials(req) {
  const { username, password } = await readBody(req);
  if (typeof username !== 'string' || typeof password !== 'string') {
    throw new Refusal(400, 'invalid', 'Username and password are required.');
  }
  return { username, password };
}

/** What accounts.js, roster.js and worlds.js return, as a status and a body. */
function answerFor(result, status, body = result.value) {
  if (!result.ok) throw new Refusal(STATUS_OF[result.error], result.error, result.message);
  return [status, body];
}

function bearerToken(req) {
  return /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
}

/** Render and Vercel put the player's address in this header; the socket's is then theirs. */
function addressOf(req) {
  return req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress;
}

/** Wrong passwords a minute for one username, and new accounts a minute for the whole server. */
const USERNAME_FAILURES = 20;
const NEW_ACCOUNTS = 30;
/** Codes that are no world's, a minute, from one address and by one account. */
const WRONG_CODES = 20;

/** `hasTable(code)` is whether a friend could sit down at that world's table now: the relay knows. */
export function createApp({ db, pagePath = null, now = Date.now, throttle = createThrottle(), hasTable = () => false }) {
  // A client can write its own address in the header. These two do not depend on it.
  const byUsername = createThrottle({ limit: USERNAME_FAILURES });
  const newAccounts = createThrottle({ limit: NEW_ACCOUNTS });
  const codesByAddress = createThrottle({ limit: WRONG_CODES });
  const codesByAccount = createThrottle({ limit: WRONG_CODES });
  const tooMany = () => new Refusal(429, 'rate_limited', 'Too many attempts. Try again in a minute.');

  function signedIn(req) {
    const account = accountForToken(db, bearerToken(req), now());
    if (!account) throw new Refusal(401, 'bad_token', 'Sign in again.');
    return account;
  }

  /** A route that runs one of worlds.js's functions for whoever is signed in. */
  const worldRoute = (work, limit) => async (req) => {
    const { id } = signedIn(req);
    return answerFor(work(db, id, await readBody(req, limit), now()), 200);
  };

  // For the two routes where a stranger learns that a code is somebody's. The others answer
  // no_world to every stranger, right code or wrong, so there is nothing to guess at there. (Only
  // whoever has the key of a visit hears more.)
  const codeRoute = (work) => async (req) => {
    const { id } = signedIn(req);
    const body = await readBody(req);
    const address = addressOf(req);
    const at = now();
    if (codesByAddress.blocked(address, at) || codesByAccount.blocked(id, at)) throw tooMany();
    // Counted before the code is looked up, as a sign-in is before its password is checked.
    codesByAddress.fail(address, at);
    codesByAccount.fail(id, at);
    const result = work(db, id, body, at);
    if (result.error !== 'no_world') {
      codesByAddress.forgive(address, at);
      codesByAccount.forgive(id, at);
    }
    return answerFor(result, 200);
  };

  /** Whether somebody waits at the table is for members alone, as is the number of saves. */
  function lookUp(...asked) {
    const result = lookUpWorld(...asked);
    if (!result.ok || !result.value.member) return result;
    return { ...result, value: { ...result.value, table: hasTable(result.value.code) } };
  }

  async function page() {
    if (pagePath === null) notFound();
    let html;
    try {
      html = await readFile(pagePath);
    } catch (error) {
      if (error.code === 'ENOENT') notFound();
      throw error;
    }
    return [200, html, PAGE_HEADERS];
  }

  const routes = {
    'GET /': page,
    'GET /fine-print-live.html': page,
    'GET /api/health': () => [200, { ok: true }],

    'POST /api/register': async (req) => {
      const credentials = await readCredentials(req);
      const at = now();
      if (newAccounts.blocked('all', at)) throw tooMany();
      newAccounts.fail('all', at);
      const result = await register(db, credentials, at);
      if (!result.ok) newAccounts.forgive('all', at);
      return answerFor(result, 201);
    },

    'POST /api/login': async (req) => {
      const credentials = await readCredentials(req);
      const address = addressOf(req);
      const at = now();
      const username = credentials.username.toLowerCase();
      if (throttle.blocked(address, at) || byUsername.blocked(username, at)) throw tooMany();
      // Counted before the check is awaited, or guesses sent at once would all get through.
      throttle.fail(address, at);
      byUsername.fail(username, at);
      const result = await login(db, credentials, at);
      // Only its own count: signing in to one account must not buy more guesses at another.
      if (result.ok) {
        throttle.forgive(address, at);
        byUsername.forgive(username, at);
      }
      return answerFor(result, 200);
    },

    'POST /api/logout': (req) => {
      logout(db, bearerToken(req));
      return [200, { ok: true }];
    },

    'GET /api/contestants': (req) => {
      const { id, username } = signedIn(req);
      return [200, { username, contestants: listContestants(db, id) }];
    },

    'POST /api/contestants': async (req) => {
      const { id } = signedIn(req);
      const result = addContestant(db, id, await readBody(req), now());
      return answerFor(result, 201, { contestant: result.value });
    },

    'GET /api/worlds': (req) => {
      const { id, username } = signedIn(req);
      return [200, { username, worlds: listWorlds(db, id, now()) }];
    },

    'POST /api/worlds': async (req) => {
      const { id } = signedIn(req);
      return answerFor(createWorld(db, id, await readBody(req), now()), 201);
    },

    'POST /api/worlds/look': codeRoute(lookUp),
    'POST /api/worlds/join': codeRoute(joinWorld),
    'POST /api/worlds/leave': worldRoute(leaveWorld),
    'POST /api/worlds/enter': worldRoute(enterWorld),
    'POST /api/worlds/keep': worldRoute(keepVisit),
    'POST /api/worlds/claim': worldRoute(claimVisit),
    'POST /api/worlds/save': worldRoute(saveVisit, MAX_SAVE_BYTES),
    'POST /api/worlds/end': worldRoute(endVisit, MAX_SAVE_BYTES),
  };

  return async (req, res) => {
    let answer;
    try {
      // HEAD is GET without the body, which Node leaves off by itself.
      const method = req.method === 'HEAD' ? 'GET' : req.method;
      const route = routes[`${method} ${req.url.split('?')[0]}`] ?? notFound;
      answer = await route(req);
    } catch (error) {
      if (error instanceof Refusal) {
        answer = [error.status, { error: error.error, message: error.message }];
      } else {
        console.error(error);
        answer = [500, { error: 'server_error', message: 'Something went wrong.' }];
      }
    }
    const [status, body, headers = JSON_HEADERS] = answer;
    res.writeHead(status, { ...headers, 'x-content-type-options': 'nosniff' });
    res.end(Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
}
