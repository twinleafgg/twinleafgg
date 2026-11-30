import { apiDelete, apiGet, apiPost, apiPut, apiUpload } from './client';
import type { AddonCatalogItem, AddonType } from '../types/addons';

export function adminListAddons() {
  return apiGet<{ ok: boolean; addons: AddonCatalogItem[] }>('/v1/admin/addons/list');
}

export function adminCreateAddon(body: {
  identifier: string;
  name: string;
  description?: string;
  type: AddonType;
  jsonUrl: string;
  imagePath?: string;
  isPublished?: boolean;
  sortOrder?: number;
}) {
  return apiPost<{ ok: boolean; addon: AddonCatalogItem }>('/v1/admin/addons/create', body);
}

export function adminUpdateAddon(
  id: number,
  body: Partial<{
    identifier: string;
    name: string;
    description: string;
    type: AddonType;
    jsonUrl: string;
    imagePath: string;
    isPublished: boolean;
    sortOrder: number;
  }>
) {
  return apiPut<{ ok: boolean; addon: AddonCatalogItem }>(`/v1/admin/addons/${id}`, body);
}

export function adminDeleteAddon(id: number) {
  return apiDelete<{ ok: boolean }>(`/v1/admin/addons/${id}`);
}

export function adminUploadAddonImage(file: File) {
  const form = new FormData();
  form.append('image', file);
  return apiUpload<{ ok: boolean; imagePath: string }>('/v1/admin/addons/upload', form);
}
