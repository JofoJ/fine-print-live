import * as THREE from 'three';

// T04 pass-through post pass. T08 replaces this shader with the full
// tilt-shift + tone map + Bayer dither + vignette + grain treatment.
export const POST_VERTEX = /* glsl */ `
out vec2 vUv;

void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const POST_FRAGMENT = /* glsl */ `
precision highp float;

uniform sampler2D tScene;
uniform vec2 uTexelSize;
uniform float uTime;

in vec2 vUv;
out vec4 fragColor;

vec3 linearToSrgb(vec3 color) {
  vec3 low = color * 12.92;
  vec3 high = 1.055 * pow(max(color, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
  return mix(low, high, step(vec3(0.0031308), color));
}

void main() {
  vec3 color = texture(tScene, vUv).rgb;
  fragColor = vec4(linearToSrgb(max(color, vec3(0.0))), 1.0);
}
`;

export function createPostPass() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
  );

  const material = new THREE.ShaderMaterial({
    name: 'TorchlightPostPass',
    glslVersion: THREE.GLSL3,
    vertexShader: POST_VERTEX,
    fragmentShader: POST_FRAGMENT,
    uniforms: {
      tScene: { value: null },
      uTexelSize: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'PostPassQuad';
  mesh.frustumCulled = false;

  const scene = new THREE.Scene();
  scene.add(mesh);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  camera.position.set(0, 0, 1);
  camera.updateMatrixWorld();

  return {
    scene,
    camera,
    material,
    mesh,
    setSource(texture) {
      material.uniforms.tScene.value = texture;
    },
    setSize(width, height) {
      material.uniforms.uTexelSize.value.set(1 / Math.max(1, width), 1 / Math.max(1, height));
    },
    setTime(seconds) {
      material.uniforms.uTime.value = seconds;
    },
  };
}
