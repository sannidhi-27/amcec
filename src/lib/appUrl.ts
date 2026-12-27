export const DEPLOYED_APP_URL = 'https://sannidhi-27.github.io/amcec/';

function isLocalhostUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?(\/|$)/i.test(url.trim());
}

/**
 * Returns the canonical public URL for AMC WAYFINDER.
 * Reads VITE_PUBLIC_URL when provided (unless it points to localhost),
 * otherwise falls back to https://sannidhi-27.github.io/amcec/.
 * Never returns a localhost address.
 */
export function getPublicBaseUrl(): string {
  const envUrl = (import.meta.env.VITE_PUBLIC_URL as string | undefined)?.trim();
  if (envUrl && !isLocalhostUrl(envUrl)) {
    return envUrl.endsWith('/') ? envUrl : `${envUrl}/`;
  }
  return DEPLOYED_APP_URL;
}

/**
 * Builds the public QR URL opening the site root.
 */
export function buildPublicSiteUrl(): string {
  return getPublicBaseUrl();
}
