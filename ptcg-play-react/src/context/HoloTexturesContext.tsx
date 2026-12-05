import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Card } from 'ptcg-server';
import { getHoloTexturesUrl } from '../api/profileApi';
import { appConfig } from '../env/config';
import {
  mergeHoloTextureRecords,
  parseHoloTextureMap,
  persistHoloTextures,
  readHoloTexturesFromStorage,
  resolveHoloTextureLayers,
  resolveHoloTextureUrl,
  type HoloTextureMap,
} from '../deck-editor/resolveHoloTextureUrl';
import { useAuth } from './AuthContext';

type HoloTexturesContextValue = {
  map: HoloTextureMap;
  refreshFromStorage: () => void;
};

const HoloTexturesContext = createContext<HoloTexturesContextValue | null>(null);

async function fetchHoloTextureMap(url: string): Promise<HoloTextureMap | null> {
  const res = await fetch(url);
  if (!res.ok) {
    return null;
  }
  const j: unknown = await res.json();
  return parseHoloTextureMap(j);
}

export function HoloTexturesProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [map, setMap] = useState<HoloTextureMap>(() => readHoloTexturesFromStorage());

  const refreshFromStorage = useCallback(() => {
    setMap(readHoloTexturesFromStorage());
  }, []);

  useEffect(() => {
    const base = readHoloTexturesFromStorage();
    if (!isAuthenticated) {
      setMap(base);
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const res = await getHoloTexturesUrl().catch(() => ({ ok: true, jsonUrl: '' }));
        let next = { ...base };

        const url = res.jsonUrl?.trim();
        if (url) {
          const j = await fetchHoloTextureMap(url);
          if (!cancelled && j) {
            next = mergeHoloTextureRecords(next, j);
            persistHoloTextures(next);
          }
        }

        if (!cancelled) {
          setMap(next);
        }
      } catch {
        if (!cancelled) {
          setMap(readHoloTexturesFromStorage());
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const value = useMemo<HoloTexturesContextValue>(
    () => ({
      map,
      refreshFromStorage,
    }),
    [map, refreshFromStorage],
  );

  return <HoloTexturesContext.Provider value={value}>{children}</HoloTexturesContext.Provider>;
}

export function useHoloTextureMap(): HoloTextureMap {
  const c = useContext(HoloTexturesContext);
  return c?.map ?? readHoloTexturesFromStorage();
}

export function useHoloTexturesRefresh(): () => void {
  const c = useContext(HoloTexturesContext);
  return c?.refreshFromStorage ?? (() => {});
}

/** Resolves per-card foil URL from the installed JSON map (empty when unset). */
export function useHoloTextureUrl(): (card: Card) => string {
  const ctx = useContext(HoloTexturesContext);
  const map = ctx?.map ?? readHoloTexturesFromStorage();
  const apiBase = appConfig.apiUrl;
  return useCallback(
    (card: Card) => resolveHoloTextureUrl(card, map, apiBase),
    [map, apiBase],
  );
}

export function useHoloTextureLayers(): (card: Card) => { foil: string; etch: string } {
  const ctx = useContext(HoloTexturesContext);
  const map = ctx?.map ?? readHoloTexturesFromStorage();
  const apiBase = appConfig.apiUrl;
  return useCallback(
    (card: Card) => resolveHoloTextureLayers(card, map, apiBase),
    [map, apiBase],
  );
}
