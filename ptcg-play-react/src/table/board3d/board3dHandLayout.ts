import { MathUtils, Quaternion, Vector3, type Camera, type PerspectiveCamera } from 'three';

/**
 * Hand-row sizing for the 3D board.
 *
 * Mirrors the Angular hand: the row has a maximum width and the cards sit closer together
 * as the hand grows. The cap is not a pixel value — it follows the live camera, so it
 * adapts to the viewport (desktop, tablet, phone).
 */

/** Fraction of the hand row's on-screen width the fan may fill. */
export const BOARD3D_HAND_ROW_VIEWPORT_FILL = 0.92;
/** The fan never grows wider than the playmat (the 3D equivalent of Angular's fixed hand box). */
export const BOARD3D_HAND_ROW_BOARD_FILL = 1;
/** Narrowest center-to-center gap, as a fraction of card width (keeps a tappable sliver). */
export const BOARD3D_HAND_MIN_SPACING_RATIO = 0.16;
/** Extra world-Y gap between stacked cards beyond the card's own thickness. */
export const BOARD3D_HAND_STACK_CLEARANCE = 0.009;

const scratchCameraPosition = new Vector3();
const scratchCameraRotation = new Quaternion();
const scratchForward = new Vector3();
const scratchDelta = new Vector3();

/**
 * Width of the camera view (world units) on the plane through `point` that faces the camera.
 * Used to size the hand row from the visible screen instead of a fixed pixel width.
 */
export function getVisibleWorldWidthAtPoint(camera: Camera, point: Vector3): number {
  const perspective = camera as PerspectiveCamera;
  if (typeof perspective.fov !== 'number' || !Number.isFinite(perspective.fov)) {
    return 0;
  }

  camera.getWorldPosition(scratchCameraPosition);
  camera.getWorldQuaternion(scratchCameraRotation);
  scratchForward.set(0, 0, -1).applyQuaternion(scratchCameraRotation);

  scratchDelta.copy(point).sub(scratchCameraPosition);
  const depth = Math.abs(scratchDelta.dot(scratchForward));
  if (!Number.isFinite(depth) || depth <= 1e-6) {
    return 0;
  }

  const aspect = Math.max(perspective.aspect, 1e-6);
  const halfHeight = Math.tan(MathUtils.degToRad(perspective.fov) / 2) * depth;
  return 2 * halfHeight * aspect;
}

/**
 * Widest the hand fan may be at `point`: a fraction of the visible viewport width, never
 * wider than the playmat. Returns `boardWidth` when the camera is not usable yet.
 */
export function computeHandRowMaxWidthWorld(
  camera: Camera,
  point: Vector3,
  boardWidth: number,
): number {
  const boardCap = boardWidth * BOARD3D_HAND_ROW_BOARD_FILL;
  const visibleWidth = getVisibleWorldWidthAtPoint(camera, point);
  if (!(visibleWidth > 0)) {
    return boardCap;
  }
  return Math.min(visibleWidth * BOARD3D_HAND_ROW_VIEWPORT_FILL, boardCap);
}

/**
 * Center-to-center spacing for `count` cards. Starts at `preferredSpacing` and tightens
 * until the row fits `maxRowWidth`. Cards may overlap; callers use {@link computeHandStackStep}
 * to keep overlapping planes from clipping.
 */
export function computeHandRowSpacing(
  count: number,
  preferredSpacing: number,
  cardWidth: number,
  maxRowWidth: number,
): number {
  if (count <= 1 || !(maxRowWidth > 0)) {
    return preferredSpacing;
  }
  const fittedSpacing = (maxRowWidth - cardWidth) / (count - 1);
  const minSpacing = cardWidth * BOARD3D_HAND_MIN_SPACING_RATIO;
  return Math.max(minSpacing, Math.min(preferredSpacing, fittedSpacing));
}

/**
 * World-Y step between cards in the row. Each later card sits slightly higher so overlapping
 * cards never share a plane (no z-fighting or clipped edges in 3D).
 */
export function computeHandStackStep(cardDepth: number, scale: number): number {
  return Math.max(0.001, cardDepth * scale + BOARD3D_HAND_STACK_CLEARANCE);
}

/** Total world width of a laid-out row. */
export function computeHandRowWidth(count: number, spacing: number, cardWidth: number): number {
  if (count <= 0) {
    return 0;
  }
  return (count - 1) * spacing + cardWidth;
}
