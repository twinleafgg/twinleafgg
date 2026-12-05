/**
 * Malie .foil.png / .etch.png → white RGB + alpha masks.
 *
 * Prefer etch when present: sheen where etch is not flat white plate.
 * Foil fallback: sheen only where foil is near-black (mid-gray plate stays matte).
 */

export type FoilLuminanceProcessOptions = {
  /** Foil at or below this is "black" → sheen on. */
  foilBlackMax?: number;
  /**
   * @deprecated Etch no longer expands the mask. Kept for call-site compat.
   */
  etchMin?: number;
};

/** Near the dark floor (~0.09); anything above is not "black". */
const DEFAULT_FOIL_BLACK_MAX = 0.16;

const processedBlobUrlBySource = new Map<string, Promise<string>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(url)) {
      img.crossOrigin = 'anonymous';
    }
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load foil/etch image: ${url}`));
    img.src = url;
  });
}

/**
 * Hard binary mask from foil black only. Etch is ignored for coverage.
 */
export function processFoilAndEtchToMaskCanvas(
  foil: CanvasImageSource,
  width: number,
  height: number,
  _etch: CanvasImageSource | null | undefined = null,
  options: FoilLuminanceProcessOptions = {},
): HTMLCanvasElement {
  const foilBlackMax = options.foilBlackMax ?? DEFAULT_FOIL_BLACK_MAX;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('2D canvas unavailable for foil mask');
  }

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(foil, 0, 0, width, height);
  const foilData = ctx.getImageData(0, 0, width, height);
  const f = foilData.data;

  for (let i = 0; i < f.length; i += 4) {
    const foilLum = Math.max(f[i], f[i + 1], f[i + 2]) / 255;
    const a = foilLum <= foilBlackMax ? 255 : 0;
    f[i] = 255;
    f[i + 1] = 255;
    f[i + 2] = 255;
    f[i + 3] = a;
  }
  ctx.putImageData(foilData, 0, 0);
  return canvas;
}

export function processFoilLuminanceToCanvas(
  source: CanvasImageSource,
  width: number,
  height: number,
  options: FoilLuminanceProcessOptions = {},
): HTMLCanvasElement {
  return processFoilAndEtchToMaskCanvas(source, width, height, null, options);
}

export function getProcessedFoilMaskUrl(
  foilUrl: string,
  etchUrl?: string,
  options?: FoilLuminanceProcessOptions,
): Promise<string> {
  // Etch URL kept in key for cache stability with older callers; unused for mask.
  const key = [
    'foil-black',
    foilUrl,
    etchUrl ?? '',
    options?.foilBlackMax ?? DEFAULT_FOIL_BLACK_MAX,
  ].join('|');
  const existing = processedBlobUrlBySource.get(key);
  if (existing) {
    return existing;
  }
  const pending = (async () => {
    const foilImg = await loadImage(foilUrl);
    const w = foilImg.naturalWidth || foilImg.width;
    const h = foilImg.naturalHeight || foilImg.height;
    const canvas = processFoilAndEtchToMaskCanvas(foilImg, w, h, null, options);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('foil mask toBlob failed'))),
        'image/png',
      );
    });
    return URL.createObjectURL(blob);
  })();
  processedBlobUrlBySource.set(key, pending);
  pending.catch(() => {
    processedBlobUrlBySource.delete(key);
  });
  return pending;
}

export function processFoilImageToMaskCanvas(
  foilImg: HTMLImageElement,
  options?: FoilLuminanceProcessOptions,
  etchImg?: HTMLImageElement | null,
): HTMLCanvasElement {
  const w = foilImg.naturalWidth || foilImg.width;
  const h = foilImg.naturalHeight || foilImg.height;
  return processFoilAndEtchToMaskCanvas(foilImg, w, h, etchImg ?? null, options);
}

/** Near-white plate on Malie etch maps (text boxes, flat fills). */
const DEFAULT_ETCH_PLATE_MIN = 0.92;

/**
 * Mask from etch — sheen where etch is not flat white plate
 * (borders, spikes, dithered art). Used when a card has an etch layer.
 */
export function processEtchToMaskCanvas(
  etch: CanvasImageSource,
  width: number,
  height: number,
  plateMin = DEFAULT_ETCH_PLATE_MIN,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('2D canvas unavailable for etch mask');
  }

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(etch, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height);
  const p = data.data;

  for (let i = 0; i < p.length; i += 4) {
    const lum = Math.max(p[i], p[i + 1], p[i + 2]) / 255;
    // Flat white plate → off; dark ridges + midtone dither → on.
    const a = lum < plateMin ? 255 : 0;
    p[i] = 255;
    p[i + 1] = 255;
    p[i + 2] = 255;
    p[i + 3] = a;
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

export function getProcessedEtchMaskUrl(etchUrl: string): Promise<string> {
  const key = `etch-only|${etchUrl}|${DEFAULT_ETCH_PLATE_MIN}`;
  const existing = processedBlobUrlBySource.get(key);
  if (existing) {
    return existing;
  }
  const pending = (async () => {
    const etchImg = await loadImage(etchUrl);
    const w = etchImg.naturalWidth || etchImg.width;
    const h = etchImg.naturalHeight || etchImg.height;
    const canvas = processEtchToMaskCanvas(etchImg, w, h);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('etch mask toBlob failed'))),
        'image/png',
      );
    });
    return URL.createObjectURL(blob);
  })();
  processedBlobUrlBySource.set(key, pending);
  pending.catch(() => {
    processedBlobUrlBySource.delete(key);
  });
  return pending;
}
