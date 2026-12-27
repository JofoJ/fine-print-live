// What the audio makes of an event, with a Web Audio that only keeps count.

import test from 'node:test';
import assert from 'node:assert/strict';

import { AudioSystem } from '../../src/audio/audio.js';
import { cheerFor, crowdLevel } from '../../src/audio/crowd.js';
import { wakeAudio } from '../../src/audio/wake.js';
import { SOUNDS, UI_SOUNDS, blastSound, comboSound, countersignSound, flightSound, hitSound, killSound, swingSound } from '../../src/audio/sounds.js';
import { noteOf } from '../../src/audio/skillSounds.js';
import { EventBus } from '../../src/core/events.js';
import { COMBOS } from '../../src/game/combos.js';
import { CLASSES } from '../../src/game/content/index.js';
import { SKILLS } from '../../src/game/skills.js';
import { DAMAGE_TYPES } from '../../src/game/statuses.js';

const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
const node = (extra) => ({ connect() {}, disconnect() {}, start() {}, stop() {}, ...extra });

/** An audio system that is on, and the panners it has made, with two contestants in the room. */
function listen(more = {}) {
  const panners = [];
  let context;
  class FakeContext {
    constructor() {
      context = this;
      Object.assign(this, { state: 'running', currentTime: 0, sampleRate: 100, destination: node() });
    }

    createGain() { return node({ gain: param() }); }
    createDynamicsCompressor() {
      return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() });
    }
    createBuffer(channels, length) { const data = new Float32Array(length); return { getChannelData: () => data }; }
    createOscillator() { return node({ frequency: param() }); }
    createBiquadFilter() { return node({ frequency: param(), Q: param() }); }
    createBufferSource() { return node(); }
    createStereoPanner() {
      const panner = node({ pan: param() });
      panners.push(panner);
      return panner;
    }
  }
  const contestants = [{ id: 'c1', body: { x: 0, z: 0 } }, { id: 'c2', body: { x: 8, z: -8 } }];
  const game = { events: new EventBus(), localId: 'c1', contestants, local: () => contestants[0] };
  const audio = new AudioSystem({ game, windowTarget: { AudioContext: FakeContext }, ...more });
  audio.enable();
  /** A cast has landed; returns the sounds that made, as { key, gain, pan }. */
  const land = (id, skillId) => {
    context.currentTime += 1; // Past any throttle.
    const [sounds, made] = [audio.getInfo().totalVoices, panners.length];
    game.events.emit('effectsLanded', { id, castId: 1, skillId, hits: 1 });
    const added = audio.getInfo().totalVoices - sounds;
    return audio.getInfo().recent.slice(audio.getInfo().recent.length - added)
      .map(({ key, gain }, i) => ({ key, gain, pan: panners[made + i].pan.value }));
  };
  return { land, audio, game, wait: (seconds) => { context.currentTime += seconds; } };
}

test('a skill with no damage and no heal is heard at whoever cast it', () => {
  const { land } = listen();
  const near = land('c1', 'handheld_emp');
  assert.deepEqual(near.map(({ key, pan }) => [key, pan]), [['trapTriggered', 0], ['trapTriggered', 0]]);
  // 11.3 m away and to the right of the screen: quieter, and panned that way.
  const far = land('c2', 'jump_start');
  assert.deepEqual(far.map(({ key, pan }) => [key, pan]), [['trapTriggered', 1], ['trapTriggered', 1]]);
  far.forEach(({ gain }, i) => assert.ok(gain < near[i].gain / 2, `${gain} against ${near[i].gain}`));
});

test('a skill that hits or heals is not heard again as it lands', () => {
  const { land } = listen();
  for (const skillId of ['static_cling', 'second_wind', 'walk_it_off', 'make_a_scene']) {
    assert.deepEqual(land('c1', skillId), [], skillId);
  }
});

