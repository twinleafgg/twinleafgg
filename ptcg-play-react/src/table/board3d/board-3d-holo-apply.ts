import type { Card } from 'ptcg-server';
import {
  readHoloTexturesFromStorage,
  resolveHoloMaskForCard,
} from '../../deck-editor/resolveHoloTextureUrl';
import { appConfig } from '../../env/config';
import { readClientSettingsSnapshot } from '../../settings/settingsStorage';
import type { Board3dCard } from './board-3d-card';
import type { Board3dAssetLoaderService } from './services/board-3d-asset-loader.service';

/**
 * Shows or clears the 3D holo layer (matches 2D CardFace rules + holo setting).
 * Custom holo-textures JSON fully replaces the EX/fullart bundled mask and may
 * include an etch layer for textured sheen on the illustration.
 */
export async function apply3dCardHolo(
  assetLoader: Board3dAssetLoaderService,
  cardMesh: Board3dCard,
  card: Card,
  isFaceDownOrPlaceholder: boolean
): Promise<void> {
  if (isFaceDownOrPlaceholder) {
    cardMesh.setHolo(null);
    return;
  }
  const { holoEnabled } = readClientSettingsSnapshot();
  const resolved = resolveHoloMaskForCard(
    card,
    holoEnabled,
    readHoloTexturesFromStorage(),
    appConfig.apiUrl,
  );
  if (!resolved) {
    cardMesh.setHolo(null);
    return;
  }
  try {
    const maskPromise = assetLoader.loadHoloMaskTextureFromUrl(resolved.url, {
      processFoilLuminance: resolved.fromCustomMap,
      etchUrl: resolved.fromCustomMap && resolved.etchUrl ? resolved.etchUrl : undefined,
    });
    const etchPromise = resolved.etchUrl
      ? assetLoader.loadHoloMaskTextureFromUrl(resolved.etchUrl, {
          processFoilLuminance: false,
        })
      : Promise.resolve(null);

    const [mask, etch] = await Promise.all([maskPromise, etchPromise]);
    cardMesh.setHolo(mask, {
      luminanceMask: false,
      etch,
    });
  } catch (e) {
    console.error('apply3dCardHolo: failed to load mask/etch', resolved.url, e);
    cardMesh.setHolo(null);
  }
}
