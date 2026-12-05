import { apiGet, apiPost } from './client';
import type { MatchHistoryResponse, ProfileJsonUrlResponse, ProfileResponse } from '../types/responses';

export function getProfileMe(): Promise<ProfileResponse> {
  return apiGet<ProfileResponse>('/v1/profile/me');
}

export function getProfileById(userId: number): Promise<ProfileResponse> {
  return apiGet<ProfileResponse>(`/v1/profile/get/${userId}`);
}

export function getMatchHistory(userId: number, page: number): Promise<MatchHistoryResponse> {
  return apiGet<MatchHistoryResponse>(`/v1/profile/matchHistory/${userId}/${page}`);
}

export function updateUserRole(targetUserId: number, roleId: number): Promise<{ ok: boolean | number }> {
  return apiPost<{ ok: boolean | number }>('/v1/profile/updateRole', { targetUserId, roleId });
}

export function getCardImagesUrl(): Promise<ProfileJsonUrlResponse> {
  return apiGet<ProfileJsonUrlResponse>('/v1/profile/cardImagesUrl');
}

export function getNightlyImagesUrl(): Promise<ProfileJsonUrlResponse> {
  return apiGet<ProfileJsonUrlResponse>('/v1/profile/nightlyImagesUrl');
}

export function setCardImagesUrl(jsonUrl: string): Promise<{ ok: boolean }> {
  return apiPost<{ ok: boolean }>('/v1/profile/setCardImagesUrl', { jsonUrl });
}

export function setNightlyImagesUrl(jsonUrl: string): Promise<{ ok: boolean }> {
  return apiPost<{ ok: boolean }>('/v1/profile/setNightlyImagesUrl', { jsonUrl });
}

export function getHoloTexturesUrl(): Promise<ProfileJsonUrlResponse> {
  return apiGet<ProfileJsonUrlResponse>('/v1/profile/holoTexturesUrl');
}

export function setHoloTexturesUrl(jsonUrl: string): Promise<{ ok: boolean }> {
  return apiPost<{ ok: boolean }>('/v1/profile/setHoloTexturesUrl', { jsonUrl });
}

export function getSleevesJsonUrl(): Promise<ProfileJsonUrlResponse> {
  return apiGet<ProfileJsonUrlResponse>('/v1/profile/sleevesJsonUrl');
}

export function setSleevesJsonUrl(jsonUrl: string): Promise<{ ok: boolean }> {
  return apiPost<{ ok: boolean }>('/v1/profile/setSleevesJsonUrl', { jsonUrl });
}

export function getDeckBoxesJsonUrl(): Promise<ProfileJsonUrlResponse> {
  return apiGet<ProfileJsonUrlResponse>('/v1/profile/deckBoxesJsonUrl');
}

export function setDeckBoxesJsonUrl(jsonUrl: string): Promise<{ ok: boolean }> {
  return apiPost<{ ok: boolean }>('/v1/profile/setDeckBoxesJsonUrl', { jsonUrl });
}

export function getCoinsJsonUrl(): Promise<ProfileJsonUrlResponse> {
  return apiGet<ProfileJsonUrlResponse>('/v1/profile/coinsJsonUrl');
}

export function setCoinsJsonUrl(jsonUrl: string): Promise<{ ok: boolean }> {
  return apiPost<{ ok: boolean }>('/v1/profile/setCoinsJsonUrl', { jsonUrl });
}

export function getPlaymatsJsonUrl(): Promise<ProfileJsonUrlResponse> {
  return apiGet<ProfileJsonUrlResponse>('/v1/profile/playmatsJsonUrl');
}

export function setPlaymatsJsonUrl(jsonUrl: string): Promise<{ ok: boolean }> {
  return apiPost<{ ok: boolean }>('/v1/profile/setPlaymatsJsonUrl', { jsonUrl });
}
