import test from 'node:test';
import assert from 'node:assert/strict';

import { once } from 'node:events';
import { createServer } from 'node:http';

import { createApp } from '../../server/app.js';
import { openDb } from '../../server/db.js';
import { newSheet } from '../../src/game/sheet.js';
import { createApi, TOKEN_KEY } from '../../src/shell/api.js';
import { createLastSave } from '../../src/shell/lastSave.js';
import { createWorldKeeper } from '../../src/shell/worldKeeper.js';

const CODE = 'ABCDEF';
const KEY = 'secret';
const OK = { ok: true, value: {} };
const no = (error) => ({ ok: false, error, message: error });

const settle = () => new Promise(setImmediate);

/** Timers that run only when the test moves the time on. */
function fakeTimers() {
  const due = new Map();
  let now = 0;
  let last = 0;
  return {
    due,
    setTimer: (run, ms) => {
      last += 1;
      due.set(last, { at: now + ms, run });
      return last;
    },
    clearTimer: (id) => due.delete(id),
    async pass(ms) {
      const end = now + ms;
      for (;;) {
        const [id, next] = [...due].sort((a, b) => a[1].at - b[1].at)[0] ?? [];
        if (!next || next.at > end) break;
        due.delete(id);
        now = next.at;
        next.run();
        await settle();
      }
      now = end;
    },
  };
}

/** Saves wait for the test to answer them; keeping and ending are answered at once. */
function setUp({ keep = OK, end = OK, onChange = () => {} } = {}) {
  const sent = [];
  const ended = [];
  const states = [];
  const waiting = [];
  const counts = { kept: 0 };
  const api = {
    saveVisit: ({ code, key, save }) => {
      assert.deepEqual([code, key], [CODE, KEY]);
      sent.push(save);
      return new Promise((resolve) => waiting.push(resolve));
    },
    keepVisit: async ({ code, key }) => {
      assert.deepEqual([code, key], [CODE, KEY]);
      counts.kept += 1;
      return keep;
    },
    endVisit: (body) => {
      ended.push(body);
      return Promise.resolve(end);
    },
  };
  const timers = fakeTimers();
  const keeper = createWorldKeeper({
    api, code: CODE, key: KEY, onChange: (state) => { states.push(state); onChange(state); },
    setTimer: timers.setTimer, clearTimer: timers.clearTimer,
  });
  const answer = async (result = OK) => {
    assert.ok(waiting.length, 'no save is out');
    waiting.shift()(result);
    await settle();
  };
  return { keeper, sent, ended, states, counts, timers, answer };
}

test('one request is out at a time, and the newest record goes next', async () => {
  const { keeper, sent, states, answer } = setUp();
  assert.equal(keeper.state, 'filed');
  keeper.save(1);
  keeper.save(2);
  keeper.save(3);
  assert.deepEqual(sent, [1]);
  await answer();
  assert.deepEqual(sent, [1, 3]);
  assert.equal(keeper.state, 'filing');
  await answer();
  assert.deepEqual(sent, [1, 3]);
  assert.deepEqual(states, ['filing', 'filed']);
});

test('a failed save is tried again after 10 seconds with the newest', async () => {
  for (const error of ['offline', 'server_error', 'bad_token', 'invalid', 'newer', 'too_large', 'rate_limited', 'odd']) {
    const { keeper, sent, states, timers, answer } = setUp();
    keeper.save(1);
    keeper.save(2);
    await timers.pass(5_000);
    await answer(no(error));
    assert.equal(keeper.state, 'failing', error);
    await timers.pass(9_999);
    assert.deepEqual(sent, [1], error);
    await timers.pass(1);
    assert.deepEqual(sent, [1, 2], error);
    await answer();
    assert.deepEqual(states, ['filing', 'failing', 'filing', 'filed'], error);
  }
});

test('a save made while failing is sent at once, and the timer sends nothing more', async () => {
  const { keeper, sent, timers, answer } = setUp();
  keeper.save(1);
  await answer(no('offline'));
  keeper.save(2);
  keeper.save(3);
  assert.deepEqual(sent, [1, 2]);
  await timers.pass(10_000);
  assert.deepEqual(sent, [1, 2]);
  await answer();
  await answer();
  assert.deepEqual(sent, [1, 2, 3]);
  assert.equal(keeper.state, 'filed');
});

test('"old" is as good as filed', async () => {
  const { keeper, sent, timers, answer } = setUp();
  keeper.save(1);
  await answer(no('old'));
  assert.equal(keeper.state, 'filed');
  await timers.pass(10_000);
  assert.deepEqual(sent, [1]);
});

test('"replaced" and "no_world" are the end of it, whether a save or speaking finds out', async () => {
  for (const error of ['replaced', 'no_world']) {
    for (const found of ['save', 'keep']) {
      const { keeper, sent, ended, states, counts, timers, answer } = setUp({ keep: found === 'keep' ? no(error) : OK });
      keeper.save(1);
      keeper.save(2);
      if (found === 'save') await answer(no(error));
      else {
        await timers.pass(30_000);
        await answer(); // A late answer to the save that was out changes nothing.
      }
      assert.equal(keeper.state, 'lost', `${error} by ${found}`);
      keeper.save(3);
      const spoken = counts.kept;
      await timers.pass(60_000);
      assert.deepEqual(sent, [1]);
      assert.equal(counts.kept, spoken);
      assert.equal(timers.due.size, 0);
      assert.deepEqual(states, ['filing', 'lost']);
      assert.deepEqual(await keeper.close(4), no(error));
      assert.deepEqual(ended, []);
    }
  }
});

