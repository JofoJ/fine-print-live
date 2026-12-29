import * as THREE from 'three';

export const POST_DEFAULTS = Object.freeze({
  focusY: 0.5,
  bandHalf: 0.36,
  feather: 0.16,
  maxBlur: 2.4,
  depthThreshold: 0.65,
  exposure: 1.24,
  vignette: 0.3,
  backdrop: 1,
  grain: 0.022,
  ditherLevels: 64,
  blurEnabled: true,
  ditherEnabled: true,
});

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
uniform sampler2D tDepth;
uniform vec2 uTexelSize;
uniform vec2 uResolution;
uniform float uAspect;
uniform float uTime;
uniform float uFocusY;
uniform float uBandHalf;
uniform float uFeather;
uniform float uMaxBlur;
uniform float uDepthThreshold;
uniform float uNear;
uniform float uBackdrop;
uniform float uFar;
uniform float uExposure;
uniform float uVignette;
uniform float uGrain;
uniform float uDitherLevels;
uniform float uBlurEnabled;
uniform float uDitherEnabled;

in vec2 vUv;
out vec4 fragColor;

const float TAPS = 12.0;

float linearDepth(vec2 uv) {
  // Orthographic camera: depth is linear in view-space distance.
  float depth = texture(tDepth, uv).r;
  return uNear + depth * (uFar - uNear);
}

