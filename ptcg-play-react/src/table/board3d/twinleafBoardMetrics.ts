import { TWINLEAF_BOARD_CENTER_Z } from './twinleafBoardLayout';

/** Twinleaf board.html updateBoardTransform defaults. */
export const TWINLEAF_PADDING_TOP = 0.05;
export const TWINLEAF_PADDING_BOTTOM = 0.15;
export const TWINLEAF_MAX_BOARD_WIDTH = 1.35;
export const TWINLEAF_BOARD_HEIGHT_SCALE = 1;
/** Match prior 3D FOV; framing distance absorbs Twinleaf fill ratio. */
export const TWINLEAF_CAMERA_FOV_DEG = 31;

export type TwinleafBoardMetrics = {
  windowWidth: number;
  windowHeight: number;
  boardWidthPx: number;
  boardHeightPx: number;
  paddingTopPx: number;
  paddingBottomPx: number;
  available2DHeight: number;
  offsetX: number;
  offsetY: number;
  /** Twinleaf --board-depth-transform (≤ 0). */
  depth: number;
  /** boardWidthPx / windowWidth — fraction of viewport the board bottom spans. */
  fillFraction: number;
};

/**
 * Port of Twinleaf `updateBoardTransform()` sizing (pixel footprint + depth).
 */
export function computeTwinleafBoardMetrics(
  windowWidth: number,
  windowHeight: number,
): TwinleafBoardMetrics {
  const W = Math.max(windowWidth, 1);
  const H = Math.max(windowHeight, 1);
  const boardWidthPx = Math.min(
    W,
    H *
      (TWINLEAF_MAX_BOARD_WIDTH / TWINLEAF_BOARD_HEIGHT_SCALE -
        TWINLEAF_PADDING_TOP -
        TWINLEAF_PADDING_BOTTOM),
  );
  const boardHeightPx = boardWidthPx * TWINLEAF_BOARD_HEIGHT_SCALE;
  const paddingTopPx = TWINLEAF_PADDING_TOP * H;
  const paddingBottomPx = TWINLEAF_PADDING_BOTTOM * H;
  const available2DHeight = H - paddingTopPx - paddingBottomPx;
  const offsetX = (W - boardWidthPx) / 2;
  const offsetY = Math.min(0, (boardHeightPx - available2DHeight) / 2) - paddingBottomPx;
  const depth = Math.min(
    0,
    (available2DHeight - boardHeightPx) / (available2DHeight * boardHeightPx),
  );

  return {
    windowWidth: W,
    windowHeight: H,
    boardWidthPx,
    boardHeightPx,
    paddingTopPx,
    paddingBottomPx,
    available2DHeight,
    offsetX,
    offsetY,
    depth,
    fillFraction: boardWidthPx / W,
  };
}

export type TwinleafCameraPose = {
  fov: number;
  position: { x: number; y: number; z: number };
  lookAt: { x: number; y: number; z: number };
};

/**
 * Extra lookAt / cam Z toward the near hand. Keep at 0 so the far hand can peek
 * without being pulled down onto the playmat.
 */
const NEAR_HAND_FRAME_BIAS = 0;
/** Board-relative aim for the angled widescreen view. */
const WIDE_LOOK_AT_Z = TWINLEAF_BOARD_CENTER_Z + 3.5 + NEAR_HAND_FRAME_BIAS;
/** Widescreen angled camera (aspect ≥ {@link CAMERA_WIDE_ASPECT}). */
const WIDE_CAM = {
  y: 50.35,
  z: 37.1 + (TWINLEAF_BOARD_CENTER_Z - 12) + NEAR_HAND_FRAME_BIAS,
};

/**
 * Narrow / portrait end of the blend: nearly top-down.
 * Slight Z offset keeps Three.js lookAt stable with world-up (avoids straight-down singularity)
 * and leaves a hint of near-hand preference. Height stays close to the wide view's distance
 * so the board does not shrink the way the old pull-back preset did.
 */
const TOPDOWN_LOOK_AT_Z = TWINLEAF_BOARD_CENTER_Z + NEAR_HAND_FRAME_BIAS;
const TOPDOWN_CAM = {
  y: 56,
  /** Small near-side offset from lookAt (~5° from vertical). */
  z: TOPDOWN_LOOK_AT_Z + 4.5,
};

/** Aspect at / above which the camera stays fully angled (widescreen). */
const CAMERA_WIDE_ASPECT = 1.6;
/** Aspect at / below which the camera is fully top-down. */
const CAMERA_TOPDOWN_ASPECT = 0.85;

function smoothstep01(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/**
 * Angled widescreen at wide aspects; smoothly tips toward top-down as the viewport
 * narrows, instead of pulling the camera back and shrinking the board.
 */
export function computeTwinleafCameraPose(
  windowWidth: number,
  windowHeight: number,
  isUpsideDown = false,
): TwinleafCameraPose {
  const aspect = Math.max(windowWidth, 1) / Math.max(windowHeight, 1);
  const span = CAMERA_WIDE_ASPECT - CAMERA_TOPDOWN_ASPECT;
  const topDownT = smoothstep01((CAMERA_WIDE_ASPECT - aspect) / span);

  const y = WIDE_CAM.y + (TOPDOWN_CAM.y - WIDE_CAM.y) * topDownT;
  const z = WIDE_CAM.z + (TOPDOWN_CAM.z - WIDE_CAM.z) * topDownT;
  const lookZ = WIDE_LOOK_AT_Z + (TOPDOWN_LOOK_AT_Z - WIDE_LOOK_AT_Z) * topDownT;

  const zSign = isUpsideDown ? -1 : 1;

  return {
    fov: TWINLEAF_CAMERA_FOV_DEG,
    position: { x: 0, y, z: z * zSign },
    lookAt: { x: 0, y: 0, z: lookZ * zSign },
  };
}
