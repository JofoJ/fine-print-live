// What moves of the three big machines of Holding Over. Each stands on a piece of furniture that does not:
// the boiler, the platform and the base, in holdingFurniture.js. A machine that is held runs for the village
// and is never quite still. One that is lost is the Receiver's: it stands to attention, does one thing, and has
// a ribbon round it. One that nobody has started hangs its head. The three are told apart with no colour at all.
//
// `run` and `theirs` go from 0 to 1, for a machine that is held and one that is lost.

import * as THREE from 'three';
import { CLOTHS, RIBBON, RIBBON_EDGE, bow, paperOn } from './holdingFurniture.js';
import { ball, box, merged, paint, rod } from './paint.js';

const BLACK = 0x2b2c36;
const BLACK_WORN = 0x454754;
const SILVER = 0xa9b0ba;
const BRASS = 0xd8a23c;
const CREAM = 0xf0e6cc;
const WOOD = 0x9a7048;
const { PI, sin, cos } = Math;
const LYING = [PI / 2, 0, 0];
const tube = (color, top, bottom, height, at, turn, sides = 16) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const ring = (color, radius, thick, at, turn = [0, 0, 0]) => paint(new THREE.TorusGeometry(radius, thick, 6, 20), color, at, turn);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => part(i)).flat();
/** A band of ribbon round something square, `w` by `d`, at a height. */
const band = ([w, h, d], [x, y, z]) => [box(RIBBON, [w, h, d], [x, y, z]), ...[-1, 1].map((s) => box(RIBBON_EDGE, [w + 0.012, h * 0.1, d + 0.012], [x, y + s * h * 0.42, z]))];

/** Puffs and drops, that the graphics card moves: what a machine blows out, and what falls out of it. */
const AIR_VERTEX = /* glsl */ `
in vec4 aOwn; // what it is, where in its life, and two numbers of its own
uniform float uTime;
uniform float uRun;
uniform float uTheirs;
uniform float uPointScale;
out vec4 vColor;
void main() {
  vec3 at = position;
  float life = fract(aOwn.y + uTime * 0.22);
  float size = 0.5;
  vec4 color = vec4(0.0);
  if (aOwn.x < 0.5) { // steam, up the chimney
    at += vec3(sin(life * 5.0 + aOwn.z * 9.0) * 0.16 + life * 0.6, life * 1.9, life * 0.3);
    size = 0.35 + life * 0.9;
    color = vec4(0.96, 0.95, 0.9, 0.42 * uRun * smoothstep(0.0, 0.12, life) * (1.0 - life));
  } else if (aOwn.x < 1.5) { // the cloud over the beans
    at += vec3(sin(uTime * 0.5 + aOwn.z * 20.0) * 0.14, sin(uTime * 0.7 + aOwn.w * 20.0) * 0.07, 0.0);
    size = 1.0 + aOwn.w * 0.7;
    color = vec4(mix(vec3(0.7, 0.76, 0.86), vec3(1.0, 0.99, 0.95), aOwn.z), 0.5 * uRun);
  } else if (aOwn.x < 2.5) { // the rain out of it
    float fall = fract(aOwn.y - uTime * 1.5 - aOwn.z);
    at.y = 0.06 + fall * 2.3;
    size = 0.13;
    color = vec4(0.62, 0.82, 1.0, 0.85 * uRun);
  } else { // the Receiver's fog, which lies down
    float turn = aOwn.y * 6.2832 + uTime * 0.09;
    float out_ = 1.3 + aOwn.z * 1.9 + 0.2 * sin(uTime * 0.3 + aOwn.w * 9.0);
    at += vec3(sin(turn) * out_ * 1.15, 0.2 + aOwn.w * 0.35, cos(turn) * out_);
    size = 1.7 + aOwn.w;
    color = vec4(0.56, 0.58, 0.64, 0.26 * uTheirs);
  }
  vColor = color;
  gl_Position = color.a < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * modelMatrix * vec4(at, 1.0);
  gl_PointSize = clamp(size * uPointScale, 1.0, 160.0);
}
`;
const AIR_FRAGMENT = /* glsl */ `
precision highp float;
in vec4 vColor;
out vec4 fragColor;
void main() { fragColor = vec4(vColor.rgb, vColor.a * (1.0 - smoothstep(0.12, 0.5, distance(gl_PointCoord, vec2(0.5))))); }
`;

const COLD = new THREE.Color(0xc4d8ff);
const WARM = new THREE.Color(0xffd890);