// No live skill both cleanses or strips and hits or heals, so these are stand-ins.
test('a cleanse or a strip that comes with damage or a heal is not heard again either', () => {
  const { land } = listen();
  const pairs = [['cleanse', 'damage'], ['cleanse', 'heal'], ['strip', 'damage'], ['strip', 'heal']];
  for (const kinds of pairs) {
    SKILLS['test-both'] = { id: 'test-both', effects: kinds.map((kind) => ({ kind })) };
    try {
      assert.deepEqual(land('c1', 'test-both'), [], kinds.join(' and '));
    } finally {
      delete SKILLS['test-both'];
    }
  }
});

test('the crowd is louder the more are watching, and quiet at rest', () => {
  assert.deepEqual([0, 200, 300, 6000, 90_000].map(crowdLevel), [0, 0, 0, 1, 1]);
  assert.ok(crowdLevel(1000) > 0.3 && crowdLevel(1000) < crowdLevel(2500));
  const { audio, game } = listen();
  const settle = (viewers) => {
    game.contestants[0].audience = { viewers };
    for (let i = 0; i < 600; i += 1) game.events.emit('tick', {});
    return audio.getInfo().crowd;
  };
  const [none, some, many] = [200, 1500, 5000].map(settle);
  assert.equal(none, 0);
  assert.ok(many > some && some > 0);
  assert.ok(settle(200) < 0.01, 'and it goes home');
  assert.ok(audio.getInfo().loops.includes('crowd'));
});

test('the air of a place comes up when it is entered, and only where somebody says what it is', () => {
  let level = 1;
  const { audio, game } = listen({ place: () => ({ pitch: 200, level }) });
  const settle = () => {
    for (let i = 0; i < 600; i += 1) game.events.emit('tick', {});
    return audio.getInfo().air;
  };
  const near = settle();
  level = 0;
  assert.ok(near > 0.02 && settle() < 0.005);
  assert.deepEqual(audio.getInfo().loops, ['crowd', 'air']);
  assert.deepEqual(listen().audio.getInfo().loops, ['crowd']);
});

test('a count is said once for each number, and a blow rings on only where there is no weight', () => {
  let now = { pitch: 200, level: 1, light: false, said: { number: 9, loud: true } };
  const { audio, game, wait } = listen({ place: () => now });
  const heard = (name) => audio.getInfo().soundCounts[name] ?? 0;
  const hit = () => { wait(1); game.events.emit('hit', { sourceId: 'c1', targetId: 'm', type: 'blunt', amount: 5, x: 0, z: 0 }); };
  const ticks = () => { for (let i = 0; i < 30; i += 1) game.events.emit('tick', {}); };
  ticks();
  assert.equal(heard('countSaid'), 0, 'it was up already');
  now = { ...now, light: true, said: { number: 8, loud: true } };
  wait(1);
  ticks();
  assert.equal(heard('countSaid'), 1);
  hit();
  assert.equal(heard('ringsOn'), 1);
  now = { pitch: 200, level: 1 };
  ticks();
  hit();
  assert.deepEqual([heard('countSaid'), heard('ringsOn'), audio.getInfo().errors], [1, 1, 0]);
});

test('a highlight is cheered by those it is about, if enough are there to see it', () => {
  assert.equal(cheerFor('kill', 2000), 0);
  assert.ok(cheerFor('combo', 2000) > cheerFor('overkill', 2000));
  assert.ok(cheerFor('combo', 5000) > cheerFor('combo', 1500));
  assert.equal(cheerFor('death', 9000), 0, 'nobody cheers that');
  const { audio, game, wait } = listen();
  const cheers = () => audio.getInfo().soundCounts.cheer ?? 0;
  game.contestants[0].audience = { viewers: 3000 };
  game.events.emit('highlight', { id: 'c1', kind: 'combo' });
  assert.equal(cheers(), 1);
  game.events.emit('highlight', { id: 'c1', kind: 'combo' });
  assert.equal(cheers(), 1, 'one roar at a time');
  wait(1);
  game.events.emit('highlight', { id: 'c2', kind: 'combo' });
  assert.equal(cheers(), 1, 'somebody else has their own crowd');
  assert.equal(audio.getInfo().errors, 0);
});

