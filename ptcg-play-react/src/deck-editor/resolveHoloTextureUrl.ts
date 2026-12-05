import type { Card } from 'ptcg-server';
import { getHoloVariant, type HoloVariant } from '../components/cards/holoVariant';
import { holoMaskUrl } from '../components/cards/holoMaskUrl';
import { proxyImageUrlForWebGl } from '../utils/proxyImageUrl';
import { cardImageAltId, cardImagePrimaryId } from './resolveScanUrl';

const LS_HOLO_TEXTURES = 'customHoloTextures';

/** Per-card foil / etch layers from the holo-textures JSON map. */
export type HoloTextureLayers = {
  foil?: string;
  etch?: string;
};

export type HoloTextureMap = Record<string, HoloTextureLayers>;

export type ResolvedHoloMask = {
  /** Foil (or bundled) mask URL — absolute / proxied. */
  url: string;
  /** Optional etch texture URL (proxied). */
  etchUrl: string;
  /** True when the URLs come from the custom holo-textures JSON map. */
  fromCustomMap: boolean;
  /** Variant used for the bundled fallback mask; null when custom-only. */
  variant: HoloVariant | null;
};

function ensureAbsolute(url: string, apiBase: string): string {
  const t = url.trim();
  if (!t) {
    return '';
  }
  if (t.startsWith('//')) {
    return `https:${t}`;
  }
  if (/^https?:\/\//i.test(t) || t.startsWith('data:') || t.startsWith('blob:')) {
    return t;
  }
  const path = t.startsWith('/') ? t : `/${t}`;
  if (path.startsWith('/assets/')) {
    return path;
  }
  const base = apiBase.replace(/\/$/, '');
  return `${base}${path}`;
}

function proxyIfNeeded(url: string): string {
  return url ? proxyImageUrlForWebGl(url) : '';
}

/** Normalize one JSON value: string → foil-only; `{ foil, etch }` → layers. */
export function normalizeHoloTextureEntry(raw: unknown): HoloTextureLayers | null {
  if (typeof raw === 'string') {
    const foil = raw.trim();
    return foil ? { foil } : null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const o = raw as Record<string, unknown>;
  const foil = typeof o.foil === 'string' ? o.foil.trim() : '';
  const etch = typeof o.etch === 'string' ? o.etch.trim() : '';
  if (!foil && !etch) {
    return null;
  }
  return {
    ...(foil ? { foil } : {}),
    ...(etch ? { etch } : {}),
  };
}

/** Parse / coerce a full holo-textures JSON object into a normalized map. */
export function parseHoloTextureMap(raw: unknown): HoloTextureMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const out: HoloTextureMap = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const layers = normalizeHoloTextureEntry(value);
    if (layers) {
      out[key] = layers;
    }
  }
  return out;
}

function parseStoredMap(raw: string | null): HoloTextureMap {
  if (!raw) {
    return {};
  }
  try {
    return parseHoloTextureMap(JSON.parse(raw) as unknown);
  } catch {
    return {};
  }
}

export function readHoloTexturesFromStorage(): HoloTextureMap {
  if (typeof localStorage === 'undefined') {
    return {};
  }
  return parseStoredMap(localStorage.getItem(LS_HOLO_TEXTURES));
}

export function mergeHoloTextureRecords(
  base: HoloTextureMap,
  fetched: HoloTextureMap | null | undefined,
): HoloTextureMap {
  if (!fetched || typeof fetched !== 'object') {
    return { ...base };
  }
  const out: HoloTextureMap = { ...base };
  for (const [key, layers] of Object.entries(fetched)) {
    const prev = out[key] ?? {};
    out[key] = {
      ...(layers.foil || prev.foil ? { foil: layers.foil ?? prev.foil } : {}),
      ...(layers.etch || prev.etch ? { etch: layers.etch ?? prev.etch } : {}),
    };
  }
  return out;
}

export function persistHoloTextures(json: HoloTextureMap): void {
  try {
    localStorage.setItem(LS_HOLO_TEXTURES, JSON.stringify(json));
  } catch {
    /* ignore quota */
  }
}

function lookupLayers(card: Card, map: HoloTextureMap): HoloTextureLayers | null {
  const primary = cardImagePrimaryId(card);
  const alt = cardImageAltId(card);
  return map[primary] ?? map[alt] ?? null;
}

/** Resolve foil URL only (legacy helper). */
export function resolveHoloTextureUrl(
  card: Card,
  map: HoloTextureMap,
  apiBase: string,
): string {
  const layers = lookupLayers(card, map);
  const foil = layers?.foil?.trim() || '';
  return foil ? ensureAbsolute(foil, apiBase) : '';
}

export function resolveHoloTextureLayers(
  card: Card,
  map: HoloTextureMap,
  apiBase: string,
): { foil: string; etch: string } {
  const layers = lookupLayers(card, map);
  if (!layers) {
    return { foil: '', etch: '' };
  }
  return {
    foil: layers.foil ? ensureAbsolute(layers.foil, apiBase) : '',
    etch: layers.etch ? ensureAbsolute(layers.etch, apiBase) : '',
  };
}

/**
 * Resolve holo mask + optional etch for a card.
 * A custom holo-textures JSON entry fully replaces the EX/fullart/bundled variant mask.
 *
 * Pass `holoVariantOverride: null` to force no holo. Omit it to derive from tags.
 */
export function resolveHoloMaskForCard(
  card: Card | null | undefined,
  holoEnabled: boolean,
  customMap: HoloTextureMap,
  apiBase: string,
  holoVariantOverride?: HoloVariant | null,
): ResolvedHoloMask | null {
  if (!holoEnabled) {
    return null;
  }
  if (holoVariantOverride === null) {
    return null;
  }

  if (card && card.fullName !== 'Unknown' && card.name !== 'Unknown') {
    const layers = resolveHoloTextureLayers(card, customMap, apiBase);
    if (layers.foil || layers.etch) {
      // Prefer foil as the region mask; etch-only falls back to etch for masking.
      const maskSource = layers.foil || layers.etch;
      return {
        url: proxyIfNeeded(maskSource),
        etchUrl: proxyIfNeeded(layers.etch),
        fromCustomMap: true,
        variant: null,
      };
    }
  }

  const variant =
    holoVariantOverride !== undefined
      ? holoVariantOverride
      : card
        ? getHoloVariant(card, holoEnabled)
        : null;
  if (!variant) {
    return null;
  }
  return {
    url: holoMaskUrl(variant),
    etchUrl: '',
    fromCustomMap: false,
    variant,
  };
}

/** Foil + etch CDN/proxy URLs for a card (empty when no custom holo map entry). */
export function holoLayerUrlsForCard(
  card: Card,
  holoEnabled: boolean,
  customMap: HoloTextureMap,
  apiBase: string,
): string[] {
  const resolved = resolveHoloMaskForCard(card, holoEnabled, customMap, apiBase);
  if (!resolved?.fromCustomMap) {
    return [];
  }
  return [resolved.url, resolved.etchUrl].filter((u) => Boolean(u?.trim()));
}

/** Warm the browser image cache so foil/etch arrive with card scans. */
export function preloadHoloLayerImages(urls: string[]): void {
  for (const url of [...new Set(urls)].filter((u) => u.trim())) {
    const img = new Image();
    if (/^https?:\/\//i.test(url)) {
      img.crossOrigin = 'anonymous';
    }
    img.referrerPolicy = 'no-referrer';
    img.src = url;
  }
}
