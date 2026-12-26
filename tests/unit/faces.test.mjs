import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { REEL_BUILDS, reelContestant, wearingOf } from '../../src/shell/reelBuilds.js';

// As much of a page as `faceOf` asks for. A frame comes when the test says so.
let frames = [];
globalThis.window = { devicePixelRatio: 1 };
globalThis.document = {
  createElement: () => ({
    dataset: {}, isConnected: true, removed: false, append() {}, setAttribute() {}, remove() { this.removed = true; },
  }),
};
globalThis.requestAnimationFrame = (then) => frames.push(then);
const { NOT_YET, faceOf } = await import('../../src/shell/faces.js');

async function frame() {
  const due = frames;
  frames = [];
  for (const then of due) then();
  await new Promise((resolve) => setTimeout(resolve, 2));
}
async function settle() {
  while (frames.length > 0) await frame();
}

let count = 0;
const draw = () => `picture ${count += 1}`;
/** The tests share one page, so each has a look of its own to begin with. */
let look;
let hair = 0;
beforeEach(() => { look = { hair: hair += 1 }; count = 0; });

const signed = (cls, weapon = 'sword') => ({ sheet: { cls }, derived: { attack: { weapon, kind: 'sword', type: 'blade' } } });

test('faces are drawn one to a frame, and none before the screen is up', async () => {
  const images = ['human', 'mothfolk', 'mimic'].map((race) => faceOf({ look, race }, draw));
  const filled = () => images.filter(({ src }) => src).length;
  assert.equal(filled(), 0);
  for (const expected of [1, 2, 3]) {
    await frame();
    assert.equal(filled(), expected);
  }
  assert.equal(frames.length, 0, 'nothing goes on asking for frames');
});

test('a face is drawn once a page, and is there at once after that', async () => {
  const first = faceOf({ look, race: 'human' }, draw);
  const twin = faceOf({ look, race: 'human' }, draw);
  await settle();
  const again = faceOf({ look, race: 'human' }, draw);
  assert.deepEqual([first.src, twin.src, again.src, count], ['picture 1', 'picture 1', 'picture 1', 1]);
});

test('whatever changes a face draws it anew: look, race, garb, weapon and the screen it is on', async () => {
  const all = [
    { look, race: 'human' }, { look: { ...look, skin: 1 }, race: 'human' }, { look, race: 'mothfolk' },
    { look, race: 'human', wearing: signed(null) }, { look, race: 'human', wearing: signed('courier') }, { look, race: 'human', wearing: signed('courier', 'axe') },
  ];
  const images = all.map((who) => faceOf(who, draw));
  await settle();
  window.devicePixelRatio = 2;
  images.push(faceOf(all[0], draw));
  await settle();
  window.devicePixelRatio = 1;
  assert.equal(new Set(images.map(({ src }) => src)).size, all.length + 1);
});

test('each build of the reel has its own face, and not the one of the same body unsigned', async () => {
  const dressed = REEL_BUILDS.map((build) => faceOf({ ...reelContestant(build), wearing: wearingOf(build) }, draw));
  const bare = REEL_BUILDS.map((build) => faceOf(reelContestant(build), draw));
  await settle();
  dressed.forEach((image, i) => assert.notEqual(image.src, bare[i].src, REEL_BUILDS[i].id));
});

test('a screen that has gone has no more of its faces drawn, and the next one asks again', async () => {
  const gone = ['human', 'mothfolk', 'mimic'].map((race) => faceOf({ look, race }, draw));
  await frame();
  for (const image of gone) image.isConnected = false;
  const next = faceOf({ look, race: 'mimic' }, draw);
  await frame();
  assert.deepEqual([gone[1].src, gone[2].src, next.src, count], [undefined, undefined, 'picture 2', 2]);
});

test('a face asked for too early keeps its turn, and is asked for again a frame later', async () => {
  let ready = false;
  let asks = 0;
  const early = () => {
    asks += 1;
    return ready ? draw() : NOT_YET;
  };
  const images = ['human', 'mothfolk'].map((race) => faceOf({ look, race }, early));
  for (let i = 0; i < 5; i += 1) await frame();
  assert.deepEqual([asks, count, images[0].src, images[0].removed], [5, 0, undefined, false]);
  ready = true;
  await settle();
  assert.deepEqual([images[0].src, images[1].src], ['picture 1', 'picture 2']);
});

test('nobody goes on asking for the faces of a screen that was left before they were ready', async () => {
  const images = ['human', 'mothfolk'].map((race) => faceOf({ look, race }, () => NOT_YET));
  await frame();
  for (const image of images) image.isConnected = false;
  await frame();
  assert.equal(frames.length, 0);
});

test('a face that cannot be drawn goes, one that cannot be drawn now stays empty, and neither is kept', async () => {
  const never = faceOf({ look, race: 'human' }, () => null);
  const later = faceOf({ look, race: 'mimic' }, () => '');
  await settle();
  assert.deepEqual([never.removed, never.src, later.removed, later.src], [true, undefined, false, undefined]);
  const [one, two] = ['human', 'mimic'].map((race) => faceOf({ look, race }, draw));
  await settle();
  assert.deepEqual([one.src, two.src], ['picture 1', 'picture 2']);
});
