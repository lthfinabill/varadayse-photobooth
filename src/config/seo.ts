/* Dipakai bersama oleh aplikasi (browser) dan middleware.ts (crawler). */
export type SettingsRow = Record<string, unknown>;

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const PRIVATE_PATH = /^\/(admin|gallery|result|capture|review|editor)(\/|$)/;

export function buildSeo(row: SettingsRow, path: string, origin: string) {
  const site = (text(row.site_url) || origin).replace(/\/+$/, '');
  const behind = path === '/behind-us';
  const siteTitle = text(row.site_title) || 'VARADAYSE PHOTOBOOTH — Interactive Studio';
  const title = (behind && text(row.behind_title)) || (behind ? `Behind Us | ${siteTitle}` : siteTitle);
  const description = (behind && text(row.behind_description)) || text(row.meta_description);
  const url = site + (behind ? '/behind-us' : '/');
  const image = new URL(text(row.og_image_url) || '/og-banner.png', site + '/').href;
  const robots = row.noindex || PRIVATE_PATH.test(path) ? 'noindex, nofollow' : 'index, follow';
  const author = text(row.author);

  const meta: [attr: 'name' | 'property', key: string, value: string][] = [
    ['name', 'description', description],
    ['name', 'keywords', text(row.meta_keywords)],
    ['name', 'author', author],
    ['name', 'robots', robots],
    ['name', 'google-site-verification', text(row.google_verification)],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:image', image],
    ['property', 'og:site_name', siteTitle],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
  ];

  const jsonLd = [
    // Nama situs yang ditampilkan Google di atas hasil pencarian.
    { '@context': 'https://schema.org', '@type': 'WebSite', name: siteTitle, url: site + '/' },
    {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: siteTitle,
    url: site + '/',
    description: text(row.meta_description),
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Any',
    ...(author ? { author: { '@type': 'Person', name: author } } : {}),
    },
  ];

  return { title, url, meta: meta.filter(([, , v]) => v), jsonLd };
}

/** Menerima kode saja atau seluruh tag <meta ... content="..."> yang ditempel dari Google. */
export const parseVerification = (input: string) =>
  (input.match(/content=["']([^"']+)["']/i)?.[1] ?? input).trim();
