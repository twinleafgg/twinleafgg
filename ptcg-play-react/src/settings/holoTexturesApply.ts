import { setHoloTexturesUrl } from '../api/profileApi';
import {
  parseHoloTextureMap,
  persistHoloTextures,
  type HoloTextureMap,
} from '../deck-editor/resolveHoloTextureUrl';

async function fetchHoloTextureMap(url: string): Promise<HoloTextureMap> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const j: unknown = await res.json();
  const map = parseHoloTextureMap(j);
  if (Object.keys(map).length === 0 && j && typeof j === 'object' && !Array.isArray(j) && Object.keys(j as object).length > 0) {
    throw new Error('Invalid holo textures JSON (expected foil/etch map)');
  }
  return map;
}

export async function applyHoloTexturesUrl(
  jsonUrl: string,
  persistToApi: boolean,
): Promise<void> {
  if (persistToApi) {
    await setHoloTexturesUrl(jsonUrl).catch(() => {
      /* continue like cardImagesApply */
    });
  }
  const json = await fetchHoloTextureMap(jsonUrl);
  persistHoloTextures(json);
}

/** Clear the local map and optionally clear the profile pointer. */
export async function clearHoloTextures(persistToApi: boolean): Promise<void> {
  if (persistToApi) {
    await setHoloTexturesUrl('').catch(() => {
      /* continue */
    });
  }
  persistHoloTextures({});
}

export function clearHoloTexturesLocally(): void {
  persistHoloTextures({});
}
