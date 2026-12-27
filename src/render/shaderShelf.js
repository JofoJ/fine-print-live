// A shader stops the game while it is built, if that is first asked for as the thing it draws comes on:
// up to four tenths of a second each, in the middle of a fight. So one of each kind of thing that comes
// and goes in play is kept here, never drawn, and has its shader built once a floor is up. three.js
// throws a shader away with the last material that uses it, so what is on the shelf is never disposed of.
// What is missing here is built as it is first drawn, as if there were no shelf. tests/e2e/shaders.spec.js
// plays everything, and names it.

import * as THREE from 'three';
import { CurtainView } from './curtainView.js';
import { glowMaterial, solidMaterial } from './paint.js';
import { rimMaterial } from './rimMaterial.js';
import { createEdges } from './roomEdges.js';

/** The second frame of a floor asks for the shaders of its shadows, which must not wait behind these. */
const FRAMES_FIRST = 2;
/** From one frame to the next. A device that is slower than this has no time to spare. */
const LATE_MS = 40;
/** How long to go through things that turn out to have their shader already, after a frame. */
const LOOK_MS = 2;

/**
 * One of each. Only what is part of a shader matters: no colour, blending or size does. Most effects are
 * a flat overlay, and monsters, their drops and what a boss sets moving are painted (paint.js), whatever
 * floor they are of. The rest is a list.
 */
function createShelf() {
  const box = new THREE.BoxGeometry();
  const coloured = (size) => new THREE.BufferGeometry().copy(box)
    .setAttribute('color', new THREE.BufferAttribute(new Float32Array(box.getAttribute('position').count * size), size));
  const bare = (geometry) => new THREE.BufferGeometry().copy(geometry).deleteAttribute('normal');
  const rgb = coloured(3);
  // One with two sides is drawn as a back and then as a front, each with a shader of its own.
  const overlay = (geometry, cut) => [THREE.FrontSide, THREE.BackSide].map((side) => [geometry, new THREE.MeshBasicMaterial({
    transparent: true, side, vertexColors: geometry.hasAttribute('color'), ...(cut && { clippingPlanes: createEdges() }),
  })]);
  const curtain = new CurtainView(new THREE.Group()); // hung nowhere
  return [
    [box, rimMaterial('#ffffff', 1)],
    [curtain.geometry, curtain.material],
    [rgb, solidMaterial()],
    [rgb, glowMaterial()],
    [box, new THREE.MeshBasicMaterial()],
    [box, new THREE.MeshStandardMaterial({ flatShading: true })], // what is lobbed
    [box, new THREE.MeshStandardMaterial()],
    [box, new THREE.MeshLambertMaterial({ transparent: true })],
    [bare(box), new THREE.SpriteMaterial({ map: new THREE.Texture() })], // the picture of a skill, over whoever cast it
    ...[box, rgb].flatMap((geometry) => overlay(geometry, false)),
    // Cut off at the walls of a room: the warnings and the fields.
    ...[box, bare(coloured(4))].flatMap((geometry) => overlay(geometry, true)),
  ].map(([geometry, material]) => new THREE.Mesh(geometry, material));
}

/** Everything in a scene, seen or not, one for each material and kind of mesh it is on: that is part of a shader too. */
function oneOfEach(scene) {
  const found = new Map();
  scene.traverse((object) => {
    const { material, geometry } = object;
    if (!material) return;
    const kind = [material.uuid, object.type, Boolean(object.isInstancedMesh), Boolean(object.instanceColor),
      Boolean(geometry.attributes.normal), geometry.attributes.color?.itemSize].join();
    if (!found.has(kind)) found.set(kind, object);
  });
  return [...found.values()];
}

/**
 * Has shaders built between frames, one after another, and none while frames come late: whatever comes on
 * meanwhile waits for what one thing needs at most. `ask(object)` asks for that, and does not wait. Only
 * where the browser can say when a shader is ready: elsewhere to ask is to wait, and nothing is built ahead.
 *
 * A dark room comes last. With the lantern lit there is one light more, and so another shader for everything.
 * `shadows()` gives groups of what casts them: by the house lights, and by a lantern.
 */
export class ShaderShelf {
  constructor({ renderer, scene, ask, shadows, clock = () => performance.now() }) {
    Object.assign(this, { renderer, scene, ask, shadows, clock });
    this.shelf = createShelf();
    this.waiting = []; // what is still to be asked for
    this.dark = []; // and after that, with the lantern lit
    this.inTheDark = null; // calls a function with it lit, where there is a dark room to get ready for
    this.lantern = null;
    this.greeted = new WeakSet(); // shaders that have been asked what they take
    this.settled = true; // whether all have
    this.frames = 0; // drawn since the floor went up
    this.drawnAt = 0;
    this.timer = null;
  }

  /** A floor went up, or the graphics card came back with nothing. All is asked for once the floor is on the screen. */
  floorUp(inTheDark = this.inTheDark) {
    this.frames = 0;
    this.settled = !this.canTell;
    this.inTheDark = inTheDark;
    // The rooms first: whatever is fought is fought in one.
    this.waiting = this.canTell ? [...oneOfEach(this.scene), ...this.shelf] : [];
    this.dark = [];
    if (!this.canTell || !inTheDark) return;
    const { house, lantern } = this.shadows();
    this.lantern = lantern;
    this.dark = [...house.children, ...lantern.children, ...this.waiting];
    this.waiting.push(...lantern.children); // the first frame in the dark draws its shadows before it counts the lantern
  }

  get canTell() {
    return this.renderer.extensions.has('KHR_parallel_shader_compile');
  }

  /** How many things are still to be asked for. */
  get left() {
    return this.waiting.length + this.dark.length;
  }

  /** Whether there is nothing left to ask for, or the card has refused. */
  get askedAll() {
    return this.canTell && this.left === 0;
  }

  frameDrawn() {
    const late = this.clock() - this.drawnAt > LATE_MS;
    this.drawnAt = this.clock();
    this.frames += 1;
    if (late || this.timer !== null || this.settled || this.frames < FRAMES_FIRST) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      try {
        this.#step();
      } catch (error) {
        console.warn('No more shaders are asked for ahead.', error);
        this.waiting = []; // Each is built as it is first drawn.
        this.dark = [];
        this.settled = true;
      }
    });
  }

  #step() {
    if (this.renderer.getContext().isContextLost()) return;
    const { programs } = this.renderer.info;
    if (programs.some((program) => !program.isReady())) return; // whoever asked for it
    if (!this.#greet(programs)) return;
    if (this.left === 0) {
      this.settled = true;
      return;
    }
    if (this.waiting.length > 0) {
      this.#askFor(this.waiting);
      return;
    }
    this.inTheDark(() => this.#askFor(this.dark));
    this.ask(this.lantern); // has the lights counted without it again: the next frame draws its shadows by that
  }

  /**
   * On its first use three.js asks the card about a shader, some milliseconds each, though it is built. All that
   * a dark room needs is first used in one frame, so it is asked here. Gives whether that is done.
   */
  #greet(programs) {
    const until = this.clock() + LOOK_MS;
    for (const program of programs) {
      if (this.greeted.has(program)) continue;
      if (this.clock() >= until) return false;
      this.greeted.add(program);
      program.getUniforms();
    }
    return true;
  }

  /** The next that has no shader yet. */
  #askFor(things) {
    const { programs } = this.renderer.info;
    const before = programs.length;
    const until = this.clock() + LOOK_MS;
    while (things.length > 0 && programs.length === before && this.clock() < until) this.ask(things.shift());
  }
}
