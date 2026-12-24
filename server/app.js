// The routes: the accounts and contestants at /api, and the built page at /.
// Request bodies and Authorization headers hold secrets, so nothing here logs them.

import { readFile } from 'node:fs/promises';

import { accountForToken, login, logout, register } from './accounts.js';
import { addContestant, listContestants } from './roster.js';
import { createThrottle } from './throttle.js';

const MAX_BODY_BYTES = 10 * 1024;
const STATUS_OF = {
  invalid: 400, bad_credentials: 401, username_taken: 409, contestant_limit: 409,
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

async function readBody(req) {
  const chunks = [];
  let size = 0;
  // An oversized body is read to its end but not kept, so the client can still hear the answer.
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MAX_BODY_BYTES) throw new Refusal(413, 'too_large', 'Request body is too large.');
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

/** What accounts.js and roster.js return, as a status and a body. */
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

export function createApp({ db, pagePath = null, now = Date.now, throttle = createThrottle() }) {
  // A client can write its own address in the header. These two do not depend on it.
  const byUsername = createThrottle({ limit: USERNAME_FAILURES });
  const newAccounts = createThrottle({ limit: NEW_ACCOUNTS });
  const tooMany = () => new Refusal(429, 'rate_limited', 'Too many attempts. Try again in a minute.');

  function signedIn(req) {
    const account = accountForToken(db, bearerToken(req), now());
    if (!account) throw new Refusal(401, 'bad_token', 'Sign in again.');
    return account;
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
