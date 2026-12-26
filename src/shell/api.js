// The page's client for the server at /api. fetch and storage are passed in, so it runs in Node.
// A call gives { ok: true, value } or { ok: false, error, message }, and never rejects.

import { contentMark } from '../game/contentMark.js';

export const TOKEN_KEY = 'fine-print-live.token';

const TIMEOUT_MS = 15_000;

function offline() {
  return { ok: false, error: 'offline', message: 'The server cannot be reached.' };
}

/** A browser can block storage, and then every use of it throws. */
function attempt(use) {
  try {
    return use();
  } catch {
    return null;
  }
}

export function createApi({ fetch, storage, base = '/api' }) {
  // Held here too, so a sign-in lasts as long as the page even with storage blocked.
  const stored = () => attempt(() => storage.getItem(TOKEN_KEY));
  let token = stored();

  function keep(fresh) {
    token = fresh;
    attempt(() => storage.setItem(TOKEN_KEY, fresh));
  }

  /** Drops one sign-in and no other: this page may have a newer one by now, and another tab may have stored its own. */
  function forget(old) {
    if (token === old) token = null;
    attempt(() => {
      if (storage.getItem(TOKEN_KEY) === old) storage.removeItem(TOKEN_KEY);
    });
  }

  /**
   * The value is the whole answer; each call checks it has what it should. Nothing is awaited before
   * `fetch`, so a call made as the page closes is under way when it returns.
   */
  async function send(method, path, body, options) {
    const sentWith = token;
    const headers = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (sentWith) headers.authorization = `Bearer ${sentWith}`;
    let response;
    let answer;
    try {
      response = await fetch(base + path, {
        method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS), ...options,
      });
      answer = await response.json();
    } catch {
      return offline();
    }
    if (response.ok) return answer ? { ok: true, value: answer } : offline();
    const { error, message } = answer ?? {};
    if (!error || !message) return offline();
    if (error === 'bad_token') forget(sentWith);
    return { ok: false, error, message };
  }

  /** The answer, so long as `has` finds in its value what it should. */
  const checked = (result, has) => (!result.ok || has(result.value) ? result : offline());

  /** A call whose answer is the value. */
  async function ask(method, path, body, has = () => true, options) {
    return checked(await send(method, path, body, options), has);
  }

  /**
   * A call for a visit, which can outlast a sign-in: it goes on with the one another tab has made since. No other
   * call does, as it would be done to the account of whoever that is; a visit has a key, and is refused.
   */
  async function askInVisit(path, body, options) {
    token ??= stored();
    const result = await sendInVisit(path, body, options);
    if (result.error !== 'bad_token' || token !== null) return result;
    token = stored();
    return token === null ? result : sendInVisit(path, body, options);
  }

  /** Somebody else's sign-in is let go of, so that the next call looks for the owner's. It stays stored: it is good. */
  async function sendInVisit(path, body, options) {
    const sentWith = token;
    const result = await send('POST', path, body, options);
    if (result.error === 'other_account' && token === sentWith) token = null;
    return result;
  }

  async function signIn(path, username, password) {
    const result = await send('POST', path, { username, password });
    if (!result.ok) return result;
    const { token: fresh, username: name } = result.value;
    if (!fresh || !name) return offline();
    keep(fresh);
    return { ok: true, value: { username: name } };
  }

  return {
    hasToken: () => Boolean(token),
    /** The sign-in itself, for the relay alone. It goes in no address and no log. */
    token: () => token,
    /** Whether the next page would have this sign-in. Storage may be blocked, full, or hold another tab's by now. */
    isStored: () => Boolean(token) && stored() === token,

    register: (username, password) => signIn('/register', username, password),
    login: (username, password) => signIn('/login', username, password),

    async logout() {
      // Forgotten at once, or a late answer would drop the sign-in that came after it.
      const sent = send('POST', '/logout');
      forget(token);
      await sent;
    },

    async listContestants() {
      const result = await send('GET', '/contestants');
      if (!result.ok) return result;
      const { username, contestants } = result.value;
      return username && Array.isArray(contestants) ? { ok: true, value: { username, contestants } } : offline();
    },

    async createContestant({ name, race, look }) {
      const result = await send('POST', '/contestants', { name, race, look });
      if (!result.ok) return result;
      const { contestant } = result.value;
      return contestant ? { ok: true, value: contestant } : offline();
    },

    listWorlds: () => ask('GET', '/worlds', undefined,
      ({ username, worlds }) => username && Array.isArray(worlds)),
    createWorld: ({ contestant, seed }) => ask('POST', '/worlds', { contestant, seed }, ({ code }) => code),
    lookUpWorld: (code) => ask('POST', '/worlds/look', { code }, (world) => world.code && world.floor !== undefined
      && Array.isArray(world.names) && typeof world.finished === 'boolean' && typeof world.member === 'boolean'
      && (!world.member || Number.isSafeInteger(world.saves))),
    joinWorld: ({ code, contestant }) => ask('POST', '/worlds/join', { code, contestant }, (world) => world.code),
    leaveWorld: (code) => ask('POST', '/worlds/leave', { code }),
    enterWorld: (code, { after = null } = {}) => ask('POST', '/worlds/enter', { code, mark: contentMark(), after }, (visit) => visit.code
      && visit.key && visit.world && Array.isArray(visit.members) && Number.isInteger(visit.local)),

    keepVisit: ({ code, key }) => askInVisit('/worlds/keep', { code, key }),
    claimVisit: async ({ code, key, next }) => checked(
      await askInVisit('/worlds/claim', { code, key, next }), ({ saves }) => Number.isSafeInteger(saves),
    ),
    saveVisit: ({ code, key, save }) => askInVisit('/worlds/save', { code, key, save }),
    // `keepalive`, so that it outlives the page. `next` is there only when a claim has had no answer.
    endVisit: ({ code, key, next, save }) => askInVisit('/worlds/end', { code, key, next, save }, { keepalive: true }),
  };
}
