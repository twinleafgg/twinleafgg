import {
  AdditiveBlending,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  type Object3D,
  type Texture,
} from 'three';
import {
  BOARD3D_CARD_DEPTH,
  BOARD3D_CARD_HEIGHT,
  BOARD3D_CARD_WIDTH,
} from './board3dCardShared';

/** Soft halo plane around the card (multiples of the card footprint). */
const HALO_WIDTH_FACTOR = 1.72;
const HALO_HEIGHT_FACTOR = 1.6;
/** Halo plane sits just behind the card face. */
const HALO_Z = -0.01;
/** Fallback halo offset when the card has no mesh to parent it to. */
const HALO_Y = 0.028;
/** White card face wash sits just above the printed face. */
const GLOW_FACE_Z = 0.034;
/** Held old-card face sits between the mesh face and the white wash. */
const FACE_HOLD_Z = 0.026;
/** Straight-up beam walls reach roughly one card height above the card. */
const BEAM_HEIGHT_FACTOR = 0.86;
const BEAM_EDGE_OVERLAP = 0.18;
const BEAM_BASE_Y = 0.015;
const GLOW_COLOR = 0xfff7e6;

const SURFACE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Four-sided wall of soft light rays rising straight up from a card edge.
 * Columns vary in height, drift upward with time, and fade toward the tips.
 */
const BEAM_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSeed;
  varying vec2 vUv;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float noise1(float x) {
    float i = floor(x);
    float f = fract(x);
    float w = f * f * (3.0 - 2.0 * f);
    return mix(hash11(i), hash11(i + 1.0), w);
  }

  void main() {
    float u = clamp(vUv.x, 0.0, 1.0);
    float v = clamp(vUv.y, 0.0, 1.0);
    float t = uTime;

    // Broad + mid column noise gives soft tufts of different heights along the card edge.
    float broad = noise1(u * 6.5 + uSeed * 0.7 + 1.7);
    float mid = noise1(u * 15.0 + uSeed * 1.9 + t * 0.05);
    float fine = noise1(u * 31.0 + uSeed * 3.3 - t * 0.07);
    float pillars = broad * 0.32 + mid * 0.50 + fine * 0.18;

    float peak = mix(0.36, 1.0, smoothstep(0.26, 0.80, pillars));
    peak *= 0.94 + 0.06 * sin(u * 29.0 + uSeed * 2.0 + t * 0.6);

    float bottomFade = smoothstep(0.0, 0.05, v);
    float topFade = 1.0 - smoothstep(peak * 0.34, peak, v);
    float flow = 0.68 + 0.32 * noise1(u * 38.0 + v * 1.7 - t * 0.5 + uSeed * 1.4);
    float detail = smoothstep(0.18, 0.78, pillars);
    float edgeFade = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.94, 1.0, u));

    float mist = exp(-v * 5.8) * 0.34;
    float alpha = (topFade * (0.36 + 0.64 * detail) + mist * (0.5 + 0.5 * detail)) * flow;
    alpha *= bottomFade * edgeFade * uOpacity;

    vec3 warm = vec3(1.0, 0.945, 0.84);
    vec3 core = vec3(1.0, 0.985, 0.94);
    vec3 color = mix(warm, core, clamp(detail * 0.75 + (1.0 - v) * 0.25, 0.0, 1.0));
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`;

/** Soft rounded aura spilling past all four card edges. */
const HALO_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    // Card footprint inside the slightly larger halo plane.
    vec2 q = abs(p) - vec2(${(1 / HALO_WIDTH_FACTOR).toFixed(4)}, ${(1 / HALO_HEIGHT_FACTOR).toFixed(4)});
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float aura = 1.0 - smoothstep(-0.02, 0.40, sd);
    aura = pow(max(aura, 0.0), 1.65);

    float pulse = 0.92 + 0.08 * sin(uTime * 3.2);
    vec3 warm = vec3(1.0, 0.94, 0.82);
    vec3 white = vec3(1.0, 0.985, 0.94);
    vec3 color = mix(warm, white, aura);
    gl_FragColor = vec4(color, aura * pulse * uOpacity * 0.85);
  }
`;

/**
 * Snapshot of the pre-evolution card face held above the mesh while the slot updates.
 * Stays visible under the white glow; fades out at the end into the evolved card.
 */
export interface EvolutionFaceHold {
  readonly mesh: Mesh;
  readonly material: MeshStandardMaterial;
  dispose: () => void;
}

export interface Board3dEvolutionEffect {
  /** Warm-white wash over the evolving card face. */
  readonly glowMaterial: MeshBasicMaterial;
  /** Soft edge bloom around the evolving card. */
  readonly haloMaterial: ShaderMaterial;
  /** Root of the four beam walls around the slot. */
  readonly beamRoot: Group;
  readonly beamMaterials: ShaderMaterial[];
  readonly faceHold: EvolutionFaceHold | null;
  updateTime: (time: number) => void;
  dispose: () => void;
}