test('it speaks every 30 seconds, and a failure to is not a lost world', async () => {
  const { keeper, states, counts, timers } = setUp({ keep: no('offline') });
  await timers.pass(29_999);
  assert.equal(counts.kept, 0);
  await timers.pass(30_001);
  assert.equal(counts.kept, 2);
  assert.equal(keeper.state, 'filed');
  assert.deepEqual(states, []);
});

// A save that is turned away renews no visit, so the retries must not put the speaking off.
test('it goes on speaking while a save keeps failing', async () => {
  const { keeper, counts, timers, answer } = setUp();
  keeper.save(1);
  for (let tries = 0; tries < 6; tries += 1) {
    await answer(no('invalid'));
    await timers.pass(10_000);
  }
  assert.equal(counts.kept, 2);
});

test('close sends the last record with the end of the visit, once', async () => {
  const { keeper, ended, timers } = setUp();
  const first = keeper.close(9);
  assert.equal(ended.length, 1, 'sent in the same turn');
  assert.equal(keeper.close(10), first);
  assert.deepEqual(ended, [{ code: CODE, key: KEY, save: 9 }]);
  assert.deepEqual(await first, OK);
  assert.equal(timers.due.size, 0);
});

/** A record as `saveOf` gives it, as far as the keeper looks. */
const recordAt = (saves) => ({ world: { saves }, members: [] });

/** A keeper with nothing but an end to its visit, and `answer` for the test to give it one. */
function closer(lastSave, onEnd = () => {}) {
  let answer;
  const timers = fakeTimers();
  const keeper = createWorldKeeper({
    api: { endVisit: () => { onEnd(); return new Promise((resolve) => { answer = resolve; }); } },
    code: CODE, key: KEY, onChange: () => {}, lastSave, setTimer: timers.setTimer, clearTimer: timers.clearTimer,
  });
  return { keeper, answer: (result) => answer(result) };
}

// A page on its way out tells nobody of a refusal, so the next one has to.
test('close remembers which save it sends before it sends it, until the server has that one or a later', async () => {
  for (const [end, kept] of [[OK, null], [no('old'), null], [no('offline'), 5], [no('replaced'), 5], [no('invalid'), 5], [no('server_error'), 5]]) {
    const lastSave = createLastSave(browser());
    let whenSent = null;
    const { keeper, answer } = closer(lastSave, () => { whenSent = lastSave.of(CODE); });
    const closed = keeper.close(recordAt(5));
    assert.equal(whenSent, 5);
    answer(end);
    assert.deepEqual(await closed, end);
    assert.equal(lastSave.of(CODE), kept, end.error);
  }
});

// The browser may keep a page for its Back button, and wake it with an answer from before.
test('an older page that hears its answer late leaves what a newer one has remembered', async () => {
  const lastSave = createLastSave(browser());
  const older = closer(lastSave);
  const newer = closer(lastSave);
  const first = older.keeper.close(recordAt(5));
  const second = newer.keeper.close(recordAt(7));
  older.answer(OK);
  await first;
  older.keeper.told();
  assert.equal(lastSave.of(CODE), 7);
  newer.answer(OK);
  await second;
  assert.equal(lastSave.of(CODE), null);
});

test('a player who has been told is not told again, whether the answer has come or not', async () => {
  for (const early of [true, false]) {
    for (const end of [OK, no('offline'), no('replaced')]) {
      const lastSave = createLastSave(browser());
      const { keeper, answer } = closer(lastSave);
      keeper.told(); // Before anything was sent there is nothing to let go of.
      const closed = keeper.close(recordAt(5));
      if (early) keeper.told();
      answer(end);
      await closed;
      if (!early) keeper.told();
      assert.equal(lastSave.of(CODE), null);
    }
  }
});

test('close remembers the newest save not yet filed, and nothing where it sends none', async () => {
  for (const [lost, unfiled, remembered] of [[false, true, [6]], [false, false, []], [true, true, []]]) {
    const saves = [];
    const timers = fakeTimers();
    const keeper = createWorldKeeper({
      api: { saveVisit: async () => (lost ? no('replaced') : no('offline')), endVisit: async () => OK },
      code: CODE, key: KEY, onChange: () => {}, lastSave: { remember: (code, number) => saves.push(number), forget: () => {} },
      setTimer: timers.setTimer, clearTimer: timers.clearTimer,
    });
    if (unfiled) keeper.save(recordAt(6));
    await settle();
    await keeper.close();
    assert.deepEqual(saves, remembered);
  }
});

test('close without a record sends the newest one not yet filed, or null', async () => {
  const cases = [
    [async () => {}, null],
    [async ({ keeper, answer }) => { keeper.save(1); await answer(); }, null],
    [async ({ keeper }) => { keeper.save(1); }, 1],
    [async ({ keeper }) => { keeper.save(1); keeper.save(2); }, 2],
    [async ({ keeper, answer }) => { keeper.save(1); await answer(no('offline')); }, 1],
  ];
  for (const [before, save] of cases) {
    const made = setUp();
    await before(made);
    await made.keeper.close();
    assert.deepEqual(made.ended, [{ code: CODE, key: KEY, save }]);
    assert.equal(made.timers.due.size, 0);
  }
});

