import { Vector3 } from 'three';

/**
 * Twinleaf board.html layout constants and zone formulas.
 * Card centers use left/bottom with translate(-50%, 50%) — same as Twinleaf CSS.
 *
 * World mapping: board centered on X at 0 and on Z at {@link TWINLEAF_BOARD_CENTER_Z}
 * (legacy 3D board slab center) so the mat sits under the existing camera lookAt.
 * +Z = near (user), −Z relative to center = far (opponent).
 * CARD_W ≈ 2.5 to match historical mesh width.
 */

/**
 * Uniform scale for the playmat + board-card footprint (not hand Z / camera).
 * 1.5 matched hand card size; then −7.5% (×0.925).
 */
export const TWINLEAF_BOARD_LAYOUT_SCALE = 1.5 * 0.925;

/** Square board edge in world units (Twinleaf boardHeightScale = 1), then layout-scaled. */
export const TWINLEAF_BOARD_W = ((2.5 * 267845) / 36333) * TWINLEAF_BOARD_LAYOUT_SCALE;
export const TWINLEAF_BOARD_H = TWINLEAF_BOARD_W;

/**
 * World Z of the Twinleaf board center (+Z = toward the near hand / bottom of screen).
 */
export const TWINLEAF_BOARD_CENTER_Z = 21.75;

/** cardWidth / boardWidth = 36333/267845 */
export const TWINLEAF_CARD_W = TWINLEAF_BOARD_W * (36333 / 267845);
/** Full card frame 792∶1082 */
export const TWINLEAF_CARD_H = TWINLEAF_CARD_W * (1082 / 792);
export const TWINLEAF_CARD_BORDER = TWINLEAF_CARD_W * (29 / 792);
/** Image inset width (drop-zone / outline footprint). */
export const TWINLEAF_CARD_IMAGE_W = TWINLEAF_CARD_W * (734 / 792);
export const TWINLEAF_CARD_IMAGE_H = TWINLEAF_CARD_IMAGE_W * (1024 / 734);

/** Center emblem diameter = cardHeight × 5/3 */
export const TWINLEAF_EMBLEM_SIZE = TWINLEAF_CARD_H * (5 / 3);

/**
 * Extra mat beyond the Twinleaf layout box (slots stay on {@link TWINLEAF_BOARD_W}×{@link TWINLEAF_BOARD_H}).
 * Twinleaf card centers sit flush with the logical edges (deck/prizes/bench), so the physical
 * slab needs margin or cards read as overlapping the border/trim.
 */
export const TWINLEAF_BOARD_MESH_PAD_X = TWINLEAF_CARD_W * 0.5;
/** Near/far mat margin past the layout box — half the prior 0.325×cardHeight gap under the bench. */
export const TWINLEAF_BOARD_MESH_PAD_Z = TWINLEAF_CARD_H * 0.1625;
/** Physical playmat width (X) — layout width + pad on both sides. */
export const TWINLEAF_BOARD_MESH_W = TWINLEAF_BOARD_W + 2 * TWINLEAF_BOARD_MESH_PAD_X;
/** Physical playmat depth (Z) — layout height + pad on both ends. */
export const TWINLEAF_BOARD_MESH_H = TWINLEAF_BOARD_H + 2 * TWINLEAF_BOARD_MESH_PAD_Z;

/** Card rest height on the board plane. */
export const TWINLEAF_CARD_Y = 0.1;

const BW = TWINLEAF_BOARD_W;
const BH = TWINLEAF_BOARD_H;
const CW = TWINLEAF_CARD_W;
const CH = TWINLEAF_CARD_H;
const BORDER = TWINLEAF_CARD_BORDER;

/** Twinleaf left/bottom fractions (0–1 of board) → world XZ. */
export function twinleafFracToWorld(leftFrac: number, bottomFrac: number, y = TWINLEAF_CARD_Y): Vector3 {
  const x = (leftFrac - 0.5) * BW;
  const z = (0.5 - bottomFrac) * BH + TWINLEAF_BOARD_CENTER_Z;
  return new Vector3(x, y, z);
}

function leftUnits(units: number): number {
  return units / BW;
}

function bottomUnits(units: number): number {
  return units / BH;
}

/** User bench slot i (1-based): left = 100% − cardWidth × (13 − 2i) / 2 */
export function twinleafUserBenchLeftFrac(slot1Based: number): number {
  return 1 - leftUnits(CW * (13 - 2 * slot1Based) / 2);
}

/** Opponent bench slot i (1-based): left = cardWidth × (2i + 1) / 2 */
export function twinleafOpponentBenchLeftFrac(slot1Based: number): number {
  return leftUnits(CW * (2 * slot1Based + 1) / 2);
}

const USER_BENCH_BOTTOM = bottomUnits(CH / 2 + BORDER * 3);
const OPP_BENCH_BOTTOM = 1 - bottomUnits(CH / 2 + BORDER * 2);

export function twinleafUserBenchWorld(slot1Based: number): Vector3 {
  return twinleafFracToWorld(twinleafUserBenchLeftFrac(slot1Based), USER_BENCH_BOTTOM);
}

