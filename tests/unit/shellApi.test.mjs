import test from 'node:test';
import assert from 'node:assert/strict';

import { contentMark } from '../../src/game/contentMark.js';
import { createApi, TOKEN_KEY } from '../../src/shell/api.js';

const OFFLINE = { ok: false, error: 'offline', message: 'The server cannot be reached.' };

/** Answers each call with the next entry: [status, body], or an Error for a fetch that rejects. */
function fakeFetch(...queue) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const next = queue.shift();
    if (next instanceof Error) throw next;
    const [status, body] = next;
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    return new Response(text, { status });
  };
  return { fetch, calls };
}

function fakeStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

function signedInApi(...queue) {
  const { fetch, calls } = fakeFetch(...queue);
  const storage = fakeStorage({ [TOKEN_KEY]: 'abc' });
  return { api: createApi({ fetch, storage }), calls, storage };
}

test('login posts the credentials, keeps the token and sends it from then on', async () => {
  const { fetch, calls } = fakeFetch(
    [200, { token: 'abc', username: 'Jo' }],
    [200, { username: 'Jo', contestants: [] }],
  );
  const storage = fakeStorage();
  const api = createApi({ fetch, storage });
  assert.equal(api.hasToken(), false);

  assert.deepEqual(await api.login('Jo', 'hunter2hunter2'), { ok: true, value: { username: 'Jo' } });
  assert.equal(calls[0].url, '/api/login');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers['content-type'], 'application/json');
  assert.equal(calls[0].init.headers.authorization, undefined);
  assert.deepEqual(JSON.parse(calls[0].init.body), { username: 'Jo', password: 'hunter2hunter2' });
  assert.equal(storage.map.get(TOKEN_KEY), 'abc');
  assert.equal(api.hasToken(), true);

  assert.deepEqual(await api.listContestants(), { ok: true, value: { username: 'Jo', contestants: [] } });
  assert.equal(calls[1].url, '/api/contestants');
  assert.equal(calls[1].init.method, 'GET');
  assert.equal(calls[1].init.headers.authorization, 'Bearer abc');
});

test('the sign-in is stored only where the next page would find this very one', async () => {
  const signIn = async (storage) => {
    const api = createApi({ fetch: fakeFetch([200, { token: 'abc', username: 'Jo' }]).fetch, storage });
    assert.equal(api.isStored(), false);
    await api.login('Jo', 'hunter2hunter2');
    assert.equal(api.hasToken(), true);
    return api;
  };
  const storage = fakeStorage();
  const api = await signIn(storage);
  assert.equal(api.isStored(), true);
  storage.map.set(TOKEN_KEY, 'of another tab');
  assert.equal(api.isStored(), false);
  storage.map.clear();
  assert.equal(api.isStored(), false);

  const refuse = () => { throw new Error('no'); };
  assert.equal((await signIn({ ...fakeStorage(), setItem: refuse })).isStored(), false); // A full quota.
  assert.equal((await signIn({ getItem: refuse, setItem: refuse, removeItem: refuse })).isStored(), false);
  assert.equal((await signIn(null)).isStored(), false);
});

test('register keeps the token too', async () => {
  const { fetch, calls } = fakeFetch([201, { token: 'new', username: 'Jo' }]);
  const storage = fakeStorage();
  const api = createApi({ fetch, storage, base: 'http://x/api' });
  assert.deepEqual(await api.register('Jo', 'pw'), { ok: true, value: { username: 'Jo' } });
  assert.equal(calls[0].url, 'http://x/api/register');
  assert.equal(storage.map.get(TOKEN_KEY), 'new');
});

test('a stored token is used by a new page', async () => {
  const { api, calls } = signedInApi([200, { username: 'Jo', contestants: [] }]);
  assert.equal(api.hasToken(), true);
  await api.listContestants();
  assert.equal(calls[0].init.headers.authorization, 'Bearer abc');
});

