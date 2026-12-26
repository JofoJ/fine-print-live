// What is seen of the rules of No Strings' crew and of Floor 15's two bosses: noStrings.js, doubleAct.js and otherHost.js.
//
// A pale ring on the floor means "hit this": it is round a parcel, and closes on it as its time runs out, round the
// microphone and round the Wheel. A gold star under somebody means that they are open to blows, and a shell of
// bars round them that they are not. A dashed line is the way the microphone goes. Whoever has a balloon has it over
// them, the count is a ring that closes on whoever counts, and each note that was let through is a note over the singer.
//
// Behind the Other Host stands his Wheel, with the dial over it: hearts are his, stars are yours. Once he has given the
// lights away the stage is dark but for a few rounds of light, and one of them is always on him.
//
// It all follows from the monsters' own state every frame. Reads that, and changes nothing.

import * as THREE from 'three';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { hasMic } from '../game/doubleAct.js';
import { LIGHT_RADIUS, WHEEL_RADIUS, canKnock } from '../game/otherHost.js';
import { WHEEL_UP, hisLamp, microphone, oneBalloon, prize, quaver, theWheel, wheelStand, yourLamp } from './bookedFigures.js';
import { requireIsHidden } from './hidden.js';
import { box, glowMaterial, merged, paint, solidMaterial } from './paint.js';
import { FLOOR_MARK_ORDER } from './tideView.js';

const { PI, sin, cos } = Math;
const PALE = 0xfff4d8;
const GOLD = 0xffcc3a;
const PINK = 0xff7ac0;
const TURQUOISE = 0x4fe0d8;
const DIM = 0.28; // How large a lamp of the dial is that is out.
const DARK = 0.62;
const DARK_RADIUS = 13;
const FACING = PI / 4; // To the camera, which looks from there.
const DASHES = 7;
const LOB = 2.4;
const CARRIED = 2.35; // How high whoever has the microphone holds it, a metre of them for each of their size.

function flatStar(radius, color, y) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const [turn, out] = [(i / 10) * PI * 2, i % 2 ? radius * 0.5 : radius];
    shape[i ? 'lineTo' : 'moveTo'](sin(turn) * out, cos(turn) * out);
  }
  return paint(new THREE.ShapeGeometry(shape), color, [0, y, 0], [-PI / 2, 0, 0]);
}
const hoop = (color, radius, tube) => paint(new THREE.TorusGeometry(radius, tube, 5, 36), color, [0, 0, 0], [PI / 2, 0, 0]);
/** Bars all round, with a hoop at the top and one at the bottom, for somebody one metre across. */
const shell = () => merged([hoop(TURQUOISE, 1, 0.045).translate(0, 0.06, 0), hoop(TURQUOISE, 1, 0.035).translate(0, 1.5, 0), ...Array.from({ length: 10 }, (_, i) => box(PALE, [0.045, 1.45, 0.045], [sin(i * PI * 0.2), 0.78, cos(i * PI * 0.2)]))]);

/** So many of one thing, each put where it is wanted this frame. */
class Many {
  constructor(parent, geometry, material, most) {
    this.mesh = Object.assign(new THREE.InstancedMesh(geometry, material, most), { count: 0, frustumCulled: false });
    this.most = most;
    this.spot = new THREE.Object3D();
    parent.add(this.mesh);
  }

  start() { this.mesh.count = 0; }

  put(x, y, z, { size = 1, turn = 0, lean = 0, tall = size } = {}) {
    if (this.mesh.count >= this.most) return;
    this.spot.position.set(x, y, z);
    this.spot.rotation.set(lean, turn, 0);
    this.spot.scale.set(size, tall, size);
    this.spot.updateMatrix();
    this.mesh.setMatrixAt(this.mesh.count, this.spot.matrix);
    this.mesh.count += 1;
  }

  finish() {
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.dispose(); }
}

