// Draws the monsters of the live content. One set of motions does for them all: the body
// leans back as it winds up and forward as it strikes, and the arm goes with it. One that
// dies is knocked over and shrinks away.

import * as THREE from 'three';
import { LIVE_MONSTERS, moveOf } from '../game/content/live/monsters.js';
import { BURST_AT, FALL_SECONDS as BOSS_FALLS } from './bossShow.js';
import { SECOND } from '../game/helpings.js';
import { comfort } from './comfort.js';
import { typeColor } from './fieldView.js';
import { requireIsHidden } from './hidden.js';
import { buildFigure } from './monsterFigures.js';
import { glowMaterial, solidMaterial } from './paint.js';

const ARM_REST = -0.25;
const SMALL = 0.72; // Half of a split swarm.
const RIDDEN = 1.18; // One the show has attached terms to.
const LANDING_SECONDS = 0.14;
const RISE_SECONDS = 0.45;
const DEEP = 2.2; // How far down one that `digs` goes, or that has roots and is beaten for now.
const SINKS = 0.7; // Seconds.
const COMES_UP = 0.55;
const FALL_SECONDS = 0.55;
const UNFOLD_SECONDS = 0.35;

const RECOIL_SECONDS = 0.45;
const WHITE = new THREE.Color('#ffffff');

const ease = (t) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

/**
 * How far over a blow has one that faces `facing`, as turns about its own x and z: it goes
 * the way the blow went, whichever way it looks, and swings back past upright once.
 */
export function recoilOf({ dirX, dirZ, power }, facing, since) {
  if (since < 0 || since >= RECOIL_SECONDS) return { lean: 0, tilt: 0 };
  const far = power * Math.exp(-since * 7) * Math.cos(since * 15);
  const [sine, cosine] = [Math.sin(facing), Math.cos(facing)];
  return { lean: (dirX * sine + dirZ * cosine) * far, tilt: -(dirX * cosine - dirZ * sine) * far };
}

export class MonsterView {
  /** `isHidden` tells whether a point { x, z } is in a room nobody has seen. Without `events` nobody recoils. */
  constructor({ scene, isHidden, events = null }) {
    this.isHidden = requireIsHidden(isHidden, 'MonsterView');
    this.group = new THREE.Group();
    this.group.name = 'Monsters';
    scene.add(this.group);
    this.glowMaterial = glowMaterial();
    this.figures = new Map(); // kind -> its figure, shared by all of the kind
    this.views = new Map(); // monster id -> its drawing
    this.drawn = 0;
    this.time = 0;
    events?.on('hit', (hit) => this.#struck(hit));
  }

  /** Remember the blow: which way it went, how hard, and the colour of what it dealt. */
  #struck({ targetId, dirX = 0, dirZ = 0, type, heavy, crit, dot, killed, proc }) {
    const view = this.views.get(targetId);
    if (!view) return;
    const strong = heavy || crit || killed;
    view.flash.color.set(typeColor(type)).lerp(WHITE, dot ? 0 : 0.45);
    view.flash.strength = dot || proc ? 0.28 : strong ? 0.7 : 0.5;
    if (dot) return;
    const weight = view.boss ? 0.4 : 1;
    view.recoil = { dirX, dirZ, power: (strong ? 0.62 : 0.36) * weight, at: this.time };
  }