test('a Parcel, a sponsor and a live drop are heard', () => {
  const { audio, game } = listen();
  game.contestants[0].audience = { viewers: 3000 };
  game.events.emit('parcelOpened', { id: 'c1', contents: [{ kind: 'gold', amount: 5 }] });
  game.events.emit('milestoneReached', { id: 'c1', at: 100 });
  game.events.emit('liveDrop', { id: 'c1', x: 0, z: 0, seconds: 0.9 });
  game.events.emit('liveDropLanded', { id: 'c1', x: 0, z: 0 });
  const { soundCounts, errors } = audio.getInfo();
  assert.equal(errors, 0);
  for (const key of ['parcelOpened', 'milestoneReached', 'liveDrop', 'liveDropLanded']) assert.equal(soundCounts[key], 1, key);
});

test('each weapon, damage type and combo has a sound of its own', () => {
  const unlike = (sounds, what) => assert.equal(new Set(sounds.map((sound) => JSON.stringify(sound))).size, sounds.length, what);
  for (const heavy of [false, true]) {
    unlike(['fists', 'blade', 'heavy', 'spear', 'flail', 'twin', 'lash', 'quake', undefined].map((kind) => swingSound(kind, heavy)), 'swings');
    unlike(DAMAGE_TYPES.map((type) => hitSound({ type, heavy })), 'hits');
    unlike(['ranged', 'thrown', 'scatter'].map((weapon) => SOUNDS.swingShot({ heavy, weapon })), 'shots by weapon');
    unlike(['fists', 'blade', 'heavy', 'spear', 'flail', 'twin', 'lash', 'quake', null].map((weapon) => hitSound({ type: 'blunt', heavy, weapon })), 'what they land with');
  }
  unlike(DAMAGE_TYPES.map(flightSound), 'shots');
  unlike(DAMAGE_TYPES.map(blastSound), 'blasts');
  unlike(COMBOS.map(({ id }) => comboSound(id)), 'combos');
  for (const { id } of COMBOS) assert.ok(comboSound(id).length > 3, `${id} is more than its three notes`);
});

test('the more a blow is worth, the louder it is', () => {
  const loud = (layers) => layers.reduce((sum, { gain }) => sum + gain, 0);
  const [tick, hit, heavy, crit] = [{ dot: true }, {}, { heavy: true }, { heavy: true, crit: true }]
    .map((how) => loud(hitSound({ type: 'blunt', ...how })));
  const [kill, overkill, boss] = [{}, { overkill: true }, { boss: true }].map((how) => loud(killSound(how)));
  assert.ok(tick < hit && hit < heavy && heavy < crit, [tick, hit, heavy, crit].join());
  assert.ok(hit < kill && kill < overkill && overkill < boss * 1.3, [hit, kill, overkill, boss].join());
});

test('every layer of a sound is heard, and a crowded fight is not a wall of noise', () => {
  const { audio, game, wait } = listen();
  const blow = { type: 'fire', sourceId: 'c1', targetId: 'm1', kind: 'intern', x: 0, z: 0, damage: 5 };
  game.events.emit('hit', blow);
  assert.equal(audio.getInfo().totalVoices, hitSound(blow).length);
  // Nothing in this context ever ends, so the voices only add up.
  for (let i = 0; i < 40; i += 1) {
    wait(0.1);
    for (const type of ['hit', 'kill', 'combo', 'footstep']) game.events.emit(type, { ...blow, id: 'steamed' });
  }
  const { mostVoices, maxVoices, soundCounts } = audio.getInfo();
  assert.ok(mostVoices < maxVoices + 8, `${mostVoices} voices`);
  assert.ok(!(soundCounts.footstep > 0), 'nobody hears a footstep in that');
});

