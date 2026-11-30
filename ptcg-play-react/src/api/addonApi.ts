import { apiGet, apiPost } from './client';
import type { AddonCatalogItem, AddonType } from '../types/addons';

export function listAddons() {
  return apiGet<{ ok: boolean; addons: AddonCatalogItem[] }>('/v1/addons/list');
}

export function installAddon(id: number) {
  return apiPost<{ ok: boolean; type: AddonType; jsonUrl: string }>(`/v1/addons/${id}/install`, {});
}

export function uninstallAddon(id: number) {
  return apiPost<{ ok: boolean; type: AddonType; jsonUrl: string }>(`/v1/addons/${id}/uninstall`, {});
}
