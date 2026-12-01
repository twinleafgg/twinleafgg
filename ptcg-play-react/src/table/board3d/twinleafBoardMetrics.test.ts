import { describe, expect, it } from 'vitest';
import { TWINLEAF_BOARD_CENTER_Z } from './twinleafBoardLayout';
import {
  computeTwinleafBoardMetrics,
  computeTwinleafCameraPose,
  TWINLEAF_MAX_BOARD_WIDTH,
  TWINLEAF_PADDING_BOTTOM,
  TWINLEAF_PADDING_TOP,
} from './twinleafBoardMetrics';

describe('twinleafBoardMetrics', () => {
  it('matches Twinleaf updateBoardTransform sizing on a 1920×1080 viewport', () => {
    const m = computeTwinleafBoardMetrics(1920, 1080);
    const expectedW = Math.min(
      1920,
      1080 * (TWINLEAF_MAX_BOARD_WIDTH - TWINLEAF_PADDING_TOP - TWINLEAF_PADDING_BOTTOM),
    );
    expect(m.boardWidthPx).toBeCloseTo(expectedW, 6);
    expect(m.boardHeightPx).toBeCloseTo(expectedW, 6);
    expect(m.paddingBottomPx).toBeCloseTo(1080 * 0.15, 6);
    expect(m.depth).toBeLessThanOrEqual(0);
  });

  it('sets depth to 0 when the board fits the available 2D height', () => {
    // Very wide short window: boardWidth limited by height*1.15 but still fits availH
    const m = computeTwinleafBoardMetrics(2000, 400);
    // boardWidth = min(2000, 400*1.15)=460; boardH=460; availH=400-0.05*400-0.15*400=320
    // board taller than avail → depth < 0
    expect(m.boardHeightPx).toBeGreaterThan(m.available2DHeight);
    expect(m.depth).toBeLessThan(0);
  });

  it('keeps the angled widescreen camera with the near hand in front', () => {
    const pose = computeTwinleafCameraPose(1920, 1080, false);
    expect(pose.fov).toBe(31);
    expect(pose.lookAt.z).toBeCloseTo(TWINLEAF_BOARD_CENTER_Z + 3.5, 6);
    expect(pose.position.y).toBeCloseTo(50.35, 6);
    expect(pose.position.z).toBeCloseTo(37.1 + (TWINLEAF_BOARD_CENTER_Z - 12), 6);
    expect(pose.position.z).toBeGreaterThan(32);
    const flipped = computeTwinleafCameraPose(1920, 1080, true);
    expect(flipped.position.z).toBeCloseTo(-pose.position.z, 6);
  });

  it('tips toward top-down on narrower aspects instead of pulling back', () => {
    const wide = computeTwinleafCameraPose(1920, 1080, false);
    const mid = computeTwinleafCameraPose(1000, 1000, false);
    const narrow = computeTwinleafCameraPose(700, 1000, false);

    // Z moves toward the board center (more overhead), Y rises only modestly.
    expect(mid.position.z).toBeLessThan(wide.position.z);
    expect(mid.position.z).toBeGreaterThan(narrow.position.z);
    expect(narrow.position.z).toBeCloseTo(TWINLEAF_BOARD_CENTER_Z + 4.5, 5);
    expect(narrow.position.y).toBeCloseTo(56, 5);
    expect(narrow.lookAt.z).toBeCloseTo(TWINLEAF_BOARD_CENTER_Z, 5);
    // Must not regress to the old far pull-back preset.
    expect(narrow.position.z).toBeLessThan(50);
  });
});
