import {
  resolveAccessoryUrl,
  resolveCoinBackUrl,
  type AccessoryMaps,
} from './resolveAccessoryUrl';
import { appConfig } from '../env/config';

export type DeckAccessoryIdentifiers = {
  sleeveIdentifier?: string | null;
  deckBoxIdentifier?: string | null;
  coinIdentifier?: string | null;
  playmatIdentifier?: string | null;
  /** Legacy fallbacks when identifiers are missing. */
  sleeveImagePath?: string | null;
  deckBoxImagePath?: string | null;
  coinImagePath?: string | null;
  playmatImagePath?: string | null;
};

export type ResolvedDeckAccessoryPaths = {
  sleeveImagePath?: string;
  deckBoxImagePath?: string;
  coinImagePath?: string;
  playmatImagePath?: string;
};

function pickAbsolute(
  maps: Record<string, string>,
  identifier: string | null | undefined,
  legacyPath: string | null | undefined,
  fallbackId?: string,
  apiBase = appConfig.apiUrl,
): string | undefined {
  const fromMap = resolveAccessoryUrl(maps, identifier, apiBase, fallbackId);
  if (fromMap) {
    return fromMap;
  }
  const legacy = (legacyPath || '').trim();
  if (!legacy) {
    return undefined;
  }
  if (/^https?:\/\//i.test(legacy) || legacy.startsWith('//') || legacy.startsWith('data:')) {
    return legacy.startsWith('//') ? `https:${legacy}` : legacy;
  }
  // Legacy filename from deck API — leave as relative API asset path for board short-circuit.
  const path = legacy.startsWith('/') ? legacy : `/${legacy}`;
  // If it's already a mounted path (/sleeves/...), use apiBase; else treat as bare filename under unknown dir.
  if (
    path.startsWith('/sleeves/') ||
    path.startsWith('/deck-boxes/') ||
    path.startsWith('/coins/') ||
    path.startsWith('/playmats/')
  ) {
    return `${apiBase.replace(/\/$/, '')}${path}`;
  }
  return undefined;
}

/** Resolve deck cosmetic identifiers to absolute image URLs for match join / game create. */
export function resolveDeckAccessoryPaths(
  deck: DeckAccessoryIdentifiers,
  maps: AccessoryMaps,
  apiBase = appConfig.apiUrl,
): ResolvedDeckAccessoryPaths {
  return {
    sleeveImagePath: pickAbsolute(
      maps.sleeves,
      deck.sleeveIdentifier,
      deck.sleeveImagePath,
      undefined,
      apiBase,
    ),
    deckBoxImagePath: pickAbsolute(
      maps.deckBoxes,
      deck.deckBoxIdentifier,
      deck.deckBoxImagePath,
      'basicblue',
      apiBase,
    ),
    coinImagePath: pickAbsolute(
      maps.coins,
      deck.coinIdentifier,
      deck.coinImagePath,
      'twinleaf',
      apiBase,
    ),
    playmatImagePath: pickAbsolute(
      maps.playmats,
      deck.playmatIdentifier,
      deck.playmatImagePath,
      'twinleaf',
      apiBase,
    ),
  };
}

export function resolveCoinBackFromMaps(
  maps: AccessoryMaps,
  apiBase = appConfig.apiUrl,
): string {
  return resolveCoinBackUrl(maps.coins, apiBase);
}
