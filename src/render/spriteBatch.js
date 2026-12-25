// Every spark, flame, puff, ring and bolt of a fight in one draw call. A sprite is a small
// record in a fixed pool; `update` moves them and writes those alive into one instanced
// quad, whose shader draws each shape. Colours are premultiplied, so that what glows and
// what does not (smoke, dust) go in the same batch.

import * as THREE from 'three';
import { CELL, GLYPH_COLUMNS, glyphTexture } from './glyphs.js';

/**
 * What the shader can draw. `floorRing`, `floorGlow`, `scorch` and `floorGlyph` lie flat on the floor. A `glyph` is one
 * of the pictures of glyphs.js, and so is a `floorGlyph`: which, is its `glyph`.
 */
export const SHAPES = Object.freeze({
  dot: 0, streak: 1, star: 2, puff: 3, flame: 4, bubble: 5, cut: 6, bolt: 7, beam: 8, ring: 9, floorRing: 10, floorGlow: 11, scorch: 12, chip: 13, glyph: 14, floorGlyph: 15,
});

const VERTEX = /* glsl */ `
in vec3 iPos;
in vec3 iAxis;
in vec4 iForm; // size, turn, shape, age from 0 to 1
in vec4 iColor;
in vec2 iKind; // how much it glows, a number of its own

out vec2 vUv;
out vec4 vColor;
flat out vec4 vForm;
flat out vec2 vKind;

void main() {
  vUv = position.xy * 2.0;
  vColor = iColor;
  vKind = iKind;
  float size = iForm.x;
  float s = sin(iForm.y);
  float c = cos(iForm.y);
  vec2 turned = vec2(vUv.x * c - vUv.y * s, vUv.x * s + vUv.y * c);
  float ratio = 1.0;
  if ((iForm.z > 9.5 && iForm.z < 12.5) || iForm.z > 14.5) {
    gl_Position = projectionMatrix * viewMatrix * vec4(iPos + vec3(turned.x, 0.0, turned.y) * size, 1.0);
  } else {
    vec4 at = viewMatrix * vec4(iPos, 1.0);
    vec2 along = (viewMatrix * vec4(iAxis, 0.0)).xy;
    float len = length(along);
    if (len > 0.0001) {
      vec2 dir = along / len;
      ratio = max(1.0, len * 0.5 / size);
      at.xy += dir * vUv.y * max(size, len * 0.5) + vec2(dir.y, -dir.x) * vUv.x * size;
    } else {
      at.xy += turned * size;
    }
    at.z += 0.45; // before whoever it comes off; from straight ahead it stays where it was
    gl_Position = projectionMatrix * at;
  }
  vForm = vec4(iForm.w, ratio, iForm.z, 0.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;

uniform sampler2D glyphs;

in vec2 vUv;
in vec4 vColor;
flat in vec4 vForm;
flat in vec2 vKind;
out vec4 fragColor;

float hash(float n) { return fract(sin(n * 91.345 + vKind.y * 47.1) * 4375.85); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + vKind.y * 13.7) * 4375.85); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  float age = vForm.x;
  int shape = int(vForm.z + 0.5);
  if (shape >= 14) {
    // One on the floor is seen from over it, the other way up.
    vec2 at = vec2(vUv.x, shape == 15 ? -vUv.y : vUv.y) * 0.5 + 0.5;
    vec2 cell = vec2(mod(vKind.y, ${GLYPH_COLUMNS}.0), floor(vKind.y / ${GLYPH_COLUMNS}.0 + 0.001));
    ivec2 texel = ivec2((floor(cell + 0.5) + clamp(at, 0.001, 0.999)) * ${CELL}.0);
    float tone = texelFetch(glyphs, texel, 0).r;
    if (tone < 0.01 || vColor.a < 0.02) discard;
    vec3 lit = vColor.rgb * tone + vec3(0.28 * step(0.9, tone));
    fragColor = vec4(lit * vColor.a, vColor.a * (1.0 - vKind.x));
    return;
  }
  float d = length(vUv);
  float cover = 0.0;
  float hot = 0.0; // how near to white
  if (shape == 0) {
    cover = 1.0 - smoothstep(0.55, 1.0, d);
    hot = 1.0 - smoothstep(0.1, 0.6, d);
  } else if (shape == 1) {
    float wide = (vUv.y * 0.5 + 0.5) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
    cover = 1.0 - smoothstep(wide * 0.6, wide, abs(vUv.x));
    hot = smoothstep(0.1, 0.9, vUv.y) * (1.0 - abs(vUv.x));
  } else if (shape == 2) {
    float a = atan(vUv.y, vUv.x);
    float spike = pow(abs(cos(a * 2.5 + vKind.y * 6.3)), 5.0) * (0.65 + 0.35 * sin(a * 3.0 + vKind.y * 40.0));
    float reach = mix(0.26, 1.0, spike) * (1.0 - 0.35 * age);
    cover = 1.0 - smoothstep(reach * 0.75, reach, d);
    hot = 1.0 - smoothstep(0.0, reach * 0.9, d);
  } else if (shape == 3) {
    float lump = noise(vUv * 2.2 + vKind.y * 9.0) * 0.6 + noise(vUv * 5.0) * 0.4;
    cover = step(d, 0.55 + 0.45 * lump) * step(age * 1.05, lump * 0.75 + 0.35 * (1.0 - d));
    hot = 0.18 * vUv.y;
  } else if (shape == 4) {
    vec2 p = vUv;
    p.x += (noise(vec2(p.y * 2.0 - age * 5.0, vKind.y * 9.0)) - 0.5) * 0.9 * (p.y + 1.0) * 0.5;
    float wide = 0.72 * sqrt(max(0.0, 1.0 + p.y)) * (1.0 - p.y) * (1.0 - 0.45 * age);
    cover = 1.0 - smoothstep(wide * 0.8, wide, abs(p.x));
    hot = (1.0 - smoothstep(0.0, wide * 0.8, abs(p.x))) * (1.0 - smoothstep(-0.6, 0.5, p.y)) * (1.0 - age);
  } else if (shape == 5) {
    float rim = smoothstep(0.62, 0.72, d) * (1.0 - smoothstep(0.9, 1.0, d));
    float shine = 1.0 - smoothstep(0.1, 0.22, length(vUv - vec2(-0.3, 0.35)));
    cover = max(max(rim, shine), 0.28 * step(d, 0.9));
    hot = shine;
  } else if (shape == 6) {
    float wide = (1.0 - vUv.y * vUv.y) * (1.0 - 0.7 * age);
    cover = 1.0 - smoothstep(wide * 0.55, wide, abs(vUv.x));
    hot = 1.0 - smoothstep(0.0, wide * 0.7, abs(vUv.x));
  } else if (shape == 7) {
    float t = (vUv.y * 0.5 + 0.5) * max(2.0, vForm.y * 0.8);
    float flick = floor(age * 4.0) * 17.0;
    float a = hash(floor(t) + flick);
    float b = hash(floor(t) + 1.0 + flick);
    float ends = 1.0 - pow(abs(vUv.y), 6.0);
    float off = abs(vUv.x - (mix(a, b, fract(t)) - 0.5) * 1.35 * ends);
    cover = max(1.0 - smoothstep(0.13, 0.2, off), 0.32 * (1.0 - smoothstep(0.15, 0.6, off)));
    hot = 1.0 - smoothstep(0.05, 0.16, off);
  } else if (shape == 8) {
    float wide = 1.0 - 0.6 * age;
    float ripple = 0.85 + 0.15 * sin(vUv.y * vForm.y * 2.2 - age * 22.0);
    cover = max((1.0 - smoothstep(0.24, 0.34, abs(vUv.x) / wide)), 0.42 * ripple * (1.0 - smoothstep(0.3, 1.0, abs(vUv.x) / wide)));
    hot = 1.0 - smoothstep(0.1, 0.3, abs(vUv.x) / wide);
  } else if (shape == 9 || shape == 10) {
    float inner = mix(0.55, 0.95, sqrt(age));
    cover = smoothstep(inner - 0.12, inner + 0.02, d) * (1.0 - smoothstep(0.96, 1.0, d));
    hot = 0.5 * cover;
  } else if (shape == 11) {
    cover = pow(max(0.0, 1.0 - d), 1.5);
  } else if (shape == 13) {
    // A bit of something solid: an odd-sided chip with a lit edge.
    cover = step(abs(vUv.x) * (1.2 + 0.8 * vKind.y) + abs(vUv.y) * 1.1, 1.0);
    hot = 0.0;
    fragColor = vec4(vColor.rgb * (0.75 + 0.5 * step(0.15, vUv.y)) * cover * vColor.a, cover * vColor.a);
    if (fragColor.a < 0.004) discard;
    return;
  } else {
    float lump = noise(vUv * 3.0 + vKind.y * 9.0) * 0.6 + noise(vUv * 7.0) * 0.4;
    cover = 1.0 - smoothstep(0.35 + 0.5 * lump, 0.5 + 0.5 * lump, d);
  }
  float alpha = cover * vColor.a;
  if (alpha < 0.004) discard;
  vec3 color = vColor.rgb * (1.0 + hot * vKind.x) + vec3(hot * 0.7 * vKind.x);
  fragColor = vec4(color * alpha, alpha * (1.0 - vKind.x));
}
`;

