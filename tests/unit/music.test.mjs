// The music, listened to by arithmetic: the notes are right, no loop clicks or clips, and
// the player brings the right layers in step.

import test from 'node:test';
import assert from 'node:assert/strict';

import { Music } from '../../src/audio/music.js';
import { musicScene } from '../../src/audio/scene.js';
import { SOUND_KEY, createSoundSettings } from '../../src/audio/settings.js';
import { PARTS, SONG_FLOORS, chordOf, midiOf, songsOf } from '../../src/audio/songs.js';
import { DRUMS, RATE, VOICES, createLoop, frequencyOf, measure } from '../../src/audio/synth.js';
import { createSim } from '../../src/game/sim.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { enterRoom, local, monstersIn, openPermits, stepFor } from './helpers.mjs';

const pieces = SONG_FLOORS.flatMap((floor) => Object.entries(songsOf(floor)).map(([name, piece]) => ({ label: `${floor} ${name}`, ...piece })));
const drawn = new Map();
/** Each layer drawn once, for all the tests. */
function dataOf(piece, layer) {
  const key = `${piece.label} ${layer}`;
  if (!drawn.has(key)) {
    const { notes, level } = piece.layers[layer];
    const loop = createLoop({ notes, seconds: piece.seconds, rms: level });
    loop.draw();
    drawn.set(key, loop.data);
  }
  return drawn.get(key);
}

/** How much of one frequency there is in a stretch of sound. */
function strengthAt(data, frequency, from, count) {
  let [re, im] = [0, 0];
  for (let i = 0; i < count; i += 1) {
    const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / count);
    re += data[from + i] * window * Math.cos((2 * Math.PI * frequency * i) / RATE);
    im += data[from + i] * window * Math.sin((2 * Math.PI * frequency * i) / RATE);
  }
  return Math.hypot(re, im) / count;
}

test('notes and chords are read as written', () => {
  assert.deepEqual(['A4', 'C4', 'Bb4', 'F#5'].map(midiOf), [69, 60, 70, 78]);
  assert.equal(frequencyOf(69), 440);
  assert.deepEqual(chordOf('Bbm6'), { root: 10, notes: [10, 1, 5, 7] });
  assert.deepEqual(chordOf('A7').notes, [9, 1, 4, 7]);
});

