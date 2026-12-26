// What is heard of Double Booked, beside what every floor's music is asked for in music.test.mjs: that its two tunes fit
// when they are played together, who has strings, when the other show's tune joins, and the events of the running order.

import test from 'node:test';
import assert from 'node:assert/strict';

import { AudioSystem } from '../../src/audio/audio.js';
import { bookedSongs } from '../../src/audio/bookedSongs.js';
import { Music } from '../../src/audio/music.js';
import { musicScene } from '../../src/audio/scene.js';
import { hasOwnSong, songsOf } from '../../src/audio/songs.js';
import { SOUNDS } from '../../src/audio/sounds.js';
import { EventBus } from '../../src/core/events.js';

const songs = songsOf(15);
const { floor, boss, the_warm_up: duo } = songs;
/** What one voice plays in a layer, in beats. */
const lineOf = ({ bpm, layers }, layer, voice) => layers[layer].notes.filter((note) => note.voice === voice)
  .map(({ start, seconds, midi }) => ({ at: (start * bpm) / 60, to: ((start + seconds) * bpm) / 60, midi }));

/** Every two notes of two lines that sound at the same time: how far apart, for how many beats, and in which bar. */
const together = (above, below, beats) => above.flatMap((a) => below.flatMap((b) => {
  const from = Math.max(a.at, b.at);
  const length = Math.min(a.to, b.to) - from;
  return length > 0.01 ? [{ apart: a.midi - b.midi, length, bar: Math.floor(from / beats + 1e-6) + 1 }] : [];
}));
const classOf = ({ apart }) => ((apart % 12) + 12) % 12;
const total = (list) => list.reduce((sum, { length }) => sum + length, 0);

/** Two lines that are heard at once and are not in each other's way. */
function fits(above, below, beats, label) {
  const pairs = together(above, below, beats);
  assert.ok(pairs.length > 40, `${label}: ${pairs.length} pairs`);
  for (const pair of pairs) {
    const where = `${label}, bar ${pair.bar}: ${pair.apart} semitones for ${pair.length.toFixed(2)} beats`;
    assert.ok(![1, 6, 11].includes(classOf(pair)), where);
    // A whole tone is a note on its way to the next one, and no longer than half a beat.
    if ([2, 10].includes(classOf(pair))) assert.ok(pair.length < 0.51, where);
  }
  // Two tunes, and not one of them twice.
  assert.ok(total(pairs.filter((pair) => classOf(pair) === 0)) < total(pairs) * 0.4, `${label} is mostly octaves`);
  return pairs;
}

test('the floor, the last boss and the duo each have a piece, and the floor a layer for a guest', () => {
  assert.deepEqual(Object.keys(songs), ['floor', 'boss', 'the_warm_up']);
  assert.ok(hasOwnSong(15, 'the_warm_up') && !hasOwnSong(15, 'the_other_host'));
  assert.deepEqual(Object.keys(floor.layers), ['calm', 'live', 'heat', 'guest']);
});

test('the two tunes fit when both are played, theirs on top', () => {
  const village = lineOf(floor, 'calm', 'strings');
  assert.deepEqual(village.slice(0, 6).map(({ midi }) => midi), lineOf(songsOf(12).floor, 'calm', 'glock').slice(0, 6).map(({ midi }) => midi - 9), 'the village has the tune it had');
  for (const [layer, voice] of [['calm', 'whistle'], ['guest', 'whistle']]) {
    const pairs = fits(lineOf(floor, layer, voice), village, 3, `${layer} ${voice}`);
    assert.ok(pairs.every(({ apart }) => apart >= 0), 'the tunes do not cross');
  }
  fits(lineOf(floor, 'guest', 'brass'), village, 3, 'the guest\u2019s brass');
});

test('they still fit as a show number in four', () => {
  const village = lineOf(boss, 'last', 'strings');
  for (const voice of ['whistle', 'brass']) fits(lineOf(boss, 'boss', voice), village, 4, voice);
  const pitches = (piece, layer) => lineOf(piece, layer, 'whistle').map(({ midi }) => midi);
  assert.deepEqual(pitches(boss, 'boss'), pitches(floor, 'guest'));
});

test('all of theirs is in a major key, and none of it has strings, until the lights go', () => {
  for (const [name, { layers }] of Object.entries({ boss: boss.layers.boss, guest: floor.layers.guest, one: duo.layers.boss, two: duo.layers.last }).map(([name, layer]) => [name, { layers: [layer] }])) {
    const voices = new Set(layers.flatMap(({ notes }) => notes.map(({ voice }) => voice)));
    assert.ok(!voices.has('strings') && !voices.has('pluck'), name);
  }
  assert.ok(boss.layers.last.notes.some(({ voice }) => voice === 'strings'));
  for (const { chords } of [floor, duo]) assert.match(chords.split(' ').at(-1), /^[A-G]b?$/, 'it comes home, in major');
  const third = lineOf(floor, 'guest', 'whistle').filter(({ midi }) => midi % 12 === 9).length;
  assert.ok(third > 15 && !lineOf(floor, 'guest', 'whistle').some(({ midi }) => midi % 12 === 8), 'an A, and never an A flat');
});

