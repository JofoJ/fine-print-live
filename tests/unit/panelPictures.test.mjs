import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, SKILLS } from '../../src/game/content/index.js';
import { drawItemIcon } from '../../src/render/itemIcons.js';
import { ICON_SIZE, iconFor } from '../../src/render/skillIcons.js';

// As much of a page as a picture asks for. Setting a canvas's size wipes it and forgets its context's state, as in a browser.
const canvases = [];
class Canvas {
  constructor() { this.size = {}; this.asked = []; this.read = 0; this.marks = 0; this.scaled = 1; this.dataset = {}; canvases.push(this); }
  append() {}
  set width(value) { this.size.width = value; this.marks = 0; this.scaled = 1; }
  get width() { return this.size.width; }
  set height(value) { this.size.height = value; }
  get height() { return this.size.height; }
  getContext(kind, options) {
    this.asked.push(options);
    const none = () => {};
    const mark = () => { this.marks += 1; };
    return { canvas: this, globalAlpha: 1, getTransform: () => ({ a: this.scaled, b: 0, c: 0, d: this.scaled, e: 0, f: 0 }), drawImage: mark, fillRect: mark, fill: mark, stroke: mark, beginPath: none, closePath: none, moveTo: none, lineTo: none, arc: none, ellipse: none, scale: (by) => { this.scaled *= by; } };
  }
  toDataURL() { this.read += 1; return `data:${this.size.width}x${this.size.height} ${this.marks} marks at ${this.scaled}`; }
}
globalThis.document = {
  createElement: (tag) => (tag === 'canvas' ? new Canvas() : { dataset: {}, append() {}, setAttribute() {} }),
};
const { itemIcon, skillIcon, swingIcon } = await import('../../src/shell/panels/kit.js');

test('the pictures of whole pixels share one canvas, which is kept where it can be read', () => {
  const skills = Object.keys(SKILLS).filter(iconFor).slice(0, 5);
  const items = Object.keys(ITEMS).slice(0, 5);
  for (const id of skills) skillIcon(id);
  for (const id of items) itemIcon(id);
  assert.equal(canvases.length, 1);
  assert.deepEqual(canvases[0].asked, [{ willReadFrequently: true }]);
  assert.equal(canvases[0].read, 10);
  for (const id of skills) skillIcon(id);
  assert.equal(canvases[0].read, 10, 'one that has been drawn is not drawn again');
});

test('a picture that mixes colours has a canvas of its own: read back from the other it is not the same', () => {
  const plain = Object.keys(SKILLS).find((id) => !iconFor(id));
  const before = canvases.length;
  skillIcon(plain);
  swingIcon('starter_club');
  assert.deepEqual(canvases.slice(before).map(({ asked }) => asked), [[undefined], [undefined]]);
});

test('nothing of one picture is left in the next', () => {
  const [id] = Object.keys(ITEMS).slice(5);
  const alone = new Canvas();
  canvases.pop();
  Object.assign(alone, { width: ICON_SIZE * 4, height: ICON_SIZE * 4 });
  drawItemIcon(alone.getContext('2d'), id, 0, 0, 4);
  assert.equal(itemIcon(id).src, alone.toDataURL());
});