export class ShowView {
  constructor({ scene, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'ShowView');
    this.group = new THREE.Group();
    this.group.name = 'Show';
    scene.add(this.group);
    this.solid = solidMaterial();
    this.glow = glowMaterial();
    const many = (geometry, most, material = this.glow) => new Many(this.group, geometry, material, most);
    this.rings = many(hoop(PALE, 1, 0.05), 24);
    this.stars = many(merged([flatStar(1.15, 0xffffff, 0.03), flatStar(0.98, GOLD, 0.036)]), 6);
    this.shells = many(shell(), 4);
    this.mics = many(microphone(), 2, this.solid);
    this.dashes = many(box(PALE, [0.12, 0.02, 0.42], [0, 0.05, 0]), DASHES * 2);
    this.balloons = many(oneBalloon(), 12, this.solid);
    this.notes = many(quaver(), 12);
    this.beats = many(hoop(TURQUOISE, 1, 0.06), 6);
    this.hugs = many(hoop(PINK, 1, 0.07), 6);
    this.many = [this.rings, this.stars, this.shells, this.mics, this.dashes, this.balloons, this.notes, this.beats, this.hugs];
    for (const { mesh } of [this.rings, this.stars, this.dashes, this.beats]) mesh.renderOrder = FLOOR_MARK_ORDER;
    this.mics.mesh.castShadow = true;
    this.balloons.mesh.castShadow = true;
    this.stage = null; // what stands on the stage, made once there is a host
  }