const DEFAULTS = Object.freeze({
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, drag: 0, life: 0.3, size: 0.1, grow: 1, shape: 0, r: 1, g: 1, b: 1,
  opacity: 1, glow: 1, turn: 0, spin: 0, stretch: 0, ax: 0, ay: 0, az: 0, bounce: false, hold: 0, seed: 0, age: 0, glyph: 0, sway: 0, owner: null,
});

export class SpriteBatch {
  /** `isHidden` tells whether a point is in a room nobody has seen. `order` is when it is drawn among what is see-through. */
  constructor({ scene, max = 512, order = 9, name = 'Sprites', isHidden = () => false }) {
    this.max = max;
    this.isHidden = isHidden;
    this.live = []; // the sprites in use, oldest first
    this.free = Array.from({ length: max }, () => ({ ...DEFAULTS }));
    this.nextSeed = 0;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.attributes = {};
    for (const [key, size] of [['iPos', 3], ['iAxis', 3], ['iForm', 4], ['iColor', 4], ['iKind', 2]]) {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(key, attribute);
      this.attributes[key] = attribute;
    }
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      name, uniforms: { glyphs: { value: glyphTexture() } }, glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    scene.add(this.mesh);
  }

  /** Put one in play. With all of them in use the oldest gives way. Returns it. */
  add(options) {
    const sprite = this.free.pop() ?? this.live.shift();
    this.nextSeed = (this.nextSeed + 0.6180339887) % 1;
    Object.assign(sprite, DEFAULTS, { seed: this.nextSeed }, options);
    this.live.push(sprite);
    return sprite;
  }

