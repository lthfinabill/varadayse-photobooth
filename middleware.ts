/* Crawler (Google, WhatsApp, dll.) menerima HTML yang meta tag-nya sudah diisi dari panel admin.
   Pengunjung biasa tetap dilayani file statis, jadi kecepatan tidak terpengaruh. */
import { buildSeo } from './src/config/seo.js';

export const config = { matcher: ['/', '/behind-us'] };

const CRAWLERS =
  /googlebot|google-site-verification|google-inspectiontool|bingbot|duckduckbot|facebookexternalhit|facebot|whatsapp|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|pinterest/i;

const esc = (v: string) =>
  v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export default async function middleware(request: Request) {
  if (!CRAWLERS.test(request.headers.get('user-agent') ?? '')) return;

  const url = process.env.VITE_SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return;

  try {
    const { origin, pathname } = new URL(request.url);
    const [page, api] = await Promise.all([
      fetch(`${origin}/index.html`),
      fetch(`${url}/rest/v1/app_settings?id=eq.1&select=*`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(3000),
      }),
    ]);
    if (!page.ok || !api.ok) return;
    const row = (await api.json())[0];
    if (!row) return;

    const seo = buildSeo(row, pathname, origin);
    let html = (await page.text()).replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${esc(seo.title)}</title>`);
    html = html.replace(/\s*<meta\s+(?:name|property)="(?:description|keywords|og:[^"]*)"[^>]*>/gi, '');
    const favicon = typeof row.favicon_url === 'string' ? row.favicon_url.trim() : '';
    if (favicon) html = html.replace(/(<link id="dynamic-(?:favicon|apple-icon)"[^>]*href=")[^"]*"/g, (_, start) => `${start}${esc(favicon)}"`);
    const tags = [
      ...seo.meta.map(([a, k, v]) => `<meta ${a}="${k}" content="${esc(v)}">`),
      `<link rel="canonical" href="${esc(seo.url)}">`,
      `<script type="application/ld+json">${JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c')}</script>`,
    ].join('\n');
    html = html.replace('</head>', () => `${tags}\n</head>`);

    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  } catch {
    return; // gagal = kirim halaman statis biasa
  }
}
