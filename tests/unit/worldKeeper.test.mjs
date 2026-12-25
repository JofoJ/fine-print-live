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
