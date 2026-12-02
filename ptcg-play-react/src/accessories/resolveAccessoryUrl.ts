import { appConfig } from '../env/config';

export type AccessoryKind = 'sleeves' | 'deckBoxes' | 'coins' | 'playmats';

export type AccessoryMaps = {
  sleeves: Record<string, string>;
  deckBoxes: Record<string, string>;
  coins: Record<string, string>;
  playmats: Record<string, string>;
};

export const ACCESSORY_STORAGE_KEYS = {
  sleeves: 'customSleeves',
  deckBoxes: 'customDeckBoxes',
  coins: 'customCoins',
  playmats: 'customPlaymats',
} as const;

/** Reserved coins-map key for the shared tails face. */
export const COIN_BACK_MAP_KEY = '__back__';

export const RESET_SLEEVES_JSON_URL = '/accessories/default-sleeves.json';
export const RESET_DECK_BOXES_JSON_URL = '/accessories/default-deck-boxes.json';
export const RESET_COINS_JSON_URL = '/accessories/default-coins.json';
export const RESET_PLAYMATS_JSON_URL = '/accessories/default-playmats.json';

const EMPTY_MAPS: AccessoryMaps = {
  sleeves: {},
  deckBoxes: {},
  coins: {},
  playmats: {},
};

function readRecord(key: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    /* ignore corrupt storage */
  }
  return {};
}

export function readAccessoryMapsFromStorage(): AccessoryMaps {
  return {
    sleeves: readRecord(ACCESSORY_STORAGE_KEYS.sleeves),
    deckBoxes: readRecord(ACCESSORY_STORAGE_KEYS.deckBoxes),
    coins: readRecord(ACCESSORY_STORAGE_KEYS.coins),
    playmats: readRecord(ACCESSORY_STORAGE_KEYS.playmats),
  };
}

export function persistAccessoryMap(
  kind: AccessoryKind,
  record: Record<string, string>,
): void {
  localStorage.setItem(ACCESSORY_STORAGE_KEYS[kind], JSON.stringify(record));
}

export function mergeAccessoryRecords(
  base: Record<string, string>,
  next: Record<string, string>,
): Record<string, string> {
  return { ...base, ...next };
}

export function ensureAbsoluteAccessoryUrl(url: string, apiBase = appConfig.apiUrl): string {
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
  // Same-origin SPA assets (default JSON packs under /accessories/).
  if (t.startsWith('/accessories/')) {
    return t;
  }
  const path = t.startsWith('/') ? t : `/${t}`;
  const base = apiBase.replace(/\/$/, '');
  return `${base}${path}`;
}

export function isAbsoluteAssetUrl(url: string): boolean {
  const t = url.trim();
  return (
    /^https?:\/\//i.test(t) ||
    t.startsWith('//') ||
    t.startsWith('data:') ||
    t.startsWith('blob:')
  );
}

/**
 * Resolve an accessory identifier to an absolute image URL from a flat JSON map.
 * Falls back to `fallbackIdentifier` when the primary key is missing.
 */
export function resolveAccessoryUrl(
  map: Record<string, string> | undefined,
  identifier: string | null | undefined,
  apiBase = appConfig.apiUrl,
  fallbackIdentifier?: string,
): string {
  const id = (identifier || '').trim();
  const raw =
    (id && map?.[id]) ||
    (fallbackIdentifier ? map?.[fallbackIdentifier] : undefined) ||
    '';
  if (!raw) {
    return '';
  }
  return ensureAbsoluteAccessoryUrl(raw, apiBase);
}

export function resolveCoinBackUrl(
  coinsMap: Record<string, string> | undefined,
  apiBase = appConfig.apiUrl,
): string {
  return resolveAccessoryUrl(coinsMap, COIN_BACK_MAP_KEY, apiBase);
}

export function emptyAccessoryMaps(): AccessoryMaps {
  return {
    sleeves: { ...EMPTY_MAPS.sleeves },
    deckBoxes: { ...EMPTY_MAPS.deckBoxes },
    coins: { ...EMPTY_MAPS.coins },
    playmats: { ...EMPTY_MAPS.playmats },
  };
}