function moveChildToFront(parent: Object3D, child: Mesh): void {
  const children = parent.children;
  const index = children.indexOf(child);
  if (index > 0) {
    children.splice(index, 1);
    children.unshift(child);
  }
}

function getCardMesh(cardGroup: Object3D): Mesh | null {
  const board3dCard = cardGroup.userData?.board3dCard as
    | { getMesh?: () => Mesh }
    | undefined;
  return board3dCard?.getMesh?.() ?? null;
}

function getFrontFaceMaterial(cardMesh: Mesh): MeshStandardMaterial | null {
  const materials = cardMesh.material;
  if (!Array.isArray(materials)) {
    return null;
  }
  const front = materials[1];
  return front instanceof MeshStandardMaterial ? front : null;
}

function createBeamMaterial(seed: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSeed: { value: seed },
    },
    vertexShader: SURFACE_VERTEX_SHADER,
    fragmentShader: BEAM_FRAGMENT_SHADER,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
}

/**
 * Capture the current front face (texture + rounded mask) on a plane over the existing
 * card mesh. Must run when the evolve event arrives, before state sync swaps the texture.
 */
export function captureEvolutionFaceHold(cardGroup: Object3D): EvolutionFaceHold | null {
  const cardMesh = getCardMesh(cardGroup);
  if (!cardMesh) {
    return null;
  }
  const front = getFrontFaceMaterial(cardMesh);
  const map: Texture | null = front?.map ?? null;
  if (!front || !map) {
    return null;
  }

  const geometry = new PlaneGeometry(BOARD3D_CARD_WIDTH, BOARD3D_CARD_HEIGHT);
  const material = new MeshStandardMaterial({
    map,
    alphaMap: front.alphaMap,
    color: front.color.clone(),
    roughness: front.roughness,
    metalness: front.metalness,
    side: DoubleSide,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    alphaTest: 0,
  });
  const mesh = new Mesh(geometry, material);
  mesh.position.set(0, 0, FACE_HOLD_Z);
  mesh.frustumCulled = false;
  mesh.userData.isEvolutionFaceHold = true;
  cardMesh.add(mesh);

  let disposed = false;
  const dispose = (): void => {
    if (disposed) {
      return;
    }
    disposed = true;
    mesh.parent?.remove(mesh);
    geometry.dispose();
    material.dispose();
  };

  return { mesh, material, dispose };
}

/**
 * Build all visuals for the evolution animation.
 *
 * - The old face is held on the slot card, so the pre-evolution stays visible underneath.
 * - A warm-white wash and soft halo flash on the card while four beam walls rise straight up
 *   from all four edges.
 * - The beams retract, the wash lifts, and the held old face fades into the evolved card.
 *
 * Caller owns disposal via {@link Board3dEvolutionEffect.dispose}.
 */
