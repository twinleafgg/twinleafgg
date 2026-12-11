import { useEffect, useLayoutEffect, useMemo } from 'react';
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  Path,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  type Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useLoader, useThree } from '@react-three/fiber';
import { TextureLoader } from 'three';
import { PlayerType } from 'ptcg-server';
import { getBoardConfig } from './board-3d-config';
import {
  BOARD3D_CARD_CORNER_RADIUS,
  BOARD3D_CARD_HEIGHT,
  BOARD3D_CARD_WIDTH,
} from './board3dCardShared';
import { BOARD3D_ACTIVE_SCALE } from './board3d-constants';
import { getBenchPositions, getPrizeSlotWorld } from './board-3d-zone-positions';
import {
  TWINLEAF_BOARD_CENTER_Z,
  TWINLEAF_BOARD_MESH_H,
  TWINLEAF_BOARD_MESH_W,
  TWINLEAF_CARD_BORDER,
} from './twinleafBoardLayout';
import boardNoiseUrl from './board-noise.png';
import tableWoodUrl from './table-wood-black.jpg';

/** Physical mat only — slot layout still uses Twinleaf logical board size. */
const BOARD_W = TWINLEAF_BOARD_MESH_W;
const BOARD_H = TWINLEAF_BOARD_MESH_H;
const BOARD_CENTER_Z = TWINLEAF_BOARD_CENTER_Z;
/** Large table surface under the playmat (fills camera ground plane). */
const TABLE_SIZE = Math.max(BOARD_W, BOARD_H) * 4.5;
const TABLE_Y = -0.72;
/** Slot outlines match rendered board card size. */
const SLOT_W = BOARD3D_CARD_WIDTH;
const SLOT_H = BOARD3D_CARD_HEIGHT;
/** Thinner than Twinleaf card-border so frames stay readable without dominating. */
const SLOT_FRAME_BORDER = TWINLEAF_CARD_BORDER * 0.45;
const INDICATOR_H = TWINLEAF_CARD_BORDER;
const INDICATOR_W = Math.max(SLOT_W - 2 * TWINLEAF_CARD_BORDER, SLOT_W * 0.85);
/** Twinleaf ::before bar offset = 2 × card-border beyond the card edge. */
const INDICATOR_OFFSET = BOARD3D_CARD_HEIGHT / 2 + 2 * TWINLEAF_CARD_BORDER;

type ZonePadProps = {
  position: [number, number, number];
  geometry: ShapeGeometry | PlaneGeometry;
  material: MeshBasicMaterial;
  rotationZ?: number;
};

/** Match {@link RoundedBoxGeometry} radius on each playmat half. */
const PLAYMAT_HALF_CORNER = 0.18;
/**
 * Height of the printed art plane over the mat slab top (y=0).
 * The camera far plane is 2000 with a 0.1 near plane, so at the far edge of the board a
 * 2 mm gap is below one depth-buffer step and the plane z-fights the slab (striped mat).
 * 3 cm is visually flat and well clear of the 0.052 slot outlines.
 */
const PLAYMAT_ART_LIFT = 0.03;

/**
 * Alpha mask so a textured plane matches the rounded slab without ShapeGeometry UV breakage.
 * Soft edge reduces corner pixel stair-steps.
 */
function createRoundedRectAlphaMap(
  planeWidth: number,
  planeHeight: number,
  radiusWorld: number,
): CanvasTexture {
  const texW = 512;
  const texH = Math.max(64, Math.round(texW * (planeHeight / Math.max(planeWidth, 1e-6))));
  const canvas = document.createElement('canvas');
  canvas.width = texW;
  canvas.height = texH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new CanvasTexture(canvas);
  }
  const rPx = (radiusWorld / Math.max(planeWidth, 1e-6)) * texW;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, texW, texH);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 2.5;
  ctx.beginPath();
  ctx.roundRect(1, 1, texW - 2, texH - 2, Math.max(1, rPx - 1));
  ctx.fill();
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = NoColorSpace;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  return tex;
}

