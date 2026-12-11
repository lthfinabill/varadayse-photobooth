import { useEffect } from 'react';
import { supabase } from '../lib/supabase';

export interface SiteMetadata {
  siteTitle: string;
  faviconUrl: string;
  metaDescription: string;
  metaKeywords: string;
  ogImageUrl: string;
}

export const applyMetadataToDOM = (meta: SiteMetadata) => {
  if (meta.siteTitle) {
    document.title = meta.siteTitle;
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', meta.siteTitle);
  }

  if (meta.faviconUrl) {
    const iconEl = document.getElementById('dynamic-favicon') as HTMLLinkElement | null;
    const appleIconEl = document.getElementById('dynamic-apple-icon') as HTMLLinkElement | null;
    if (iconEl) iconEl.href = meta.faviconUrl;
    if (appleIconEl) appleIconEl.href = meta.faviconUrl;
  }

  if (meta.metaDescription) {
    document.querySelector('meta[name="description"]')?.setAttribute('content', meta.metaDescription);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', meta.metaDescription);
  }

  if (meta.metaKeywords) {
    document.querySelector('meta[name="keywords"]')?.setAttribute('content', meta.metaKeywords);
  }

  if (meta.ogImageUrl) {
    document.querySelector('meta[property="og:image"]')?.setAttribute('content', meta.ogImageUrl);
  }
};

export function useSiteMetadata() {
  useEffect(() => {
    const fetchMetadata = async () => {
      const { data } = await supabase
        .from('app_settings')
        .select('site_title, favicon_url, meta_description, meta_keywords, og_image_url')
        .eq('id', 1)
        .single();

      if (data) {
        applyMetadataToDOM({
          siteTitle: data.site_title,
          faviconUrl: data.favicon_url,
          metaDescription: data.meta_description,
          metaKeywords: data.meta_keywords,
          ogImageUrl: data.og_image_url,
        });
      }
    };

    fetchMetadata();
  }, []);
}