test('after close, nothing more is sent or said', async () => {
  for (const late of [OK, no('offline'), no('replaced')]) {
    const { keeper, sent, states, counts, timers, answer } = setUp();
    keeper.save(1);
    keeper.save(2);
    keeper.close();
    await answer(late);
    keeper.save(3);
    await timers.pass(60_000);
    assert.deepEqual(sent, [1]);
    assert.equal(counts.kept, 0);
    assert.equal(timers.due.size, 0);
    assert.deepEqual(states, ['filing']);
  }
});

test('closing from inside onChange leaves no timer', async () => {
  const timers = fakeTimers();
  const api = {
    saveVisit: async () => no('offline'),
    keepVisit: async () => OK,
    endVisit: async () => OK,
  };
  const keeper = createWorldKeeper({
    api, code: CODE, key: KEY,
    onChange: (state) => { if (state === 'failing') keeper.close(); },
    setTimer: timers.setTimer, clearTimer: timers.clearTimer,
  });
  keeper.save(1);
  await settle();
  assert.equal(timers.due.size, 0);
});

test('an onChange that throws is written down, and stops nothing', async (t) => {
  const written = t.mock.method(console, 'error', () => {});
  const fault = new Error('no such element');
  const { keeper, sent, states, counts, timers, answer } = setUp({ onChange: () => { throw fault; } });
  keeper.save(1);
  await answer(no('offline'));
  await timers.pass(10_000);
  await answer();
  assert.equal(keeper.state, 'filed');
  keeper.save(2);
  await answer();
  assert.deepEqual(sent, [1, 1, 2]);
  await timers.pass(20_000);
  assert.equal(counts.kept, 1);
  keeper.save(3);
  await answer(no('replaced'));
  assert.equal(timers.due.size, 0);
  assert.deepEqual(states, ['filing', 'failing', 'filing', 'filed', 'filing', 'filed', 'filing', 'lost']);
  assert.equal(written.mock.callCount(), states.length);
  assert.equal(written.mock.calls[0].arguments[0], fault);
});

// Each checkpoint sends at once, so with a server that hangs the state is 'filing' most of the time.
test('it is behind once a save has been out for 3 seconds, and until a save is filed, whatever is out', async () => {
  const timers = fakeTimers();
  let hangs = true;
  const keeper = createWorldKeeper({
    api: {
      saveVisit: () => new Promise((resolve) => { timers.setTimer(() => resolve(hangs ? no('offline') : OK), hangs ? 15_000 : 100); }),
      keepVisit: async () => OK,
      endVisit: async () => OK,
    },
    code: CODE, key: KEY, onChange: () => {}, setTimer: timers.setTimer, clearTimer: timers.clearTimer,
  });
  const behindAt = [];
  let filing = 0;
  for (let second = 0; second < 60; second += 1) {
    if (second % 5 === 0) keeper.save(second);
    behindAt.push(keeper.behind);
    if (keeper.behind && keeper.state === 'filing') filing += 1;
    await timers.pass(1_000);
  }
  assert.equal(behindAt.indexOf(true), 3);
  assert.ok(behindAt.slice(3).every(Boolean));
  assert.ok(filing > 20, `${filing} seconds of filing while behind`);
  assert.equal(keeper.problem, 'offline');
  hangs = false;
  await timers.pass(30_000);
  assert.equal(keeper.state, 'filed');
  assert.equal(keeper.behind, false);
});

test('a world that is lost is not behind: there is nothing more to file', async () => {
  const { keeper, answer } = setUp();
  keeper.save(1);
  await answer(no('offline'));
  assert.equal(keeper.behind, true);
  keeper.save(2);
  await answer(no('replaced'));
  assert.equal(keeper.behind, false);
});

test('a sign-in that is lost and made again in another tab files the newest record', async () => {
  const kept = new Map([[TOKEN_KEY, 'first']]);
  const storage = { getItem: (name) => kept.get(name) ?? null, setItem: (name, value) => kept.set(name, value), removeItem: (name) => kept.delete(name) };
  let good = 'first';
  const filed = [];
  const fetch = async (url, { headers, body }) => {
    if (headers.authorization !== `Bearer ${good}`) return new Response(JSON.stringify({ error: 'bad_token', message: 'Sign in again.' }), { status: 401 });
    if (url.endsWith('/save')) filed.push(JSON.parse(body).save);
    return new Response('{"ok":true}');
  };
  const timers = fakeTimers();
  const keeper = createWorldKeeper({
    api: createApi({ fetch, storage }), code: CODE, key: KEY, onChange: () => {}, setTimer: timers.setTimer, clearTimer: timers.clearTimer,
  });
  const answered = async () => { for (let i = 0; i < 5; i += 1) await settle(); };
  keeper.save(1);
  await answered();
  assert.deepEqual(filed, [1]);

  good = 'second';
  keeper.save(2);
  await answered();
  keeper.save(3);
  await answered();
  assert.equal(keeper.problem, 'bad_token');
  assert.equal(kept.has(TOKEN_KEY), false);
  kept.set(TOKEN_KEY, 'second');
  await timers.pass(10_000);
  await answered();
  assert.deepEqual(filed, [1, 3]);
  assert.equal(keeper.behind, false);

  // The other tab may have signed in before this one heard that its own was over.
  good = 'third';
  kept.set(TOKEN_KEY, 'third');
  keeper.save(4);
  await answered();
  assert.deepEqual(filed, [1, 3, 4]);
  assert.equal(kept.get(TOKEN_KEY), 'third');
});