  get count() { return this.live.length; }

  clear() {
    this.free.push(...this.live);
    this.live.length = 0;
    this.mesh.geometry.instanceCount = 0;
  }

  update(dt) {
    let kept = 0;
    for (const sprite of this.live) {
      sprite.age += dt;
      if (sprite.age >= sprite.life) { this.free.push(sprite); continue; }
      this.live[kept] = sprite;
      kept += 1;
      if (sprite.age < 0) continue; // it has yet to come
      const slow = sprite.drag > 0 ? Math.exp(-sprite.drag * dt) : 1;
      sprite.vx *= slow;
      sprite.vz *= slow;
      sprite.vy = sprite.vy * slow - sprite.gravity * dt;
      sprite.x += sprite.vx * dt;
      sprite.y += sprite.vy * dt;
      sprite.z += sprite.vz * dt;
      sprite.turn += sprite.spin * dt;
      if (sprite.sway > 0) { // as paper falls: from side to side
        const over = Math.sin((sprite.age + sprite.seed * 6) * 5);
        sprite.x += over * sprite.sway * dt;
        sprite.z -= over * sprite.sway * dt;
        sprite.turn = over * 0.6;
      }
      if (sprite.bounce && sprite.y < 0.05 && sprite.vy < 0) {
        sprite.y = 0.05;
        sprite.vy *= -0.4;
        sprite.vx *= 0.6;
        sprite.vz *= 0.6;
      }
    }
    this.live.length = kept;
    this.#write();
  }

  #write() {
    const { iPos, iAxis, iForm, iColor, iKind } = this.attributes;
    let n = 0;
    for (const s of this.live) {
      if (s.age < 0 || this.isHidden(s)) continue;
      const along = s.age / s.life;
      const eased = 1 - (1 - along) ** 2;
      iPos.setXYZ(n, s.x, s.y, s.z);
      // One that flies is as long as it is fast.
      if (s.stretch > 0) iAxis.setXYZ(n, s.vx * s.stretch, s.vy * s.stretch, s.vz * s.stretch);
      else iAxis.setXYZ(n, s.ax, s.ay, s.az);
      iForm.setXYZW(n, s.size * (1 + (s.grow - 1) * eased), s.turn, s.shape, along);
      // It holds its light for `hold` of its life, then fades.
      const left = along <= s.hold ? 1 : 1 - (along - s.hold) / (1 - s.hold);
      iColor.setXYZW(n, s.r, s.g, s.b, s.opacity * left);
      iKind.setXY(n, s.glow, s.shape >= SHAPES.glyph ? s.glyph : s.seed);
      n += 1;
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const attribute of Object.values(this.attributes)) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, n * attribute.itemSize);
      attribute.needsUpdate = n > 0;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.uniforms.glyphs.value.dispose();
    this.mesh.material.dispose();
  }
}