/** What the lamp of the Follow Spot is looking for, cut out of the light. */
function sheepPool() {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 1, 0, PI * 2);
  // Four legs and wool, with its head up and to the right.
  const outline = [
    [-0.46, -0.44], [-0.36, -0.44], [-0.35, -0.2], [-0.22, -0.22], [-0.21, -0.44], [-0.11, -0.44], [-0.1, -0.22], [0.1, -0.22], [0.11, -0.44], [0.21, -0.44], [0.22, -0.2], [0.3, -0.18], [0.31, -0.44], [0.41, -0.44], [0.42, -0.06],
    [0.5, 0.06], [0.66, 0.02], [0.74, 0.12], [0.7, 0.24], [0.56, 0.32], [0.62, 0.42], [0.46, 0.36], [0.36, 0.3], [0.26, 0.4], [0.12, 0.32], [0, 0.42], [-0.14, 0.33], [-0.28, 0.4], [-0.38, 0.28], [-0.54, 0.28], [-0.52, 0.12], [-0.64, 0.02], [-0.52, -0.08],
  ];
  const hole = new THREE.Path();
  outline.forEach(([x, y], i) => hole[i ? 'lineTo' : 'moveTo'](x, y));
  hole.closePath();
  shape.holes.push(hole);
  return new THREE.ShapeGeometry(shape, 24).rotateX(-PI / 2);
}
/** A form to be filled in, in light. */
const formPool = () => new THREE.ShapeGeometry([
  Object.assign(new THREE.Shape([[-0.8, -1], [0.8, -1], [0.8, 1], [-0.8, 1]].map(([x, y]) => new THREE.Vector2(x, y))), {
    holes: [0.62, 0.28, -0.06, -0.4].map((y, i) => new THREE.Path([[-0.56, y], [-0.56, y + 0.1], [i === 3 ? 0 : 0.56, y + 0.1], [i === 3 ? 0 : 0.56, y]].map(([x, z]) => new THREE.Vector2(x, z)))),
  }),
]).rotateX(-PI / 2);

