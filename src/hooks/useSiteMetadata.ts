import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { buildSeo, SettingsRow } from '../config/seo';
import { supabase } from '../lib/supabase';

export interface SiteMetadata {
  siteTitle: string;
  faviconUrl: string;
  metaDescription: string;
  metaKeywords: string;
  ogImageUrl: string;
}

const UPDATED_EVENT = 'site-metadata-updated';

export const notifyMetadataUpdated = (row: SettingsRow) =>
  window.dispatchEvent(new CustomEvent(UPDATED_EVENT, { detail: row }));

const upsert = <T extends Element>(selector: string, create: () => T): T => {
  const found = document.head.querySelector<T>(selector);
  if (found) return found;
  const el = create();
  document.head.appendChild(el);
  return el;
};

function applyToDOM(row: SettingsRow, path: string) {
  const seo = buildSeo(row, path, window.location.origin);
  document.title = seo.title;

  seo.meta.forEach(([attr, key, value]) => {
    upsert(`meta[${attr}="${key}"]`, () => {
      const el = document.createElement('meta');
      el.setAttribute(attr, key);
      return el;
    }).setAttribute('content', value);
  });

  upsert('link[rel="canonical"]', () => {
    const el = document.createElement('link');
    el.rel = 'canonical';
    return el;
  }).setAttribute('href', seo.url);

  upsert('script[type="application/ld+json"]', () => {
    const el = document.createElement('script');
    el.type = 'application/ld+json';
    return el;
  }).textContent = JSON.stringify(seo.jsonLd);

  const favicon = typeof row.favicon_url === 'string' ? row.favicon_url : '';
  if (favicon) {
    document.getElementById('dynamic-favicon')?.setAttribute('href', favicon);
    document.getElementById('dynamic-apple-icon')?.setAttribute('href', favicon);
  }
}

export function useSiteMetadata() {
  const { pathname } = useLocation();
  const [row, setRow] = useState<SettingsRow | null>(null);

  useEffect(() => {
    supabase
      .from('app_settings')
      .select('*')
      .eq('id', 1)
      .single()
      .then(({ data }) => data && setRow(data));

    const onUpdate = (e: Event) =>
      setRow((prev) => ({ ...prev, ...(e as CustomEvent<SettingsRow>).detail }));
    window.addEventListener(UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(UPDATED_EVENT, onUpdate);
  }, []);

  useEffect(() => {
    applyToDOM(row ?? {}, pathname);
  }, [row, pathname]);
}