test('a save that is slow and then filed leaves nothing behind, and no timer', async () => {
  for (const error of [null, 'old']) {
    const { keeper, states, timers, answer } = setUp();
    keeper.save(1);
    await timers.pass(2_999);
    assert.equal(keeper.behind, false);
    await timers.pass(1);
    assert.equal(keeper.behind, true);
    assert.equal(keeper.problem, null);
    assert.deepEqual(states, ['filing']);
    keeper.save(2);
    await answer(error ? no(error) : OK);
    assert.equal(keeper.behind, false, 'the next one is out, and has 3 seconds of its own');
    await answer();
    await timers.pass(5_000);
    assert.equal(keeper.behind, false);
    assert.equal(timers.due.size, 1, 'only the speaking');
    assert.deepEqual(states, ['filing', 'filed']);
  }
});

test('a slow save is not behind once the world is lost or closed, and leaves no timer', async () => {
  for (const wait of [1_000, 4_000]) {
    const lost = setUp();
    lost.keeper.save(1);
    await lost.timers.pass(wait);
    await lost.answer(no('replaced'));
    assert.equal(lost.keeper.behind, false);
    assert.equal(lost.timers.due.size, 0);

    const spoken = setUp({ keep: no('replaced') });
    await spoken.timers.pass(30_000 - wait);
    spoken.keeper.save(1);
    await spoken.timers.pass(wait);
    assert.equal(spoken.keeper.state, 'lost');
    assert.equal(spoken.keeper.behind, false);
    assert.equal(spoken.timers.due.size, 0);

    const closed = setUp();
    closed.keeper.save(1);
    await closed.timers.pass(wait);
    closed.keeper.close();
    assert.equal(closed.timers.due.size, 0);
  }
});