/** Each makes its parts in `root`, which stands where the machine does, and gives `move(look, time)`. */
const MACHINES = {
  weather(root, { mesh, own }) {
    const head = new THREE.Group();
    head.position.set(0.75, 1.95, 0.34);
    root.add(head);
    mesh([ring(BLACK, 0.52, 0.05, [0, 0, 0]), ring(SILVER, 0.36, 0.014, [0, 0, 0.09]), ring(SILVER, 0.2, 0.014, [0, 0, 0.1]), ...upTo(6, (i) => [box(SILVER, [0.016, 0.52, 0.016], [-sin(i * PI / 3) * 0.26, cos(i * PI / 3) * 0.26, 0.09], [0, 0, i * PI / 3])]), tube(BLACK, 0.14, 0.18, 0.3, [0, 0, -0.18], LYING), rod(WOOD, 0.05, 0.4, [0, -0.35, -0.12])], head);
    const fan = new THREE.Group();
    head.add(fan);
    mesh([...upTo(5, (i) => [box(CREAM, [0.17, 0.4, 0.02], [-sin(i * 1.2566) * 0.25, cos(i * 1.2566) * 0.25, 0], [0, 0.5, i * 1.2566])]), ball(BRASS, 0.09, [0, 0, 0.03])], fan);
    const needle = new THREE.Group();
    needle.position.set(0.16, 1.0, 0.46);
    root.add(needle);
    mesh([box(0xb8323a, [0.014, 0.09, 0.01], [0, 0.035, 0])], needle);
    const own4 = [];
    const places = [];
    const put = (count, kind, at) => { for (let i = 0; i < count; i += 1) { const [a, b, c] = [1, 2, 3].map((k) => (i * 0.618034 * k + k * 0.29) % 1); own4.push(kind, a, b, c); places.push(...at(a, b, c)); } };
    put(7, 0, () => [-0.85, 2.7, -0.05]);
    put(13, 1, (a, b, c) => [(a - 0.5) * 2.1, 2.6 + c * 0.35, 2.3 + (b - 0.5) * 1.1]);
    put(44, 2, (a, b, c) => [(a * 7 % 1 - 0.5) * 2.2, 0, 2.3 + (c - 0.5) * 1.3]);
    put(20, 3, () => [0, 0, 0]);
    const geometry = own(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
    geometry.setAttribute('aOwn', new THREE.Float32BufferAttribute(own4, 4));
    const uniforms = { uTime: { value: 0 }, uRun: { value: 0 }, uTheirs: { value: 0 }, uPointScale: { value: 50 } };
    const air = new THREE.Points(geometry, own(new THREE.ShaderMaterial({
      name: 'SecondHandWeather', glslVersion: THREE.GLSL3, vertexShader: AIR_VERTEX, fragmentShader: AIR_FRAGMENT, uniforms, transparent: true, depthWrite: false, toneMapped: false,
    })));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 1), 5);
    air.renderOrder = 4;
    root.add(air);
    const tied = mesh([...band([0.14, 1.06, 1.08], [-0.42, 1.08, -0.05]), ...band([2.7, 0.16, 1.4], [0, 0.66, 0]), ...bow([-0.42, 1.1, 0.56], 1.3)], root);
    return ({ run, theirs, turned, pointScale }, time) => {
      fan.rotation.z = -turned * 9;
      head.rotation.set(0.75 * (1 - run) * (1 - theirs) + run * (-0.1 + 0.08 * sin(time * 0.9)), run * 0.45 * sin(time * 0.6), 0);
      needle.rotation.z = 1.3 - run * (2.1 + 0.2 * sin(time * 7)) - theirs * 1.3;
      Object.assign(uniforms.uTime, { value: time });
      uniforms.uRun.value = run;
      uniforms.uTheirs.value = theirs;
      uniforms.uPointScale.value = pointScale;
      air.visible = run + theirs > 0.01;
      tied.visible = theirs > 0.5;
    };
  },

  spot(root, { mesh, own, light }) {
    const [LAMP_Y, LONG] = [1.5, 0.62];
    const yoke = new THREE.Group();
    yoke.position.y = LAMP_Y;
    root.add(yoke);
    mesh([box(BLACK, [0.86, 0.08, 0.2], [0, -0.42, 0]), ...[-1, 1].flatMap((s) => [box(BLACK, [0.07, 0.62, 0.18], [s * 0.41, -0.14, 0]), tube(BRASS, 0.09, 0.09, 0.06, [s * 0.47, 0, 0], [0, 0, PI / 2])])], yoke);
    const head = new THREE.Group();
    yoke.add(head);
    mesh([tube(BLACK, 0.33, 0.27, 1.1, [0, 0, 0.06], LYING, 18), ring(SILVER, 0.33, 0.03, [0, 0, 0.6]), ring(BRASS, 0.3, 0.025, [0, 0, 0.1]), tube(BLACK_WORN, 0.24, 0.27, 0.1, [0, 0, -0.52], LYING), ...upTo(3, (i) => [box(SILVER, [0.03, 0.05, 0.5], [(i - 1) * 0.12, 0.31, -0.05])]), ...[-1, 1].map((s) => box(BLACK_WORN, [0.02, 0.44, 0.24], [s * 0.36, 0, 0.72], [0, s * 0.35, 0])), rod(WOOD, 0.025, 0.5, [0.22, -0.16, -0.7], [1.2, 0, 0.2])], head);
    const lens = light(new THREE.CircleGeometry(0.29, 20), head, 1);
    lens.position.z = 0.625;
    // The beam is a cone of length one along +z, drawn out to where it falls.
    const beam = light(new THREE.CylinderGeometry(1, 0.2, 1, 22, 1, true).translate(0, 0.5, 0).rotateX(PI / 2), root, 0.13);
    const [sheep, form] = [light(sheepPool(), root, 0.5), light(formPool(), root, 0.55)];
    for (const each of [beam, sheep, form]) each.renderOrder = 3;
    const color = new THREE.Color();
    const tied = mesh([...band([0.94, 0.17, 0.94], [0, 0.6, 0]), ...bow([0, 0.62, 0.5], 1.3), ...paperOn([0.3, 0.36, 0.56], 0.2, 0.26, 4)], root);
    const from = new THREE.Vector3();
    const [to, aim] = [new THREE.Vector3(), new THREE.Vector3()];
    return ({ run, theirs, turned }, time) => {
      // It looks for them in no order, and stops for a moment wherever there was one last time.
      const wander = turned * 0.45;
      const yaw = run * (0.75 * sin(wander) + 0.16 * sin(wander * 2.7));
      const far = theirs > run ? 2.6 : 4.9 + 1.1 * sin(wander * 1.31 + 1);
      const down = Math.atan2(LAMP_Y, far);
      const on = Math.max(run, theirs);
      yoke.rotation.y = yaw;
      head.rotation.x = 1.15 + (down - 1.15) * on;
      from.set(sin(yaw) * LONG * cos(down), LAMP_Y - LONG * sin(down), cos(yaw) * LONG * cos(down));
      to.set(sin(yaw) * far, 0.03, cos(yaw) * far);
      const wide = theirs > run ? 0.78 : 1.15;
      beam.position.copy(from);
      beam.lookAt(root.localToWorld(aim.copy(to)));
      beam.scale.set(wide, wide, from.distanceTo(to));
      const flicker = on < 0.98 ? on * (sin(time * 37) > -0.4 ? 1 : 0.35) : 1;
      color.copy(WARM).lerp(COLD, theirs);
      for (const [each, level] of [[lens, flicker], [beam, flicker], [sheep, run * flicker], [form, theirs * flicker]]) {
        each.visible = level > 0.01;
        each.material.color.copy(color).multiplyScalar(level);
      }
      sheep.position.copy(to);
      sheep.scale.set(1.25, 1, 1.25);
      sheep.rotation.y = PI / 4; // as the camera looks at it, so that it is a sheep the right way up
      form.position.copy(to);
      form.scale.setScalar(0.85);
      tied.visible = theirs > 0.5;
    };
  },

  crane(root, { mesh }) {
    const [PIVOT, LONG] = [1.98, 5.4];
    const turret = new THREE.Group();
    turret.position.y = PIVOT;
    root.add(turret);
    mesh([box(BLACK, [0.56, 0.36, 0.62], [0, 0, 0]), tube(BRASS, 0.13, 0.13, 0.7, [0, 0.08, 0], [0, 0, PI / 2]), box(BLACK_WORN, [0.4, 0.06, 0.44], [0.58, -0.1, -0.2]), box(BLACK_WORN, [0.4, 0.42, 0.06], [0.58, 0.12, -0.42]), rod(SILVER, 0.02, 0.4, [0.62, 0.08, 0.1], [0.4, 0, 0]), ball(0xb8323a, 0.045, [0.62, 0.27, 0.18])], turret);
    const boom = new THREE.Group();
    boom.position.y = 0.08;
    turret.add(boom);
    const bays = 11;
    mesh([
      // Two rails and a top one, that come together at the far end, and what goes between them.
      ...[[-0.2, -0.14], [0.2, -0.14], [0, 0.2]].map(([x, y]) => { const long = Math.hypot(LONG, x * 0.7, y * 0.7); return rod(SILVER, 0.03, long, [x * 0.65, y * 0.65, LONG / 2], [PI / 2 + Math.atan2(y * 0.7, LONG), 0, Math.atan2(x * 0.7, LONG)]); }),
      ...upTo(bays, (i) => { const [t, by] = [(i + 0.5) / bays, i % 2 ? 1 : -1]; const s = 1 - t * 0.7; return [box(SILVER, [0.4 * s, 0.022, 0.022], [0, -0.14 * s, t * LONG], [0, by * 0.6, 0]), ...[-1, 1].map((side) => box(SILVER, [0.022, 0.38 * s, 0.022], [side * 0.1 * s, 0.03 * s, t * LONG], [by * 0.6, 0, -side * 0.5]))]; }),
      // The far end, with the camera's seat, which has the pegs on it.
      box(BLACK, [0.26, 0.2, 0.28], [0, 0, LONG]), tube(BRASS, 0.1, 0.1, 0.1, [0, -0.02, LONG + 0.16], [0, 0, PI / 2]), tube(0xc4a676, 0.14, 0.11, 0.16, [0, 0.18, LONG - 0.02]),
      // What it is balanced by: the bell nobody rings, and two sacks.
      rod(SILVER, 0.05, 1.5, [0, 0, -0.75], LYING), tube(BRASS, 0.2, 0.42, 0.56, [0, -0.24, -1.42]), ball(BRASS, 0.2, [0, 0.04, -1.42]), ball(0xc4a676, 0.22, [-0.2, 0.18, -0.95], [1, 0.8, 1.2]), ball(0xb89a6a, 0.2, [0.18, 0.16, -1.0], [1, 0.8, 1.2]),
    ], boom);
    const hangs = new THREE.Group();
    turret.add(hangs);
    const wire = mesh([rod(BLACK, 0.016, 1, [0, -0.5, 0])], hangs);
    const washing = mesh([
      ...[-1, 1].map((s) => rod(0xc4a676, 0.014, 1.02, [s * 0.42, 0.28, 0], [0, 0, s * 0.98])), rod(WOOD, 0.035, 2.5, [0, 0, 0], [0, 0, PI / 2]), rod(WOOD, 0.03, 1.4, [0, 0.03, 0], LYING),
      ...upTo(5, (i) => { const x = (i - 2) * 0.48; const color = CLOTHS[i % 6]; return i % 2 ? [box(color, [0.34, 0.5, 0.03], [x, -0.29, 0]), ...[-1, 1].map((s) => box(color, [0.24, 0.13, 0.028], [x + s * 0.22, -0.16, 0], [0, 0, -s * 0.7]))] : [box(color, [0.42, 0.74, 0.02], [x, -0.4, 0]), box(0xffffff, [0.42, 0.05, 0.024], [x, -0.7, 0])]; }),
      ...[-0.5, 0.5].map((z, i) => box(CLOTHS[i + 3], [0.02, 0.6, 0.38], [0, -0.32, z])),
    ], hangs);
    const crate = mesh([box(WOOD, [0.9, 0.66, 0.9], [0, -0.55, 0]), ...[-1, 1].map((s) => rod(BLACK, 0.014, 0.62, [s * 0.24, -0.05, 0], [0, 0, s * 0.9])), ...band([0.14, 0.7, 0.94], [0, -0.55, 0]), ...band([0.94, 0.13, 0.94], [0, -0.55, 0]), ...bow([0, -0.4, 0.5], 1.3), ...bow([0, -0.4, -0.5], 1)], hangs);
    const hook = mesh([ring(BRASS, 0.09, 0.025, [0, -0.09, 0]), ball(BLACK, 0.08, [0, 0.02, 0])], hangs);
    const tied = mesh([...band([0.62, 0.17, 0.62], [0, 1.16, 0]), ...bow([0, 1.18, 0.36], 1.4)], root);
    return ({ run, theirs, turned }, time) => {
      const pitch = -0.31 * (1 - run - theirs) + run * (0.52 + 0.05 * sin(turned * 0.7)) + theirs * 0.3;
      turret.rotation.y = 0.45 + run * 0.6 * sin(turned * 0.32);
      boom.rotation.x = -pitch;
      const drop = 0.18 + run * (1.05 + 0.18 * sin(turned * 0.41)) + theirs * 0.62;
      hangs.position.set(0, 0.08 + sin(pitch) * (LONG + 0.16), cos(pitch) * (LONG + 0.16));
      hangs.rotation.set(run * 0.07 * sin(time * 1.5), 0, run * 0.06 * sin(time * 1.1 + 1));
      wire.scale.y = drop;
      for (const [each, isUp] of [[washing, run >= theirs && run > 0.4], [crate, theirs > run && theirs > 0.4], [hook, Math.max(run, theirs) <= 0.4]]) {
        each.visible = isUp;
        each.position.y = -drop;
      }
      // It is hung across the line, so that the camera has all of it.
      washing.rotation.y = PI / 4 - turret.rotation.y + 0.12 * sin(time * 0.8);
      tied.visible = theirs > 0.5;
    };
  },
};