test('the token is there for the relay, for as long as the sign-in is', async () => {
  const { api } = signedInApi([200, { ok: true }], [200, { token: 'new', username: 'Jo' }]);
  assert.equal(api.token(), 'abc');
  await api.logout();
  assert.equal(api.token(), null);
  await api.login('Jo', 'hunter2hunter2');
  assert.equal(api.token(), 'new');
});

test('createContestant posts the pick and gives back the contestant', async () => {
  const contestant = { id: 1, name: 'Sam', race: 'human', look: {}, createdAt: 5 };
  const { api, calls } = signedInApi([201, { contestant }]);
  const pick = { name: 'Sam', race: 'human', look: {} };
  assert.deepEqual(await api.createContestant(pick), { ok: true, value: contestant });
  assert.equal(calls[0].url, '/api/contestants');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers.authorization, 'Bearer abc');
  assert.deepEqual(JSON.parse(calls[0].init.body), pick);
});

test('a failure passes its error and message through', async () => {
  const body = { error: 'username_taken', message: 'That username is already taken.' };
  const { fetch } = fakeFetch([409, body]);
  const api = createApi({ fetch, storage: fakeStorage() });
  assert.deepEqual(await api.register('Jo', 'pw'), { ok: false, ...body });
  assert.equal(api.hasToken(), false);
});

test('a bad token on the contestant list is forgotten', async () => {
  const body = { error: 'bad_token', message: 'Sign in again.' };
  const { api, storage } = signedInApi([401, body]);
  assert.deepEqual(await api.listContestants(), { ok: false, ...body });
  assert.equal(api.hasToken(), false);
  assert.equal(storage.map.has(TOKEN_KEY), false);
});

test('logout tells the server, and forgets the token even when that fails', async () => {
  for (const answer of [[200, { ok: true }], new TypeError('fetch failed')]) {
    const { api, calls, storage } = signedInApi(answer);
    assert.equal(await api.logout(), undefined);
    assert.equal(calls[0].url, '/api/logout');
    assert.equal(calls[0].init.method, 'POST');
    assert.equal(calls[0].init.headers.authorization, 'Bearer abc');
    assert.equal(api.hasToken(), false);
    assert.equal(storage.map.has(TOKEN_KEY), false);
  }
});

test('logout forgets the token at once, and its late answer does not undo a new sign-in', async () => {
  let answerLogout;
  const storage = fakeStorage({ [TOKEN_KEY]: 'old' });
  const fetch = (url) => (url === '/api/logout'
    ? new Promise((resolve) => { answerLogout = () => resolve(new Response('{"ok":true}')); })
    : Promise.resolve(new Response('{"token":"new","username":"Jo"}')));
  const api = createApi({ fetch, storage });

  const leaving = api.logout();
  assert.equal(api.hasToken(), false);
  assert.equal(storage.map.has(TOKEN_KEY), false);

  await api.login('Jo', 'pw');
  answerLogout();
  await leaving;
  assert.equal(api.hasToken(), true);
  assert.equal(storage.map.get(TOKEN_KEY), 'new');
});

test('two tabs on two accounts: signing out in one leaves the other tab\'s sign-in', async () => {
  const { fetch, calls } = fakeFetch(
    [200, { token: 'first', username: 'Jo' }],
    [200, { token: 'second', username: 'Al' }],
    [200, { ok: true }],
    [200, { username: 'Al', contestants: [] }],
  );
  const storage = fakeStorage();
  const [one, two] = [createApi({ fetch, storage }), createApi({ fetch, storage })];
  await one.login('Jo', 'pw');
  await two.login('Al', 'pw');
  await one.logout();
  assert.equal(calls[2].init.headers.authorization, 'Bearer first');
  assert.equal(one.hasToken(), false);
  assert.equal(two.hasToken(), true);
  assert.equal(storage.map.get(TOKEN_KEY), 'second');
  assert.equal((await two.listContestants()).ok, true);
});

