import { Vector3 } from 'three';
import { PlayerType } from 'ptcg-server';
import { BOARD3D_DROP_ZONE_SNAP_DISTANCE } from './board3d-constants';
import {
  getTwinleafCoreZones,
  twinleafOpponentBenchRow,
  twinleafUserBenchRow,
  TWINLEAF_CARD_Y,
} from './twinleafBoardLayout';

const core = getTwinleafCoreZones();

/**
 * Twinleaf-exact zone positions (world XZ, board centered at origin).
 * Zone fractions are viewport-invariant; responsiveness is camera-only.
 */
export const ZONE_POSITIONS = {
  stadium: core.stadium.clone(),

  bottomPlayer: {
    active: core.bottomPlayer.active.clone(),
    supporter: core.bottomPlayer.supporter.clone(),
    bench: core.bottomPlayer.bench.map((v) => v.clone()),
    board: core.bottomPlayer.board.clone(),
    prizes: core.bottomPlayer.prizes.clone(),
    deckBox: core.bottomPlayer.deckBox.clone(),
    deck: core.bottomPlayer.deck.clone(),
    discard: core.bottomPlayer.discard.clone(),
    lostZone: core.bottomPlayer.lostZone.clone(),
    hand: core.bottomPlayer.hand.clone(),
  },
  topPlayer: {
    active: core.topPlayer.active.clone(),
    supporter: core.topPlayer.supporter.clone(),
    bench: core.topPlayer.bench.map((v) => v.clone()),
    board: core.topPlayer.board.clone(),
    prizes: core.topPlayer.prizes.clone(),
    deckBox: core.topPlayer.deckBox.clone(),
    deck: core.topPlayer.deck.clone(),
    discard: core.topPlayer.discard.clone(),
    lostZone: core.topPlayer.lostZone.clone(),
    hand: core.topPlayer.hand.clone(),
  },
};

/** 8-spot benches — Twinleaf spacing extended to slots 6–8. */
export const ORIGINAL_BENCH_POSITIONS = {
  bottomPlayer: twinleafUserBenchRow(8),
  topPlayer: twinleafOpponentBenchRow(8),
};

/**
 * @deprecated Mobile discrete layouts removed — Twinleaf framing is continuous.
 * Kept as an alias so older imports keep compiling during the transition.
 */
export const MOBILE_ZONE_POSITIONS = ZONE_POSITIONS;

/** @deprecated See {@link MOBILE_ZONE_POSITIONS}. */
export const MOBILE_ORIGINAL_BENCH_POSITIONS = ORIGINAL_BENCH_POSITIONS;

export const SNAP_DISTANCE = BOARD3D_DROP_ZONE_SNAP_DISTANCE;

/**
 * Per-slot prize world positions (Twinleaf formulas for bottom; mirrored for top).
 */
export function getPrizeSlotWorld(
  player: 'bottomPlayer' | 'topPlayer',
  index0: number,
): Vector3 {
  const slots = getTwinleafCoreZones()[player].prizeSlots;
  return (slots[index0] ?? slots[0]!).clone();
}

/**
 * Get zone positions. Aspect is ignored — Twinleaf layout is scale-invariant;
 * viewport changes only affect camera framing.
 */
export function getZonePositions(_aspect?: number): typeof ZONE_POSITIONS {
  return ZONE_POSITIONS;
}

export function getOriginalBenchPositions(_aspect?: number): typeof ORIGINAL_BENCH_POSITIONS {
  return ORIGINAL_BENCH_POSITIONS;
}

export function getSnapDistance(_aspect?: number): number {
  return SNAP_DISTANCE;
}

/**
 * Bench positions for a given seat size.
 * Twinleaf defines 5; slots 6–8 continue the same center spacing.
 */
export function getBenchPositions(
  benchSize: number,
  playerType: PlayerType,
  _aspect?: number,
): Vector3[] {
  const n = Math.max(0, Math.min(8, benchSize));
  if (playerType === PlayerType.BOTTOM_PLAYER) {
    return twinleafUserBenchRow(n);
  }
  return twinleafOpponentBenchRow(n);
}

/** Convenience: card rest Y used across Twinleaf layout. */
export const ZONE_CARD_Y = TWINLEAF_CARD_Y;
