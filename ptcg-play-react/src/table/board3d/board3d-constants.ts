import {
  TWINLEAF_CARD_IMAGE_H,
  TWINLEAF_CARD_IMAGE_W,
  TWINLEAF_EMBLEM_SIZE,
} from './twinleafBoardLayout';

/** Grid overlay Y — below cards so grid appears underneath */
export const BOARD_3D_GRID_Y = 0.1;
/** Twinleaf emblem: below tool overlays (~0.07–0.08) so center Active tools aren't occluded */
export const BOARD_3D_CENTER_EMBLEM_Y = 0.068;
/** Diameter — Twinleaf `#twinleaf:after` uses cardHeight × 5/3 */
export const BOARD_3D_CENTER_EMBLEM_SIZE = TWINLEAF_EMBLEM_SIZE;
/** Match bench / slot outline ribbon thickness */
export const BOARD_3D_BENCH_OUTLINE_THICKNESS = 0.02;
/** Grid overlay + non-bench slot ribbons (white). */
export const BOARD_3D_BENCH_OUTLINE_COLOR = 0xffffff;
/** Idle visibility for bench slot / bench-general drop planes — must be > 0 or bench reads as empty. */
export const BOARD_3D_BENCH_DROP_ZONE_IDLE_OPACITY = 0.14;
/** Idle visibility for the large bench-general drop plane behind the row. */
export const BOARD_3D_BENCH_GENERAL_DROP_ZONE_IDLE_OPACITY = 0.09;

/** Imperative deck bulk meshes: exclude from raycast lists ({@link Board3dInteractionService.updateInteractiveObjects}). */
export const BOARD3D_DECK_BULK_VISUAL_UD = 'deckBulkVisualOnly' as const;

/** Pokémon card slot footprint — same as rendered board card / Twinleaf image inset. */
export const BOARD3D_CARD_SLOT_BASE_WIDTH = TWINLEAF_CARD_IMAGE_W;
export const BOARD3D_CARD_SLOT_BASE_HEIGHT = TWINLEAF_CARD_IMAGE_H;

/** Active Pokémon render / slot scale vs bench and other board cards. */
export const BOARD3D_ACTIVE_SCALE = 1.3;

/**
 * Resting hand-card scale vs the shared card mesh.
 * Board layout is already {@link TWINLEAF_BOARD_LAYOUT_SCALE}, so scale 1 matches board cards.
 */
export const BOARD3D_HAND_SCALE = 1.3;
/** Far (opponent) hand — slightly smaller than the near hand. */
export const BOARD3D_OPPONENT_HAND_SCALE = 1.15;
/** Lifted / dragged hand card — same relative bump as the old 1.3 vs 1.1. */
export const BOARD3D_HAND_DRAG_SCALE = BOARD3D_HAND_SCALE * (1.3 / 1.1);

/**
 * Deck-box OBJ is 1.2 × 4.0 × 3.0 (W×H×D). Board scale relative to the unscaled model.
 */
export const BOARD3D_DECK_BOX_SCALE = 1.9;
/** OBJ half-height (Y) at scale 1 — used to sit the box on the table. */
export const BOARD3D_DECK_BOX_HALF_HEIGHT = 2;
/** Approx horizontal half-extent of the yawed box footprint at scale 1. */
export const BOARD3D_DECK_BOX_FOOTPRINT_HALF = Math.hypot(0.6, 1.5);

/**
 * Drop-zone hit targets vs card footprint (~35% larger — middle of requested 30–40%).
 * Used by {@link Board3dDropZone} defaults, active/supporter/stadium zones, and non-bench slot outlines.
 */
export const BOARD3D_DROP_ZONE_TARGET_SCALE = 1.35;

/**
 * Bench slot drop targets — tighter than other slots so drags must land on the spot.
 * Blue bench slot outlines use the same dimensions for visualization.
 */
export const BOARD3D_BENCH_DROP_ZONE_TARGET_SCALE = 1.0;
export const BOARD3D_BENCH_DROP_ZONE_WIDTH =
  BOARD3D_CARD_SLOT_BASE_WIDTH * BOARD3D_BENCH_DROP_ZONE_TARGET_SCALE;
export const BOARD3D_BENCH_DROP_ZONE_HEIGHT =
  BOARD3D_CARD_SLOT_BASE_HEIGHT * BOARD3D_BENCH_DROP_ZONE_TARGET_SCALE;

/** Snap radius when resolving drags to small zones (active, supporter, stadium). */
export const BOARD3D_DROP_ZONE_SNAP_DISTANCE =
  (TWINLEAF_CARD_IMAGE_H) * BOARD3D_DROP_ZONE_TARGET_SCALE;

/**
 * Stadium drop plane vs other slot-sized targets (same base × {@link BOARD3D_DROP_ZONE_TARGET_SCALE}).
 * Extra multiplier because stadium is shared and often aimed from both sides.
 */
export const BOARD3D_STADIUM_DROP_ZONE_EXTRA_SCALE = 1.55;
