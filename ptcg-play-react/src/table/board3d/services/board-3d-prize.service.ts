import { Object3D, Vector3 } from 'three';
import { Player, CardList } from 'ptcg-server';
import { Board3dStackService, type UpdateCardCallback, type GetCardByIdCallback } from './board-3d-stack.service';
import { getPrizeSlotWorld } from '../board-3d-zone-positions';
import { BOARD3D_CARD_DEPTH } from '../board3dCardShared';

// Callback type for removing cards (to avoid circular dependency)
export type RemoveCardCallback = (cardId: string) => void;

/** Twinleaf fans prizes in XZ with overlap; stack each card above the last so they do not z-fight. */
const PRIZE_STACK_Y_STEP = BOARD3D_CARD_DEPTH + 0.008;

export class Board3dPrizeService {
  constructor(private stackService: Board3dStackService) { }

  /**
   * Update or create prize cards using Twinleaf per-slot left/bottom formulas.
   */
  async updatePrizes(
    playerPrefix: string,
    prizes: CardList[],
    _basePosition: Vector3,
    isOwner: boolean,
    revealPrizes: boolean,
    rotation: number,
    attachRoot: Object3D,
    player: Player,
    updateCardCallback: UpdateCardCallback,
    removeCardCallback: RemoveCardCallback,
    getCardByIdCallback: GetCardByIdCallback
  ): Promise<void> {
    // Clean up old prize stack if it exists (from previous stack-based rendering).
    // removeStack(..., isDeck: true) matches legacy ids via the deck branch on stackService.
    const oldStackId = `${playerPrefix}_prizes`;
    this.stackService.removeStack(oldStackId, attachRoot, true);

    // Ensure we have 6 prize slots
    const prizeSlots = prizes || [];

    // Get sleeve image path from player (fallback if not on individual prizes)
    const playerSleeveImagePath = (player as any)?.sleeveImagePath;

    const seat: 'bottomPlayer' | 'topPlayer' = playerPrefix.startsWith('topPlayer')
      ? 'topPlayer'
      : 'bottomPlayer';

    // Load all 6 prize slots in parallel
    const prizePromises = Array.from({ length: 6 }, (_, index) => {
      const prizeId = `${playerPrefix}_prize_${index}`;
      const prize = prizeSlots[index];

      if (prize && prize.cards.length > 0) {
        const gridPosition = getPrizeSlotWorld(seat, index);
        // Keep Twinleaf XZ fan; raise each slot so overlapping cards layer cleanly (CSS z-index analog).
        gridPosition.y += index * PRIZE_STACK_Y_STEP;

        // Extract sleeve image path from prize CardList, fallback to player-level sleeve
        const sleeveImagePath = (prize as any)?.sleeveImagePath || playerSleeveImagePath;

        return updateCardCallback(
          prize,
          prizeId,
          gridPosition,
          isOwner,
          rotation,
          undefined, // No cardTarget for prizes
          1.0, // Normal scale
          sleeveImagePath,
          revealPrizes,
        ).then(() => {
          // Mark prize card for click detection
          const prizeCardMesh = getCardByIdCallback(prizeId);
          if (prizeCardMesh) {
            prizeCardMesh.getGroup().userData.isPrize = true;
          }
        });
      } else {
        removeCardCallback(prizeId);
        return Promise.resolve();
      }
    });

    await Promise.all(prizePromises);
  }

  /**
   * Dispose all resources
   */
  dispose(_scene: Object3D): void {
    // Prizes use cardsMap from main service, so no direct cleanup needed here
    // The main service will handle card disposal
  }
}