test('a late bad token answer drops only the token it was sent with', async () => {
  const body = { error: 'bad_token', message: 'Sign in again.' };
  let answerList;
  const storage = fakeStorage({ [TOKEN_KEY]: 'old' });
  const fetch = (url) => (url === '/api/contestants'
    ? new Promise((resolve) => { answerList = () => resolve(new Response(JSON.stringify(body), { status: 401 })); })
    : Promise.resolve(new Response('{"token":"new","username":"Jo"}')));
  const api = createApi({ fetch, storage });

  const listing = api.listContestants();
  await api.login('Jo', 'pw');
  answerList();
  assert.deepEqual(await listing, { ok: false, ...body });
  assert.equal(api.hasToken(), true);
  assert.equal(storage.map.get(TOKEN_KEY), 'new');
});

test('a bad token is forgotten whichever call finds it out', async () => {
  const body = { error: 'bad_token', message: 'Sign in again.' };
  const { api, storage } = signedInApi([401, body]);
  assert.deepEqual(await api.createContestant({}), { ok: false, ...body });
  assert.equal(api.hasToken(), false);
  assert.equal(storage.map.has(TOKEN_KEY), false);
});

test('a request that is never answered ends after 15 seconds, as offline', async (t) => {
  const waits = [];
  const alarms = [];
  t.mock.method(AbortSignal, 'timeout', (ms) => {
    waits.push(ms);
    const alarm = new AbortController();
    alarms.push(alarm);
    return alarm.signal;
  });
  const until = (signal) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  });
  const silent = (url, { signal }) => until(signal);
  // The status can arrive and the rest of the answer not.
  const stalled = async (url, { signal }) => ({ ok: true, json: () => until(signal) });
  for (const fetch of [silent, stalled]) {
    const storage = fakeStorage({ [TOKEN_KEY]: 'abc' });
    const listing = createApi({ fetch, storage }).listContestants();
    await new Promise(setImmediate);
    alarms.at(-1)?.abort(new DOMException('too slow', 'TimeoutError'));
    assert.deepEqual(await listing, OFFLINE);
    assert.equal(storage.map.get(TOKEN_KEY), 'abc');
  }
  assert.deepEqual(waits, [15_000, 15_000]);
});

test('a server that does not answer as the API is offline, and the token is kept', async () => {
  const answers = [
    new TypeError('fetch failed'),
    [404, 'not found'],
    [200, '<!DOCTYPE html>'],
    [200, null],
    [200, {}],
    [500, {}],
    [401, { error: 'bad_token' }],
    [409, { message: 'no error named' }],
  ];
  for (const answer of answers) {
    const { api, storage } = signedInApi(answer);
    assert.deepEqual(await api.listContestants(), OFFLINE, String(answer));
    assert.equal(storage.map.get(TOKEN_KEY), 'abc');
  }
});

test('a good status without the fields it should have is offline, and nothing is stored', async () => {
  const cases = [
    [(api) => api.login('Jo', 'pw'), { username: 'Jo' }],
    [(api) => api.register('Jo', 'pw'), { token: 'abc' }],
    [(api) => api.listContestants(), { username: 'Jo' }],
    [(api) => api.createContestant({}), { ok: true }],
  ];
  for (const [call, body] of cases) {
    const { fetch } = fakeFetch([200, body]);
    const storage = fakeStorage();
    const api = createApi({ fetch, storage });
    assert.deepEqual(await call(api), OFFLINE);
    assert.equal(storage.map.size, 0);
    assert.equal(api.hasToken(), false);
  }
});

test('with storage blocked, a sign-in lasts as long as the page', async () => {
  const blocked = () => { throw new Error('SecurityError'); };
  const storage = { getItem: blocked, setItem: blocked, removeItem: blocked };
  const { fetch, calls } = fakeFetch(
    [200, { token: 'abc', username: 'Jo' }],
    [200, { username: 'Jo', contestants: [] }],
    [200, { ok: true }],
  );
  const api = createApi({ fetch, storage });
  assert.equal(api.hasToken(), false);
  assert.equal((await api.login('Jo', 'pw')).ok, true);
  assert.equal(api.hasToken(), true);
  await api.listContestants();
  assert.equal(calls[1].init.headers.authorization, 'Bearer abc');
  await api.logout();
  assert.equal(api.hasToken(), false);
});

