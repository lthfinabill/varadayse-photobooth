/**
 * Alamat utama situs (dipakai untuk canonical URL, sitemap, dan Open Graph).
 * Pakai satu alamat saja; jika kamu lebih suka tanpa "www", ganti di sini, di
 * public/robots.txt, dan di public/sitemap.xml.
 */
export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://www.varadayse.my.id').replace(/\/+$/, '');

/** Mengubah path relatif (mis. "/og-banner.png") menjadi URL absolut. */
export function absoluteUrl(url: string): string {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}