/** A server of its own, and `tab(storage)`, a page of a browser with that storage. */
async function serve(t) {
  const server = createServer(createApp({ db: openDb() }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  return (storage) => createApi({ fetch, storage, base });
}

function browser() {
  const kept = new Map();
  return { kept, getItem: (name) => kept.get(name) ?? null, setItem: (name, value) => kept.set(name, value), removeItem: (name) => kept.delete(name) };
}

test('somebody else signing in in another tab does not end the visit, which files once its owner is back', async (t) => {
  const newTab = await serve(t);
  const PASSWORD = 'correct horse';
  const LOOK = { race: 'human', look: { body: 0, color: 0 } };
  for (const member of [false, true]) {
    const [ana, ben] = [`ana_${member}`, `ben_${member}`];
    const shared = browser();
    const game = newTab(shared);
    await game.register(ana, PASSWORD);
    const { value: hers } = await game.createContestant({ name: 'Ana', ...LOOK });
    const { value: { code } } = await game.createWorld({ contestant: hers.id, seed: '7' });
    const elsewhere = newTab(browser());
    await elsewhere.register(ben, PASSWORD);
    if (member) {
      const { value: his } = await elsewhere.createContestant({ name: 'Ben', ...LOOK });
      assert.equal((await elsewhere.joinWorld({ code, contestant: his.id })).ok, true);
    }
    const { value: visit } = await game.enterWorld(code);
    const states = [];
    const timers = fakeTimers();
    const keeper = createWorldKeeper({
      api: game, code, key: visit.key, onChange: (state) => states.push(state), setTimer: timers.setTimer, clearTimer: timers.clearTimer,
    });
    const save = (saves) => keeper.save({ world: { ...visit.world, saves }, members: [{ number: 1, sheet: { ...newSheet('human'), gold: saves } }] });
    const answered = async () => {
      for (let i = 0; i < 500 && keeper.state === 'filing'; i += 1) await new Promise((resolve) => { setTimeout(resolve, 5); });
    };
    save(1);
    await answered();
    assert.equal(keeper.state, 'filed');

    const tab = newTab(shared);
    await tab.logout();
    await tab.login(ben, PASSWORD);
    const bens = shared.kept.get(TOKEN_KEY);
    for (const saves of [2, 3]) {
      save(saves);
      await answered();
      assert.equal(keeper.state, 'failing', `member ${member}`);
      assert.equal(keeper.problem, 'other_account');
      assert.equal(keeper.behind, true);
      assert.equal(shared.kept.get(TOKEN_KEY), bens);
    }

    await tab.logout();
    await tab.login(ana, PASSWORD);
    await timers.pass(10_000);
    await answered();
    assert.equal(keeper.state, 'filed');
    assert.equal(keeper.behind, false);
    assert.ok(!states.includes('lost'));
    assert.equal((await keeper.close()).ok, true);
    const again = await tab.enterWorld(code);
    assert.equal(again.value.world.saves, 3);
    assert.equal(again.value.members[0].sheet.gold, 3);
  }
});

// ---- Two in one visit --------------------------------------------------------------

/** The answer to a claim that is granted, with the number on file. */
const granted = (saves = 0) => ({ ok: true, value: { saves } });

/**
 * A keeper whose visit two share under the key 'shared'; it makes the keys 'mine', 'mine2' and so on. Every
 * request is written to `sent` as [what, key, the number of its save, the key an end sends along if it does]
 * and waits for `answer(what, result)`.
 */
function sharing({ onChange = () => {} } = {}) {
  const sent = [];
  const claims = [];
  const states = [];
  const waiting = { claim: [], save: [], keep: [], end: [] };
  const request = (what, { code, key }, ...number) => {
    assert.equal(code, CODE);
    sent.push([what, key, ...number]);
    return new Promise((resolve) => { waiting[what].push(resolve); });
  };
  const api = {
    claimVisit: (body) => { claims.push(body); return request('claim', body); },
    saveVisit: (body) => request('save', body, body.save.world.saves),
    keepVisit: (body) => request('keep', body),
    endVisit: (body) => request('end', body, body.save?.world.saves ?? null, ...('next' in body ? [body.next] : [])),
  };
  const timers = fakeTimers();
  const lastSave = createLastSave(browser());
  let keys = 0;
  const keeper = createWorldKeeper({
    api, code: CODE, key: 'shared', shared: true, lastSave,
    newKey: () => { keys += 1; return keys === 1 ? 'mine' : `mine${keys}`; },
    onChange: (state) => { states.push(state); onChange(state, keeper); },
    setTimer: timers.setTimer, clearTimer: timers.clearTimer,
  });
  return {
    keeper, sent, claims, states, timers, lastSave,
    /** Answers the oldest request of its kind. */
    async answer(what, result = OK) {
      assert.ok(waiting[what].length, `no ${what} is out`);
      waiting[what].shift()(result);
      await settle();
    },
    /** What was sent since the last look. */
    news: () => sent.splice(0),
  };
}

test('two who share a visit file under one key, and are as one alone until they part', async () => {
  const { keeper, states, timers, answer, news } = sharing();
  assert.equal(keeper.shared, true);
  keeper.save(recordAt(1));
  await answer('save', no('old')); // The other page was first with it.
  assert.deepEqual(states, ['filing', 'filed']);
  await timers.pass(30_000);
  await answer('keep');
  keeper.close(recordAt(2));
  assert.deepEqual(news(), [['save', 'shared', 1], ['keep', 'shared'], ['end', 'shared', 2]]);
});

test('held, it sends nothing; claimed, it goes on with the new key and the newest record', async () => {
  const { keeper, sent, states, answer } = sharing();
  keeper.hold();
  for (const number of [2, 3, 4]) keeper.save(recordAt(number));
  await settle();
  assert.deepEqual(sent, []);
  assert.deepEqual(states, ['held']);
  keeper.claim();
  assert.equal(keeper.shared, true);
  await answer('claim', granted(1));
  assert.equal(keeper.shared, false);
  assert.deepEqual(sent, [['claim', 'shared'], ['save', 'mine', 4]]);
  await answer('save');
  assert.deepEqual(states, ['held', 'filing', 'filed']);
});

test('a claim that is refused is a lost world', async () => {
  for (const error of ['replaced', 'no_world']) {
    const { keeper, sent, states, timers, answer } = sharing();
    keeper.claim();
    keeper.save(recordAt(2));
    await answer('claim', no(error));
    assert.equal(keeper.state, 'lost');
    assert.equal(keeper.behind, false);
    assert.equal(keeper.shared, true, 'it never was its own');
    keeper.claim();
    keeper.hold();
    keeper.save(recordAt(3));
    await timers.pass(60_000);
    assert.deepEqual(sent, [['claim', 'shared']]);
    assert.equal(timers.due.size, 0);
    assert.deepEqual(states, ['filing', 'lost']);
    assert.deepEqual(await keeper.close(recordAt(4)), no(error));
    assert.equal(sent.length, 1);
  }
});

// The server may have granted the first, and then knows the page by the key it asked for.
test('a claim that gets no answer is sent again after 10 seconds, with the same new key', async () => {
  for (const error of ['offline', 'server_error', 'bad_token', 'other_account', 'rate_limited']) {
    const { keeper, claims, states, timers, answer } = sharing();
    keeper.claim();
    await answer('claim', no(error));
    assert.equal(keeper.state, 'failing');
    assert.equal(keeper.problem, error);
    assert.equal(keeper.behind, true);
    await timers.pass(9_999);
    assert.equal(claims.length, 1);
    await timers.pass(1);
    assert.equal(claims.length, 2);
    assert.equal(claims[0].next, 'mine');
    assert.deepEqual(claims[0], claims[1]);
    await answer('claim', granted(1));
    assert.deepEqual(states, ['filing', 'failing', 'filing', 'idle']);
    assert.equal(keeper.behind, false);
  }
});

test('a record that comes while a claim is failing waits for it, and is behind until it is filed', async () => {
  const { keeper, timers, answer, news } = sharing();
  keeper.claim();
  await answer('claim', no('offline'));
  keeper.save(recordAt(2));
  keeper.save(recordAt(3));
  assert.deepEqual(news(), [['claim', 'shared']]);
  await timers.pass(10_000);
  assert.deepEqual(news(), [['claim', 'shared']]);
  await answer('claim', granted(1));
  assert.deepEqual(news(), [['save', 'mine', 3]]);
  assert.equal(keeper.behind, true);
  await answer('save');
  assert.equal(keeper.behind, false);
  assert.equal(keeper.state, 'filed');
});

test('two claims are one, whether the first is waiting, out, failing or granted', async () => {
  const { keeper, timers, answer, news } = sharing();
  keeper.save(recordAt(1));
  keeper.claim();
  keeper.claim();
  await answer('save');
  keeper.claim();
  assert.deepEqual(news(), [['save', 'shared', 1], ['claim', 'shared']]);
  await answer('claim', no('offline'));
  keeper.claim();
  assert.deepEqual(news(), []);
  await timers.pass(10_000);
  await answer('claim', granted(1));
  keeper.claim();
  await settle();
  assert.deepEqual(news(), [['claim', 'shared']]);
});

test('once a claim is asked for, there is nothing left to hold', async () => {
  const { keeper, answer, news } = sharing();
  keeper.claim();
  keeper.hold();
  keeper.save(recordAt(2));
  await answer('claim', granted(1));
  keeper.hold();
  await answer('save');
  keeper.save(recordAt(3));
  assert.deepEqual(news(), [['claim', 'shared'], ['save', 'mine', 2], ['save', 'mine', 3]]);
});

test('alone or closed, there is nothing to claim or to hold', async () => {
  const alone = setUp(); // Its api knows no claim.
  assert.equal(alone.keeper.shared, false);
  alone.keeper.hold();
  alone.keeper.claim();
  alone.keeper.save(1);
  assert.deepEqual(alone.sent, [1]);

  const closed = sharing();
  closed.keeper.close();
  closed.keeper.hold();
  closed.keeper.claim();
  await settle();
  assert.deepEqual(closed.sent, [['end', 'shared', null]]);
  assert.equal(closed.timers.due.size, 0);
});

test('a save that is out is answered before the claim goes, and then the newest record', async () => {
  for (const first of [OK, no('old'), no('offline'), no('invalid')]) {
    const { keeper, states, answer, news } = sharing();
    keeper.save(recordAt(1));
    keeper.claim();
    keeper.save(recordAt(2));
    keeper.save(recordAt(3));
    assert.deepEqual(news(), [['save', 'shared', 1]]);
    await answer('save', first);
    assert.deepEqual(news(), [['claim', 'shared']]);
    assert.equal(keeper.behind, !first.ok && first.error !== 'old');
    await answer('claim', granted(1));
    assert.deepEqual(news(), [['save', 'mine', 3]]);
    await answer('save');
    assert.deepEqual(states, ['filing', 'filed'], 'nothing is said to be filed or failing in between');
    assert.equal(keeper.behind, false);
  }
});

// The timeout may have come first, and the save landed all the same: then it is on file twice, and nothing is lost.
test('a save with no answer is sent again once the claim is granted, above the one that may have landed', async () => {
  for (const before of [true, false]) {
    const { keeper, timers, answer, news } = sharing();
    keeper.save(recordAt(4));
    if (before) keeper.claim();
    await answer('save', no('offline'));
    if (!before) keeper.claim(); // It does not wait for the next try.
    assert.deepEqual(news(), [['save', 'shared', 4], ['claim', 'shared']]);
    await answer('claim', granted(4));
    await timers.pass(20_000);
    assert.deepEqual(news(), [['save', 'mine', 5]]);
  }
});

test('a save that is told the other has the visit is the end of it, with a claim behind it or not', async () => {
  for (const wait of [() => {}, (keeper) => keeper.hold(), (keeper) => keeper.claim()]) {
    const { keeper, sent, timers, answer } = sharing();
    keeper.save(recordAt(1));
    wait(keeper);
    keeper.save(recordAt(2));
    await answer('save', no('replaced'));
    assert.equal(keeper.state, 'lost');
    assert.deepEqual(sent, [['save', 'shared', 1]]);
    assert.equal(timers.due.size, 0);
  }
});

test('a claim granted with nothing waiting says nothing, and what comes later goes under the new key', async () => {
  const { keeper, states, answer, news } = sharing();
  keeper.claim();
  await answer('claim', granted(7));
  assert.deepEqual(states, ['filing', 'idle'], 'nothing was sent, so nothing is filed');
  assert.equal(keeper.behind, false);
  assert.deepEqual(news(), [['claim', 'shared']]);
  keeper.save(recordAt(8));
  assert.deepEqual(news(), [['save', 'mine', 8]]);
  await answer('save');
  assert.deepEqual(states, ['filing', 'idle', 'filing', 'filed']);
});

// The pages may part some ticks from each other, and then one number stands for two records.
test('every record after a claim is numbered above what was on file, by as much as the first of them needs', async () => {
  const cases = [ // [on file, the records' numbers, as they are sent]
    [4, [5, 6, 9], [5, 6, 9]],
    [2, [5, 6], [5, 6]],
    [5, [5, 6, 8], [6, 7, 9]],
    [8, [5, 6, 20], [9, 10, 24]],
  ];
  for (const [saves, numbers, as] of cases) {
    for (const early of [true, false]) {
      const { keeper, lastSave, answer, news } = sharing();
      const records = numbers.map((number) => Object.freeze({ world: Object.freeze({ saves: number, floor: 2 }), members: [] }));
      keeper.claim();
      if (early) keeper.save(records[0]);
      await answer('claim', granted(saves));
      if (!early) keeper.save(records[0]);
      await answer('save');
      keeper.save(records[1]);
      await answer('save', no('offline'));
      assert.deepEqual(news().slice(1), as.slice(0, 2).map((number) => ['save', 'mine', number]));
      const closing = records.at(-1);
      keeper.close(closing);
      assert.deepEqual(news(), [['end', 'mine', as.at(-1)]]);
      assert.equal(lastSave.of(CODE), as.at(-1), 'the number remembered is the one that is sent');
      await answer('end');
      assert.equal(lastSave.of(CODE), null);
      assert.deepEqual(records.map(({ world }) => world.saves), numbers);
    }
  }
});

test('a first record after the claim that is the closing one is above what was on file too', async () => {
  for (const waiting of [true, false]) {
    const { keeper, lastSave, answer, news } = sharing();
    keeper.claim();
    await answer('claim', granted(9));
    if (waiting) {
      keeper.save(recordAt(6));
      await answer('save', no('offline'));
      assert.deepEqual(news().at(-1), ['save', 'mine', 10]);
      keeper.close();
    } else keeper.close(recordAt(6));
    assert.deepEqual(news().at(-1), ['end', 'mine', 10]);
    assert.equal(lastSave.of(CODE), 10);
  }
});

test('the first claim was granted and its answer lost: the second says what is on file, and that counts', async () => {
  const { keeper, timers, answer, news } = sharing();
  keeper.claim();
  keeper.save(recordAt(3));
  await answer('claim', no('offline'));
  await timers.pass(10_000);
  await answer('claim', granted(3));
  assert.deepEqual(news().at(-1), ['save', 'mine', 4]);
});

// With the old key a server that has granted the claim would say 'replaced'.
test('no word is sent until the claim is granted, and then under the new key', async () => {
  const { keeper, timers, answer, news } = sharing();
  keeper.save(recordAt(1));
  keeper.claim();
  await timers.pass(30_000);
  await answer('save');
  await timers.pass(30_000);
  await answer('claim', no('offline'));
  await timers.pass(10_000);
  await timers.pass(20_000);
  assert.deepEqual(news(), [['save', 'shared', 1], ['claim', 'shared'], ['claim', 'shared']]);
  await answer('claim', granted(1));
  await timers.pass(30_000);
  assert.deepEqual(news(), [['keep', 'mine']]);
  await answer('keep', no('replaced'));
  assert.equal(keeper.state, 'lost');
});

test('a word from before the claim that is answered late loses nothing', async () => {
  for (const error of ['replaced', 'no_world']) {
    for (const when of ['before the claim is sent', 'before its answer', 'while it is failing', 'after it']) {
      const { keeper, timers, answer } = sharing();
      await timers.pass(29_000);
      keeper.save(recordAt(1));
      await timers.pass(1_000);
      keeper.claim();
      const late = () => answer('keep', no(error));
      if (when === 'before the claim is sent') await late();
      await answer('save');
      if (when === 'before its answer') await late();
      if (when === 'while it is failing') {
        await answer('claim', no('offline'));
        await late();
        await timers.pass(10_000);
      }
      await answer('claim', granted(1));
      if (when === 'after it') await late();
      assert.equal(keeper.state, 'idle', `${error} ${when}`);
      assert.equal(keeper.shared, false);
    }
  }
});

test('held, a save that was out may be answered and nothing follows it but the word', async () => {
  for (const [result, waits] of [[OK, false], [no('old'), false], [OK, true], [no('offline'), false], [no('invalid'), true]]) {
    const { keeper, states, timers, answer, news } = sharing();
    keeper.save(recordAt(1));
    if (waits) keeper.save(recordAt(2));
    await timers.pass(4_000);
    assert.equal(keeper.behind, true);
    keeper.hold();
    assert.equal(keeper.behind, false, 'the player has been told');
    await answer('save', result);
    keeper.save(recordAt(3));
    await timers.pass(56_000);
    assert.equal(keeper.behind, false);
    assert.equal(keeper.problem, null);
    assert.deepEqual(news(), [['save', 'shared', 1], ['keep', 'shared'], ['keep', 'shared']]);
    assert.deepEqual(states, ['filing', 'held'], 'it says nothing of the save');
  }
});

test('held while a save is failing, it no longer says so, and is not tried again until the claim is granted', async () => {
  const { keeper, states, timers, answer, news } = sharing();
  keeper.save(recordAt(1));
  await answer('save', no('offline'));
  keeper.hold();
  assert.equal(keeper.behind, false);
  assert.equal(keeper.problem, null);
  assert.equal(timers.due.size, 1, 'only the speaking');
  await timers.pass(20_000);
  assert.deepEqual(news(), [['save', 'shared', 1]]);
  keeper.claim();
  await answer('claim', granted(0));
  assert.deepEqual(news(), [['claim', 'shared'], ['save', 'mine', 1]]);
  assert.deepEqual(states, ['filing', 'failing', 'held', 'filing']);
});

test('a claim that waits for a save which was out as it was held is filing again at once', async () => {
  const { keeper, states, answer, news } = sharing();
  keeper.save(recordAt(1));
  keeper.hold();
  keeper.claim();
  assert.deepEqual(states, ['filing', 'held', 'filing']);
  await answer('save');
  await answer('claim', granted(1));
  assert.deepEqual(news(), [['save', 'shared', 1], ['claim', 'shared']]);
  assert.deepEqual(states, ['filing', 'held', 'filing', 'idle']);
});

test('held, a word that is told the other has carried on is a lost world', async () => {
  const { keeper, sent, timers, answer } = sharing();
  keeper.hold();
  await timers.pass(30_000);
  await answer('keep', no('replaced'));
  assert.equal(keeper.state, 'lost');
  keeper.claim();
  assert.deepEqual(sent, [['keep', 'shared']]);
});

test('a claim that is out for 3 seconds is behind, as a save is', async () => {
  const { keeper, timers, answer } = sharing();
  keeper.save(recordAt(1));
  await timers.pass(2_000);
  keeper.claim();
  await answer('save');
  await timers.pass(2_999);
  assert.equal(keeper.behind, false, 'it has 3 seconds of its own');
  await timers.pass(1);
  assert.equal(keeper.behind, true);
  await answer('claim', granted(1));
  assert.equal(keeper.behind, false);
  assert.equal(timers.due.size, 1, 'only the speaking');
});

test('close while held ends the visit with no save, and remembers none', async () => {
  const { keeper, lastSave, timers, news } = sharing();
  keeper.hold();
  keeper.save(recordAt(2));
  keeper.close(recordAt(3));
  assert.deepEqual(news(), [['end', 'shared', null]]);
  assert.equal(lastSave.of(CODE), null);
  assert.equal(timers.due.size, 0);
});

// The page may be gone before any answer comes, so there is one request and it has both keys. Nor is the number on file
// known, and the other page may have filed a record of its own with the next: 'old' must mean that this one is there.
test('close while a claim is out or failing sends both keys, once, and a number the other page cannot have used', async () => {
  for (const failed of [false, true]) {
    for (const [save, as] of [[3, 13], [null, null]]) {
      for (const end of [OK, no('old'), no('offline'), no('replaced'), no('no_world')]) {
        const { keeper, lastSave, timers, answer, news } = sharing();
        keeper.claim();
        if (failed) await answer('claim', no('offline'));
        news();
        const record = save && Object.freeze({ world: Object.freeze({ saves: save }), members: [] });
        const closed = keeper.close(record);
        assert.deepEqual(news(), [['end', 'shared', as, 'mine']], 'sent in the same turn');
        assert.equal(lastSave.of(CODE), as, 'the number remembered is the one that is sent');
        await answer('end', end);
        assert.deepEqual(await closed, end);
        assert.deepEqual(news(), []);
        assert.equal(lastSave.of(CODE), end.ok || end.error === 'old' ? null : as);
        assert.equal(timers.due.size, 0);
      }
    }
  }
});

test('close with no record sends the newest that waits for the claim, numbered as far above', async () => {
  const { keeper, lastSave, news } = sharing();
  keeper.claim();
  keeper.save(recordAt(2));
  keeper.save(recordAt(3));
  keeper.close();
  assert.deepEqual(news(), [['claim', 'shared'], ['end', 'shared', 13, 'mine']]);
  assert.equal(lastSave.of(CODE), 13);
});

test('close while the claim still waits for a save has no new key to send, and is numbered as far above', async () => {
  const { keeper, lastSave, answer, news } = sharing();
  keeper.save(recordAt(1));
  keeper.claim();
  const closed = keeper.close(recordAt(2));
  assert.equal(lastSave.of(CODE), 12);
  await answer('save');
  await answer('end', no('replaced'));
  assert.deepEqual(news(), [['save', 'shared', 1], ['end', 'shared', 12]]);
  assert.deepEqual(await closed, no('replaced'));
});

test('once the claim is granted the visit is ended once, whatever the answer', async () => {
  const { keeper, lastSave, answer, news } = sharing();
  keeper.claim();
  await answer('claim', granted(1));
  news();
  const closed = keeper.close(recordAt(2));
  await answer('end', no('replaced'));
  assert.deepEqual(news(), [['end', 'mine', 2]]);
  assert.deepEqual(await closed, no('replaced'));
  assert.equal(lastSave.of(CODE), 2);
});

test('a word that is answered after close says nothing', async () => {
  const { keeper, states, timers, answer } = sharing();
  await timers.pass(30_000);
  keeper.close();
  await answer('keep', no('replaced'));
  assert.deepEqual(states, []);
});

test('an answer to a claim that comes after close starts nothing', async () => {
  for (const late of [granted(1), no('offline'), no('replaced')]) {
    const { keeper, states, timers, answer, news } = sharing();
    keeper.claim();
    keeper.save(recordAt(2));
    keeper.close();
    await answer('claim', late);
    await timers.pass(60_000);
    assert.deepEqual(news(), [['claim', 'shared'], ['end', 'shared', 12, 'mine']]);
    assert.deepEqual(states, ['filing']);
    assert.equal(timers.due.size, 0);
  }
});

test('closing from inside onChange leaves no timer, whatever the claim has come to', async () => {
  for (const [at, result] of [['filing', granted(1)], ['failing', no('offline')], ['idle', granted(1)]]) {
    const { keeper, timers, answer } = sharing({ onChange: (state, made) => { if (state === at) made.close(); } });
    keeper.claim();
    await answer('claim', result);
    assert.equal(timers.due.size, 0, at);
  }
});

test('the key it makes is one the server takes, and never the same', () => {
  const keys = new Set();
  for (let i = 0; i < 50; i += 1) {
    const keeper = createWorldKeeper({
      api: { claimVisit: ({ next }) => { keys.add(next); return new Promise(() => {}); }, endVisit: async () => OK },
      code: CODE, key: 'shared', shared: true, onChange: () => {}, ...fakeTimers(),
    });
    keeper.claim();
    keeper.close();
  }
  assert.equal(keys.size, 50);
  for (const key of keys) assert.match(key, /^[\w-]{24}$/); // As in server/worlds.js.
});
