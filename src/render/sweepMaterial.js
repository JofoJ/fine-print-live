// The light of a swing or of a skill that covers a piece of the floor. The band is as wide
// and as long as what is hit; this says how it comes to be lit: a blade's edge passes over
// it, a thrust shoots out along it, or a blast opens from its middle.

import * as THREE from 'three';

export const SWEEPS = Object.freeze({ slash: 0, thrust: 1, blast: 2 });

/** A flat band `half` radians to each side of +z between two distances, with (along it, outward) from 0 to 1 as its uv. */
export function bandGeometry(half, inner, outer) {
  const segments = Math.max(10, Math.ceil(half * 14));
  const [positions, uvs, indices] = [[], [], []];
  for (let i = 0; i <= segments; i += 1) {
    const along = i / segments;
    const angle = (along * 2 - 1) * half;
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    positions.push(s * inner, 0, c * inner, s * outer, 0, c * outer);
    uvs.push(along, 0, along, 1);
    if (i < segments) indices.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

const VERTEX = /* glsl */ `
out vec2 vAt;
void main() {
  vAt = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uProgress; // 0 as it starts, 1 as the last of it is reached, and on while it fades
uniform float uTurn; // 1 from left to right, -1 the other way
uniform float uMode;
uniform float uBreadth; // how far round it goes: 1 is a full circle
in vec2 vAt;
out vec4 fragColor;

void main() {
  float light = 0.0;
  float white = 0.0;
  if (uMode < 0.5) {
    float along = uTurn > 0.0 ? vAt.x : 1.0 - vAt.x;
    float behind = uProgress * 1.12 - along; // how long ago the edge passed here
    if (behind < 0.0) discard;
    float tail = max(0.0, 1.0 - behind / 0.8);
    float lines = 0.72 + 0.28 * sin(vAt.y * 34.0 + 2.0 * sin(vAt.x * 5.0));
    // Thin at its tail and full at its head, like the wake of a blade.
    float full = smoothstep(1.0 - tail * 0.85, 1.05 - tail * 0.55, vAt.y);
    float edge = smoothstep(0.86, 0.97, vAt.y);
    float head = 1.0 - smoothstep(0.0, 0.16, behind);
    light = tail * (full * lines * 0.75 + edge * 0.6) + head * smoothstep(0.1, 0.5, vAt.y) * 0.8;
    white = max(head, edge * tail);
  } else if (uMode < 1.5) {
    float reach = min(1.0, uProgress * 1.35);
    float middle = 1.0 - abs(vAt.x * 2.0 - 1.0);
    float body = step(vAt.y, reach) * smoothstep(reach - 0.75, reach, vAt.y);
    light = body * smoothstep(0.1, 0.75, middle * (1.25 - vAt.y * 0.6)) * max(0.0, 1.0 - max(0.0, uProgress - 0.6) * 1.1);
    white = smoothstep(reach - 0.35, reach, vAt.y) * middle;
  } else {
    float front = 1.0 - (1.0 - min(1.0, uProgress)) * (1.0 - min(1.0, uProgress));
    float behind = front - vAt.y;
    if (behind < -0.02) discard;
    float around = vAt.x * uBreadth;
    float rays = 0.55 + 0.45 * sin(around * 88.0 + 3.0 * sin(around * 31.0));
    float crest = 1.0 - smoothstep(0.0, 0.16, behind);
    float wake = (1.0 - smoothstep(0.0, 0.75, behind)) * rays;
    light = (crest * 0.95 + wake * 0.5) * (1.0 - uProgress * uProgress * 0.9);
    white = crest * 0.55;
  }
  float alpha = light * uOpacity;
  if (alpha < 0.01) discard;
  fragColor = vec4(mix(uColor, vec3(1.0), white * 0.65) * (1.0 + white * 0.5), min(1.0, alpha));
}
`;

export function sweepMaterial() {
  return new THREE.ShaderMaterial({
    name: 'SweepMaterial', glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: {
      uColor: { value: new THREE.Color('#ffe8bd') }, uOpacity: { value: 0 }, uProgress: { value: 0 }, uTurn: { value: 1 },
      uMode: { value: 0 }, uBreadth: { value: 1 },
    },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  });
}

/** Set how one is lit now. What is left out stays as it was. */
export function lightSweep(material, { color, opacity, progress, turn, mode, breadth }) {
  const { uniforms } = material;
  if (color !== undefined) uniforms.uColor.value.set(color);
  if (opacity !== undefined) { uniforms.uOpacity.value = opacity; material.opacity = opacity; }
  if (progress !== undefined) uniforms.uProgress.value = progress;
  if (turn !== undefined) uniforms.uTurn.value = turn;
  if (mode !== undefined) uniforms.uMode.value = SWEEPS[mode];
  if (breadth !== undefined) uniforms.uBreadth.value = breadth;
}
