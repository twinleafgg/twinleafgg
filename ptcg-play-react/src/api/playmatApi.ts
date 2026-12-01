import { apiGet } from './client';

export type PlayerPlaymatItem = {
  identifier: string;
  name: string;
  imagePath: string;
  isDefault: boolean;
  sortOrder: number;
};

export function listPlaymats() {
  return apiGet<{ ok: boolean; playmats: PlayerPlaymatItem[] }>('/v1/playmats/list');
}
