import { defineConfig, loadEnv, Plugin } from 'vite';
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

export default defineConfig(({ mode }) => ({
  plugins: [react(), inlineCss(), preconnectSupabase(loadEnv(mode, process.cwd()).VITE_SUPABASE_URL)],
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
  },
  server: {
    port: 5173,
    host: true,
  },
}));
