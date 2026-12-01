import { Vector3 } from 'three';
import {
  ZONE_POSITIONS,
  ORIGINAL_BENCH_POSITIONS,
  getPrizeSlotWorld,
} from './board-3d-zone-positions';
import { BOARD3D_DROP_ZONE_SNAP_DISTANCE } from './board3d-constants';
import { BOARD3D_CARD_WIDTH } from './board3dCardShared';
import { HAND_DRAW_STAGE_SCALE } from './services/board-3d-animation.service';
import { computeTwinleafCameraPose, type TwinleafCameraPose } from './twinleafBoardMetrics';

/**
 * Camera configuration for Twinleaf continuous framing
 */
export interface CameraConfig {
  /** Field of view in degrees */
  fov: number;
  /** Camera position */
  position: { x: number; y: number; z: number };
  /** Look at target */
  lookAt: { x: number; y: number; z: number };
}

/**
 * Zone positions structure matching the current ZONE_POSITIONS format
 */
export interface ZonePositions {
  stadium: Vector3;
  bottomPlayer: {
    active: Vector3;
    supporter: Vector3;
    bench: Vector3[];
    board: Vector3;
    prizes: Vector3;
    deck: Vector3;
    discard: Vector3;
    lostZone: Vector3;
    deckBox?: Vector3;
    hand?: Vector3;
  };
  topPlayer: {
    active: Vector3;
    supporter: Vector3;
    bench: Vector3[];
    board: Vector3;
    prizes: Vector3;
    deck: Vector3;
    discard: Vector3;
    lostZone: Vector3;
    deckBox?: Vector3;
    hand?: Vector3;
  };
}

/**
 * Original bench positions for 8-spot benches
 */
export interface OriginalBenchPositions {
  bottomPlayer: Vector3[];
  topPlayer: Vector3[];
}

/**
 * Complete board configuration (zones are Twinleaf-invariant; camera is continuous).
 */
export interface Board3dConfig {
  camera: CameraConfig;
  zonePositions: ZonePositions;
  originalBenchPositions: OriginalBenchPositions;
  snapDistance: number;
}

/**
 * Aspect ratio category — retained for callers; Twinleaf framing no longer branches on it.
 */
export type AspectRatioCategory = 'widescreen' | 'standard' | 'mobile';

/**
 * Determine the aspect ratio category based on aspect ratio value
 * @param aspect Aspect ratio (width / height)
 * @returns Aspect ratio category
 */
export function getAspectRatioCategory(aspect: number): AspectRatioCategory {
  if (aspect >= 1.6) {
    return 'widescreen';
  } else if (aspect >= 0.8) {
    return 'standard';
  } else {
    return 'mobile';
  }
}

/**
 * Board config for a viewport. Zones are fixed Twinleaf layout; camera uses
 * Twinleaf updateBoardTransform sizing when width/height are provided.
 */
export function getBoardConfig(
  aspectOrWidth: number,
  height?: number,
): Board3dConfig {
  let camera: TwinleafCameraPose;
  if (height !== undefined && height > 0) {
    camera = computeTwinleafCameraPose(aspectOrWidth, height, false);
  } else {
    // Legacy: aspect-only callers — synthesize a 1080p-tall viewport from aspect.
    const h = 1080;
    const w = Math.max(1, aspectOrWidth) * h;
    camera = computeTwinleafCameraPose(w, h, false);
  }

  return {
    camera,
    zonePositions: ZONE_POSITIONS,
    originalBenchPositions: ORIGINAL_BENCH_POSITIONS,
    snapDistance: BOARD3D_DROP_ZONE_SNAP_DISTANCE,
  };
}

/**
 * Get camera configuration for a viewport (Twinleaf continuous framing).
 * Prefer passing canvas width/height; aspect-only still works via 1080p synthesis.
 */
export function getCameraConfig(
  aspectOrWidth: number,
  isUpsideDownOrHeight: boolean | number = false,
  maybeUpsideDown?: boolean,
): CameraConfig {
  let width: number;
  let height: number;
  let isUpsideDown: boolean;

  if (typeof isUpsideDownOrHeight === 'number') {
    width = aspectOrWidth;
    height = isUpsideDownOrHeight;
    isUpsideDown = maybeUpsideDown ?? false;
  } else {
    const aspect = Math.max(aspectOrWidth, 1e-6);
    height = 1080;
    width = aspect * height;
    isUpsideDown = isUpsideDownOrHeight;
  }

  return computeTwinleafCameraPose(width, height, isUpsideDown);
}

/**
 * World point for deck→stage draw flight: centered on the camera look target so draws stay on-screen.
 */
export function getDrawFlightStageCenterWorld(
  aspectOrWidth: number,
  isUpsideDownOrHeight: boolean | number = false,
  maybeUpsideDown?: boolean,
): Vector3 {
  const cfg = getCameraConfig(aspectOrWidth, isUpsideDownOrHeight, maybeUpsideDown);
  return new Vector3(cfg.lookAt.x, cfg.lookAt.y + 10, cfg.lookAt.z);
}

/** World position for a bottom-player prize slot (0–5), Twinleaf formulas. */
export function getBottomPrizeSlotWorld(_aspect: number, gridIndex: number): Vector3 {
  return getPrizeSlotWorld('bottomPlayer', gridIndex);
}

/** World position for a top-player prize slot (0–5), mirrored Twinleaf grid. */
export function getTopPrizeSlotWorld(_aspect: number, gridIndex: number): Vector3 {
  return getPrizeSlotWorld('topPlayer', gridIndex);
}

/**
 * Max total world-space width for a centered row of staged draw cards (margin inside the frustum).
 * Reserves space for deck-flight stage scale (see HAND_DRAW_STAGE_SCALE in board-3d-animation.service).
 */
export function getMaxDrawStageRowWidthWorld(
  aspectOrWidth: number,
  isUpsideDownOrHeight: boolean | number = false,
  maybeUpsideDown?: boolean,
): number {
  let aspect: number;
  let cfg: CameraConfig;
  if (typeof isUpsideDownOrHeight === 'number') {
    aspect = aspectOrWidth / Math.max(isUpsideDownOrHeight, 1e-6);
    cfg = getCameraConfig(aspectOrWidth, isUpsideDownOrHeight, maybeUpsideDown);
  } else {
    aspect = Math.max(aspectOrWidth, 1e-6);
    cfg = getCameraConfig(aspect, isUpsideDownOrHeight);
  }
  const stage = new Vector3(cfg.lookAt.x, cfg.lookAt.y + 10, cfg.lookAt.z);
  const cam = new Vector3(cfg.position.x, cfg.position.y, cfg.position.z);
  const dist = cam.distanceTo(stage);
  const vRad = (cfg.fov * Math.PI) / 180;
  const hRad = 2 * Math.atan(aspect * Math.tan(vRad / 2));
  const fullWidth = 2 * dist * Math.tan(hRad / 2);
  const cardHalfWidth = (BOARD3D_CARD_WIDTH * HAND_DRAW_STAGE_SCALE) / 2;
  return Math.max(6, fullWidth * 0.62 - 2 * cardHalfWidth);
}
