// Draws what a play keeps on the floor (src/game/plays): the box and where it goes, the
// strips that are about to go off, the strongbox with legs, and the four plates. Reads the
// game's segment and changes nothing.

import * as THREE from 'three';
import { SEGMENTS } from '../game/content/live/segments.js';
import { PLAYS } from '../game/plays/index.js';
import { comfort } from './comfort.js';
import { ball, box, merged, rod, solidMaterial } from './paint.js';

const PLATE_COLORS = Object.freeze(['#ff6f61', '#ffd23f', '#4fd27a', '#5aa9ff']);
const STRIP = '#ff4a3a';
const FLASH = 0.22; // seconds that a strip shows white after it went off
const CARRIED = 2.05;

const flat = (geometry) => geometry.rotateX(-Math.PI / 2);

function boxShape(color) {
  return merged([
    box('#b98a55', [0.62, 0.5, 0.62], [0, 0, 0]), box(color, [0.64, 0.1, 0.64], [0, 0.02, 0]), box(color, [0.1, 0.52, 0.64], [0, 0, 0]),
    box('#fff6df', [0.2, 0.14, 0.02], [0.17, 0.1, 0.32]),
  ]);
}

function runnerBody(color) {
  return merged([
    box('#5b6478', [0.78, 0.7, 0.62], [0, 0, 0]), box('#7d879c', [0.66, 0.58, 0.04], [0, 0, 0.32]),
    rod(color, 0.13, 0.08, [0.1, 0, 0.37], [Math.PI / 2, 0, 0]), box('#e9edf5', [0.05, 0.22, 0.04], [0.1, 0, 0.42]),
    box(color, [0.82, 0.07, 0.66], [0, 0.32, 0]), box(color, [0.82, 0.07, 0.66], [0, -0.32, 0]),
    ball('#ffffff', 0.08, [-0.2, 0.14, 0.34]), ball('#ffffff', 0.08, [0.26, 0.14, 0.34]), ball('#10131c', 0.04, [-0.2, 0.14, 0.41]), ball('#10131c', 0.04, [0.26, 0.14, 0.41]),
  ]);
}

const leg = () => merged([box('#2f3442', [0.11, 0.36, 0.11], [0, -0.18, 0]), box('#c0412f', [0.17, 0.1, 0.28], [0, -0.37, 0.06])]);

