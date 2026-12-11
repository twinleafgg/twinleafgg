import { describe, expect, it } from 'vitest';
import {
  TWINLEAF_BOARD_CENTER_Z,
  TWINLEAF_BOARD_H,
  TWINLEAF_BOARD_LAYOUT_SCALE,
  TWINLEAF_BOARD_MESH_H,
  TWINLEAF_BOARD_MESH_PAD_X,
  TWINLEAF_BOARD_MESH_W,
  TWINLEAF_BOARD_W,
  TWINLEAF_CARD_BORDER,
  TWINLEAF_CARD_H,
  TWINLEAF_CARD_IMAGE_W,
  TWINLEAF_CARD_W,
  TWINLEAF_EMBLEM_SIZE,
  twinleafFracToWorld,
  twinleafOpponentBenchLeftFrac,
  twinleafOpponentBenchRow,
  twinleafUserBenchLeftFrac,
  twinleafUserBenchRow,
  twinleafUserPrizeFrac,
  getTwinleafCoreZones,
} from './twinleafBoardLayout';

describe('twinleafBoardLayout', () => {
  it('keeps base card width ≈ 2.5× layout scale and Twinleaf aspect', () => {
    expect(TWINLEAF_CARD_W).toBeCloseTo(2.5 * TWINLEAF_BOARD_LAYOUT_SCALE, 6);
    expect(TWINLEAF_CARD_H / TWINLEAF_CARD_W).toBeCloseTo(1082 / 792, 6);
    expect(TWINLEAF_CARD_W / TWINLEAF_BOARD_W).toBeCloseTo(36333 / 267845, 10);
    expect(TWINLEAF_EMBLEM_SIZE).toBeCloseTo(TWINLEAF_CARD_H * (5 / 3), 6);
  });

  it('maps board center and corners correctly', () => {
    const c = twinleafFracToWorld(0.5, 0.5);
    expect(c.x).toBeCloseTo(0, 6);
    expect(c.z).toBeCloseTo(TWINLEAF_BOARD_CENTER_Z, 6);

    const nearRight = twinleafFracToWorld(1, 0);
    expect(nearRight.x).toBeCloseTo(TWINLEAF_BOARD_W / 2, 6);
    expect(nearRight.z).toBeCloseTo(TWINLEAF_BOARD_H / 2 + TWINLEAF_BOARD_CENTER_Z, 6);
  });

  it('matches Twinleaf user bench left multipliers (5.5 … 1.5 × cardWidth from right)', () => {
    for (let i = 1; i <= 5; i++) {
      const expectedLeft = 1 - (TWINLEAF_CARD_W * (13 - 2 * i)) / 2 / TWINLEAF_BOARD_W;
      expect(twinleafUserBenchLeftFrac(i)).toBeCloseTo(expectedLeft, 10);
    }
  });

  it('matches Twinleaf opponent bench left multipliers (1.5 … 5.5 × cardWidth)', () => {
    for (let i = 1; i <= 5; i++) {
      const expectedLeft = (TWINLEAF_CARD_W * (2 * i + 1)) / 2 / TWINLEAF_BOARD_W;
      expect(twinleafOpponentBenchLeftFrac(i)).toBeCloseTo(expectedLeft, 10);
    }
  });

  it('mirrors the opponent bench across the board so each seat keeps slot 0 on its own side', () => {
    const user = twinleafUserBenchRow(5);
    const opponent = twinleafOpponentBenchRow(5);
    expect(user).toHaveLength(5);
    expect(opponent).toHaveLength(5);
    for (let i = 0; i < 5; i++) {
      // Far seat faces the near player: slot i must sit opposite the near player's slot i,
      // the same way the 2D board rotates the top half 180°.
      expect(opponent[i]!.x).toBeCloseTo(-user[i]!.x, 6);
    }
    // Slot 0 and slot 4 swap screen sides between seats.
    expect(opponent[0]!.x).toBeGreaterThan(0);
    expect(user[0]!.x).toBeLessThan(0);
  });

  it('matches Twinleaf prize column/nudge with bench-aligned bottom row', () => {
    const align = (TWINLEAF_CARD_BORDER * 3) / TWINLEAF_BOARD_H;
    const p1 = twinleafUserPrizeFrac(0);
    expect(p1.left).toBeCloseTo(TWINLEAF_CARD_W / 2 / TWINLEAF_BOARD_W, 10);
    expect(p1.bottom).toBeCloseTo(
      0.5 - (TWINLEAF_CARD_W / 2 + TWINLEAF_CARD_H / 2) / TWINLEAF_BOARD_H + align,
      10,
    );

    const p2 = twinleafUserPrizeFrac(1);
    expect(p2.left).toBeCloseTo((TWINLEAF_CARD_H - TWINLEAF_CARD_W / 2) / TWINLEAF_BOARD_W, 10);
    expect(p2.bottom).toBeCloseTo(p1.bottom - (TWINLEAF_CARD_BORDER * 3) / TWINLEAF_BOARD_H, 10);

    const p6 = twinleafUserPrizeFrac(5);
    expect(p6.left).toBeCloseTo(p2.left, 10);
    expect(p6.bottom).toBeCloseTo(
      (TWINLEAF_CARD_H / 2 + TWINLEAF_CARD_BORDER * 3) / TWINLEAF_BOARD_H,
      10,
    );
  });

  it('places stadium on user bench-1 X and board midline', () => {
    const z = getTwinleafCoreZones();
    expect(z.stadium.x).toBeCloseTo(z.bottomPlayer.bench[0]!.x, 6);
    expect(z.stadium.z).toBeCloseTo(TWINLEAF_BOARD_CENTER_Z, 6);
    expect(z.bottomPlayer.supporter.x).toBeCloseTo(
      (z.bottomPlayer.active.x + z.bottomPlayer.deck.x) / 2,
      6,
    );
    expect(z.bottomPlayer.supporter.z).toBeCloseTo(z.bottomPlayer.active.z, 6);
    expect(z.topPlayer.supporter.x).toBeCloseTo(z.bottomPlayer.supporter.x, 6);
    expect(z.topPlayer.supporter.z).toBeCloseTo(z.topPlayer.active.z, 6);
  });

  it('aligns discard with bench and deck with active', () => {
    const z = getTwinleafCoreZones();
    expect(z.bottomPlayer.discard.z).toBeCloseTo(z.bottomPlayer.bench[0]!.z, 6);
    expect(z.bottomPlayer.deck.z).toBeCloseTo(z.bottomPlayer.active.z, 6);
    expect(z.topPlayer.discard.z).toBeCloseTo(z.topPlayer.bench[0]!.z, 6);
    expect(z.topPlayer.deck.z).toBeCloseTo(z.topPlayer.active.z, 6);
  });

  it('aligns active/deck/supporter tops with the top-left prize', () => {
    const z = getTwinleafCoreZones();
    expect(z.bottomPlayer.active.z).toBeCloseTo(z.bottomPlayer.prizeSlots[0]!.z, 6);
    expect(z.bottomPlayer.deck.z).toBeCloseTo(z.bottomPlayer.prizeSlots[0]!.z, 6);
    expect(z.bottomPlayer.supporter.z).toBeCloseTo(z.bottomPlayer.prizeSlots[0]!.z, 6);
    expect(z.topPlayer.active.z).toBeCloseTo(
      2 * TWINLEAF_BOARD_CENTER_Z - z.bottomPlayer.prizeSlots[0]!.z,
      6,
    );
  });

  it('centers deck/discard and prizes between bench and board edge', () => {
    const z = getTwinleafCoreZones();
    const cardHalf = TWINLEAF_CARD_IMAGE_W / 2;
    const meshHalf = TWINLEAF_BOARD_W / 2 + TWINLEAF_BOARD_MESH_PAD_X;
    const benchRight = z.bottomPlayer.bench[4]!.x + cardHalf;
    expect(z.bottomPlayer.deck.x).toBeCloseTo((benchRight + meshHalf) / 2, 6);
    expect(z.bottomPlayer.discard.x).toBeCloseTo(z.bottomPlayer.deck.x, 6);
    expect(z.topPlayer.deck.x).toBeCloseTo(-z.bottomPlayer.deck.x, 6);

    const prizeLeft = Math.min(...z.bottomPlayer.prizeSlots.map((p) => p.x - cardHalf));
    const prizeRight = Math.max(...z.bottomPlayer.prizeSlots.map((p) => p.x + cardHalf));
    const prizeCenter = (prizeLeft + prizeRight) / 2;
    const stadiumLeft = z.stadium.x - cardHalf;
    expect(prizeCenter).toBeCloseTo((-meshHalf + stadiumLeft) / 2, 6);
  });

  it('grows only the physical mat beyond the Twinleaf layout box', () => {
    expect(TWINLEAF_BOARD_MESH_W).toBeGreaterThan(TWINLEAF_BOARD_W);
    expect(TWINLEAF_BOARD_MESH_H).toBeGreaterThan(TWINLEAF_BOARD_H);
    expect(TWINLEAF_BOARD_MESH_W - TWINLEAF_BOARD_W).toBeCloseTo(TWINLEAF_CARD_W, 6);
    expect(TWINLEAF_BOARD_MESH_H - TWINLEAF_BOARD_H).toBeCloseTo(2 * TWINLEAF_CARD_H * 0.1625, 6);
  });

  it('scales the board layout without depending on camera zoom', () => {
    expect(TWINLEAF_BOARD_LAYOUT_SCALE).toBeCloseTo(1.5 * 0.925, 10);
    expect(TWINLEAF_CARD_W).toBeCloseTo(2.5 * TWINLEAF_BOARD_LAYOUT_SCALE, 6);
  });

  it('places the board center toward the near hand', () => {
    expect(TWINLEAF_BOARD_CENTER_Z).toBe(21.75);
  });

  it('keeps deck boxes outside the physical mat', () => {
    const z = getTwinleafCoreZones();
    const meshHalfX = TWINLEAF_BOARD_MESH_W / 2;
    expect(z.bottomPlayer.deckBox.x).toBeLessThan(-meshHalfX - 1.5);
    expect(z.topPlayer.deckBox.x).toBeGreaterThan(meshHalfX + 1.5);
  });
});
