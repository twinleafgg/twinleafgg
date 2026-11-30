/** Card art height/width (standard TCG), matches deck grid. */
export const DECK_CARD_AR = 88 / 63;
/** Gap between cards in deck grid and library grid (px). */
export const DECK_CARD_GAP_PX = 10;
/** Horizontal + vertical padding inside deck drop zone (px). */
export const DECK_DROP_ZONE_PAD_X = 12;
export const DECK_DROP_ZONE_PAD_TOP = 12;
/** Shared default size for library + deck when the full deck fits. */
export const DECK_DEFAULT_SLOT_W = 118;
/** Floor when shrinking deck cards to keep the whole list on-screen. */
export const DECK_MIN_SLOT_W = 40;
/** Cap card art height in the deck grid so a nearly empty deck does not blow up thumbnails. */
export const DECK_MAX_CARD_HEIGHT_PX = 184;
/** Max slot width consistent with {@link DECK_MAX_CARD_HEIGHT_PX} and {@link DECK_CARD_AR}. */
export const DECK_MAX_SLOT_W = Math.floor(DECK_MAX_CARD_HEIGHT_PX / DECK_CARD_AR);

/**
 * Largest slot width ≤ `maxW` that lays out `count` cards in a wrapping grid
 * inside `availW` × `availH` (content box). Library stays at `maxW`; only the
 * deck pane calls this when the default size would overflow the viewport.
 */
export function fitDeckSlotWidth(
  count: number,
  availW: number,
  availH: number,
  {
    gap = DECK_CARD_GAP_PX,
    maxW = DECK_DEFAULT_SLOT_W,
    minW = DECK_MIN_SLOT_W,
    ar = DECK_CARD_AR,
  }: { gap?: number; maxW?: number; minW?: number; ar?: number } = {},
): number {
  if (count <= 0 || availW <= 0 || availH <= 0) {
    return maxW;
  }

  const fits = (s: number): boolean => {
    const cardH = s * ar;
    const cols = Math.max(1, Math.floor((availW + gap) / (s + gap)));
    const rows = Math.ceil(count / cols);
    const needW = cols * s + (cols - 1) * gap;
    const needH = rows * cardH + (rows - 1) * gap;
    return needW <= availW + 0.5 && needH <= availH + 0.5;
  };

  if (fits(maxW)) {
    return maxW;
  }

  let lo = minW;
  let hi = maxW - 1;
  let best = minW;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (fits(mid)) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}
