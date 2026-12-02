import {
  getCoinsJsonUrl,
  getDeckBoxesJsonUrl,
  getPlaymatsJsonUrl,
  getSleevesJsonUrl,
  setCoinsJsonUrl,
  setDeckBoxesJsonUrl,
  setPlaymatsJsonUrl,
  setSleevesJsonUrl,
} from '../api/profileApi';
import {
  RESET_COINS_JSON_URL,
  RESET_DECK_BOXES_JSON_URL,
  RESET_PLAYMATS_JSON_URL,
  RESET_SLEEVES_JSON_URL,
  persistAccessoryMap,
  type AccessoryKind,
} from '../accessories/resolveAccessoryUrl';

export {
  RESET_SLEEVES_JSON_URL,
  RESET_DECK_BOXES_JSON_URL,
  RESET_COINS_JSON_URL,
  RESET_PLAYMATS_JSON_URL,
};

async function fetchJsonRecord(url: string): Promise<Record<string, string>> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const j: unknown = await res.json();
  if (!j || typeof j !== 'object' || Array.isArray(j)) {
    throw new Error('Invalid JSON');
  }
  return j as Record<string, string>;
}

type PersistFn = (jsonUrl: string) => Promise<{ ok: boolean }>;

async function applyAccessoryJsonUrl(
  kind: AccessoryKind,
  jsonUrl: string,
  persistToApi: boolean,
  persistFn: PersistFn,
): Promise<void> {
  if (persistToApi) {
    await persistFn(jsonUrl).catch(() => {
      /* continue applying locally even if profile write fails */
    });
  }
  const json = await fetchJsonRecord(jsonUrl);
  persistAccessoryMap(kind, json);
}

export async function applySleevesJsonUrl(
  jsonUrl: string,
  persistToApi: boolean,
): Promise<void> {
  await applyAccessoryJsonUrl('sleeves', jsonUrl, persistToApi, setSleevesJsonUrl);
}

export async function applyDeckBoxesJsonUrl(
  jsonUrl: string,
  persistToApi: boolean,
): Promise<void> {
  await applyAccessoryJsonUrl('deckBoxes', jsonUrl, persistToApi, setDeckBoxesJsonUrl);
}

export async function applyCoinsJsonUrl(
  jsonUrl: string,
  persistToApi: boolean,
): Promise<void> {
  await applyAccessoryJsonUrl('coins', jsonUrl, persistToApi, setCoinsJsonUrl);
}

export async function applyPlaymatsJsonUrl(
  jsonUrl: string,
  persistToApi: boolean,
): Promise<void> {
  await applyAccessoryJsonUrl('playmats', jsonUrl, persistToApi, setPlaymatsJsonUrl);
}

export function clearSleevesMap(): void {
  persistAccessoryMap('sleeves', {});
}

export function clearDeckBoxesMap(): void {
  persistAccessoryMap('deckBoxes', {});
}

export function clearCoinsMap(): void {
  persistAccessoryMap('coins', {});
}

export function clearPlaymatsMap(): void {
  persistAccessoryMap('playmats', {});
}

export async function loadAccessoryProfileUrls(): Promise<{
  sleeves: string;
  deckBoxes: string;
  coins: string;
  playmats: string;
}> {
  const [sleeves, deckBoxes, coins, playmats] = await Promise.all([
    getSleevesJsonUrl().catch(() => ({ ok: false, jsonUrl: '' })),
    getDeckBoxesJsonUrl().catch(() => ({ ok: false, jsonUrl: '' })),
    getCoinsJsonUrl().catch(() => ({ ok: false, jsonUrl: '' })),
    getPlaymatsJsonUrl().catch(() => ({ ok: false, jsonUrl: '' })),
  ]);
  return {
    sleeves: sleeves.jsonUrl || '',
    deckBoxes: deckBoxes.jsonUrl || '',
    coins: coins.jsonUrl || '',
    playmats: playmats.jsonUrl || '',
  };
}
