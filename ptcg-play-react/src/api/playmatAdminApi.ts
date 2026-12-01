import { apiDelete, apiGet, apiPost, apiPut, apiUpload } from './client';
import type { PlaymatCatalogItem } from '../types/battlePass';

export function adminListPlaymats() {
  return apiGet<{ ok: boolean; playmats: PlaymatCatalogItem[] }>('/v1/admin/playmats/list');
}

export function adminCreatePlaymat(body: {
  identifier: string;
  name: string;
  imagePath: string;
  isDefault?: boolean;
  requiresUnlock?: boolean;
  sortOrder?: number;
}) {
  return apiPost<{ ok: boolean; playmat: PlaymatCatalogItem }>('/v1/admin/playmats/create', body);
}

export function adminUpdatePlaymat(
  id: number,
  body: Partial<{
    identifier: string;
    name: string;
    imagePath: string;
    isDefault: boolean;
    requiresUnlock: boolean;
    sortOrder: number;
  }>
) {
  return apiPut<{ ok: boolean; playmat: PlaymatCatalogItem }>(`/v1/admin/playmats/${id}`, body);
}

export function adminDeletePlaymat(id: number) {
  return apiDelete<{ ok: boolean }>(`/v1/admin/playmats/${id}`);
}

export function adminUploadPlaymatImage(file: File) {
  const form = new FormData();
  form.append('image', file);
  return apiUpload<{ ok: boolean; imagePath: string }>('/v1/admin/playmats/upload', form);
}