test('the Cook is heard however much else is going on, and the music goes down with each of her steps', () => {
  const { audio, game, wait } = listen();
  for (let i = 0; i < 40; i += 1) {
    wait(0.1);
    game.events.emit('kill', { type: 'fire', kind: 'intern', x: 0, z: 0 });
  }
  const ducks = [];
  audio.music = { duck: (share, seconds) => ducks.push([share, seconds]) };
  const steps = [4, 3.35, 2.7, 2.05, 1.4, 0.75];
  steps.forEach((seconds, i) => {
    wait(0.65);
    game.events.emit('cookSteps', { roomId: 1, step: i + 1, of: 6, seconds });
  });
  wait(0.75);
  game.events.emit('cookLooks', { roomId: 1, caught: [], moved: [] });
  audio.music = null;
  const { soundCounts } = audio.getInfo();
  assert.deepEqual([soundCounts.cookSteps, soundCounts.cookLooks], [6, 1]);
  const shares = ducks.map(([share]) => share);
  assert.equal(ducks.length, 7);
  assert.deepEqual(shares, shares.toSorted((a, b) => b - a), 'lower each time');
  // The next step comes before the music is asked up again, or it would come up under her.
  assert.ok(ducks.slice(0, 6).every(([, seconds]) => seconds < steps[0] - steps[1]));
});

test('the panels ask for sounds by name, and one nobody made is silent', () => {
  const { audio, wait } = listen();
  for (const name of ['press', 'open', 'close', 'refused', 'slot', 'stamp', 'coins', 'pen', 'cheer', 'parcel', 'prize', 'jackpot']) {
    assert.ok(UI_SOUNDS[name]().length > 0, name);
  }
  audio.ui('stamp');
  audio.ui('toString');
  audio.ui('nothing of the kind');
  wait(0.33);
  audio.ui('prize');
  assert.deepEqual(audio.getInfo().soundCounts, { 'ui:stamp': 1, 'ui:prize': 1 });
  assert.equal(audio.getInfo().errors, 0);
});

test('a pad the browser gives no leave to make a sound leaves the sound off, until it does', async () => {
  let allow;
  let state = 'suspended';
  class Held {
    constructor() { Object.assign(this, { currentTime: 0, sampleRate: 100, destination: node() }); }
    get state() { return state; }
    resume() { return new Promise((done) => { allow = done; }); }
    createGain() { return node({ gain: param() }); }
    createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
    createBuffer(channels, length) { const data = new Float32Array(length); return { getChannelData: () => data }; }
    createOscillator() { return node({ frequency: param() }); }
    createBiquadFilter() { return node({ frequency: param(), Q: param() }); }
    createBufferSource() { return node(); }
  }
  const game = { events: new EventBus(), audioEnabled: false };
  const audio = new AudioSystem({ game, windowTarget: { AudioContext: Held } });
  assert.equal(audio.enable('gamepad'), false);
  assert.equal(game.audioEnabled, false, 'the page still says how to get some');
  state = 'running';
  allow();
  await new Promise((done) => { setTimeout(done); });
  assert.equal(game.audioEnabled, true);
});

test('the same blow twice is not the same sound twice, but it weighs the same', () => {
  const { audio, game, wait } = listen();
  const blow = { type: 'sharp', sourceId: 'c1', targetId: 'm1', kind: 'intern', x: 0, z: 0, damage: 5 };
  const takes = Array.from({ length: 6 }, () => {
    wait(1);
    game.events.emit('hit', blow);
    return audio.getInfo().recent.slice(-hitSound(blow).length).map(({ gain }) => gain);
  });
  assert.equal(new Set(takes.map(String)).size, 6);
  assert.equal(new Set(takes.map(([thump]) => thump)).size, 1);
});

