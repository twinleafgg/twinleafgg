import { appConfig } from '../env/config';

/** Resolve server-relative asset paths (e.g. /avatars/mew.png) against the API base. */
export function resolveAssetUrl(pathOrUrl: string | null | undefined): string {
  if (!pathOrUrl) {
    return '';
  }
  if (/^(https?:|data:|blob:)/i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const base = appConfig.apiUrl.replace(/\/$/, '');
  return `${base}${pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`}`;
}

/**
 * Cover art for Add-Ons may be an absolute URL or an uploaded filename under /addons.
 * Also unwraps mangled values like `/addons/https://…`.
 */
export function resolveAddonCoverUrl(
  imageUrlOrPath: string | null | undefined,
): string {
  const raw = (imageUrlOrPath || '').trim();
  if (!raw) {
    return '';
  }
  const embedded = raw.match(/https?:\/\/\S+/i);
  if (embedded) {
    return embedded[0];
  }
  if (raw.startsWith('//')) {
    return `https:${raw}`;
  }
  return resolveAssetUrl(raw);
}