export class PlayView {
  constructor({ scene }) {
    this.group = new THREE.Group();
    this.group.name = 'Plays';
    scene.add(this.group);
    this.solid = solidMaterial();
    this.shapes = {
      quad: flat(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0)), ring: flat(new THREE.RingGeometry(0.88, 1, 48)), disc: flat(new THREE.CircleGeometry(1, 40)),
      column: new THREE.CylinderGeometry(0.85, 0.85, 1, 28, 1, true).translate(0, 0.5, 0),
    };
    this.shown = null; // { id, root, own, sync } of the play that is drawn
  }

  #material(color, opacity) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  }

  #mesh(view, geometry, material, y = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    if (material !== this.solid) mesh.renderOrder = 4;
    view.root.add(mesh);
    if (material !== this.solid) view.own.push(material);
    return mesh;
  }

  /** A shape of its own, made for this play and dropped with it. */
  #model(view, geometry, parent = view.root) {
    const mesh = new THREE.Mesh(geometry, this.solid);
    mesh.castShadow = true;
    parent.add(mesh);
    view.own.push(geometry);
    return mesh;
  }

  /** A place on the floor: a ring, a disc and a low column of light. */
  #place(view, color, { x, z }, radius) {
    const place = {
      ring: this.#mesh(view, this.shapes.ring, this.#material(color, 0.95), 0.06), disc: this.#mesh(view, this.shapes.disc, this.#material(color, 0.2), 0.05),
      column: this.#mesh(view, this.shapes.column, this.#material(color, 0), 0.04),
    };
    for (const mesh of Object.values(place)) {
      mesh.position.set(x, mesh.position.y, z);
      mesh.scale.set(radius, 1, radius);
    }
    return place;
  }

  #delivery(view, segment) {
    const { color } = SEGMENTS.delivery;
    const from = this.#place(view, '#cfd6e6', segment.from, 0.6);
    from.disc.material.opacity = 0.12;
    const pad = this.#place(view, color, segment.pad, segment.pad.radius);
    const crate = this.#model(view, boxShape(color));
    const under = this.#place(view, color, segment.box, 0.55);
    return ({ box: { x, z, by } }, time) => {
      crate.position.set(x, by ? CARRIED : 0.27 + 0.05 * Math.sin(time * 4), z);
      crate.rotation.y = by ? 0.4 : time * 0.8;
      for (const mesh of Object.values(under)) { mesh.position.set(x, mesh.position.y, z); mesh.visible = !by; }
      under.column.material.opacity = 0.12;
      under.column.scale.y = 1.4;
      // The pad calls while the box is on its way.
      pad.disc.material.opacity = by ? 0.35 + 0.15 * Math.sin(time * 8) : 0.15;
      pad.column.material.opacity = by ? 0.22 : 0.06;
      pad.column.scale.y = 2;
    };
  }

  #rows(view) {
    const lanes = [];
    const draw = (i) => {
      lanes[i] ??= { edge: this.#mesh(view, this.shapes.quad, this.#material(STRIP, 0.2), 0.045), fill: this.#mesh(view, this.shapes.quad, this.#material(STRIP, 0.45), 0.055) };
      return lanes[i];
    };
    let beat = 0;
    let flash = -Infinity;
    return (segment, time) => {
      if (segment.beat !== beat) { beat = segment.beat; flash = time; }
      const lit = Boolean(segment.warn);
      const share = lit ? 1 - segment.warn.left / segment.warn.total : 1;
      segment.lanes.forEach((lane, i) => {
        const { edge, fill } = draw(i);
        for (const [mesh, width] of [[edge, lane.width], [fill, lane.width * share]]) {
          mesh.position.set(lane.x, mesh.position.y, lane.z);
          // The quad runs from its near end toward +z, as a facing of nought does.
          mesh.rotation.y = lane.facing;
          mesh.scale.set(Math.max(0.01, width), 1, lane.length);
          mesh.material.color.set(STRIP);
          mesh.visible = true;
        }
        edge.material.opacity = 0.24;
        fill.material.opacity = 0.5;
      });
      if (lit) for (const { edge, fill } of lanes.slice(segment.lanes.length)) edge.visible = fill.visible = false;
      else {
        // What just went off is white for a moment.
        const left = 1 - (time - flash) / FLASH;
        for (const { edge, fill } of lanes) {
          edge.visible = false;
          fill.visible = fill.visible && left > 0;
          fill.material.color.set('#ffffff');
          fill.material.opacity = Math.max(0, left) * 0.85 * comfort.flash;
        }
      }
    };
  }

  #runner(view, segment) {
    const { color } = SEGMENTS.runner;
    const mark = this.#place(view, color, segment.runner, 0.75);
    const root = new THREE.Group();
    view.root.add(root);
    const body = this.#model(view, runnerBody(color), root);
    const legs = [-0.2, 0.2].map((x) => {
      const each = this.#model(view, leg(), root);
      each.position.set(x, 0.44, 0);
      return each;
    });
    return ({ runner }, time) => {
      const { x, z, facing, breath, bolt } = runner;
      const spent = breath <= 0 && bolt <= 0;
      root.position.set(x, bolt > 0 ? 0.25 * Math.abs(Math.sin(time * 14)) : 0, z);
      root.rotation.y = facing;
      const pace = spent ? 5 : 19;
      legs.forEach((each, i) => { each.rotation.x = (spent ? 0.15 : 0.8) * Math.sin(time * pace + i * Math.PI); });
      body.position.y = (spent ? 0.62 : 0.76) + (spent ? 0.04 * Math.sin(time * 9) : 0.05 * Math.abs(Math.sin(time * pace)));
      body.rotation.x = spent ? 0.32 : -0.08;
      for (const mesh of Object.values(mark)) mesh.position.set(x, mesh.position.y, z);
      // Out of breath is the time to catch it, so it is lit up for that.
      mark.ring.material.opacity = bolt > 0 ? 0.2 : 0.9;
      mark.disc.material.opacity = spent ? 0.45 + 0.2 * Math.sin(time * 10) : 0.12;
      mark.column.material.opacity = spent ? 0.2 : 0;
      mark.column.scale.y = 1.8;
    };
  }

  #recital(view, segment, { radius }) {
    const plates = segment.plates.map((plate, i) => this.#place(view, PLATE_COLORS[i], plate, radius));
    let step = 0;
    let last = { plate: null, at: -Infinity };
    return (now, time) => {
      if (!now.showing && now.step > step) last = { plate: now.order[now.step - 1], at: time };
      step = now.showing ? 0 : now.step;
      plates.forEach(({ ring, disc, column }, i) => {
        const glow = now.lit === i ? 1 : last.plate === i ? Math.max(0, 1 - (time - last.at) / 0.4) : 0;
        const base = now.showing ? 0.14 : 0.34;
        ring.material.opacity = 0.9;
        disc.material.opacity = base + (0.95 - base) * glow;
        column.material.opacity = 0.42 * glow;
        column.scale.y = 0.3 + 2.4 * glow;
      });
    };
  }

  #drop() {
    if (!this.shown) return;
    this.shown.root.removeFromParent();
    for (const each of this.shown.own) each.dispose();
    this.shown = null;
  }

  sync(segment, tuning, time) {
    const played = segment && Object.hasOwn(PLAYS, segment.id) ? segment : null;
    if (this.shown && this.shown.id !== played?.id) this.#drop();
    if (!played) return;
    if (!this.shown) {
      const view = { id: segment.id, root: new THREE.Group(), own: [] };
      this.group.add(view.root);
      this.shown = view;
      view.draw = { delivery: () => this.#delivery(view, segment), rows: () => this.#rows(view), runner: () => this.#runner(view, segment), recital: () => this.#recital(view, segment, tuning) }[segment.id]();
    }
    this.shown.draw(segment, time);
  }

  get drawn() {
    return this.shown?.id ?? null;
  }
}