test('the duo finish each other\u2019s lines, and from the third verse on they have it by heart', () => {
  const [one, two] = ['brass', 'pan'].map((voice) => lineOf(duo, 'boss', voice));
  const both = together(two, one, 4);
  // Before that they are together only at the end of a verse.
  assert.ok(both.every(({ bar }) => bar >= 15 || bar === 8), JSON.stringify(both.filter(({ bar }) => bar < 15)));
  for (const pair of both) assert.ok(![1, 2, 6, 10, 11].includes(classOf(pair)), JSON.stringify(pair));
  for (const line of [one, two]) assert.ok(line.length > 25);
});

test('no pattern is written that nobody plays', () => {
  const only = { bass: 4, run: 5 };
  const piece = ({ chords }, layers) => {
    const bars = chords.split(' ').length;
    for (const { by } of Object.values(layers)) {
      const layer = new Proxy({}, { get: (_, method) => (...args) => {
        if (only[method]) assert.equal(args.length, only[method], `${method} ${args[0]}`);
        const patterns = args.slice({ drum: 2, comp: 3 }[method] ?? args.length);
        assert.ok(patterns.length === 0 || bars % patterns.length === 0, `${method} ${args[0]}`);
        return layer;
      } });
      by(layer);
    }
  };
  const bar = Array(32).fill('C4:3').join(' | ');
  bookedSongs(piece, { HOLD_TUNE: bar })();
});

// ---- When it joins -------------------------------------------------------------------

test('their tune joins while a star of theirs stands in the room, and goes with it', () => {
  const enemies = new Map([['m1', { id: 'm1', alive: true, roomId: 1 }], ['s', { id: 's', alive: true, roomId: 1 }]]);
  const rooms = [{ id: 1, state: 'live' }];
  const game = { floorNumber: 15, gameState: 'playing', billing: { on: { roomId: 1, booked: true, of: 4, star: null } }, local: () => ({ body: { alive: true } }) };
  const now = () => musicScene({ game, rooms: { rooms }, floor: { enemies: { enemies } } });
  assert.deepEqual(now(), { floor: 15, part: 'live', hush: false });
  game.billing.on.star = 's';
  assert.deepEqual(now(), { floor: 15, part: 'live', hush: false, guest: true });
  enemies.get('s').alive = false;
  assert.equal(now().guest, undefined);
  enemies.get('s').alive = true;
  enemies.set('b', { id: 'b', kind: 'the_other_host', boss: true, alive: true, roomId: 1, phase: 1 });
  assert.equal(now().guest, undefined, 'a boss has a tune already');
  game.billing = null;
  assert.equal(now().guest, undefined);
});

test('the guest comes in where the others are, and a floor with no such layer does without', () => {
  const [jobs, sources] = [[], []];
  const param = () => { const set = { value: 0, setTargetAtTime(value) { set.aim = value; } }; return set; };
  const ctx = {
    currentTime: 0,
    createGain: () => ({ gain: param(), connect() {} }),
    createBiquadFilter: () => ({ frequency: param(), connect() {} }),
    createBuffer: (_, length) => { const data = new Float32Array(length); return { length, getChannelData: () => data }; },
    createBufferSource: () => { const source = { connect({ gain }) { source.gain = gain; }, start(at, offset) { Object.assign(source, { at, offset }); }, stop() {} }; sources.push(source); return source; },
  };
  const music = new Music({ ctx, out: {}, later: (fn) => jobs.push(fn), clock: () => 0 });
  // Only as far as the player needs: the notes themselves are drawn in music.test.mjs.
  music.floor = 15;
  for (const layer of ['calm', 'live', 'heat', 'guest']) music.buffers[`floor:${layer}`] = ctx.createBuffer(1, 22_050 * 40);
  const heard = () => sources.filter(({ gain }) => gain.aim === 1).length;
  music.follow({ floor: 15, part: 'live', hush: false });
  assert.equal(heard(), 2);
  ctx.currentTime = 13;
  music.follow({ floor: 15, part: 'live', hush: false, guest: true });
  assert.deepEqual([heard(), music.getInfo().layers], [3, ['calm', 'live', 'guest']]);
  assert.ok(Math.abs(sources[2].offset - (sources[2].at - sources[0].at)) < 1e-9, 'in step');
  music.follow({ floor: 15, part: 'heat', hush: false, guest: true });
  assert.equal(heard(), 4);
  music.follow({ floor: 15, part: 'calm', hush: false });
  assert.equal(heard(), 1);
  delete music.buffers['floor:guest'];
  music.playing = null;
  music.follow({ floor: 15, part: 'live', hush: false, guest: true });
  assert.deepEqual(music.getInfo().layers, ['calm', 'live']);
});