test('a skill\u2019s shot is heard as it goes, one that bursts wide as it ends, and a weapon\u2019s shot once', () => {
  const { audio, game, wait } = listen();
  const count = (key) => audio.getInfo().soundCounts[key] ?? 0;
  game.events.emit('projectileSpawned', { id: 'p1', skillId: 'attack', x: 0, z: 0 });
  assert.equal(count('shot'), 0);
  game.events.emit('swingShot', { sourceId: 'c1', x: 0, z: 0 });
  assert.equal(count('swingShot'), 1);
  const bolt = Object.values(SKILLS).find(({ shape }) => shape.kind === 'projectile' && shape.burst >= 0.8);
  game.events.emit('projectileSpawned', { id: 'p2', skillId: bolt.id, x: 0, z: 0 });
  assert.equal(count('shot'), 1);
  wait(1);
  game.events.emit('projectileBurst', { id: 'p1', x: 0, z: 0, radius: 0 });
  assert.equal(count('blast'), 0);
  game.events.emit('projectileBurst', { id: 'p2', x: 0, z: 0, radius: bolt.shape.burst });
  assert.equal(count('blast'), 1);
  assert.equal(audio.getInfo().errors, 0);
});

test('a Countersigned skill is heard, each way round of each pair in its own notes', () => {
  const { audio, game } = listen();
  const before = audio.getInfo().totalVoices;
  game.events.emit('countersigned', { id: 'c1', cls: 'lifeguard', by: 'electrician', skillId: 'forked_lightning', x: 1, z: 0 });
  assert.equal(audio.getInfo().totalVoices - before, countersignSound(1, 1).length);
  const live = Object.values(CLASSES).filter((entry) => entry.live).map(({ id }) => id);
  assert.equal(live.length, 24);
  const heard = new Set(live.flatMap((cls) => live.filter((by) => by !== cls).map((by) => `${noteOf(cls)},${noteOf(by)}`)));
  assert.ok(heard.size >= 60, `${heard.size} kinds`);
});

/** A Chromium page that has drawn nothing yet. `Audio` is what it makes an audio element with. */
function freshPage(Audio) {
  const waiting = { requestAnimationFrame: [], requestIdleCallback: [] };
  return {
    navigator: { userAgentData: {} },
    Audio,
    requestAnimationFrame: (fn) => waiting.requestAnimationFrame.push(fn),
    requestIdleCallback: (fn) => waiting.requestIdleCallback.push(fn),
    draw() { for (const fn of waiting.requestAnimationFrame.splice(0)) fn(); },
    idle() { for (const fn of waiting.requestIdleCallback.splice(0)) fn(); },
  };
}

test('the audio service is woken once, when the page has drawn something and is idle', () => {
  const made = [];
  const not = (what) => () => assert.fail(what);
  const page = freshPage(class {
    constructor(...given) { made.push(given); }

    play = not('played');
    setSinkId = not('setSinkId holds the page');
  });
  wakeAudio(page);
  page.idle();
  page.draw();
  assert.deepEqual(made, [], 'not while the page opens');
  page.idle();
  page.draw();
  page.idle();
  assert.equal(made.length, 1);
  const [[url, ...more]] = made;
  assert.deepEqual(more, []);
  const [type, data] = url.split(',');
  assert.equal(type, 'data:audio/wav;base64');
  const file = Buffer.from(data, 'base64');
  assert.equal(file.readUInt32LE(4), file.length - 8, 'a whole file');
  assert.equal(file.readUInt16LE(34), 8);
  assert.deepEqual([...file.subarray(44)], [128, 128], 'of silence, which is the middle of 8 bits');
});

test('a browser that will not wake its audio service, or is not known to gain by it, goes on without', () => {
  for (const Audio of [class { constructor() { throw new Error('no'); } }, undefined]) {
    const page = freshPage(Audio);
    wakeAudio(page);
    page.draw();
    page.idle();
  }
  wakeAudio({ navigator: {}, requestAnimationFrame() { assert.fail('asked'); } });
});