export function createBoard3dEvolutionEffect(
  cardGroup: Object3D,
  faceHold: EvolutionFaceHold | null,
): Board3dEvolutionEffect {
  const width = BOARD3D_CARD_WIDTH;
  const height = BOARD3D_CARD_HEIGHT;
  const cardMesh = getCardMesh(cardGroup);
  const frontMaterial = cardMesh ? getFrontFaceMaterial(cardMesh) : null;
  const alphaMap = frontMaterial?.alphaMap ?? faceHold?.material.alphaMap ?? null;

  // 1. Warm-white wash across the slot card face.
  const glowGeometry = new PlaneGeometry(width, height);
  const glowMaterial = new MeshBasicMaterial({
    color: GLOW_COLOR,
    alphaMap,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
  });
  const glowMesh = new Mesh(glowGeometry, glowMaterial);
  glowMesh.frustumCulled = false;
  glowMesh.userData.isEvolutionGlow = true;
  if (cardMesh) {
    glowMesh.position.set(0, 0, GLOW_FACE_Z);
    cardMesh.add(glowMesh);
  } else {
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.set(0, GLOW_FACE_Z, 0);
    cardGroup.add(glowMesh);
  }

  // 2. Soft halo around the card, drawn before the held face and wash.
  const haloGeometry = new PlaneGeometry(
    width * HALO_WIDTH_FACTOR,
    height * HALO_HEIGHT_FACTOR,
  );
  const haloMaterial = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: SURFACE_VERTEX_SHADER,
    fragmentShader: HALO_FRAGMENT_SHADER,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
  const haloMesh = new Mesh(haloGeometry, haloMaterial);
  haloMesh.frustumCulled = false;
  haloMesh.userData.isEvolutionHalo = true;
  if (cardMesh) {
    haloMesh.position.set(0, 0, HALO_Z);
    cardMesh.add(haloMesh);
    // The board renders with sortObjects = false, so child order decides draw order.
    // Keep the halo behind the held old face and white wash.
    moveChildToFront(cardMesh, haloMesh);
  } else {
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.set(0, HALO_Y, 0);
    cardGroup.add(haloMesh);
    moveChildToFront(cardGroup, haloMesh);
  }

  // 3. Four vertical beam walls (one per card edge), all rising on local/world +Y.
  const beamRoot = new Group();
  beamRoot.position.y = BEAM_BASE_Y;
  beamRoot.scale.y = 0.04;
  beamRoot.userData.isEvolutionBeams = true;
  cardGroup.add(beamRoot);

  const beamHeight = height * BEAM_HEIGHT_FACTOR;
  const frontBackGeometry = new PlaneGeometry(width + BEAM_EDGE_OVERLAP, beamHeight);
  frontBackGeometry.translate(0, beamHeight / 2, 0);
  const sideGeometry = new PlaneGeometry(height + BEAM_EDGE_OVERLAP, beamHeight);
  sideGeometry.translate(0, beamHeight / 2, 0);

  const beamSpecs: {
    geometry: PlaneGeometry;
    position: [number, number, number];
    rotationY: number;
    seed: number;
  }[] = [
    {
      geometry: frontBackGeometry,
      position: [0, 0, height / 2],
      rotationY: 0,
      seed: 1.3,
    },
    {
      geometry: frontBackGeometry,
      position: [0, 0, -height / 2],
      rotationY: Math.PI,
      seed: 4.7,
    },
    {
      geometry: sideGeometry,
      position: [width / 2, 0, 0],
      rotationY: Math.PI / 2,
      seed: 8.1,
    },
    {
      geometry: sideGeometry,
      position: [-width / 2, 0, 0],
      rotationY: -Math.PI / 2,
      seed: 11.6,
    },
  ];

  const beamMaterials: ShaderMaterial[] = [];
  const beamMeshes: Mesh[] = [];
  for (const spec of beamSpecs) {
    const material = createBeamMaterial(spec.seed);
    const mesh = new Mesh(spec.geometry, material);
    mesh.position.set(...spec.position);
    mesh.rotation.y = spec.rotationY;
    mesh.frustumCulled = false;
    mesh.userData.isEvolutionBeam = true;
    beamRoot.add(mesh);
    beamMaterials.push(material);
    beamMeshes.push(mesh);
  }

  // BREAK / legend overlays are separate full-card groups above the host card. Lift the
  // held face and slot wash over any that appear so the glow stays visible on top.
  const applyOverlayClearance = (): void => {
    let overlayTop = 0;
    for (const child of cardGroup.children) {
      if (child === glowMesh) {
        continue;
      }
      const boardCard = child.userData?.board3dCard as
        | { getGroup?: () => Object3D }
        | undefined;
      if (!boardCard) {
        continue;
      }
      const overlayGroup = boardCard.getGroup?.() ?? child;
      overlayTop = Math.max(overlayTop, overlayGroup.position.y + BOARD3D_CARD_DEPTH / 2);
    }
    const holdZ = overlayTop > 0 ? Math.max(FACE_HOLD_Z, overlayTop + 0.008) : FACE_HOLD_Z;
    const glowZ = overlayTop > 0 ? Math.max(GLOW_FACE_Z, overlayTop + 0.016) : GLOW_FACE_Z;
    faceHold?.mesh.position.set(0, 0, holdZ);
    if (cardMesh) {
      glowMesh.position.set(0, 0, glowZ);
    } else {
      glowMesh.position.set(0, glowZ, 0);
    }
  };
  applyOverlayClearance();

  const updateTime = (time: number): void => {
    applyOverlayClearance();
    haloMaterial.uniforms.uTime.value = time;
    for (const material of beamMaterials) {
      material.uniforms.uTime.value = time;
    }
  };

  let disposed = false;
  const dispose = (): void => {
    if (disposed) {
      return;
    }
    disposed = true;

    glowMesh.parent?.remove(glowMesh);
    glowGeometry.dispose();
    glowMaterial.dispose();

    haloMesh.parent?.remove(haloMesh);
    haloGeometry.dispose();
    haloMaterial.dispose();

    beamRoot.parent?.remove(beamRoot);
    for (const mesh of beamMeshes) {
      mesh.parent?.remove(mesh);
    }
    for (const material of beamMaterials) {
      material.dispose();
    }
    frontBackGeometry.dispose();
    sideGeometry.dispose();

    faceHold?.dispose();
  };

  return {
    glowMaterial,
    haloMaterial,
    beamRoot,
    beamMaterials,
    faceHold,
    updateTime,
    dispose,
  };
}
