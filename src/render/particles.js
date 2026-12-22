import * as THREE from 'three';

const VERTEX = /* glsl */ `
in float aSize;
in vec3 aColor;
in float aAlpha;

uniform float uPointScale;

out vec3 vColor;
out float vAlpha;

void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = clamp(aSize * uPointScale, 1.0, 64.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;

uniform sampler2D uMap;

in vec3 vColor;
in float vAlpha;
out vec4 fragColor;

void main() {
  vec4 tex = texture(uMap, gl_PointCoord);
  float alpha = tex.a * vAlpha;
  if (alpha < 0.003) discard;
  fragColor = vec4(tex.rgb * vColor, alpha);
}
`;

/**
 * CPU-updated point cloud rendered as one draw call. Used for embers, dust,
 * sparks, and later debris bits.
 */
export class ParticleCloud {
  constructor({
    texture,
    max = 128,
    blending = THREE.AdditiveBlending,
    depthTest = true,
    renderOrder = 5,
    name = 'ParticleCloud',
  }) {
    this.max = max;
    this.count = max;
    this.positions = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 3);
    this.sizes = new Float32Array(max);
    this.alphas = new Float32Array(max);

    this.geometry = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(this.positions, 3);
    const color = new THREE.BufferAttribute(this.colors, 3);
    const size = new THREE.BufferAttribute(this.sizes, 1);
    const alpha = new THREE.BufferAttribute(this.alphas, 1);
    position.setUsage(THREE.DynamicDrawUsage);
    color.setUsage(THREE.DynamicDrawUsage);
    size.setUsage(THREE.DynamicDrawUsage);
    alpha.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', position);
    this.geometry.setAttribute('aColor', color);
    this.geometry.setAttribute('aSize', size);
    this.geometry.setAttribute('aAlpha', alpha);

    this.material = new THREE.ShaderMaterial({
      name,
      glslVersion: THREE.GLSL3,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uMap: { value: texture },
        uPointScale: { value: 34 },
      },
      transparent: true,
      depthTest,
      depthWrite: false,
      blending,
      toneMapped: false,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.name = name;
    this.points.frustumCulled = false;
    this.points.renderOrder = renderOrder;
    this.points.matrixAutoUpdate = false;
  }

  setPointScale(scale) {
    this.material.uniforms.uPointScale.value = Math.max(1, scale);
  }

  write(index, x, y, z, size, r, g, b, alpha) {
    const i3 = index * 3;
    this.positions[i3] = x;
    this.positions[i3 + 1] = y;
    this.positions[i3 + 2] = z;
    this.colors[i3] = r;
    this.colors[i3 + 1] = g;
    this.colors[i3 + 2] = b;
    this.sizes[index] = size;
    this.alphas[index] = alpha;
  }

  commit() {
    const attributes = this.geometry.attributes;
    attributes.position.needsUpdate = true;
    attributes.aColor.needsUpdate = true;
    attributes.aSize.needsUpdate = true;
    attributes.aAlpha.needsUpdate = true;
  }

  clear() {
    this.alphas.fill(0);
    this.positions.fill(0);
    this.commit();
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
