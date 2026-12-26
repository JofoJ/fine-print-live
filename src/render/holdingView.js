// The towns of Holding Over, as they are held. Round each green stand set lamps on poles. While it is held they
// are lit and look at the middle, there is bunting from one to the next, and the lights over the roofs of its
// town are on. Once it is lost they are out and hang their heads, the bunting is down, and the Receiver's ribbon
// goes round all of it, with a bow and a seal to every length; and round whatever in the town was open. It lies
// down for whoever walks through it. Over a green that a Notice of Possession names hangs the notice.
//
// All of it follows from `game.holding` every frame, so a floor that was saved is drawn as it stands. It reads
// that and changes nothing. The machines are holdingMachines.js's, and the hour is the country's to show.

import * as THREE from 'three';
import { comfort } from './comfort.js';
import { stringsOf } from './countryside.js';
import { requireIsHidden } from './hidden.js';
import { pennants } from './holdingCountry.js';
import { RIBBON, RIBBON_EDGE, SEAL, bow, paperOn, setLampHead } from './holdingFurniture.js';
import { MACHINE_PROPS, Machine } from './holdingMachines.js';
import { hourOf, isInTown, isNamed, roundOf, townOf } from './holdingState.js';
import { LightPools, poolMaterial } from './lightPools.js';
import { ball, box, glowMaterial, merged, paint, rod, solidMaterial } from './paint.js';
import { byPlot } from './plots.js';

const POLE = 2.5; // metres
const HANGS = 2.3; // the bunting
const TIED = 0.92; // the ribbon
const DARK = 0.09; // of a lamp that is out
const SECONDS = 1.6; // that a green takes to be lit, or tied up
const HOUR_SECONDS = 9; // that a third of the afternoon takes
const LAMP = 0xffdf9e;
const { PI, sin, cos } = Math;

const glide = (value, wanted, step) => (value < wanted ? Math.min(wanted, value + step) : Math.max(wanted, value - step));
const ease = (t) => t * t * (3 - 2 * t);

/** The ribbon from pole to pole: `aAlong` is how far round it is, from 0 to 1. */
function ribbonOf({ poles, spans }) {
  const parts = [];
  const along = [];
  const add = (made, share) => { for (const part of made) { parts.push(part.index ? part.toNonIndexed() : part); along.push(...Array(parts.at(-1).getAttribute('position').count).fill(share)); } };
  spans.forEach(([from, to], n) => {
    const [a, b] = [poles[from], poles[to]];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    const turn = -Math.atan2(b.z - a.z, b.x - a.x);
    const bits = Math.max(4, Math.round(long / 0.42));
    // Two lengths of it, that cross in the middle: nothing else here is tied like that.
    for (const [side, thick] of [[-1, 0.15], [1, 0.11]]) {
      const height = (t) => TIED + side * 0.27 * cos(t * PI) - 0.1 * sin(t * PI);
      for (let i = 0; i < bits; i += 1) {
        const [t0, t1] = [i / bits, (i + 1) / bits];
        const t = (t0 + t1) / 2;
        const lean = Math.atan2(height(t1) - height(t0), long / bits);
        const at = [a.x + (b.x - a.x) * t, height(t), a.z + (b.z - a.z) * t];
        const size = Math.hypot(long / bits, height(t1) - height(t0)) + 0.02;
        add([box(RIBBON, [size, thick, 0.018], at, [0, turn, lean]), box(RIBBON_EDGE, [size, thick * 0.16, 0.024], [at[0], at[1] + thick * 0.4, at[2]], [0, turn, lean]), box(RIBBON_EDGE, [size, thick * 0.16, 0.024], [at[0], at[1] - thick * 0.4, at[2]], [0, turn, lean])], (n + t) / spans.length);
      }
    }
    const made = bow([0, 0, 0.03], 1.5);
    for (const part of made) part.rotateY(turn).translate((a.x + b.x) / 2, TIED - 0.08, (a.z + b.z) / 2);
    add(made, (n + 0.5) / spans.length);
  });
  const geometry = merged(parts);
  geometry.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1));
  return geometry;
}