  #figureOf(kind) {
    if (!this.figures.has(kind)) this.figures.set(kind, buildFigure(kind));
    return this.figures.get(kind);
  }

  #create({ id, kind, x, z }) {
    const figure = this.#figureOf(kind);
    const root = new THREE.Group();
    root.name = `Monster:${id}`;
    const body = new THREE.Group();
    root.add(body);
    // Of its own, so that one that is hit can flash alone.
    const material = solidMaterial();
    material.emissive.set(0xffffff);
    material.emissiveIntensity = 0;
    const add = (parent, geometry) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    };
    add(body, figure.solid);
    if (figure.glow) body.add(new THREE.Mesh(figure.glow, this.glowMaterial));
    let arm = null;
    if (figure.arm) {
      arm = new THREE.Group();
      arm.position.set(...figure.arm.at);
      add(arm, figure.arm.solid);
      body.add(arm);
    }
    // What comes off it is drawn by itself, so that it can be gone.
    const bits = (figure.bits ?? []).map((geometry) => {
      add(body, geometry);
      return body.children.at(-1);
    });
    let folded = null;
    if (figure.folded) {
      folded = new THREE.Group();
      add(folded, figure.folded);
      root.add(folded);
    }
    this.group.add(root);
    return {
      boss: Boolean(LIVE_MONSTERS[kind].boss), recoil: null, flash: { color: new THREE.Color('#ffffff'), strength: 0.6 },
      bits, folded, unfolded: null, died: null, root, body, arm, material, figure, phase: (x * 0.7 + z * 1.3) % 6.28, leapt: -9, rose: -9, dug: -9, sank: null, grew: -9,
    };
  }

  #pose(view, enemy, time) {
    const { root, body, arm, folded, material, figure, phase } = view;
    const live = LIVE_MONSTERS[enemy.kind];
    const move = moveOf(enemy.kind, enemy.move);
    const scale = live.scale * (enemy.size === 'small' ? SMALL : 1) * (enemy.again ? SECOND.size : 1) * (enemy.rider ? RIDDEN : 1);
    root.position.set(enemy.x, 0, enemy.z);
    root.rotation.y = enemy.facing;
    if (folded) {
      folded.visible = enemy.folded;
      body.visible = !enemy.folded;
      if (enemy.folded) view.unfolded = time;
    }

    const off = enemy.crumbs ?? enemy.off ?? 0;
    view.bits.forEach((bit, i) => { bit.visible = i >= off && !enemy.again; });

    let lift = figure.hovers ? 0.12 + 0.07 * Math.sin(time * 2.3 + phase) : 0;
    let lean = 0;
    let tilt = 0;
    let turn = 0;
    let swing = ARM_REST;
    let squash = 0;
    if (enemy.state === 'windup') {
      const p = ease(enemy.telegraph);
      lean = -0.22 * p;
      swing = ARM_REST - 2.3 * p;
      squash = 0.1 * p;
      tilt = 0.03 * p * Math.sin(time * 34);
      if (figure.rocks) lean = -0.5 * p;
      if (move.leaps) lift += 2.4 * ease((enemy.telegraph - 0.55) / 0.45);
      if (figure.spins) turn = p * p * time * 14;
      if (move.leaps && enemy.telegraph > 0.95) view.leapt = time;
      if (move.digs) {
        lift -= DEEP * scale * ease(enemy.telegraph / 0.35);
        view.dug = time;
      }
    } else if (enemy.state === 'swing') {
      const p = ease(enemy.swingProgress * 2);
      lean = 0.34 * p;
      swing = -2.5 + 2.7 * p;
      squash = -0.08;
      // Whatever sweeps holds out what it sweeps with.
      if (enemy.sweep) [lean, swing] = [0.12, -1.5];
      if (figure.rocks) lean = 0.28 * Math.sin(time * 16);
    } else if (enemy.state === 'recover') {
      const p = ease(enemy.stateTime / move.recovery);
      lean = 0.26 * (1 - p);
      swing = 0.2 + (ARM_REST - 0.2) * p;
    } else if (enemy.state === 'down') {
      // Flat on its back. It shakes before it gets up.
      const p = ease(enemy.stateTime / 0.35);
      const stirs = enemy.downFor < 0.9 ? 1 - enemy.downFor / 0.9 : 0;
      lean = -1.45 * p;
      lift = 0.12 * p;
      tilt = 0.09 * stirs * Math.sin(time * 38);
      swing = -2.6;
      view.rose = time;
    } else if (enemy.state === 'stagger') {
      tilt = 0.07 * Math.sin(time * 24 + phase);
      lean = -0.12;
    } else {
      const walking = enemy.moveSpeed > 0.2;
      lift += walking && !figure.hovers ? Math.abs(Math.sin(enemy.walkPhase * 0.9)) * 0.06 : 0;
      tilt = walking ? 0.05 * Math.sin(enemy.walkPhase * 0.9) : 0;
      swing += 0.07 * Math.sin(time * 2 + phase) + (walking ? 0.3 * Math.sin(enemy.walkPhase * 0.9) : 0);
      if (figure.rocks && walking) lean = 0.16 * Math.sin(enemy.walkPhase * 0.9);
      squash = 0.012 * Math.sin(time * 2.4 + phase);
    }
    if (move?.leaps && enemy.state !== 'windup') lift += 2.4 * Math.max(0, 1 - (time - view.leapt) / LANDING_SECONDS);
    if (enemy.state !== 'windup') lift -= DEEP * scale * Math.max(0, 1 - (time - view.dug) / LANDING_SECONDS);
    lift -= DEEP * scale * (1 - ease((time - view.grew) / COMES_UP));
    if (enemy.state !== 'down') lean -= 1.45 * (1 - ease((time - view.rose) / RISE_SECONDS));
    if (view.unfolded !== null) squash += 0.75 * (1 - ease((time - view.unfolded) / UNFOLD_SECONDS));
    if (enemy.setFor === 0) squash += 0.06 * Math.sin(time * 5.5 + phase); // Whatever has not set wobbles.
    if (enemy.charge && figure.spins) turn = time * 24;
    squash += 0.2 * enemy.hitFlash; // It takes a hit with the whole of itself.
    if (view.recoil) {
      const away = recoilOf(view.recoil, enemy.facing, time - view.recoil.at);
      lean += away.lean;
      tilt += away.tilt;
    }
    body.position.y = lift;
    body.rotation.set(lean, turn, tilt);
    body.scale.set(scale * (1 + squash * 0.6), scale * (1 - squash), scale * (1 + squash * 0.6));
    if (arm) arm.rotation.x = swing;
    material.emissive.copy(view.flash.color);
    material.emissiveIntensity = Math.min(1, enemy.hitFlash) * view.flash.strength * comfort.flash;
    if (enemy.setFor > 0 && !(enemy.hitFlash > 0.01)) {
      material.emissive.set(0x7ad0ff);
      material.emissiveIntensity = 0.32;
    }
    if (enemy.enraged) {
      if (!(enemy.hitFlash > 0.01)) material.emissive.set(0xff3a1a);
      material.emissiveIntensity = Math.max(material.emissiveIntensity, 0.12 + 0.06 * Math.sin(time * 7));
    }
  }

  /** A boss gives way first: it shakes where it stands, glowing, sinks, and then goes over. False once it is gone. */
  #give({ root, body, arm, folded, material, recoil }, since) {
    if (since >= BOSS_FALLS) return false;
    if (folded) folded.visible = false;
    body.visible = true;
    const shaking = 1 - ease(since / BURST_AT);
    const down = ease((since - 0.55) / (BURST_AT - 0.55));
    const over = recoil ? recoilOf({ ...recoil, power: 1.4 }, root.rotation.y, 0) : { lean: -1.4, tilt: 0.1 };
    body.rotation.set(over.lean * down * down, 0, over.tilt * down * down + 0.05 * shaking * Math.sin(since * 38));
    body.position.y = 0.35 * Math.sin(down * Math.PI);
    root.scale.setScalar(1 - ease((since - BURST_AT) / (BOSS_FALLS - BURST_AT)));
    if (arm) arm.rotation.x = -2.6 * ease(since * 3);
    material.emissive.set(0xffe2a0);
    material.emissiveIntensity = 0.5 * ease(since / BURST_AT);
    return true;
  }

  /** He has had a wonderful time. He bows, and bows again, waves, and goes up in the light he came down in. */
  #seeOff({ root, body, arm, material }, since) {
    if (since >= BOSS_FALLS) return false;
    const up = ease((since - BURST_AT) / (BOSS_FALLS - BURST_AT));
    body.rotation.set(since < BURST_AT * 0.75 ? 0.62 * Math.abs(Math.sin((since / (BURST_AT * 0.75)) * Math.PI * 2)) : 0, 0, 0);
    body.position.y = 7 * up * up;
    if (arm) arm.rotation.x = since < BURST_AT * 0.75 ? ARM_REST : -2.7 + 0.35 * Math.sin(since * 26);
    root.scale.set(1 - 0.5 * up, 1, 1 - 0.5 * up);
    material.emissive.set(0xfff1c0);
    material.emissiveIntensity = 0.45 * up;
    return true;
  }

  /** Over it goes, the way the last blow went, and away. False once it is gone. */
  #fall({ root, body, arm, folded, material, recoil, flash }, since) {
    const p = since / FALL_SECONDS;
    if (p >= 1) return false;
    if (folded) folded.visible = false;
    body.visible = true;
    const over = recoil ? recoilOf({ ...recoil, power: 1.45 }, root.rotation.y, 0) : { lean: -1.45, tilt: 0.12 };
    body.rotation.set(over.lean * ease(p * 1.8), 0, over.tilt * ease(p * 1.8));
    body.position.y = 0.5 * Math.sin(Math.min(1, p * 1.8) * Math.PI);
    root.scale.setScalar(1 - ease((p - 0.55) / 0.45));
    if (arm) arm.rotation.x = -2.6;
    material.emissive.copy(flash.color);
    material.emissiveIntensity = 0.7 * (1 - ease(p * 3)) * comfort.flash;
    return true;
  }

  sync(enemies, time) {
    this.time = time;
    this.drawn = 0;
    const live = [...enemies.values()].filter(({ kind }) => LIVE_MONSTERS[kind]);
    const ids = new Set(live.map(({ id }) => id));
    for (const [id, view] of this.views) {
      if (ids.has(id)) continue;
      this.group.remove(view.root);
      view.material.dispose();
      this.views.delete(id);
    }
    for (const enemy of live) {
      const hidden = this.isHidden(enemy);
      const isOut = enemy.alive && Boolean(enemy.ebbed); // with the tide: she is nowhere to be seen
      const shown = enemy.alive && !hidden && !isOut;
      if (shown && !this.views.has(enemy.id)) this.views.set(enemy.id, this.#create(enemy));
      const view = this.views.get(enemy.id);
      if (!view) continue;
      if (isOut && LIVE_MONSTERS[enemy.kind].perennial) {
        // It goes down where it stood, and comes up out of another bed the same way.
        view.sank ??= time;
        view.grew = time;
        const down = ease((time - view.sank) / SINKS);
        view.root.visible = !hidden && down < 1;
        view.body.position.y = -DEEP * LIVE_MONSTERS[enemy.kind].scale * down;
        view.body.rotation.set(0.25 * down, 0, 0.12 * Math.sin(time * 30) * (1 - down));
        continue;
      }
      if (isOut && enemy.cloth) {
        // It falls in where it stands, and what is left of it swells up again.
        view.sank ??= time;
        const { body, root, bits } = view;
        const scale = LIVE_MONSTERS[enemy.kind].scale;
        const down = ease((time - view.sank) / SINKS);
        const up = ease(1 - enemy.under / LIVE_MONSTERS[enemy.kind].helpings.after);
        root.visible = !hidden;
        for (const bit of bits) bit.visible = false;
        body.position.y = 0;
        body.rotation.set(0, 0, 0.05 * up * Math.sin(time * 40));
        body.scale.set(scale * (1 + 0.1 * down), scale * (1 - 0.62 * down + 0.2 * up), scale * (1 + 0.1 * down));
        continue;
      }
      view.sank = null;
      if (isOut) {
        view.root.visible = false;
        view.rose = time; // She gets up out of the water.
        continue;
      }
      if (enemy.alive) view.died = null;
      else view.died ??= time;
      // The blow that killed it is still throwing it.
      if (!enemy.alive) view.root.position.set(enemy.x, 0, enemy.z);
      view.root.visible = shown || (!hidden && (LIVE_MONSTERS[enemy.kind].hosts ? this.#seeOff(view, time - view.died) : view.boss ? this.#give(view, time - view.died) : this.#fall(view, time - view.died)));
      if (!shown) continue;
      this.#pose(view, enemy, time);
      this.drawn += 1;
    }
  }
}