const KEPT = { world: { saves: 2 }, members: [] };
const ENTERED = { code: 'ABCDEF', key: 'k', world: { saves: 1 }, members: [], local: 0 };
const LOOKED = { code: 'ABCDEF', floor: 1, finished: false, names: ['Sam'], member: false };

/** Each call for worlds: how it is made, what it sends, a good answer, and what it gives for it. */
const WORLD_CALLS = [
  [(api) => api.listWorlds(), 'GET', '/worlds', undefined, { username: 'Jo', worlds: [] }],
  [(api) => api.createWorld({ contestant: 1, seed: 's' }), 'POST', '/worlds', { contestant: 1, seed: 's' },
    { code: 'ABCDEF' }],
  [(api) => api.lookUpWorld('ABCDEF'), 'POST', '/worlds/look', { code: 'ABCDEF' }, LOOKED],
  [(api) => api.lookUpWorld('ABCDEF'), 'POST', '/worlds/look', { code: 'ABCDEF' }, { ...LOOKED, member: true, saves: 0 }],
  [(api) => api.joinWorld({ code: 'ABCDEF', contestant: 1 }), 'POST', '/worlds/join',
    { code: 'ABCDEF', contestant: 1 }, { code: 'ABCDEF' }],
  [(api) => api.leaveWorld('ABCDEF'), 'POST', '/worlds/leave', { code: 'ABCDEF' }, {}],
  [(api) => api.enterWorld('ABCDEF'), 'POST', '/worlds/enter',
    { code: 'ABCDEF', mark: contentMark(), after: null }, ENTERED],
  [(api) => api.enterWorld('ABCDEF', { after: 7 }), 'POST', '/worlds/enter',
    { code: 'ABCDEF', mark: contentMark(), after: 7 }, ENTERED],
  [(api) => api.keepVisit({ code: 'ABCDEF', key: 'k' }), 'POST', '/worlds/keep', { code: 'ABCDEF', key: 'k' }, {}],
  [(api) => api.claimVisit({ code: 'ABCDEF', key: 'k', next: 'n' }), 'POST', '/worlds/claim',
    { code: 'ABCDEF', key: 'k', next: 'n' }, { saves: 3 }],
  [(api) => api.saveVisit({ code: 'ABCDEF', key: 'k', save: KEPT }), 'POST', '/worlds/save',
    { code: 'ABCDEF', key: 'k', save: KEPT }, {}],
  [(api) => api.endVisit({ code: 'ABCDEF', key: 'k', save: null }), 'POST', '/worlds/end',
    { code: 'ABCDEF', key: 'k', save: null }, {}],
  [(api) => api.endVisit({ code: 'ABCDEF', key: 'k', next: 'n', save: KEPT }), 'POST', '/worlds/end',
    { code: 'ABCDEF', key: 'k', next: 'n', save: KEPT }, {}],
];

test('each call for worlds asks its route and gives the answer, and only ending a visit outlives the page', async () => {
  for (const [call, method, path, body, answer] of WORLD_CALLS) {
    const { api, calls } = signedInApi([200, answer]);
    assert.deepEqual(await call(api), { ok: true, value: answer }, path);
    const [{ url, init }] = calls;
    assert.equal(url, `/api${path}`);
    assert.equal(init.method, method, path);
    assert.equal(init.headers.authorization, 'Bearer abc');
    assert.deepEqual(init.body === undefined ? undefined : JSON.parse(init.body), body, path);
    assert.equal(init.keepalive, path === '/worlds/end' ? true : undefined, path);
  }
});