/** Which piece of furniture each of them stands on. */
export const MACHINE_PROPS = Object.freeze({ weather: 'weatherMachine', spot: 'followSpot', crane: 'bigCrane' });

/** One machine where its furniture stands. `prop` is { x, z, runs }. Whoever asks for it disposes of it, and of `solid`, the material, which it shares. */
export class Machine {
  constructor({ machine, prop, parent, solid }) {
    this.root = new THREE.Group();
    this.root.name = `Machine:${machine}`;
    this.root.position.set(prop.x, 0, prop.z);
    if (prop.runs === 'z') this.root.rotation.y = PI / 2;
    parent.add(this.root);
    this.root.updateMatrixWorld(true);
    this.owned = [];
    const own = (thing) => { this.owned.push(thing); return thing; };
    const mesh = (parts, under) => {
      const made = new THREE.Mesh(own(merged(parts)), solid);
      made.castShadow = true;
      made.receiveShadow = true;
      under.add(made);
      return made;
    };
    const light = (geometry, under, opacity) => {
      const made = new THREE.Mesh(own(geometry), own(new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      })));
      under.add(made);
      return made;
    };
    this.turned = 0; // how long it has run, in seconds at its usual speed
    this.startedAt = -Infinity;
    this.move = MACHINES[machine](this.root, { mesh, own, light });
  }

  /** It has just been started, and overdoes it. */
  start(time) { this.startedAt = time; }

  sync({ run, theirs, pointScale }, time, dt) {
    this.turned += dt * run * (1 + 2.4 * Math.exp(-Math.max(0, time - this.startedAt) * 0.9));
    this.move({ run, theirs, turned: this.turned, pointScale }, time);
  }

  dispose() {
    this.root.removeFromParent();
    for (const each of this.owned) each.dispose();
  }
}
