import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { appConfig } from '../env/config';
import {
  RESET_COINS_JSON_URL,
  RESET_DECK_BOXES_JSON_URL,
  RESET_PLAYMATS_JSON_URL,
  RESET_SLEEVES_JSON_URL,
  mergeAccessoryRecords,
  persistAccessoryMap,
  readAccessoryMapsFromStorage,
  resolveAccessoryUrl,
  resolveCoinBackUrl,
  type AccessoryKind,
  type AccessoryMaps,
} from '../accessories/resolveAccessoryUrl';
import { loadAccessoryProfileUrls } from '../settings/accessoriesApply';
import { useAuth } from './AuthContext';

type AccessoriesContextValue = {
  maps: AccessoryMaps;
  refreshFromStorage: () => void;
  resolveSleeveUrl: (identifier?: string | null) => string;
  resolveDeckBoxUrl: (identifier?: string | null) => string;
  resolveCoinUrl: (identifier?: string | null) => string;
  resolveCoinBackUrl: () => string;
  resolvePlaymatUrl: (identifier?: string | null) => string;
};

const AccessoriesContext = createContext<AccessoriesContextValue | null>(null);

async function fetchJsonRecord(url: string): Promise<Record<string, string> | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      return null;
    }
    const j: unknown = await res.json();
    if (j && typeof j === 'object' && !Array.isArray(j)) {
      return j as Record<string, string>;
    }
  } catch {
    return null;
  }
  return null;
}

async function loadKind(
  kind: AccessoryKind,
  profileUrl: string | undefined,
  defaultUrl: string,
  base: Record<string, string>,
): Promise<Record<string, string>> {
  const url = profileUrl?.trim() || defaultUrl;
  const j = await fetchJsonRecord(url);
  if (!j) {
    return base;
  }
  const merged = Object.keys(base).length === 0 ? j : mergeAccessoryRecords(base, j);
  persistAccessoryMap(kind, merged);
  return merged;
}

export function AccessoriesProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [maps, setMaps] = useState<AccessoryMaps>(() => readAccessoryMapsFromStorage());

  const refreshFromStorage = useCallback(() => {
    setMaps(readAccessoryMapsFromStorage());
  }, []);

  useEffect(() => {
    const base = readAccessoryMapsFromStorage();
    let cancelled = false;

    void (async () => {
      try {
        let urls = {
          sleeves: '',
          deckBoxes: '',
          coins: '',
          playmats: '',
        };
        if (isAuthenticated) {
          urls = await loadAccessoryProfileUrls();
        }

        const [sleeves, deckBoxes, coins, playmats] = await Promise.all([
          loadKind('sleeves', urls.sleeves, RESET_SLEEVES_JSON_URL, base.sleeves),
          loadKind('deckBoxes', urls.deckBoxes, RESET_DECK_BOXES_JSON_URL, base.deckBoxes),
          loadKind('coins', urls.coins, RESET_COINS_JSON_URL, base.coins),
          loadKind('playmats', urls.playmats, RESET_PLAYMATS_JSON_URL, base.playmats),
        ]);

        if (!cancelled) {
          setMaps({ sleeves, deckBoxes, coins, playmats });
        }
      } catch {
        if (!cancelled) {
          setMaps(readAccessoryMapsFromStorage());
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const apiBase = appConfig.apiUrl;

  const value = useMemo<AccessoriesContextValue>(
    () => ({
      maps,
      refreshFromStorage,
      resolveSleeveUrl: (identifier?: string | null) =>
        resolveAccessoryUrl(maps.sleeves, identifier, apiBase),
      resolveDeckBoxUrl: (identifier?: string | null) =>
        resolveAccessoryUrl(maps.deckBoxes, identifier, apiBase, 'basicblue'),
      resolveCoinUrl: (identifier?: string | null) =>
        resolveAccessoryUrl(maps.coins, identifier, apiBase, 'twinleaf'),
      resolveCoinBackUrl: () => resolveCoinBackUrl(maps.coins, apiBase),
      resolvePlaymatUrl: (identifier?: string | null) =>
        resolveAccessoryUrl(maps.playmats, identifier, apiBase, 'twinleaf'),
    }),
    [maps, refreshFromStorage, apiBase],
  );

  return (
    <AccessoriesContext.Provider value={value}>{children}</AccessoriesContext.Provider>
  );
}

export function useAccessoryMaps(): AccessoryMaps {
  const c = useContext(AccessoriesContext);
  return c?.maps ?? readAccessoryMapsFromStorage();
}

export function useAccessoriesRefresh(): () => void {
  const c = useContext(AccessoriesContext);
  return c?.refreshFromStorage ?? (() => {});
}

export function useAccessories(): AccessoriesContextValue {
  const c = useContext(AccessoriesContext);
  const apiBase = appConfig.apiUrl;
  const maps = c?.maps ?? readAccessoryMapsFromStorage();
  if (c) {
    return c;
  }
  return {
    maps,
    refreshFromStorage: () => {},
    resolveSleeveUrl: (identifier?: string | null) =>
      resolveAccessoryUrl(maps.sleeves, identifier, apiBase),
    resolveDeckBoxUrl: (identifier?: string | null) =>
      resolveAccessoryUrl(maps.deckBoxes, identifier, apiBase, 'basicblue'),
    resolveCoinUrl: (identifier?: string | null) =>
      resolveAccessoryUrl(maps.coins, identifier, apiBase, 'twinleaf'),
    resolveCoinBackUrl: () => resolveCoinBackUrl(maps.coins, apiBase),
    resolvePlaymatUrl: (identifier?: string | null) =>
      resolveAccessoryUrl(maps.playmats, identifier, apiBase, 'twinleaf'),
  };
}