function createRoundedRectShape(width: number, height: number, radius: number): Shape {
  const r = Math.min(radius, width / 2, height / 2);
  const x = -width / 2;
  const y = -height / 2;
  const shape = new Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.absarc(x + width - r, y + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(x + width, y + height - r);
  shape.absarc(x + width - r, y + height - r, r, 0, Math.PI / 2, false);
  shape.lineTo(x + r, y + height);
  shape.absarc(x + r, y + height - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(x, y + r);
  shape.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return shape;
}

function createRoundedRectFrame(
  width: number,
  height: number,
  radius: number,
  innerRadius: number,
  borderWidth: number,
): Shape {
  const shape = createRoundedRectShape(width, height, radius);
  const innerShape = createRoundedRectShape(
    width - borderWidth * 2,
    height - borderWidth * 2,
    innerRadius,
  );
  const hole = new Path();
  hole.setFromPoints(innerShape.getPoints(12).reverse());
  shape.holes.push(hole);
  return shape;
}

function ZonePad({ position, geometry, material, rotationZ = 0 }: ZonePadProps) {
  return (
    <mesh
      position={position}
      rotation={[-Math.PI / 2, 0, rotationZ]}
      geometry={geometry}
      material={material}
      receiveShadow={false}
    />
  );
}

type SlotPad = {
  key: string;
  position: Vector3 | { x: number; y: number; z: number };
  kind: 'frame' | 'active' | 'indicator-near' | 'indicator-far';
};

export type Board3dStaticSceneProps = {
  /** Live bench capacity for the near player (from `player.bench.length`). */
  bottomBenchSize?: number;
  /** Live bench capacity for the far player (from `player.bench.length`). */
  topBenchSize?: number;
  /** Absolute URL for the near / bottom player playmat art. */
  bottomPlaymatUrl?: string;
  /** Absolute URL for the far / top player playmat art. */
  topPlaymatUrl?: string;
};

/** Printed art plane for one playmat half (loads texture from catalog URL). */
function PlaymatHalfArt({
  url,
  z,
  /** Rotate art 180° in the board plane so it faces the far player upright. */
  flipTowardFar = false,
}: {
  url: string;
  z: number;
  flipTowardFar?: boolean;
}) {
  const tex = useLoader(TextureLoader, url);
  const gl = useThree((s) => s.gl);
  const halfBoardH = BOARD_H / 2;

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- configure the loaded Three.js texture before first render.
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = ClampToEdgeWrapping;
    tex.wrapT = ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.magFilter = LinearFilter;
    // Max anisotropy: the far half is viewed at a very grazing angle, and a lower cap
    // leaves mipmap bands (thin repeated lines) across the opponent's mat art.
    tex.anisotropy = gl.capabilities.getMaxAnisotropy();
    tex.needsUpdate = true;
  }, [gl, tex]);

  const alpha = useMemo(
    () => createRoundedRectAlphaMap(BOARD_W, halfBoardH, PLAYMAT_HALF_CORNER),
    [halfBoardH],
  );

  useLayoutEffect(() => {
    alpha.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    alpha.needsUpdate = true;
  }, [gl, alpha]);

  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        map: tex,
        alphaMap: alpha,
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.02,
        transparent: true,
        depthWrite: false,
        // Bias the art toward the camera so it never loses the depth test to the slab top.
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -4,
        // One-sided; keep facing +Y after lay-flat so both halves stay visible from above.
        side: DoubleSide,
      }),
    [tex, alpha],
  );

  const geometry = useMemo(() => new PlaneGeometry(BOARD_W, halfBoardH), [halfBoardH]);

  useEffect(() => () => {
    material.dispose();
    geometry.dispose();
    alpha.dispose();
  }, [material, geometry, alpha]);

  // XYZ Euler: X lays the plane flat (face +Y). Z spins in the board plane without flipping face-down.
  const rotation: [number, number, number] = flipTowardFar
    ? [-Math.PI / 2, 0, Math.PI]
    : [-Math.PI / 2, 0, 0];

  return (
    <mesh
      geometry={geometry}
      material={material}
      rotation={rotation}
      position={[0, PLAYMAT_ART_LIFT, z]}
      receiveShadow={false}
    />
  );
}

