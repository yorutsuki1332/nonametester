/** Vercel Blob public host allowed by next.config remotePatterns. */
export const BLOB_PUBLIC_HOST = 'hhsjzpcnw03pegqu.public.blob.vercel-storage.com';

export function isManagedBlobUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === BLOB_PUBLIC_HOST;
  } catch {
    return false;
  }
}