export function twinleafOpponentBenchWorld(slot1Based: number): Vector3 {
  return twinleafFracToWorld(twinleafOpponentBenchLeftFrac(slot1Based), OPP_BENCH_BOTTOM);
}

/** Build N bench slots (Twinleaf 1..5 pattern; 6–8 continue the same spacing). */
export function twinleafUserBenchRow(count: number): Vector3[] {
  return Array.from({ length: count }, (_, i) => twinleafUserBenchWorld(i + 1));
}

export function twinleafOpponentBenchRow(count: number): Vector3[] {
  // Mirror the near row: the far seat faces the near player, so its slot 0 must sit on
  // the opposite side of the screen (2D board rotates the top half 180° the same way).
  // Columns stay on the Twinleaf opponent grid — only the index → column order flips.
  return Array.from({ length: count }, (_, i) => twinleafOpponentBenchWorld(count - i));
}

/**
 * Twinleaf user prize slot (0-based index 0..5 = prizes 1..6).
 * Odd columns (0,2,4): left = cardWidth/2
 * Even columns (1,3,5): left = cardHeight − cardWidth/2
 *
 * Grid is shifted up by 3×border vs stock Twinleaf so prize 6 (bottom-right)
 * shares the user bench's bottom (Twinleaf prize 6 sat 3×border lower).
 *
 * Twinleaf CSS intentionally fans these with overlap; 3D must lift slots in Y
 * (see prize service) so coplanar meshes do not z-fight.
 */
export function twinleafUserPrizeFrac(index0: number): { left: number; bottom: number } {
  const col = index0 % 2;
  const left = col === 0 ? leftUnits(CW / 2) : leftUnits(CH - CW / 2);
  /** Raise entire prize block so bottom-right aligns with bench. */
  const alignToBench = bottomUnits(BORDER * 3);

  let bottom: number;
  switch (index0) {
    case 0: // prize 1
      bottom = 0.5 - bottomUnits(CW / 2 + CH / 2);
      break;
    case 1: // prize 2
      bottom = 0.5 - bottomUnits(CW / 2 + CH / 2) - bottomUnits(BORDER * 3);
      break;
    case 2: // prize 3
      bottom = (0.5 - bottomUnits(CW + CH / 2)) / 2 + bottomUnits(CH / 2);
      break;
    case 3: // prize 4
      bottom =
        (0.5 - bottomUnits(CW + CH / 2)) / 2 + bottomUnits(CH / 2) - bottomUnits(BORDER * 3);
      break;
    case 4: // prize 5
      bottom = bottomUnits(CH / 2 + BORDER * 3);
      break;
    case 5: // prize 6
    default:
      bottom = bottomUnits(CH / 2);
      break;
  }
  return { left, bottom: bottom + alignToBench };
}

export function twinleafUserPrizeWorld(index0: number): Vector3 {
  const { left, bottom } = twinleafUserPrizeFrac(index0);
  return twinleafFracToWorld(left, bottom);
}

/** Anchor at geometric center of the 6 user prize slots (for APIs that take a base + offsets). */
export function twinleafUserPrizesAnchor(): Vector3 {
  const slots = Array.from({ length: 6 }, (_, i) => twinleafUserPrizeWorld(i));
  const sum = slots.reduce((a, p) => a.add(p), new Vector3());
  return sum.multiplyScalar(1 / 6);
}

export function twinleafUserPrizeOffsetFromAnchor(index0: number, anchor: Vector3): Vector3 {
  return twinleafUserPrizeWorld(index0).sub(anchor);
}

