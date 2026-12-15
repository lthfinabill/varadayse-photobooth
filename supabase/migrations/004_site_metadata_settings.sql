-- Tambahkan konfigurasi default Identitas Web, Favicon & SEO di tabel app_settings
INSERT INTO public.app_settings (key, value)
VALUES (
  'site_metadata',
  '{
    "siteTitle": "VARADAYSE PHOTOBOOTH — Interactive Studio",
    "faviconUrl": "/favicon.png",
    "metaDescription": "Abadikan momen terbaikmu dengan pengalaman photobooth interaktif, frame eksklusif, dan fitur Live Photo dari VARADAYSE.",
    "metaKeywords": "varadayse, photobooth, studio foto, live photo",
    "ogImageUrl": "/og-banner.png"
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;
