import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SITE_URL } from '../../config/site';

interface PageSeo {
  title?: string;
  description?: string;
}

/** Halaman yang boleh muncul di Google. Halaman lain (alur foto, galeri pribadi, admin) di-noindex. */
const INDEXABLE_PAGES: Record<string, PageSeo> = {
  '/': {},
  '/behind-us': {
    title: 'Behind Us',
    description:
      'The story behind Varadayse, its maker, how the browser photobooth works, and how to get in touch.',
  },
};

function upsertTag(selector: string, create: () => HTMLElement, attr: string, value: string | null) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (value === null) {
    el?.remove();
    return;
  }
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

const makeMeta = (key: 'name' | 'property', value: string) => () => {
  const el = document.createElement('meta');
  el.setAttribute(key, value);
  return el;
};

/**
 * Mengatur tag SEO per halaman di sisi klien: robots (index/noindex), canonical, og:url,
 * serta judul dan deskripsi untuk halaman publik selain Home.
 */
export const RouteMeta: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    const page = INDEXABLE_PAGES[path];
    const indexable = page !== undefined;
    const root = document.documentElement;

    const apply = () => {
      // Simpan judul dan deskripsi situs (dari index.html atau database) sebagai acuan
      const descEl = document.head.querySelector('meta[name="description"]');
      if (!root.dataset.siteTitle) root.dataset.siteTitle = document.title;
      if (!root.dataset.siteDescription) root.dataset.siteDescription = descEl?.getAttribute('content') ?? '';

      upsertTag('meta[name="robots"]', makeMeta('name', 'robots'), 'content', indexable ? 'index, follow' : 'noindex, nofollow');

      const url = indexable ? `${SITE_URL}${path === '/' ? '/' : path}` : null;
      upsertTag('link[rel="canonical"]', () => {
        const el = document.createElement('link');
        el.setAttribute('rel', 'canonical');
        return el;
      }, 'href', url);
      upsertTag('meta[property="og:url"]', makeMeta('property', 'og:url'), 'content', url);

      const brand = (root.dataset.siteTitle || '').split(' — ')[0] || 'VARADAYSE PHOTOBOOTH';
      const title = page?.title ? `${page.title} | ${brand}` : root.dataset.siteTitle || document.title;
      const description = page?.description || root.dataset.siteDescription || '';
      document.title = title;
      document.head.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
      if (description) {
        descEl?.setAttribute('content', description);
        document.head.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
      }
    };

    apply();
    // Isi dari database (judul/deskripsi di admin) tiba belakangan: terapkan ulang untuk halaman ini
    window.addEventListener('site-metadata-applied', apply);
    return () => window.removeEventListener('site-metadata-applied', apply);
  }, [pathname]);

  return null;
};