export function Board3dStaticScene({
  bottomBenchSize = 5,
  topBenchSize = 5,
  bottomPlaymatUrl,
  topPlaymatUrl,
}: Board3dStaticSceneProps) {
  const [boardNoiseTex, tableWoodTex] = useLoader(TextureLoader, [
    boardNoiseUrl,
    tableWoodUrl,
  ]);
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const { zonePositions } = getBoardConfig(size.width, size.height);

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- configure the loaded Three.js texture before first render.
    tableWoodTex.colorSpace = SRGBColorSpace;
    tableWoodTex.wrapS = RepeatWrapping;
    tableWoodTex.wrapT = RepeatWrapping;
    tableWoodTex.repeat.set(4, 4);
    tableWoodTex.generateMipmaps = true;
    tableWoodTex.minFilter = LinearMipmapLinearFilter;
    tableWoodTex.magFilter = LinearFilter;
    tableWoodTex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    tableWoodTex.needsUpdate = true;
  }, [gl, tableWoodTex]);

  const quietBoardNoise = useMemo(() => {
    const source = boardNoiseTex.image as CanvasImageSource | undefined;
    if (!source || typeof document === 'undefined') {
      return boardNoiseTex;
    }
    const width = 'width' in source ? Number(source.width) : 128;
    const height = 'height' in source ? Number(source.height) : 128;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return boardNoiseTex;
    }
    ctx.drawImage(source, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height);
    // Compress full-range grain into a narrow band so multiply stays subtle on the board color.
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = pixels.data[i]! / 255;
      const quiet = Math.round((0.93 + n * 0.07) * 255);
      pixels.data[i] = quiet;
      pixels.data[i + 1] = quiet;
      pixels.data[i + 2] = quiet;
    }
    ctx.putImageData(pixels, 0, 0);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = NoColorSpace;
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.repeat.set(16, 12);
    tex.generateMipmaps = true;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.magFilter = LinearFilter;
    return tex;
  }, [boardNoiseTex]);

  useLayoutEffect(() => {
    quietBoardNoise.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    quietBoardNoise.needsUpdate = true;
  }, [gl, quietBoardNoise]);

  const halfBoardH = BOARD_H / 2;

  const materials = useMemo(() => {
    /** Default mat colour (same as the pre-split single board). */
    const defaultPlaymatColor = 0x15253b;
    const playmatProps = {
      map: quietBoardNoise,
      roughness: 0.94,
      metalness: 0.01,
    } as const;
    return {
      trim: new MeshStandardMaterial({ color: 0x080f19, roughness: 0.4, metalness: 0.12 }),
      /** Near / bottom player playmat half (slab sides; art is a top plane). */
      playmatBottom: new MeshStandardMaterial({
        color: defaultPlaymatColor,
        ...playmatProps,
      }),
      /** Far / top player playmat half. */
      playmatTop: new MeshStandardMaterial({
        color: defaultPlaymatColor,
        ...playmatProps,
      }),
      /** Black stylized wood table under the playmat. */
      table: new MeshStandardMaterial({
        map: tableWoodTex,
        // Don't multiply the already-dark grain darker; lift so the texture reads in scene light.
        color: 0xffffff,
        roughness: 0.82,
        metalness: 0.04,
        emissive: 0x2a2a2a,
        emissiveIntensity: 0.35,
      }),
      slotFrame: new MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.15,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
      }),
      /** Twinleaf active/bench indicator bars (rgba white 0.75). */
      indicator: new MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.75,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
      }),
    };
  }, [quietBoardNoise, tableWoodTex]);

  const geometries = useMemo(() => ({
    outer: new RoundedBoxGeometry(BOARD_W + 0.6, 0.82, BOARD_H + 0.6, 6, 0.28),
    /** Each player's half of the mat (split on Z through the board center). */
    playmatHalf: new RoundedBoxGeometry(BOARD_W, 0.64, halfBoardH, 6, PLAYMAT_HALF_CORNER),
    table: new PlaneGeometry(TABLE_SIZE, TABLE_SIZE),
    slotFrame: new ShapeGeometry(
      createRoundedRectFrame(
        SLOT_W,
        SLOT_H,
        BOARD3D_CARD_CORNER_RADIUS,
        Math.max(0, BOARD3D_CARD_CORNER_RADIUS - SLOT_FRAME_BORDER),
        SLOT_FRAME_BORDER,
      ),
      12,
    ),
    activeSlotFrame: new ShapeGeometry(
      createRoundedRectFrame(
        SLOT_W * BOARD3D_ACTIVE_SCALE,
        SLOT_H * BOARD3D_ACTIVE_SCALE,
        BOARD3D_CARD_CORNER_RADIUS * BOARD3D_ACTIVE_SCALE,
        Math.max(0, BOARD3D_CARD_CORNER_RADIUS * BOARD3D_ACTIVE_SCALE - SLOT_FRAME_BORDER),
        SLOT_FRAME_BORDER,
      ),
      12,
    ),
    indicator: new PlaneGeometry(INDICATOR_W, INDICATOR_H),
  }), [halfBoardH]);

  useEffect(() => () => {
    Object.values(geometries).forEach((geometry) => geometry.dispose());
    Object.values(materials).forEach((material) => material.dispose());
    if (quietBoardNoise !== boardNoiseTex) {
      quietBoardNoise.dispose();
    }
  }, [boardNoiseTex, geometries, materials, quietBoardNoise]);

  const home = zonePositions.bottomPlayer;
  const away = zonePositions.topPlayer;
  const bottomBench = getBenchPositions(bottomBenchSize, PlayerType.BOTTOM_PLAYER);
  const topBench = getBenchPositions(topBenchSize, PlayerType.TOP_PLAYER);

  const nearPokemon: SlotPad[] = [
    { key: 'bottom-active', position: home.active, kind: 'active' },
    ...bottomBench.map((position, index) => ({
      key: `bottom-bench-${index}`,
      position,
      kind: 'frame' as const,
    })),
  ];
  const farPokemon: SlotPad[] = [
    { key: 'top-active', position: away.active, kind: 'active' },
    ...topBench.map((position, index) => ({
      key: `top-bench-${index}`,
      position,
      kind: 'frame' as const,
    })),
  ];

  const slotElements: SlotPad[] = [
    ...nearPokemon,
    ...farPokemon,
    { key: 'bottom-supporter', position: home.supporter, kind: 'frame' },
    { key: 'top-supporter', position: away.supporter, kind: 'frame' },
    { key: 'stadium', position: zonePositions.stadium, kind: 'frame' },
    { key: 'bottom-deck', position: home.deck, kind: 'frame' },
    { key: 'bottom-discard', position: home.discard, kind: 'frame' },
    { key: 'top-deck', position: away.deck, kind: 'frame' },
    { key: 'top-discard', position: away.discard, kind: 'frame' },
    ...(['bottomPlayer', 'topPlayer'] as const).flatMap((seat) =>
      Array.from({ length: 6 }, (_, index) => ({
        key: `${seat}-prize-${index}`,
        position: getPrizeSlotWorld(seat, index),
        kind: 'frame' as const,
      })),
    ),
    // Twinleaf indicator bars under near active/bench, above far active/bench
    ...nearPokemon.map((s) => {
      const scale = s.kind === 'active' ? BOARD3D_ACTIVE_SCALE : 1;
      return {
        key: `${s.key}-bar`,
        position: {
          x: s.position.x,
          y: s.position.y,
          z: s.position.z + INDICATOR_OFFSET * scale,
        },
        kind: 'indicator-near' as const,
      };
    }),
    ...farPokemon.map((s) => {
      const scale = s.kind === 'active' ? BOARD3D_ACTIVE_SCALE : 1;
      return {
        key: `${s.key}-bar`,
        position: {
          x: s.position.x,
          y: s.position.y,
          z: s.position.z - INDICATOR_OFFSET * scale,
        },
        kind: 'indicator-far' as const,
      };
    }),
  ];

  return (
    <group>
      <mesh
        geometry={geometries.table}
        material={materials.table}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, TABLE_Y, BOARD_CENTER_Z]}
        receiveShadow={false}
      />
      {/* Rim top sits 5 cm under the mat (was 1 cm) — closer and it z-fights the slab top too. */}
      <mesh geometry={geometries.outer} material={materials.trim} position={[0, -0.46, BOARD_CENTER_Z]} receiveShadow={false} />
      <mesh
        geometry={geometries.playmatHalf}
        material={materials.playmatBottom}
        position={[0, -0.32, BOARD_CENTER_Z + halfBoardH / 2]}
        receiveShadow={false}
      />
      {bottomPlaymatUrl ? (
        <PlaymatHalfArt
          key={`bottom-${bottomPlaymatUrl}`}
          url={bottomPlaymatUrl}
          z={BOARD_CENTER_Z + halfBoardH / 2}
        />
      ) : null}
      <mesh
        geometry={geometries.playmatHalf}
        material={materials.playmatTop}
        position={[0, -0.32, BOARD_CENTER_Z - halfBoardH / 2]}
        receiveShadow={false}
      />
      {topPlaymatUrl ? (
        <PlaymatHalfArt
          key={`top-${topPlaymatUrl}`}
          url={topPlaymatUrl}
          z={BOARD_CENTER_Z - halfBoardH / 2}
          flipTowardFar
        />
      ) : null}
      {slotElements.map(({ key, position, kind }) => {
        if (kind === 'indicator-near' || kind === 'indicator-far') {
          return (
            <ZonePad
              key={key}
              position={[position.x, 0.053, position.z]}
              geometry={geometries.indicator}
              material={materials.indicator}
            />
          );
        }
        if (kind === 'active') {
          return (
            <ZonePad
              key={key}
              position={[position.x, 0.052, position.z]}
              geometry={geometries.activeSlotFrame}
              material={materials.slotFrame}
            />
          );
        }
        return (
          <ZonePad
            key={key}
            position={[position.x, 0.052, position.z]}
            geometry={geometries.slotFrame}
            material={materials.slotFrame}
          />
        );
      })}
    </group>
  );
}