/** Twinleaf-defined user / shared / opponent zones (excluding incomplete opponent piles). */
export function buildTwinleafCoreZones() {
  const userBenchBottom = bottomUnits(CH / 2 + BORDER * 3);
  const cardHalfW = TWINLEAF_CARD_IMAGE_W / 2;
  const meshHalfX = BW / 2 + TWINLEAF_BOARD_MESH_PAD_X;

  const stadium = twinleafFracToWorld(1 - leftUnits((CW * 11) / 2), 0.5);
  const userLostZone = twinleafFracToWorld(leftUnits(CH / 2), 0.5);

  /*
   * Side piles: center in the margin between the outermost bench card and the physical
   * board edge so spacing to the bench equals spacing to the mat edge.
   */
  const userBenchOuter = twinleafUserBenchWorld(5);
  const userSidePileX = (userBenchOuter.x + cardHalfW + meshHalfX) / 2;
  const userDiscard = new Vector3(userSidePileX, TWINLEAF_CARD_Y, twinleafFracToWorld(0.5, userBenchBottom).z);

  // Prizes first — active/deck/supporter Z matches top-left prize (index 0) so card tops align.
  const userPrizeSlots = Array.from({ length: 6 }, (_, i) => twinleafUserPrizeWorld(i));
  // Center the prize block between the physical left edge and stadium (bench-1 column).
  {
    const prizeLeft = Math.min(...userPrizeSlots.map((p) => p.x - cardHalfW));
    const prizeRight = Math.max(...userPrizeSlots.map((p) => p.x + cardHalfW));
    const currentCenter = (prizeLeft + prizeRight) / 2;
    const targetCenter = (-meshHalfX + (stadium.x - cardHalfW)) / 2;
    const shiftX = targetCenter - currentCenter;
    for (const p of userPrizeSlots) {
      p.x += shiftX;
    }
  }
  const oppPrizeSlots = userPrizeSlots.map(
    (p) => new Vector3(-p.x, p.y, 2 * TWINLEAF_BOARD_CENTER_Z - p.z),
  );
  const userPrizeTopLeft = userPrizeSlots[0]!;
  const oppPrizeTopLeft = oppPrizeSlots[0]!;

  const userActive = new Vector3(0, TWINLEAF_CARD_Y, userPrizeTopLeft.z);
  const oppActive = new Vector3(0, TWINLEAF_CARD_Y, oppPrizeTopLeft.z);
  const userDeck = new Vector3(userSidePileX, TWINLEAF_CARD_Y, userActive.z);
  const oppSidePileX = -userSidePileX;
  const oppDiscard = new Vector3(oppSidePileX, TWINLEAF_CARD_Y, twinleafOpponentBenchWorld(1).z);
  const oppDeck = new Vector3(oppSidePileX, TWINLEAF_CARD_Y, oppActive.z);

  // Supporter: midway active↔deck on the near side; far side shares that X (across the board).
  const userSupporter = new Vector3(
    (userActive.x + userDeck.x) / 2,
    TWINLEAF_CARD_Y,
    userActive.z,
  );
  const oppSupporter = new Vector3(userSupporter.x, TWINLEAF_CARD_Y, oppActive.z);

  // Board (trainer drop) — midway between active and board mid toward near/far.
  const userBoard = twinleafFracToWorld(0.5, 0.5 - bottomUnits(CH / 3));
  const oppBoard = twinleafFracToWorld(0.5, 0.5 + bottomUnits(CH / 3));

  const oppLostZone = new Vector3(stadium.x, TWINLEAF_CARD_Y, oppActive.z);

  const userPrizesAnchor = userPrizeSlots
    .reduce((a, p) => a.add(p), new Vector3())
    .multiplyScalar(1 / 6);
  const oppPrizesAnchor = oppPrizeSlots
    .reduce((a, p) => a.add(p), new Vector3())
    .multiplyScalar(1 / 6);

  // Deck boxes: clear of the physical mat (~45° yaw).
  // Half-extent / height come from the OBJ (1.2×4×3) × scale — keep in sync with
  // BOARD3D_DECK_BOX_SCALE in board3d-constants (avoid importing that module here).
  const deckBoxScale = 1.9;
  const deckBoxClearance = CW * 0.75;
  const deckBoxHalfExtentX = Math.hypot(0.6, 1.5) * deckBoxScale;
  const deckBoxX = TWINLEAF_BOARD_MESH_W / 2 + deckBoxClearance + deckBoxHalfExtentX;
  const deckBoxY = 2 * deckBoxScale; // OBJ half-height × scale → sit on the table
  const userDeckBox = new Vector3(-deckBoxX, deckBoxY, userPrizesAnchor.z);
  const oppDeckBox = new Vector3(deckBoxX, deckBoxY, oppPrizesAnchor.z);

  // Hands stay at absolute Z (see BOARD3D_PLAYER_HAND_Z / OPPONENT) — not affected by layout scale.
  const userHand = new Vector3(0, TWINLEAF_CARD_Y, 37);
  const oppHand = new Vector3(0, TWINLEAF_CARD_Y, 4);

  return {
    stadium,
    bottomPlayer: {
      active: userActive,
      supporter: userSupporter,
      bench: twinleafUserBenchRow(8),
      board: userBoard,
      prizes: userPrizesAnchor,
      prizeSlots: userPrizeSlots,
      deckBox: userDeckBox,
      deck: userDeck,
      discard: userDiscard,
      lostZone: userLostZone,
      hand: userHand,
    },
    topPlayer: {
      active: oppActive,
      supporter: oppSupporter,
      bench: twinleafOpponentBenchRow(8),
      board: oppBoard,
      prizes: oppPrizesAnchor,
      prizeSlots: oppPrizeSlots,
      deckBox: oppDeckBox,
      deck: oppDeck,
      discard: oppDiscard,
      lostZone: oppLostZone,
      hand: oppHand,
    },
  };
}

export type TwinleafCoreZones = ReturnType<typeof buildTwinleafCoreZones>;

let cachedZones: TwinleafCoreZones | null = null;

export function getTwinleafCoreZones(): TwinleafCoreZones {
  if (!cachedZones) {
    cachedZones = buildTwinleafCoreZones();
  }
  return cachedZones;
}

/** Lost-zone yaw for the near (user) pile — Twinleaf rotate(-90deg). */
export const TWINLEAF_USER_LOST_ZONE_YAW = -Math.PI / 2;