  /** The Wheel, the dial and the dark: only for a floor that has him. */
  #build() {
    const root = new THREE.Group();
    const stand = new THREE.Group();
    stand.rotation.y = FACING;
    const own = [];
    const mesh = (geometry, material, parent) => {
      own.push(geometry);
      const made = new THREE.Mesh(geometry, material);
      parent.add(made);
      return made;
    };
    mesh(wheelStand(), this.solid, stand).castShadow = true;
    const wheel = mesh(theWheel(), this.solid, stand);
    wheel.position.set(0, WHEEL_UP, 0);
    const [his, yours] = [hisLamp(), yourLamp()];
    own.push(his, yours);
    // From the middle out, his to the left and yours to the right.
    const lamps = [-3, -2, -1, 1, 2, 3].map((at) => {
      const lamp = new THREE.Mesh(at < 0 ? his : yours, this.glow);
      lamp.position.set(at * 0.45, 3.37, 0.06);
      stand.add(lamp);
      return { at, lamp };
    });
    const needle = mesh(merged([box(PALE, [0.06, 0.66, 0.05], [0, 0, 0]), box(PALE, [0.2, 0.06, 0.05], [0, 0.34, 0])]), this.glow, stand);
    needle.position.set(0, 3.37, 0.08);
    const prizes = [0, 1, 2, 3].map((at) => {
      const shown = mesh(prize(at), this.solid, stand);
      shown.visible = false;
      return shown;
    });
    root.add(stand);
    this.darkMaterial = new THREE.MeshBasicMaterial({ color: 0x0a0820, transparent: true, opacity: 0, depthWrite: false });
    const dark = mesh(new THREE.CircleGeometry(DARK_RADIUS, 48).rotateX(-PI / 2), this.darkMaterial, root);
    dark.renderOrder = FLOOR_MARK_ORDER - 2;
    this.poolMaterial = new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
    this.beamMaterial = new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const [pool, beam] = [new THREE.CircleGeometry(LIGHT_RADIUS, 40).rotateX(-PI / 2), new THREE.CylinderGeometry(0.4, LIGHT_RADIUS, 9, 28, 1, true).translate(0, 4.5, 0)];
    own.push(pool, beam);
    const lights = [0, 1, 2].map(() => {
      const light = new THREE.Group();
      const disc = new THREE.Mesh(pool, this.poolMaterial);
      disc.renderOrder = FLOOR_MARK_ORDER - 1;
      light.add(disc, new THREE.Mesh(beam, this.beamMaterial));
      root.add(light);
      return light;
    });
    this.group.add(root);
    return { root, stand, wheel, lamps, needle, prizes, dark, lights, own, leans: 0, gone: 0 };
  }

  #syncStage(host, time, dt) {
    const isShown = Boolean(host) && host.show.wheel.set && !this.isHidden(host);
    if (!isShown) {
      if (this.stage) this.stage.root.visible = false;
      return;
    }
    this.stage ??= this.#build();
    const { root, stand, wheel, lamps, needle, prizes, dark, lights } = this.stage;
    const { show } = host;
    root.visible = true;
    stand.position.set(show.wheel.x, 0, show.wheel.z);
    wheel.rotation.z = show.wheel.angle;
    this.stage.leans += (show.applause - this.stage.leans) * Math.min(1, dt * 7);
    needle.position.x = this.stage.leans * 0.45;
    for (const { at, lamp } of lamps) {
      const isOn = at < 0 ? show.applause <= at : show.applause >= at;
      const full = Math.abs(show.applause) === 3 && Math.sign(at) === Math.sign(show.applause);
      lamp.scale.setScalar(isOn ? 1 + (full ? 0.14 * Math.abs(sin(time * 9)) : 0) : DIM);
    }
    prizes.forEach((shown, at) => {
      shown.visible = show.wheel.phase === 'shown' && show.wheel.at === at;
      if (!shown.visible) return;
      const age = 1.6 - show.wheel.left;
      shown.position.set(0, WHEEL_UP + 0.62 * Math.min(1, age * 4) * 0.5, 0.45 + Math.min(1, age * 4) * 0.4);
      shown.scale.setScalar(1 + 1.5 * Math.min(1, age * 4) + 0.1 * sin(age * 12));
    });
    if (canKnock(show)) this.rings.put(show.wheel.x, 0.07, show.wheel.z, { size: WHEEL_RADIUS + 0.25 + 0.08 * sin(time * 12) });

    this.stage.gone += ((show.dark ? 1 : 0) - this.stage.gone) * Math.min(1, dt * 1.6);
    dark.visible = this.stage.gone > 0.01;
    dark.position.set(host.homeX, 0.018, host.homeZ);
    this.darkMaterial.opacity = DARK * this.stage.gone;
    lights.forEach((light, i) => {
      const at = show.lights[i];
      light.visible = Boolean(at) && show.dark;
      if (at) light.position.set(at.x, 0.024, at.z);
    });
    // A bow is there for the taking, and the crowd's own favour is a shell round him.
    const live = LIVE_MONSTERS[host.kind];
    if (host.state === 'recover' && host.move === live.bows.move) this.stars.put(host.x, 0, host.z, { size: 1.35, turn: time });
    if (show.his > 0) this.shells.put(host.x, 0, host.z, { size: host.radius + 0.45, turn: time * 0.7, tall: 0.5 });
  }

  #syncAct(enemies, first, time) {
    const second = enemies.get(first.other);
    if (!second?.alive) return;
    const { mic } = first;
    for (const each of [first, second]) {
      if (hasMic(enemies, each)) {
        this.shells.put(each.x, 0, each.z, { size: each.radius + 0.4, turn: time * 0.9, tall: 1.35 });
        const side = each.facing + 0.9;
        this.mics.put(each.x + sin(side) * 0.75, CARRIED - 0.5 + 0.06 * sin(time * 4), each.z + cos(side) * 0.75, { size: 1.25, turn: each.facing, lean: -0.5 });
      } else this.stars.put(each.x, 0, each.z, { size: 1.05, turn: time * 0.8 });
    }
    if (mic.at === 'air') {
      const to = mic.to === 'first' ? first : second;
      const along = 1 - mic.left / mic.of;
      this.mics.put(mic.x, 0.7 + LOB * 4 * along * (1 - along) * 0.5, mic.z, { size: 1.7, turn: time * 5, lean: time * 9 });
      this.rings.put(mic.x, 0.07, mic.z, { size: 0.85 + 0.06 * sin(time * 16) });
      const turn = Math.atan2(to.x - mic.fromX, to.z - mic.fromZ);
      for (let i = 0; i < DASHES; i += 1) {
        const at = (i + 0.5) / DASHES;
        if (at > along) this.dashes.put(mic.fromX + (to.x - mic.fromX) * at, 0, mic.fromZ + (to.z - mic.fromZ) * at, { turn });
      }
    } else if (mic.at === 'floor') this.mics.put(mic.x, 0.16, mic.z, { size: 1.5, turn: 0.6, lean: PI / 2 });
  }

  #syncCrew(enemy, time) {
    const { scale, radius, keepsTime } = LIVE_MONSTERS[enemy.kind];
    for (const { x, z, left } of enemy.parcels ?? []) this.rings.put(x, 0.08, z, { size: 0.62 + 0.62 * Math.max(0, Math.min(1, left / 2.4)) });
    if (enemy.balloon > 0) {
      const going = Math.min(1, enemy.balloon); // The last second of it, it lets itself down.
      this.balloons.put(enemy.x - sin(enemy.facing) * 0.25, 1.35 * scale + 0.05 * sin(time * 2.2 + enemy.x), enemy.z - cos(enemy.facing) * 0.25, { size: 0.55 + 0.6 * going, turn: time * 0.6 });
    }
    if (enemy.beat !== undefined) {
      const { every, open } = keepsTime;
      const isOpen = enemy.beat > every - open;
      this.beats.put(enemy.x, 0.07, enemy.z, { size: isOpen ? radius + 1.2 : radius + 0.2 + 1.7 * (enemy.beat / every), tall: isOpen ? 2.4 : 1 });
    }
    for (let i = 0; i < (enemy.loud ?? 0); i += 1) {
      const turn = (i - (enemy.loud - 1) / 2) * 0.5;
      this.notes.put(enemy.x + sin(turn) * 0.95 * cos(FACING), 2.75 + 0.35 * cos(turn) + 0.08 * sin(time * 5 + i), enemy.z - sin(turn) * 0.95 * sin(FACING), { size: 1.05 + 0.14 * i, turn: FACING });
    }
    if (enemy.holding) this.hugs.put(enemy.x + sin(enemy.facing) * 0.5, 0.85, enemy.z + cos(enemy.facing) * 0.5, { size: 0.9 + 0.08 * sin(time * 10) });
  }

  /** `time` is any clock in seconds. */
  sync({ enemies }, time = 0) {
    const dt = Math.max(0, Math.min(0.1, time - (this.last ?? time)));
    this.last = time;
    for (const each of this.many) each.start();
    let host = null;
    for (const enemy of enemies.values()) {
      if (!enemy.alive || !LIVE_MONSTERS[enemy.kind] || this.isHidden(enemy)) continue;
      if (enemy.show) host = enemy;
      this.#syncCrew(enemy, time);
      if (enemy.mic && !enemy.held) this.#syncAct(enemies, enemy, time);
    }
    this.#syncStage(host, time, dt);
    for (const each of this.many) each.finish();
  }

  getInfo() {
    return { ...Object.fromEntries(['rings', 'stars', 'shells', 'mics', 'dashes', 'balloons', 'notes', 'beats', 'hugs'].map((name) => [name, this[name].mesh.count])), stage: Boolean(this.stage?.root.visible), dark: Boolean(this.stage?.root.visible && this.stage.dark.visible) };
  }

  dispose() {
    this.group.removeFromParent();
    for (const each of this.many) each.dispose();
    for (const geometry of this.stage?.own ?? []) geometry.dispose();
    for (const material of [this.solid, this.glow, this.darkMaterial, this.poolMaterial, this.beamMaterial]) material?.dispose();
  }
}
