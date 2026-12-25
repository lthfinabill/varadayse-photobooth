/* /robots.txt dan /sitemap.xml, mengikuti alamat situs di panel admin. */
export default async function handler(req, res) {
  let site = `https://${req.headers.host}`;
  let noindex = false;
  try {
    const url = process.env.VITE_SUPABASE_URL.replace(/\/+$/, '');
    const key = process.env.VITE_SUPABASE_ANON_KEY;
    const r = await fetch(`${url}/rest/v1/app_settings?id=eq.1&select=*`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(3000),
    });
    const row = (await r.json())[0];
    if (row?.site_url) site = row.site_url.replace(/\/+$/, '');
    noindex = Boolean(row?.noindex);
  } catch {
    /* pakai nilai bawaan */
  }

  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');

  if (req.query.file === 'sitemap') {
    const esc = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const urls = noindex ? [] : ['/', '/behind-us'];
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    return res.status(200).send(
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        urls.map((p) => `  <url><loc>${esc(site + p)}</loc></url>\n`).join('') +
        '</urlset>\n'
    );
  }

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  // Halaman privat tidak di-Disallow: Google harus bisa membaca header noindex-nya.
  return res.status(200).send(`User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
}