test('every floor has a tune, a faster layer, a boss and more boss, of notes that can be played', () => {
  assert.deepEqual(SONG_FLOORS, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  for (const floor of SONG_FLOORS) {
    const songs = songsOf(floor);
    for (const { piece, layers } of Object.values(PARTS)) for (const layer of layers) assert.ok(songs[piece].layers[layer], `${floor} ${piece} ${layer}`);
    assert.ok(songs.boss.bpm > songs.floor.bpm * 1.2, 'a boss is faster');
  }
  for (const { label, seconds, layers } of pieces) {
    assert.ok(seconds > 20 && seconds < 45, `${label} is ${seconds} s`);
    for (const { notes } of Object.values(layers)) {
      for (const note of notes) {
        assert.ok(note.drum ? DRUMS[note.drum] : VOICES[note.voice] && note.midi >= 28 && note.midi <= 100, `${label}: ${JSON.stringify(note)}`);
        assert.ok(note.start >= 0 && note.start < seconds, label);
      }
    }
  }
  assert.equal(songsOf(99), songsOf(1), 'a floor with no music of its own is on hold');
});

test('the faster layer has far more going on than the tune', () => {
  for (const { label, layers } of pieces.filter(({ layers: { calm } }) => calm)) {
    assert.ok(layers.live.notes.length > layers.calm.notes.length * 1.5, label);
  }
});

test('a held note belongs to its chord, or leans on it without a clash', () => {
  for (const { label, bpm, beats, chords, layers } of pieces) {
    const list = chords.trim().split(/\s+/).map(chordOf);
    const bar = (beats * 60) / bpm;
    for (const [name, { notes }] of Object.entries(layers)) {
      for (const { midi, start, seconds, drum, voice } of notes) {
        if (drum || seconds < (0.9 * 60) / bpm) continue;
        const at = Math.floor(start / bar + 1e-6);
        const chord = list[at];
        // A semitone over a chord's note is the clash the ear minds: a wrong note.
        const clash = !chord.notes.includes(midi % 12) && chord.notes.some((cls) => (midi - cls + 120) % 12 === 1);
        assert.ok(!clash, `${label} ${name}, bar ${at + 1}: ${voice} ${midi} over ${chords.trim().split(/\s+/)[at]}`);
      }
    }
  }
});

test('what is drawn sounds at the pitch that is written', () => {
  for (const voice of Object.keys(VOICES)) {
    const { data } = (() => {
      const loop = createLoop({ notes: [{ start: 0, seconds: 0.5, midi: 69, voice, gain: 0.3 }], seconds: 1.5, rms: 0.1 });
      loop.draw();
      return loop;
    })();
    const count = Math.round(RATE * 0.4);
    const [right, flat, sharp] = [440, frequencyOf(68), frequencyOf(70)].map((frequency) => strengthAt(data, frequency, 0, count));
    assert.ok(right > 5 * Math.max(flat, sharp), `${voice}: ${right} against ${flat} and ${sharp}`);
  }
});

test('no loop clips, clicks where it starts again, or drowns the others', () => {
  for (const piece of pieces) {
    const names = Object.keys(piece.layers);
    for (const layer of names) {
      const data = dataOf(piece, layer);
      const { rms, peak } = measure(data);
      assert.ok(Math.abs(rms - piece.layers[layer].level) < 0.005, `${piece.label} ${layer}: ${rms}`);
      assert.ok(peak <= 0.8, `${piece.label} ${layer} peaks at ${peak}`);
      // The step over the seam is no bigger than steps in the music. Around it, that is
      // as true of the hundred samples on either side.
      const jump = (i) => Math.abs(data[(i + 1) % data.length] - data[i]);
      let most = 0;
      for (let i = 0; i < data.length - 1; i += 1) most = Math.max(most, jump(i));
      assert.ok(jump(data.length - 1) < most * 0.5, `${piece.label} ${layer} clicks: ${jump(data.length - 1)} of ${most}`);
      assert.ok(Math.abs(data.reduce((sum, value) => sum + value, 0) / data.length) < 0.002, `${piece.label} ${layer} has a lean`);
    }
    const all = names.map((layer) => dataOf(piece, layer));
    for (const data of all) assert.equal(data.length, all[0].length, 'layers of a length');
    assert.ok(measure(all[0].map((_, i) => all.reduce((sum, data) => sum + data[i], 0))).peak < 0.95, `${piece.label} clips with every layer in`);
  }
  const level = (name, layer) => pieces.filter(({ layers }) => layers[layer]).map(({ layers }) => layers[layer].level)[0];
  assert.ok(level('boss', 'boss') > level('floor', 'calm') * 1.4);
});

// ---- The player --------------------------------------------------------------------

/** A Web Audio that keeps the time it is told, and notes what was started and turned up. */
function deck() {
  const jobs = [];
  const sources = [];
  const param = () => {
    const set = { value: 0, aim: null, setTargetAtTime(value) { set.aim = value; } };
    return set;
  };
  const ctx = {
    currentTime: 0,
    createGain: () => ({ gain: param(), connect() {} }),
    createBiquadFilter: () => ({ frequency: param(), connect() {} }),
    createBuffer: (_, length) => { const data = new Float32Array(length); return { length, getChannelData: () => data }; },
    createBufferSource: () => {
      const source = { connect(gain) { source.gain = gain.gain; }, start(at, offset) { Object.assign(source, { at, offset }); }, stop(at) { source.stopsAt = at; } };
      sources.push(source);
      return source;
    },
  };
  let ms = 0;
  // The clock jumps, so that each turn draws two notes' worth and gives way.
  const music = new Music({ ctx, out: {}, later: (fn) => jobs.push(fn), clock: () => { ms += 3; return ms; } });
  const run = (turns = Infinity) => { for (let i = 0; i < turns && jobs.length > 0; i += 1) jobs.shift()(); };
  const heard = () => sources.filter(({ gain, stopsAt }) => gain.aim === 1 && !stopsAt).length;
  return { ctx, music, run, sources, heard };
}

test('a live room turns up a layer that runs in step with the tune', () => {
  const { ctx, music, run, sources, heard } = deck();
  music.follow({ floor: 1, part: 'calm', hush: false });
  assert.equal(sources.length, 0, 'nothing is drawn yet, and nobody waits for it');
  run();
  assert.deepEqual(music.getInfo().ready, ['floor:calm', 'floor:live', 'floor:heat', 'boss:boss', 'boss:last']);
  assert.deepEqual([sources.length, heard()], [1, 1]);
  ctx.currentTime = 50;
  music.follow({ floor: 1, part: 'live', hush: false });
  assert.equal(heard(), 2);
  const [tune, faster] = sources;
  const { seconds } = songsOf(1).floor;
  const where = ({ at, offset }) => (offset + (60 - at)) % seconds;
  assert.ok(Math.abs(where(tune) - where(faster)) < 2 / RATE, 'both are at the same bar');
  music.follow({ floor: 1, part: 'calm', hush: false });
  assert.deepEqual([heard(), sources.length], [1, 2], 'and it leaves again');
});

test('a boss has music of its own, and more of it in its second half', () => {
  const { music, run, heard, sources } = deck();
  music.follow({ floor: 2, part: 'boss', hush: false });
  run(4);
  run();
  assert.equal(music.getInfo().piece, 'boss');
  assert.equal(heard(), 1);
  music.follow({ floor: 2, part: 'last', hush: false });
  assert.equal(heard(), 2);
  music.follow({ floor: 2, part: 'calm', hush: false });
  assert.equal(music.getInfo().piece, 'floor');
  assert.equal(sources.filter(({ stopsAt }) => stopsAt).length >= 2, true, 'the boss’s has stopped');
  music.follow({ floor: 3, part: 'calm', hush: true });
  assert.deepEqual([music.getInfo().layers, music.getInfo().hushed], [[], true]);
  run();
  assert.deepEqual([music.getInfo().floor, music.getInfo().layers], [3, ['calm']]);
});

test('a boss with a piece of its own is met with it, and the next with the floor\u2019s', () => {
  const songs = songsOf(10);
  assert.deepEqual(Object.keys(songs), ['floor', 'boss', 'diving_oracle']);
  for (const layer of PARTS.last.layers) assert.ok(songs.diving_oracle.layers[layer], layer);
  assert.ok(songs.diving_oracle.bpm > songs.floor.bpm * 1.2);
  const { music, run, heard } = deck();
  music.follow({ floor: 10, part: 'boss', hush: false, boss: 'diving_oracle' });
  run();
  assert.deepEqual([music.getInfo().piece, heard()], ['diving_oracle', 1]);
  music.follow({ floor: 10, part: 'last', hush: false, boss: 'diving_oracle' });
  assert.deepEqual([music.getInfo().piece, heard()], ['diving_oracle', 2]);
  music.follow({ floor: 10, part: 'boss', hush: false });
  assert.deepEqual([music.getInfo().piece, heard()], ['boss', 1]);
  music.follow({ floor: 10, part: 'calm', hush: false });
  assert.equal(music.getInfo().piece, 'floor');

  const enemies = new Map([['b', { kind: 'diving_oracle', boss: true, alive: true, roomId: 1, phase: 1 }]]);
  const sim = { game: { floorNumber: 10, gameState: 'playing', local: () => ({ body: { alive: true } }) }, rooms: { rooms: [{ id: 1, state: 'live' }] }, floor: { enemies: { enemies } } };
  assert.deepEqual(musicScene(sim), { floor: 10, part: 'boss', hush: false, boss: 'diving_oracle' });
  enemies.get('b').kind = 'the_high_tide';
  assert.deepEqual(musicScene(sim), { floor: 10, part: 'boss', hush: false });
});

test('Low Orbit has a piece for what it breathes by, and one for whoever is counting', () => {
  const songs = songsOf(11);
  assert.deepEqual(Object.keys(songs), ['floor', 'boss', 'life_support']);
  for (const layer of PARTS.last.layers) assert.ok(songs.life_support.layers[layer], layer);
  assert.ok(songs.life_support.bpm > songs.floor.bpm * 1.2);
  const pulse = songs.floor.layers.calm.notes.filter(({ voice }) => voice === 'glock').map(({ start }) => start);
  const apart = pulse[1] - pulse[0];
  assert.ok(apart > 1 && apart < 1.05, `nearly a second, and not one: ${apart}`);
});

test('the Glasshouse has a tune that ends and comes up again higher, and a dance for its gardener', () => {
  const songs = songsOf(13);
  assert.deepEqual(Object.keys(songs), ['floor', 'boss', 'head_gardener']);
  for (const layer of PARTS.last.layers) assert.ok(songs.head_gardener.layers[layer], layer);
  assert.ok(songs.head_gardener.bpm > songs.floor.bpm * 1.2);
  const { bpm, beats, layers: { boss: { notes } } } = songs.boss;
  const bar = (beats * 60) / bpm;
  const bedOf = ({ start }) => Math.floor(start / (bar * 8) + 1e-6);
  const beds = [0, 1, 2].map((bed) => notes.filter((note) => note.voice === 'brass' && bedOf(note) === bed).map(({ midi }) => midi));
  assert.ok(beds[0].length > 20);
  assert.deepEqual(beds.slice(1), [3, 6].map((up) => beds[0].map((midi) => midi + up)));
  // Once the last bar of each has begun, only the roots go on, and what stirs in the next bed.
  const after = notes.filter(({ start }) => (start / bar + 1e-6) % 8 > 7.01);
  assert.deepEqual([...new Set(after.map(({ voice, drum }) => voice ?? drum))].sort(), ['bass', 'glock']);
});

test('the music is told by the rooms, the bosses and who is down', () => {
  const body = { alive: true };
  const enemies = new Map([['b', { boss: true, alive: true, roomId: 2, phase: 1 }]]);
  const rooms = [{ id: 1, state: 'hold' }, { id: 2, state: 'hold' }];
  const game = { floorNumber: 2, gameState: 'playing', local: () => ({ body }) };
  const sim = { game, rooms: { rooms }, floor: { enemies: { enemies } } };
  const now = (page) => { const { part, hush } = musicScene(sim, page); return [part, hush]; };
  assert.deepEqual(now(), ['calm', false]);
  rooms[0].state = 'live';
  assert.deepEqual(now(), ['live', false]);
  for (let i = 0; i < 5; i += 1) enemies.set(`m${i}`, { alive: true, roomId: 1 });
  assert.deepEqual(now(), ['heat', false], 'a crowd');
  enemies.get('m0').alive = false;
  assert.deepEqual(now(), ['live', false], 'thinned out');
  Object.assign(rooms[0], { state: 'cleared' });
  rooms[1].state = 'live';
  assert.deepEqual(now(), ['boss', false]);
  enemies.get('b').phase = 2;
  assert.deepEqual(now({ paused: true }), ['last', true]);
  enemies.get('b').alive = false;
  assert.deepEqual(now(), ['live', false], 'what the boss called is still there');
  body.alive = false;
  assert.deepEqual(now(), ['live', true]);
  assert.equal(musicScene({ ...sim, floor: {} }).part, 'live', 'a floor with no monsters');
});

test('how loud it is lasts between visits, and a blocked or broken storage does no harm', () => {
  const kept = new Map();
  const storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  const settings = createSoundSettings({ storage });
  const told = [];
  settings.onChange((now) => told.push(now.muted));
  settings.set({ music: 0.25, muted: true });
  settings.set({ sound: 7 });
  assert.deepEqual(told, [false, true, true]);
  assert.deepEqual(createSoundSettings({ storage }).now, { sound: 0.8, music: 0.25, muted: true });
  for (const broken of ['{', 'null', '{"sound":"loud","music":-1}']) {
    kept.set(SOUND_KEY, broken);
    assert.deepEqual(createSoundSettings({ storage }).now, { sound: 0.8, music: 0.6, muted: false }, broken);
  }
  const blocked = createSoundSettings({ storage: null });
  blocked.set({ muted: true });
  assert.equal(blocked.now.muted, true);
});

test('every boss of every floor has the floor\u2019s boss music, and calm comes back when it falls', () => {
  // One may have its music before its map.
  for (const floor of SONG_FLOORS.filter((number) => FLOORS[number])) {
    const sim = createSim({ seed: 'scene', floor });
    openPermits(sim);
    const bosses = sim.rooms.rooms.flatMap(({ id }) => monstersIn(sim, id).filter((monster) => monster.boss));
    assert.ok(bosses.length >= 2, `Floor ${floor} has ${bosses.length}`);
    for (const boss of bosses) {
      const id = boss.roomId;
      // No key opens the last door of a turf war; what does has tests of its own.
      if (sim.game.turf) for (const door of sim.floor.interactables.doors) door.locked = false;
      enterRoom(sim, id);
      const me = local(sim).body;
      me.hurtInvuln = 1e6;
      sim.game.step();
      const own = Object.hasOwn(songsOf(floor), boss.kind) ? { boss: boss.kind } : {};
      assert.deepEqual(musicScene(sim), { floor, part: 'boss', hush: false, ...own }, boss.kind);
      const beat = () => {
        for (const monster of monstersIn(sim, id)) sim.combat.hurt(monster, { amount: 1e6, type: 'blunt', source: me, x: 0, z: 0, bypassGuard: true, flat: true });
        stepFor(sim, 1);
      };
      // One who is out with the tide is beaten once she is back, and one that comes up in another bed as often as it does. Each has its music all the while.
      // And one of which there is a second helping gets up once more.
      const isToCome = () => boss.ebbed || (boss.alive && (boss.ups !== undefined || boss.again === false));
      for (let i = 0; i < 60 && isToCome(); i += 1) {
        assert.ok(['boss', 'last'].includes(musicScene(sim).part), `${boss.kind}: ${musicScene(sim).part}`);
        beat();
      }
      if (boss.alive) beat();
      assert.equal(musicScene(sim).part, 'calm', `after ${boss.kind}`);
    }
  }
});
