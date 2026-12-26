import { defineConfig, loadEnv, Plugin } from 'vite';
import { buildSeo } from './src/config/seo';
import react from '@vitejs/plugin-react';

// CSS-nya kecil (±7 KB gzip), jadi ditanam ke HTML agar tidak memblokir render.
const inlineCss = (): Plugin => ({
  name: 'inline-css',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    if (html?.type !== 'asset') return;
    for (const [name, file] of Object.entries(bundle)) {
      if (file.type !== 'asset' || !name.endsWith('.css')) continue;
      const tag = new RegExp(`<link[^>]+href="/${name}"[^>]*>`);
      const source = String(html.source);
      if (!tag.test(source)) continue;
      html.source = source.replace(tag, () => `<style>${file.source}</style>`);
    }
  },
});

const preconnectSupabase = (url?: string): Plugin => ({
  name: 'preconnect-supabase',
  transformIndexHtml: () =>
    url ? [{ tag: 'link', attrs: { rel: 'preconnect', href: url, crossorigin: '' }, injectTo: 'head' }] : [],
});

// Teks SEO bawaan di HTML diambil dari panel admin saat build, supaya tidak ada versi lain.
const adminSeo = (url?: string, key?: string): Plugin => ({
  name: 'admin-seo',
  apply: 'build',
  async transformIndexHtml(html) {
    if (!url || !key) return html;
    try {
      const res = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/app_settings?id=eq.1&select=*`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(5000),
      });
      const row = (await res.json())[0];
      if (!row) return html;
      const seo = buildSeo(row, '/', '');
      const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      let out = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(seo.title)}</title>`);
      for (const [attr, name, value] of seo.meta) {
        if (!/^(description|keywords|og:title|og:description)$/.test(name)) continue;
        out = out.replace(new RegExp(`(<meta ${attr}="${name}" content=")[^"]*"`), (_, start) => `${start}${esc(value)}"`);
      }
      return out;
    } catch {
      this.warn('Pengaturan SEO admin tidak terbaca, memakai teks bawaan.');
      return html;
    }
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), inlineCss(), preconnectSupabase(loadEnv(mode, process.cwd()).VITE_SUPABASE_URL), adminSeo(loadEnv(mode, process.cwd()).VITE_SUPABASE_URL, loadEnv(mode, process.cwd()).VITE_SUPABASE_ANON_KEY)],
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
  },
  server: {
    port: 5173,
    host: true,
  },
}));
