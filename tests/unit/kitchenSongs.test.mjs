// The music of the Giant's Kitchen, beside what every floor's is asked for in music.test.mjs: that all of it is played,
// that it leaves the bottom to the Cook, and that dinner ends.

import test from 'node:test';
import assert from 'node:assert/strict';

import { kitchenSongs } from '../../src/audio/kitchenSongs.js';
import { hasOwnSong, songsOf } from '../../src/audio/songs.js';
import { DRUMS, frequencyOf } from '../../src/audio/synth.js';
import { STEPS } from '../../src/game/cook.js';

const songs = songsOf(14);
const everyNote = Object.values(songs).flatMap(({ layers }) => Object.values(layers).flatMap(({ notes }) => notes));

test('the floor, the pie and the mouse each have a piece', () => {
  assert.deepEqual(Object.keys(songs), ['floor', 'boss', 'resident_mouse']);
  assert.ok(hasOwnSong(14, 'resident_mouse') && !hasOwnSong(14, 'second_helping'), 'the last boss has the floor\u2019s');
  assert.deepEqual(Object.values(songs).map(({ beats }) => beats), [4, 4, 5]);
});

test('no pattern is written that is not played', () => {
  // What a layer does with each: a bass and a run have one pattern, and a drum and a comp as many as there are bars.
  const only = { bass: 4, run: 5 };
  let written = 0;
  const piece = ({ beats = 4, chords }, layers) => {
    const bars = chords.split(' ').length;
    for (const [name, { by }] of Object.entries(layers)) {
      const layer = new Proxy({}, { get: (_, method) => (...args) => {
        const where = `${name}: ${method} ${args[0]}`;
        written += 1;
        if (only[method]) assert.equal(args.length, only[method], `${where} has a pattern that nobody plays`);
        const patterns = args.slice({ drum: 2, comp: 3 }[method] ?? args.length);
        assert.ok(patterns.length <= bars && (patterns.length <= 2 || patterns.length === bars), `${where} has ${patterns.length} patterns for ${bars} bars`);
        if (method === 'tune') assert.ok(args[2].split('|').length <= bars, where);
        if (method === 'one' || method === 'strike') assert.ok(args[method === 'one' ? 3 : 2] < bars * beats, where);
        return layer;
      } });
      by(layer);
    }
  };
  kitchenSongs(piece)();
  assert.ok(written > 50);
});

test('all that there is at the bottom is the Cook', () => {
  for (const { drum, midi } of everyNote) {
    if (drum) assert.ok(DRUMS[drum].to === 0 || DRUMS[drum].to > 100, drum);
    else assert.ok(frequencyOf(midi) > 80, `${midi}`);
  }
});

test('no beat falls as her steps do, nor does every other', () => {
  const apart = STEPS[0] - STEPS[1];
  for (const [name, { bpm }] of Object.entries(songs)) {
    for (const beats of [1, 2]) {
      const share = (beats * 60) / bpm / apart;
      assert.ok(share < 0.9 || share > 1.1, `${name}: ${beats} at ${share} of a step`);
    }
  }
});

test('dinner ends, and what is left of it is quicker and higher', () => {
  const { bpm, beats, layers } = songs.boss;
  const beat = 60 / bpm;
  const between = (list, from, to) => list.filter(({ start }) => start > (from - 0.01) * beat && start < (to - 0.01) * beat);
  const notes = [...layers.boss.notes, ...layers.last.notes];
  assert.ok(between(notes, 15 * beats, 15 * beats + 1).length > 5);
  assert.deepEqual(between(notes, 15 * beats + 1, 16 * beats), [], 'nothing after the last chord');
  const tune = (voice, from, to) => between(layers.boss.notes, from * beats, to * beats).filter((note) => note.voice === voice);
  const [dinner, seconds] = [tune('copper', 0, 8), tune('spoon', 16, 24)];
  assert.ok(seconds.length > dinner.length * 1.2, `${seconds.length} notes after ${dinner.length}`);
  const middle = (list) => list.reduce((sum, { midi }) => sum + midi, 0) / list.length;
  assert.ok(middle(seconds) > middle(dinner) + 7);
});