// ---- The running order ------------------------------------------------------------------

function listen() {
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = (extra) => ({ connect() {}, disconnect() {}, start() {}, stop() {}, ...extra });
  // What plays comes to an end, and makes room for more.
  let playing = [];
  const source = (extra) => { const made = node({ ...extra, stop(at) { playing.push({ at, made }); } }); return made; };
  let context;
  class FakeContext {
    constructor() { context = Object.assign(this, { state: 'running', currentTime: 0, sampleRate: 100, destination: node() }); }

    createGain() { return node({ gain: param() }); }
    createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
    createBuffer(_, length) { const data = new Float32Array(length); return { getChannelData: () => data }; }
    createOscillator() { return source({ frequency: param() }); }
    createBiquadFilter() { return node({ frequency: param(), Q: param() }); }
    createBufferSource() { return source(); }
    createStereoPanner() { return node({ pan: param() }); }
  }
  const contestants = [{ id: 'c1', body: { x: 0, z: 0 } }];
  const game = { events: new EventBus(), localId: 'c1', contestants, local: () => contestants[0] };
  const audio = new AudioSystem({ game, windowTarget: { AudioContext: FakeContext } });
  audio.enable();
  const heard = () => Object.keys(audio.getInfo().soundCounts);
  const wait = (seconds) => {
    for (let i = 0; i < seconds * 10; i += 1) {
      context.currentTime += 0.1;
      for (const { made } of playing.filter(({ at }) => at <= context.currentTime)) made.onended?.();
      playing = playing.filter(({ at }) => at > context.currentTime);
      game.events.emit('tick', {});
    }
  };
  return { audio, emit: (type, payload) => game.events.emit(type, payload), heard, wait };
}

test('a turn is told in order, though all of it happens on one step', () => {
  const { audio, emit, heard, wait } = listen();
  emit('roomCleared', { roomId: 1 });
  emit('actWon', { roomId: 1, by: 'ours' });
  emit('actWon', { roomId: 2, by: 'theirs' });
  emit('vanSent', { from: 2, to: 3 });
  emit('vanWaits', { roomId: 3 });
  assert.deepEqual(heard(), ['roomCleared']);
  wait(1);
  assert.deepEqual(heard(), ['roomCleared', 'actWon:ours']);
  wait(4);
  assert.deepEqual(heard(), ['roomCleared', 'actWon:ours', 'actWon:theirs', 'vanSent', 'vanWaits']);
  emit('crewPutOut', { turns: 1 });
  emit('floorChanged', {});
  wait(4);
  assert.ok(!heard().includes('crewPutOut'), 'what was left to tell stays on the floor it was about');
  assert.equal(audio.getInfo().errors, 0);
});

test('a star stops the band for a moment, and a headliner is heard as it is drawn and as it comes', () => {
  const { audio, emit, heard, wait } = listen();
  const ducks = [];
  audio.music = { duck: (...by) => ducks.push(by) };
  emit('starEnters', { roomId: 1, kind: 'any' });
  audio.music = null;
  assert.equal(ducks.length, 1);
  wait(2);
  emit('headlinerWorked', { act: 'flock', by: 'theirs', x: 1, z: 1, seconds: 1.6 });
  assert.deepEqual(heard(), ['starEnters', 'headliner:flock']);
  wait(2);
  assert.ok(heard().includes('headlinerComes:flock'));
  assert.equal(audio.getInfo().errors, 0);
});

test('each thing that can happen sounds like itself, and none is louder than the rest of the show', () => {
  const sides = ['ours', 'theirs'];
  const played = [
    ...sides.map((by) => SOUNDS.actWon({ by })), ...['crewPutOut', 'vanSent', 'vanWaits', 'starEnters'].map((type) => SOUNDS[type]({})),
    ...['flock', 'mill', 'bean'].flatMap((act) => sides.map((by) => SOUNDS.headlinerWorked({ act, by }))),
    ...['mill', 'bean'].flatMap((act) => sides.map((by) => SOUNDS.headlinerComes({ act, by }))), SOUNDS.headlinerComes({ act: 'flock' }),
    SOUNDS.bossPhase({ kind: 'the_other_host' }), SOUNDS.bossPhase({ kind: 'any' }),
  ];
  for (const layers of played) {
    assert.ok(layers.length > 0);
    for (const { gain, duration } of layers) assert.ok(gain > 0 && gain < 0.4 && duration > 0 && duration < 4);
  }
  assert.equal(new Set(played.map((layers) => JSON.stringify(layers))).size, played.length);
  assert.ok(!SOUNDS.bossPhase({ kind: 'the_other_host' }).some(({ type }) => type === 'sawtooth'), 'he never turns nasty');
  assert.deepEqual(SOUNDS.headlinerComes({ act: 'another' }), []);
});
