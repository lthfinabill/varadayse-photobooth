-- Tambahkan konfigurasi default Identitas Web, Favicon & SEO di tabel app_settings
INSERT INTO public.app_settings (key, value)
VALUES (
  'site_metadata',
  '{
    "siteTitle": "VARADAY6E PHOTOBOOTH — Interactive Studio",
    "faviconUrl": "/favicon.png",
    "metaDescription": "Abadikan momen terbaikmu dengan pengalaman photobooth interaktif, frame eksklusif, dan fitur Live Photo dari VARADAY6E.",
    "metaKeywords": "varadayse, varaday6e, photobooth, studio foto, live photo",
    "ogImageUrl": "/og-banner.png"
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;