test('a call for worlds without the fields it should have is offline', async () => {
  const cases = [
    [(api) => api.listWorlds(), { username: 'Jo' }],
    [(api) => api.listWorlds(), { worlds: [] }],
    [(api) => api.createWorld({}), {}],
    [(api) => api.lookUpWorld('ABCDEF'), { ...LOOKED, names: undefined }],
    [(api) => api.lookUpWorld('ABCDEF'), { ...LOOKED, member: undefined }],
    [(api) => api.lookUpWorld('ABCDEF'), { ...LOOKED, member: true }],
    [(api) => api.joinWorld({}), {}],
    [(api) => api.enterWorld('ABCDEF'), { ...ENTERED, key: undefined }],
    [(api) => api.enterWorld('ABCDEF'), { ...ENTERED, world: undefined }],
    [(api) => api.enterWorld('ABCDEF'), { ...ENTERED, members: undefined }],
    [(api) => api.enterWorld('ABCDEF'), { ...ENTERED, local: undefined }],
    [(api) => api.claimVisit({}), {}],
    [(api) => api.claimVisit({}), { saves: '3' }],
    [(api) => api.claimVisit({}), { saves: 2 ** 53 }],
  ];
  for (const [call, body] of cases) {
    const { api } = signedInApi([200, body]);
    assert.deepEqual(await call(api), OFFLINE, JSON.stringify(body));
  }
});

// `pagehide` waits for nothing, so a request not started by the time the call returns is never made.
test('ending a visit has reached fetch before the call returns', () => {
  let reached = 0;
  const fetch = () => {
    reached += 1;
    return new Promise(() => {});
  };
  const api = createApi({ fetch, storage: fakeStorage({ [TOKEN_KEY]: 'abc' }) });
  api.endVisit({ code: 'ABCDEF', key: 'k', save: null });
  assert.equal(reached, 1);
});

// Its key is what says whose a visit is. Anything else would be done to the account of whoever signed in there.
test('only a visit goes on with the sign-in of another tab', async () => {
  const refused = [401, { error: 'bad_token', message: 'Sign in again.' }];
  const VISIT = ['/worlds/keep', '/worlds/claim', '/worlds/save', '/worlds/end'];
  for (const [call, , path, , answer] of WORLD_CALLS) {
    const { api, calls, storage } = signedInApi(refused, [200, answer]);
    storage.map.set(TOKEN_KEY, 'other');
    const result = await call(api);
    const sent = calls.map(({ init }) => init.headers.authorization);
    assert.equal(result.ok, VISIT.includes(path), path);
    assert.deepEqual(sent, VISIT.includes(path) ? ['Bearer abc', 'Bearer other'] : ['Bearer abc'], path);
    assert.equal(storage.map.get(TOKEN_KEY), 'other');
  }
});

test('a visit in another account\'s hands lets go of its sign-in, which stays stored, and looks again', async () => {
  const other = [409, { error: 'other_account', message: 'This world was opened by another account.' }];
  const { api, calls, storage } = signedInApi(other, [200, { ok: true }]);
  const visit = { code: 'ABCDEF', key: 'k' };
  assert.equal((await api.keepVisit(visit)).error, 'other_account');
  assert.equal(calls.length, 1);
  assert.equal(storage.map.get(TOKEN_KEY), 'abc');
  storage.map.set(TOKEN_KEY, 'owner');
  assert.equal((await api.keepVisit(visit)).ok, true);
  assert.equal(calls[1].init.headers.authorization, 'Bearer owner');
});

test('a visit refused twice asks no third time', async () => {
  const refused = [401, { error: 'bad_token', message: 'Sign in again.' }];
  const { api, calls, storage } = signedInApi(refused, refused);
  storage.map.set(TOKEN_KEY, 'other');
  assert.equal((await api.keepVisit({ code: 'ABCDEF', key: 'k' })).error, 'bad_token');
  assert.equal(calls.length, 2);
});
