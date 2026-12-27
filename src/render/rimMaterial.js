// Light that is brightest where a shape turns away from the camera: a Shield, a blast or
// an after-image that is seen without hiding who is inside it.

import * as THREE from 'three';

const VERTEX = /* glsl */ `
out vec3 vNormalAt;
out vec3 vToEye;
void main() {
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vNormalAt = normalMatrix * normal;
  vToEye = isOrthographic ? vec3(0.0, 0.0, 1.0) : -at.xyz;
  gl_Position = projectionMatrix * at;
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uBody;
in vec3 vNormalAt;
in vec3 vToEye;
out vec4 fragColor;
void main() {
  float facing = abs(dot(normalize(vNormalAt), normalize(vToEye)));
  float rim = pow(1.0 - facing, 2.2);
  fragColor = vec4(uColor * (1.0 + rim * 0.6), min(1.0, uOpacity * (uBody + (1.0 - uBody) * rim)));
}
`;

/** `body` is how much of the light is left in its middle. It has a `color` and an `opacity` like any other. */
export function rimMaterial(color, opacity, body = 0.12) {
  const uniforms = { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uBody: { value: body } };
  const material = new THREE.ShaderMaterial({
    name: 'RimMaterial', glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms,
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
  });
  material.color = uniforms.uColor.value;
  Object.defineProperty(material, 'opacity', { get: () => uniforms.uOpacity.value, set: (value) => { uniforms.uOpacity.value = value; } });
  return material;
}