// Classic 4x4 ordered Bayer threshold, normalized to (0, 1).
float bayer4(vec2 position) {
  const float matrix[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  ivec2 cell = ivec2(mod(floor(position), 4.0));
  return (matrix[cell.x + cell.y * 4] + 0.5) / 16.0;
}

vec3 acesFilmic(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 linearToSrgb(vec3 color) {
  vec3 low = color * 12.92;
  vec3 high = 1.055 * pow(max(color, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
  return mix(low, high, step(vec3(0.0031308), color));
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 uv = vUv;
  vec3 color = texture(tScene, uv).rgb;

  // ---- Depth-aware tilt-shift -------------------------------------------
  // Zero blur inside the band around the hero. Outside it, blur ramps in
  // toward the top and bottom screen edges. Depth rejection stops blurred
  // foreground/background samples from bleeding across silhouettes.
  float distanceFromFocus = abs(uv.y - uFocusY);
  float blurAmount = smoothstep(uBandHalf, uBandHalf + uFeather, distanceFromFocus) * uBlurEnabled;
  float centerDepth = linearDepth(uv);

  if (blurAmount > 0.001) {
    float radius = blurAmount * uMaxBlur;
    vec3 sum = color;
    float weightSum = 1.0;

    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      float angle = fi * 2.39996323;
      float sampleRadius = sqrt((fi + 0.5) / TAPS) * radius;
      vec2 offset = vec2(cos(angle), sin(angle)) * sampleRadius * uTexelSize;
      vec2 sampleUv = clamp(uv + offset, vec2(0.0), vec2(1.0));

      float sampleDepth = linearDepth(sampleUv);
      float depthWeight = 1.0 - smoothstep(0.0, uDepthThreshold, abs(sampleDepth - centerDepth));
      float ringWeight = 1.0 - 0.3 * (sampleRadius / max(radius, 0.0001));
      float weight = depthWeight * ringWeight + 0.001;

      sum += texture(tScene, sampleUv).rgb * weight;
      weightSum += weight;
    }
    color = sum / weightSum;
  }

  // ---- Tone map + warm/cool grade ---------------------------------------
  color = acesFilmic(max(color, vec3(0.0)) * uExposure);
  color = linearToSrgb(color);

  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float shadowWeight = 1.0 - smoothstep(0.02, 0.48, luma);
  float highlightWeight = smoothstep(0.35, 0.92, luma);

  color *= mix(vec3(1.0), vec3(0.93, 0.98, 1.08), shadowWeight * 0.55);
  color *= mix(vec3(1.0), vec3(1.06, 0.99, 0.90), highlightWeight * 0.55);

  float gradedLuma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float saturation = mix(0.86, 1.06, smoothstep(0.05, 0.75, gradedLuma));
  color = mix(vec3(gradedLuma), color, saturation);

  // ---- Soft vignette -----------------------------------------------------
  vec2 vignettePoint = (uv - 0.5) * vec2(uAspect, 1.0);
  float vignetteRadius = length(vignettePoint);
  float vignette = smoothstep(0.34, 1.02, vignetteRadius);
  color *= 1.0 - uVignette * vignette;

  // ---- The studio behind the floor --------------------------------------
  // Where nothing was drawn, the floor stands in a dark studio: cool overhead,
  // a faint warm pool under the contestant, and an unlit LED wall of dots.
  // It stays below 12 of 255, so a room nobody has seen still reads as black.
  float emptiness = step(0.99999, texture(tDepth, uv).r) * uBackdrop;
  if (emptiness > 0.0) {
    vec3 studio = mix(vec3(0.026, 0.022, 0.024), vec3(0.018, 0.022, 0.036), uv.y);
    vec2 pool = (uv - vec2(0.5, 0.4)) * vec2(uAspect, 1.6);
    studio += vec3(0.016, 0.010, 0.006) * (1.0 - smoothstep(0.0, 0.75, length(pool)));
    vec2 cell = fract(gl_FragCoord.xy / 7.0) - 0.5;
    float led = 1.0 - smoothstep(0.16, 0.26, length(cell));
    studio += vec3(0.006, 0.007, 0.011) * led;
    studio *= 1.0 - 0.6 * vignette;
    color = mix(color, studio, emptiness);
  }

  // ---- Subtle ordered Bayer dither --------------------------------------
  // Quantized to 64 levels per channel with a +/- half-step threshold. At
  // this depth the pattern reads as fine gradient texture, not a screen door.
  vec3 dithered = color;
  if (uDitherEnabled > 0.5) {
    float threshold = bayer4(gl_FragCoord.xy);
    float levels = max(2.0, uDitherLevels - 1.0);
    dithered = floor(clamp(color, 0.0, 1.0) * levels + threshold) / levels;
  }

  // ---- Light animated film grain ----------------------------------------
  float frame = floor(uTime * 24.0);
  float grainNoise = hash12(gl_FragCoord.xy + vec2(frame * 17.0, frame * 31.0));
  dithered += (grainNoise - 0.5) * uGrain;

  fragColor = vec4(clamp(dithered, 0.0, 1.0), 1.0);
}
`;

export function createPostPass() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
  );

  const material = new THREE.ShaderMaterial({
    name: 'FinePrintPostPass',
    glslVersion: THREE.GLSL3,
    vertexShader: POST_VERTEX,
    fragmentShader: POST_FRAGMENT,
    uniforms: {
      tScene: { value: null },
      tDepth: { value: null },
      uTexelSize: { value: new THREE.Vector2(1, 1) },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uAspect: { value: 1 },
      uTime: { value: 0 },
      uFocusY: { value: POST_DEFAULTS.focusY },
      uBandHalf: { value: POST_DEFAULTS.bandHalf },
      uFeather: { value: POST_DEFAULTS.feather },
      uMaxBlur: { value: POST_DEFAULTS.maxBlur },
      uDepthThreshold: { value: POST_DEFAULTS.depthThreshold },
      uNear: { value: 0.1 },
      uFar: { value: 120 },
      uExposure: { value: POST_DEFAULTS.exposure },
      uVignette: { value: POST_DEFAULTS.vignette },
      uBackdrop: { value: POST_DEFAULTS.backdrop },
      uGrain: { value: POST_DEFAULTS.grain },
      uDitherLevels: { value: POST_DEFAULTS.ditherLevels },
      uBlurEnabled: { value: POST_DEFAULTS.blurEnabled ? 1 : 0 },
      uDitherEnabled: { value: POST_DEFAULTS.ditherEnabled ? 1 : 0 },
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

  const tuning = {
    ...POST_DEFAULTS,
    near: 0.1,
    far: 120,
  };

  return {
    scene,
    camera,
    material,
    mesh,
    tuning,
    setSource(colorTexture, depthTexture) {
      material.uniforms.tScene.value = colorTexture;
      material.uniforms.tDepth.value = depthTexture;
    },
    setDepthRange(near, far) {
      tuning.near = near;
      tuning.far = far;
      material.uniforms.uNear.value = near;
      material.uniforms.uFar.value = far;
    },
    setSize(width, height) {
      material.uniforms.uTexelSize.value.set(1 / Math.max(1, width), 1 / Math.max(1, height));
      material.uniforms.uResolution.value.set(width, height);
    },
    setAspect(aspect) {
      material.uniforms.uAspect.value = aspect;
    },
    setFocusY(y) {
      tuning.focusY = Math.max(0, Math.min(1, y));
      material.uniforms.uFocusY.value = tuning.focusY;
    },
    setTuning(options = {}) {
      const u = material.uniforms;
      const assignNumber = (key, uniform) => {
        if (options[key] === undefined) return;
        const value = Number(options[key]);
        if (!Number.isFinite(value)) return;
        tuning[key] = value;
        u[uniform].value = value;
      };
      assignNumber('focusY', 'uFocusY');
      assignNumber('bandHalf', 'uBandHalf');
      assignNumber('feather', 'uFeather');
      assignNumber('maxBlur', 'uMaxBlur');
      assignNumber('depthThreshold', 'uDepthThreshold');
      assignNumber('exposure', 'uExposure');
      assignNumber('vignette', 'uVignette');
      assignNumber('backdrop', 'uBackdrop');
      assignNumber('grain', 'uGrain');
      assignNumber('ditherLevels', 'uDitherLevels');
      if (options.blurEnabled !== undefined) {
        tuning.blurEnabled = Boolean(options.blurEnabled);
        u.uBlurEnabled.value = tuning.blurEnabled ? 1 : 0;
      }
      if (options.ditherEnabled !== undefined) {
        tuning.ditherEnabled = Boolean(options.ditherEnabled);
        u.uDitherEnabled.value = tuning.ditherEnabled ? 1 : 0;
      }
      return this.getInfo();
    },
    setTime(seconds) {
      material.uniforms.uTime.value = seconds;
    },
    getInfo() {
      return {
        tiltShift: true,
        depthAware: true,
        focusY: Number(tuning.focusY.toFixed(4)),
        bandHalf: tuning.bandHalf,
        feather: tuning.feather,
        maxBlur: tuning.maxBlur,
        depthThreshold: tuning.depthThreshold,
        blurEnabled: tuning.blurEnabled,
        exposure: tuning.exposure,
        vignette: tuning.vignette,
        backdrop: tuning.backdrop,
        grain: tuning.grain,
        ditherEnabled: tuning.ditherEnabled,
        ditherLevels: tuning.ditherLevels,
        ditherType: 'bayer-4x4',
        toneMap: 'aces-filmic',
        fog: false,
        bloom: false,
      };
    },
  };
}
