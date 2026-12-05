import { DataTexture, DoubleSide, RGBAFormat, ShaderMaterial, Texture, UnsignedByteType } from 'three';

/** Full holo sweep duration (seconds). */
export const BOARD3D_HOLO_CYCLE_SEC = 2.75;

export type Board3dHoloMaterialOptions = {
  /**
   * When true, sample RGB luminance (raw Malie foil). Prefer false after
   * foil→alpha processing — those masks are white RGB + alpha.
   */
  luminanceMask?: boolean;
  /** Optional etch layer (Malie `.etch.png`) for textured sheen detail. */
  etch?: Texture | null;
};

let white1x1: DataTexture | null = null;

function getWhite1x1Texture(): DataTexture {
  if (white1x1) {
    return white1x1;
  }
  const data = new Uint8Array([255, 255, 255, 255]);
  white1x1 = new DataTexture(data, 1, 1, RGBAFormat, UnsignedByteType);
  white1x1.needsUpdate = true;
  return white1x1;
}

const holoVertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const holoFragmentShader = `
precision mediump float;
uniform float uTime;
uniform float uLuminanceMask;
uniform float uHasEtch;
uniform sampler2D uMask;
uniform sampler2D uEtch;
varying vec2 vUv;

void main() {
  vec4 maskSample = texture2D(uMask, vUv);
  float m;
  if (uLuminanceMask > 0.5) {
    float rgbLum = max(maskSample.r, max(maskSample.g, maskSample.b));
    m = smoothstep(0.72, 0.95, rgbLum);
  } else {
    m = maskSample.a;
  }
  if (m < 0.04) discard;

  // 110deg sweep axis — matches Angular/CSS linear-gradient(110deg, …).
  float ang = 1.91986;
  float c = cos(ang);
  float s = sin(ang);
  vec2 q = vUv - 0.5;
  float along = c * q.x + s * q.y;

  float t = fract(uTime / ${BOARD3D_HOLO_CYCLE_SEC.toFixed(2)});
  float bandCenter = mix(1.35, -1.35, t);
  float rel = along - bandCenter;
  float band = smoothstep(-0.56, -0.18, rel) * (1.0 - smoothstep(0.18, 0.56, rel));
  float verticalFade = 1.0 - smoothstep(0.22, 0.50, abs(q.y));

  vec3 col1 = vec3(0.573, 0.949, 0.949);
  vec3 col2 = vec3(1.0, 1.0, 1.0);
  vec3 col3 = vec3(0.839, 0.812, 0.945);
  vec3 holo = mix(col1, col2, band);
  holo = mix(holo, col3, band * 0.45);

  // Catch fully on etch ridges; black-foil-only mask regions stay quieter.
  vec4 etchSample = texture2D(uEtch, vUv);
  float etchLum = max(etchSample.a, max(etchSample.r, max(etchSample.g, etchSample.b)));
  float etchRidge = step(0.50, etchLum);
  vec3 etchTint = mix(vec3(1.0), vec3(0.94) + etchSample.rgb * 0.08, etchRidge);
  holo = mix(holo, holo * etchTint, uHasEtch * 0.35 * band);
  holo += vec3(0.06, 0.08, 0.10) * etchRidge * band * uHasEtch;

  float etchCatch = mix(0.30, 0.20 + 0.95 * etchRidge, uHasEtch);
  float alpha = 0.28 * m * band * verticalFade * etchCatch;
  gl_FragColor = vec4(holo, alpha);
}
`;

const registeredMaterials = new Set<ShaderMaterial>();

export function createBoard3dHoloMaterial(
  mask: Texture,
  options: Board3dHoloMaterialOptions = {},
): ShaderMaterial {
  const hasEtch = Boolean(options.etch);
  const mat = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMask: { value: mask },
      uEtch: { value: options.etch ?? getWhite1x1Texture() },
      uLuminanceMask: { value: options.luminanceMask ? 1 : 0 },
      uHasEtch: { value: hasEtch ? 1 : 0 },
    },
    vertexShader: holoVertexShader,
    fragmentShader: holoFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
  });
  registeredMaterials.add(mat);
  return mat;
}

export function updateBoard3dHoloTime(timeSeconds: number): void {
  for (const m of registeredMaterials) {
    m.uniforms.uTime.value = timeSeconds;
  }
}

export function releaseBoard3dHoloMaterial(mat: ShaderMaterial): void {
  registeredMaterials.delete(mat);
  mat.dispose();
}