/** Paint for the ribbon: it is pulled round, it stirs, and it lies down near feet. */
function ribbonMaterial(uniforms) {
  const material = solidMaterial();
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nin float aAlong;\nuniform float uTied;\nuniform float uTime;\nuniform vec4 uFeet;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float there = smoothstep(aAlong, aAlong + 0.08, uTied * 1.08);
        float near = min(distance(transformed.xz, uFeet.xy), distance(transformed.xz, uFeet.zw));
        float stands = there * mix(0.05, 1.0, smoothstep(0.7, 1.9, near));
        transformed.y = transformed.y * stands + (there < 0.01 ? -1.0 : 0.02);
        transformed.xz += 0.035 * sin(uTime * 1.7 + transformed.xz * 1.3) * stands;`);
  };
  material.customProgramCacheKey = () => 'receivers-ribbon';
  return material;
}

/** Round a station that is shut: over the top of it, round the middle, and a bow where it was opened. */
const wrapping = () => merged([
  box(RIBBON, [0.16, 0.03, 0.8], [0, 1.72, 0]), ...[-1, 1].flatMap((s) => [box(RIBBON, [0.16, 1.7, 0.03], [0, 0.87, s * 0.4]), box(RIBBON, [1.1, 0.16, 0.03], [0, 0.95, s * 0.4]), box(RIBBON, [0.03, 0.16, 0.8], [s * 0.55, 0.95, 0])]),
  ...[-1, 1].map((s) => box(RIBBON_EDGE, [1.11, 0.022, 0.036], [0, 0.95 + s * 0.06, 0.4])), ...bow([0, 1.0, 0.44], 1.7), ...paperOn([0.3, 0.55, 0.43], 0.24, 0.3, 4, [0, 0, -0.08]),
]);

/** The notice over a green that is named in one, about a metre tall, the same from both sides. */
const noticeOver = () => merged([
  box(0xfff6e0, [0.78, 1.0, 0.03], [0, 0, 0]), ...[-1, 1].flatMap((s) => [
    box(SEAL, [0.56, 0.09, 0.012], [0, 0.34, s * 0.02]), ...[0.17, 0.05, -0.07].map((y, i) => box(0x4a4450, [i === 2 ? 0.34 : 0.56, 0.045, 0.012], [i === 2 ? -0.11 : 0, y, s * 0.02])),
    paint(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 9).rotateX(PI / 2), SEAL, [0.17, -0.29, s * 0.025]), ...[-1, 1].map((side) => box(RIBBON, [0.07, 0.3, 0.014], [0.17 + side * 0.05, -0.48, s * 0.02], [0, 0, side * 0.2])),
  ]),
  // Down there.
  paint(new THREE.ConeGeometry(0.2, 0.3, 4).rotateX(PI), RIBBON, [0, -0.95, 0]),
]);

export class HoldingView {
  /** `stations` are those drawn on the floor, `{ x, z, facing }`, and `events` the game's, of which it hears a machine being started. */
  constructor({ scene, dungeon, holding, stations = [], materials, isHidden, events = null }) {
    this.isHidden = requireIsHidden(isHidden, 'HoldingView');
    this.group = new THREE.Group();
    this.group.name = 'Holding';
    scene.add(this.group);
    this.greens = [];
    this.shut = [];
    this.notices = [];
    this.bulbs = [];
    this.owned = [];
    this.hour = hourOf(holding);
    if (!holding) return;
    this.started = new Map(); // machine -> since when, in the view's own seconds
    this.time = 0;
    this.stops = events ? [events.on('machineStarted', ({ machine }) => this.started.set(machine, this.time))] : [];
    const own = (thing) => { this.owned.push(thing); return thing; };
    this.solid = own(solidMaterial());
    this.glow = own(glowMaterial());
    this.feet = { value: new THREE.Vector4(1e4, 1e4, 1e4, 1e4) };
    this.clock = { value: 0 };
    this.at = new THREE.Object3D();
    this.tint = new THREE.Color();

    const props = [...dungeon.props ?? [], ...[...dungeon.plans.values()].flatMap((plan) => plan.props)];
    this.greens = holding.greens.map((green, slot) => this.#green(green, slot, dungeon, props, own));
    const lamps = this.greens.flatMap((green) => green.lamps);
    this.lamps = lamps;

    // Every lamp's head at once, and every lens, which goes where its head does.
    const head = setLampHead([0, 0, 0.1], 1.25, 0);
    this.heads = new THREE.InstancedMesh(own(merged(head.solid)), this.solid, lamps.length);
    this.lenses = new THREE.InstancedMesh(own(merged(head.glow)), own(new THREE.MeshBasicMaterial({ toneMapped: false })), lamps.length);
    for (const mesh of [this.heads, this.lenses]) {
      mesh.frustumCulled = false; // it is all round the map
      this.group.add(mesh);
      own(mesh);
    }
    this.pools = new LightPools({
      parent: this.group, material: own(poolMaterial(materials, 0.34)), name: 'HoldingLamps',
      spots: lamps.map(({ x, z, way }) => ({ x: x + sin(way) * 2.1, z: z + cos(way) * 2.1, width: 6.4, depth: 6.4, color: LAMP })),
    });
    this.#strings(dungeon, own);

    const wrap = own(wrapping());
    for (const station of stations) {
      const slot = this.greens.findIndex(({ town }) => town && isInTown(town, station));
      if (slot < 0) continue;
      const mesh = new THREE.Mesh(wrap, this.solid);
      mesh.position.set(station.x, 0, station.z);
      mesh.rotation.y = station.facing ?? 0;
      mesh.castShadow = true;
      mesh.visible = false;
      this.group.add(mesh);
      this.shut.push({ mesh, slot });
    }
    const paper = own(noticeOver());
    this.notices = this.greens.map(() => {
      const mesh = new THREE.Mesh(paper, this.glow);
      mesh.rotation.y = PI / 4;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    });
  }

  #green({ roomId, machine, town, state }, slot, dungeon, props, own) {
    const room = dungeon.rooms[roomId];
    const round = roundOf(dungeon, roomId);
    const group = new THREE.Group();
    group.name = `Green:${roomId}`;
    this.group.add(group);
    const poles = new THREE.Mesh(own(merged(round.poles.flatMap(({ x, z }, i) => [
      rod(i % 3 ? 0x2b2c36 : 0x9a7048, 0.05, POLE, [x, POLE / 2, z]), rod(0xa9b0ba, 0.065, 0.5, [x, 0.55, z]), box(0x573c28, [0.34, 0.09, 0.34], [x, 0.045, z], [0, i, 0]), ball(0xd8a23c, 0.075, [x, POLE + 0.03, z]),
    ]))), this.solid);
    poles.castShadow = true;
    const hoisted = new THREE.Mesh(own(merged(round.spans.flatMap(([from, to], n) => {
      const [a, b] = [round.poles[from], round.poles[to]];
      return pennants([a.x, HANGS, a.z], [b.x, HANGS, b.z], 0.3, n * 2);
    }))), this.solid);
    const tied = { value: 0 };
    const ribbon = new THREE.Mesh(own(ribbonOf(round)), own(ribbonMaterial({ uTied: tied, uTime: this.clock, uFeet: this.feet })));
    group.add(poles, hoisted, ribbon);
    const prop = props.find(({ type }) => type === MACHINE_PROPS[machine]);
    return {
      roomId, group, hoisted, ribbon, tied, middle: { x: room.x + room.width / 2, z: room.z + room.depth / 2 }, town: townOf(dungeon.world, { town }),
      lamps: round.poles.map((pole, i) => ({ ...pole, slot, turn: i / round.poles.length })),
      lit: Number(state === 'held'), lost: Number(state === 'lost'),
      machine: prop ? own(new Machine({ machine, prop, parent: this.group, solid: this.solid })) : null, kind: machine, prop,
    };
  }

  /** Lamps on wires over the roofs. Those of a town that can be lost are its green's, and the rest come on as it gets dark. */
  #strings(dungeon, own) {
    if (!dungeon.world) return;
    const wires = [];
    const lengths = stringsOf(dungeon);
    for (const [[x1, y1, z1], [x2, y2, z2]] of lengths) {
      const middle = { x: (x1 + x2) / 2, z: (z1 + z2) / 2 };
      const slot = this.greens.findIndex(({ town }) => town && isInTown(town, middle, 3));
      const long = Math.hypot(x2 - x1, z2 - z1);
      const count = Math.max(4, Math.round(long / 1.05));
      const sag = Math.min(0.9, long * 0.07);
      const at = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - sag * 4 * t * (1 - t), z1 + (z2 - z1) * t];
      const turn = -Math.atan2(z2 - z1, x2 - x1);
      for (let i = 0; i < count; i += 1) {
        const [a, b] = [at(i / count), at((i + 1) / count)];
        const flat = long / count;
        wires.push({ x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, part: box(0x2a2630, [Math.hypot(flat, b[1] - a[1]), 0.022, 0.022], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0, turn, Math.atan2(b[1] - a[1], flat)]) });
        if (i > 0) {
          wires.push({ x: a[0], z: a[2], part: paint(new THREE.CylinderGeometry(0.045, 0.1, 0.12, 7), 0x2b2c36, [a[0], a[1] - 0.07, a[2]]) });
          this.bulbs.push({ x: a[0], y: a[1] - 0.17, z: a[2], slot, turn: i / count, level: -1 });
        }
      }
    }
    for (const plot of byPlot({ wires }, 20)) {
      const mesh = new THREE.Mesh(own(merged(plot.wires.map(({ part }) => part))), this.solid);
      mesh.name = 'Wires';
      this.group.add(mesh);
    }
    this.globes = new THREE.InstancedMesh(own(new THREE.SphereGeometry(0.085, 7, 5)), own(new THREE.MeshBasicMaterial({ toneMapped: false })), Math.max(1, this.bulbs.length));
    this.globes.count = this.bulbs.length;
    this.globes.frustumCulled = false;
    this.bulbs.forEach(({ x, y, z }, i) => {
      this.at.position.set(x, y, z);
      this.at.updateMatrix();
      this.globes.setMatrixAt(i, this.at.matrix);
      this.globes.setColorAt(i, this.tint.set(0));
    });
    this.group.add(own(this.globes));
  }

  /** `bodies` are the contestants', `pointScale` how many pixels a metre is. */
  sync(holding, { bodies = [], pointScale = 50 } = {}, seconds, dt) {
    this.hour = glide(this.hour, hourOf(holding), dt / HOUR_SECONDS / 3);
    if (!holding || this.greens.length === 0) return;
    this.time = seconds;
    this.clock.value = seconds;
    const [one, two = one] = bodies.filter(({ alive = true }) => alive);
    if (one) this.feet.value.set(one.x, one.z, two.x, two.z);
    this.greens.forEach((green, slot) => {
      const now = holding.greens[slot];
      green.lit = glide(green.lit, Number(now.state === 'held'), dt / SECONDS);
      green.lost = glide(green.lost, Number(now.state === 'lost'), dt / SECONDS);
      const named = isNamed(holding, now.roomId);
      green.named = named;
      const isUnseen = now.state === 'new' && this.isHidden(green.middle);
      green.group.visible = !isUnseen;
      green.unseen = isUnseen;
      const up = ease(green.lit);
      green.hoisted.visible = up > 0.02;
      green.hoisted.scale.y = 0.35 + 0.65 * up;
      green.tied.value = green.lost;
      green.ribbon.visible = green.lost > 0.01;
      if (green.machine) {
        green.machine.root.visible = now.state !== 'new' || !this.isHidden(green.prop);
        if (this.started.has(now.machine)) {
          green.machine.start(this.started.get(now.machine));
          this.started.delete(now.machine);
        }
        green.machine.sync({ run: ease(green.lit), theirs: ease(green.lost), pointScale }, seconds, dt);
      }
      const notice = this.notices[slot];
      notice.visible = named;
      if (named) {
        notice.position.set(green.middle.x, 3.5 + 0.12 * sin(seconds * 2), green.middle.z);
        notice.rotation.y = PI / 4 + 0.16 * sin(seconds * 1.3);
      }
    });
    this.#light(seconds);
    for (const { mesh, slot } of this.shut) mesh.visible = this.greens[slot].lost > 0.5;
  }

  #light(seconds) {
    this.lamps.forEach(({ x, z, way, slot, turn }, i) => {
      const { lit, lost, named, unseen } = this.greens[slot];
      // They come on one after another, round the green, each with a stutter as it catches.
      const mine = Math.max(0, Math.min(1, lit * 2.2 - turn * 1.2));
      let level = mine > 0 && mine < 1 && sin(mine * 40) < -0.2 ? mine * 0.25 : mine;
      // Once there is a notice of it they go up and down together.
      if (named) level *= 1 - 0.55 * comfort.flash * (0.5 + 0.5 * sin(seconds * 5));
      this.pools.set(i, unseen ? 0 : level);
      this.at.position.set(x + sin(way) * 0.06, POLE - 0.2, z + cos(way) * 0.06);
      this.at.rotation.set(0.62 + (1 - mine) * 0.62 + lost * 0.2, way, lost * 0.22 * (i % 2 ? 1 : -1), 'YXZ');
      this.at.scale.setScalar(unseen ? 0 : 1);
      this.at.updateMatrix();
      this.heads.setMatrixAt(i, this.at.matrix);
      this.lenses.setMatrixAt(i, this.at.matrix);
      this.lenses.setColorAt(i, this.tint.set(LAMP).multiplyScalar(DARK + (1.15 - DARK) * level));
    });
    this.at.scale.setScalar(1);
    this.at.rotation.set(0, 0, 0, 'XYZ');
    for (const mesh of [this.heads, this.lenses]) mesh.instanceMatrix.needsUpdate = true;
    if (this.lenses.instanceColor) this.lenses.instanceColor.needsUpdate = true;
    if (!this.globes) return;
    let changed = false;
    this.bulbs.forEach((bulb, i) => {
      const lit = bulb.slot < 0 ? 0.3 + 0.7 * this.hour : Math.max(0, Math.min(1, this.greens[bulb.slot].lit * 1.8 - bulb.turn * 0.8));
      if (Math.abs(lit - bulb.level) < 0.01) return;
      bulb.level = lit;
      this.globes.setColorAt(i, this.tint.set(LAMP).multiplyScalar(0.07 + 1.1 * lit));
      changed = true;
    });
    if (changed) this.globes.instanceColor.needsUpdate = true;
  }

  getInfo() {
    return {
      hour: this.hour, shut: this.shut.filter(({ mesh }) => mesh.visible).length, bulbs: this.bulbs.length,
      greens: this.greens.map(({ roomId, lit, lost, named, lamps, machine, kind }) => ({ roomId, lit, lost, named, lamps: lamps.length, machine: machine ? kind : null })),
    };
  }

  dispose() {
    this.group.removeFromParent();
    for (const stop of this.stops ?? []) stop();
    this.pools?.dispose();
    for (const each of this.owned) each.dispose();
  }
}
