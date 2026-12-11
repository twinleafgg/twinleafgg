import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import {
  BOARD3D_HAND_MIN_SPACING_RATIO,
  BOARD3D_HAND_ROW_BOARD_FILL,
  BOARD3D_HAND_ROW_VIEWPORT_FILL,
  computeHandRowMaxWidthWorld,
  computeHandRowSpacing,
  computeHandRowWidth,
  computeHandStackStep,
  getVisibleWorldWidthAtPoint,
} from './board3dHandLayout';

const CARD_WIDTH = 4.18;
const PREFERRED_SPACING = 5.74;

function cameraAt(): PerspectiveCamera {
  const camera = new PerspectiveCamera(31, 16 / 9, 0.1, 2000);
  camera.position.set(0, 50.35, 46.85);
  camera.lookAt(0, 0, 25.25);
  camera.updateMatrixWorld(true);
  return camera;
}

describe('board3dHandLayout', () => {
  it('measures the visible width at the hand row from the camera', () => {
    const camera = cameraAt();
    const width = getVisibleWorldWidthAtPoint(camera, new Vector3(0, 0.1, 39.25));
    expect(width).toBeGreaterThan(40);
    expect(width).toBeLessThan(60);
  });

  it('caps the fan at the playmat width even when the viewport is wider', () => {
    const camera = cameraAt();
    const maxWidth = computeHandRowMaxWidthWorld(camera, new Vector3(0, 0.1, 39.25), 29);
    expect(maxWidth).toBeCloseTo(29 * BOARD3D_HAND_ROW_BOARD_FILL, 6);
  });

  it('follows a narrow portrait viewport instead of the playmat cap', () => {
    const camera = new PerspectiveCamera(31, 0.5, 0.1, 2000);
    camera.position.set(0, 56, 26.25);
    camera.lookAt(0, 0, 21.75);
    camera.updateMatrixWorld(true);
    const point = new Vector3(0, 0.1, 39.25);
    const visible = getVisibleWorldWidthAtPoint(camera, point);
    const maxWidth = computeHandRowMaxWidthWorld(camera, point, 29);
    expect(maxWidth).toBeCloseTo(visible * BOARD3D_HAND_ROW_VIEWPORT_FILL, 6);
    expect(maxWidth).toBeLessThan(29);
  });

  it('keeps preferred spacing for a small hand', () => {
    const spacing = computeHandRowSpacing(5, PREFERRED_SPACING, CARD_WIDTH, 29);
    expect(spacing).toBeCloseTo(PREFERRED_SPACING, 6);
  });

  it('tightens spacing as the hand grows until the row fits the cap', () => {
    const small = computeHandRowSpacing(8, PREFERRED_SPACING, CARD_WIDTH, 29);
    const large = computeHandRowSpacing(20, PREFERRED_SPACING, CARD_WIDTH, 29);
    expect(small).toBeGreaterThan(large);
    expect(computeHandRowWidth(20, large, CARD_WIDTH)).toBeLessThanOrEqual(29 + 1e-6);
    expect(large).toBeGreaterThanOrEqual(CARD_WIDTH * BOARD3D_HAND_MIN_SPACING_RATIO);
  });

  it('stacks overlapping cards above the card thickness so models do not clip', () => {
    const step = computeHandStackStep(0.02, 1.3);
    expect(step).toBeGreaterThan(0.02 * 1.3);
  });
});
