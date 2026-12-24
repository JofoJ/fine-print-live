// What the audio makes of an event, with a Web Audio that only keeps count.

import test from 'node:test';
import assert from 'node:assert/strict';

import { AudioSystem } from '../../src/audio/audio.js';
import { EventBus } from '../../src/core/events.js';
import { SKILLS } from '../../src/game/skills.js';

const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
const node = (extra) => ({ connect() {}, disconnect() {}, start() {}, stop() {}, ...extra });

/** An audio system that is on, and the panners it has made, with two contestants in the room. */
function listen() {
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
  const audio = new AudioSystem({ game, windowTarget: { AudioContext: FakeContext } });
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
  return { land };
}

test('a skill with no damage and no heal is heard at whoever cast it', () => {
  const { land } = listen();
  const near = land('c1', 'handheld_emp');
  assert.deepEqual(near.map(({ key, pan }) => [key, pan]), [['trapTriggered', 0]]);
  // 11.3 m away and to the right of the screen: quieter, and panned that way.
  const far = land('c2', 'jump_start');
  assert.deepEqual(far.map(({ key, pan }) => [key, pan]), [['trapTriggered', 1]]);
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
