import type { Card } from 'ptcg-server';
import type { Board3dCardInfoData, Board3dCardsAdapter, CardInfoPaneActionResult } from './board3dCardsAdapter';
import { isAbsoluteAssetUrl } from '../../accessories/resolveAccessoryUrl';
import { resolveScanUrl, type CardImageMaps } from '../../deck-editor/resolveScanUrl';
import { proxyImageUrlForWebGl } from '../../utils/proxyImageUrl';
import {
  COIN_BACK_IMAGE_PATH,
  COIN_DEFAULT_FRONT_IMAGE_PATH,
} from './board-3d-coin-flip';

function getScanUrlFromCardList(
  card: Card,
  cardList: unknown | undefined,
  maps: CardImageMaps,
  scansUrl: string | undefined,
  apiBase: string,
): string {
  if (!card || card.fullName === 'Unknown' || card.name === 'Unknown') {
    return '';
  }
  if (cardList) {
    const artworksMap = (cardList as { artworksMap?: { [code: string]: { imageUrl: string } } }).artworksMap;
    if (artworksMap?.[card.fullName]?.imageUrl) {
      return artworksMap[card.fullName].imageUrl;
    }
    const map = cardList as Record<string, { imageUrl?: string }>;
    if (map && map[card.fullName]?.imageUrl) {
      return map[card.fullName].imageUrl!;
    }
  }
  return resolveScanUrl(card, maps, scansUrl, apiBase);
}

function getScanUrlFor3D(
  card: Card,
  cardList: unknown | undefined,
  maps: CardImageMaps,
  scansUrl: string | undefined,
  apiBase: string,
): string {
  const baseUrl = getScanUrlFromCardList(card, cardList, maps, scansUrl, apiBase);
  if (!baseUrl?.trim()) {
    return baseUrl;
  }
  return proxyImageUrlForWebGl(baseUrl);
}

function finalizeCosmeticUrl(
  pathOrUrl: string | undefined,
  template: string,
  apiBase: string,
  fallbackPath?: string,
): string | undefined {
  const raw = (pathOrUrl || fallbackPath || '').trim();
  if (!raw) {
    return undefined;
  }
  if (isAbsoluteAssetUrl(raw)) {
    return raw.startsWith('//') ? `https:${raw}` : raw;
  }
  // Absolute path already rooted (e.g. /coins/twinleaf-coin.png from JSON packs).
  if (raw.startsWith('/')) {
    return `${apiBase.replace(/\/$/, '')}${raw}`;
  }
  const base = apiBase.replace(/\/$/, '');
  return base + template.replace('{path}', raw);
}

export function createBoard3dCardsAdapter(input: {
  maps: CardImageMaps;
  scansUrl: string | undefined;
  apiBase: string;
  sleevesUrl: string | undefined;
  deckBoxesUrl?: string | undefined;
  coinsUrl?: string | undefined;
  playmatsUrl?: string | undefined;
  /** Absolute URL for coin tails from accessories JSON (`__back__`). */
  coinBackUrl?: string | undefined;
  showCardInfo: (data: Board3dCardInfoData) => Promise<CardInfoPaneActionResult>;
  showCardInfoList: (data: Board3dCardInfoData) => Promise<CardInfoPaneActionResult>;
}): Board3dCardsAdapter {
  const {
    maps,
    scansUrl,
    apiBase,
    sleevesUrl,
    deckBoxesUrl,
    coinsUrl,
    playmatsUrl,
    coinBackUrl,
    showCardInfo,
    showCardInfoList,
  } = input;

  return {
    getScanUrlFor3D(card: Card, cardList?: unknown): string {
      return getScanUrlFor3D(card, cardList, maps, scansUrl, apiBase);
    },
    getSleeveUrl(imagePath?: string): string | undefined {
      if (!imagePath) {
        return undefined;
      }
      return finalizeCosmeticUrl(imagePath, sleevesUrl ?? '/sleeves/{path}', apiBase);
    },
    getDeckBoxUrl(imagePath?: string): string | undefined {
      return finalizeCosmeticUrl(
        imagePath,
        deckBoxesUrl ?? '/deck-boxes/{path}',
        apiBase,
        'basicblue.png',
      );
    },
    getCoinUrl(imagePath?: string): string | undefined {
      const path = (imagePath || '').trim();
      if (path === COIN_BACK_IMAGE_PATH || path === '__back__') {
        if (coinBackUrl?.trim()) {
          return finalizeCosmeticUrl(coinBackUrl, coinsUrl ?? '/coins/{path}', apiBase);
        }
        return finalizeCosmeticUrl(
          COIN_BACK_IMAGE_PATH,
          coinsUrl ?? '/coins/{path}',
          apiBase,
        );
      }
      return finalizeCosmeticUrl(
        path || undefined,
        coinsUrl ?? '/coins/{path}',
        apiBase,
        COIN_DEFAULT_FRONT_IMAGE_PATH,
      );
    },
    getPlaymatUrl(imagePath?: string): string | undefined {
      return finalizeCosmeticUrl(
        imagePath,
        playmatsUrl ?? '/playmats/{path}',
        apiBase,
        'twinleaf-playmat.png',
      );
    },
    showCardInfo(data: Board3dCardInfoData = {}) {
      return showCardInfo(data);
    },
    showCardInfoList(data: Board3dCardInfoData = {}) {
      if (data.cardList === undefined) {
        return showCardInfo(data);
      }
      return showCardInfoList(data);
    },
  };
}
