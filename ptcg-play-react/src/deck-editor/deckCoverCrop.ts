/** Pan/zoom crop for a deck's cover card art on the Decks list. */
export type DeckCoverCrop = {
  /** Zoom factor; 1 = fit width, higher = tighter on art. */
  scale: number;
  /** Horizontal pan as % of the tile. */
  x: number;
  /** Vertical pan as % of the tile. Positive moves art downward (reveals top). */
  y: number;
};

export const DEFAULT_COVER_CROP: DeckCoverCrop = {
  scale: 1.35,
  x: 0,
  y: -8,
};

export const COVER_SCALE_MIN = 1;
export const COVER_SCALE_MAX = 3;

/**
 * Portrait card (~5:7) sized to frame width, inside landscape tile (618:384).
 * cardHeight / frameHeight ≈ 2.253 * scale at the current zoom.
 */
const CARD_TO_FRAME_HEIGHT = (7 / 5) * (618 / 384);

/** Max horizontal pan (% of frame) so either side of the card can reach the center. */
export function maxCoverPanX(scale: number): number {
  const s = Math.max(COVER_SCALE_MIN, Number.isFinite(scale) ? scale : COVER_SCALE_MIN);
  return Math.max(0, ((s - 1) / 2) * 100) + 5;
}

/** Max vertical pan (% of frame) so top/bottom of the card can reach the frame. */
export function maxCoverPanY(scale: number): number {
  const s = Math.max(COVER_SCALE_MIN, Number.isFinite(scale) ? scale : COVER_SCALE_MIN);
  const heightRatio = CARD_TO_FRAME_HEIGHT * s;
  return Math.max(0, ((heightRatio - 1) / 2) * 100) + 5;
}

export function clampCoverCrop(crop: Partial<DeckCoverCrop> | null | undefined): DeckCoverCrop {
  const scaleRaw = Number(crop?.scale);
  const scale = Number.isFinite(scaleRaw)
    ? Math.min(COVER_SCALE_MAX, Math.max(COVER_SCALE_MIN, scaleRaw))
    : DEFAULT_COVER_CROP.scale;
  const maxX = maxCoverPanX(scale);
  const maxY = maxCoverPanY(scale);
  const x = Number(crop?.x);
  const y = Number(crop?.y);
  return {
    scale,
    x: Number.isFinite(x) ? Math.min(maxX, Math.max(-maxX, x)) : DEFAULT_COVER_CROP.x,
    y: Number.isFinite(y) ? Math.min(maxY, Math.max(-maxY, y)) : DEFAULT_COVER_CROP.y,
  };
}

export function parseCoverCrop(raw: unknown): DeckCoverCrop | undefined {
  if (raw == null || raw === '') {
    return undefined;
  }
  let value: unknown = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return undefined;
    }
  }
  if (!value || typeof value !== 'object') {
    return undefined;
  }
  return clampCoverCrop(value as Partial<DeckCoverCrop>);
}

export function coverCropToCssVars(crop: DeckCoverCrop | undefined): {
  '--cover-scale': string;
  '--cover-x': string;
  '--cover-y': string;
} {
  const c = crop ?? DEFAULT_COVER_CROP;
  return {
    '--cover-scale': String(c.scale),
    '--cover-x': `${c.x}%`,
    '--cover-y': `${c.y}%`,
  };
}
