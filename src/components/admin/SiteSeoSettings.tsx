import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { parseVerification } from '../../config/seo';
import { notifyMetadataUpdated, SiteMetadata } from '../../hooks/useSiteMetadata';

export const SiteSeoSettings: React.FC = () => {
  const [form, setForm] = useState<SiteMetadata>({
    siteTitle: 'VARADAYSE PHOTOBOOTH — Interactive Studio',
    faviconUrl: '/favicon.png',
    metaDescription: '',
    metaKeywords: '',
    ogImageUrl: '/og-banner.png',
  });
  const [advanced, setAdvanced] = useState({
    site_url: '',
    author: '',
    google_verification: '',
    noindex: false,
    behind_title: '',
    behind_description: '',
  });
  const [hasAdvanced, setHasAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    supabase
      .from('app_settings')
      .select('*')
      .eq('id', 1)
      .single()
      .then(({ data }) => {
        if (data) {
          setForm({
            siteTitle: data.site_title,
            faviconUrl: data.favicon_url,
            metaDescription: data.meta_description,
            metaKeywords: data.meta_keywords,
            ogImageUrl: data.og_image_url,
          });
          if ('site_url' in data) {
            setHasAdvanced(true);
            setAdvanced({
              site_url: data.site_url,
              author: data.author,
              google_verification: data.google_verification,
              noindex: data.noindex,
              behind_title: data.behind_title,
              behind_description: data.behind_description,
            });
          }
        }
      });
  }, []);

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'faviconUrl' | 'ogImageUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const ext = file.name.split('.').pop();
    const filePath = `branding/${field}-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('frames')
      .upload(filePath, file, { upsert: true });

    if (!uploadError) {
      const { data } = supabase.storage.from('frames').getPublicUrl(filePath);
      setForm((prev) => ({ ...prev, [field]: data.publicUrl }));
    } else {
      setStatusMsg(`Upload failed: ${uploadError.message}`);
    }
    setUploading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');

    const siteUrl = advanced.site_url.trim().replace(/\/+$/, '');
    if (siteUrl && !/^https:\/\/[^\s/]+$/.test(siteUrl)) {
      setStatusMsg('Website address must look like https://yourdomain.com');
      setSaving(false);
      return;
    }
    const extra = {
      ...advanced,
      site_url: siteUrl,
      google_verification: parseVerification(advanced.google_verification),
    };
    const row = {
      site_title: form.siteTitle,
      favicon_url: form.faviconUrl,
      meta_description: form.metaDescription,
      meta_keywords: form.metaKeywords,
      og_image_url: form.ogImageUrl,
      ...(hasAdvanced ? extra : {}),
    };

    // .select() supaya ketahuan kalau RLS menolak diam-diam (0 baris berubah).
    const { data, error } = await supabase.from('app_settings').update(row).eq('id', 1).select('id');

    if (error || !data?.length) {
      setStatusMsg(`Failed to save: ${error?.message ?? 'your role is not allowed to change these settings.'}`);
    } else {
      if (hasAdvanced) setAdvanced(extra);
      notifyMetadataUpdated(row);
      setStatusMsg('Site, favicon, and SEO settings updated!');
    }
    setSaving(false);
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-[#D9D9D9] p-5 border-2 border-[#3D3D3F] space-y-3 text-xs text-[#101014]"
    >
      <h3 className="font-bold text-sm uppercase">Site Identity, Favicon & SEO</h3>

      <div>
        <label className="block font-bold mb-1">Site Name (Browser Tab Title)</label>
        <input
          type="text"
          value={form.siteTitle}
          onChange={(e) => setForm({ ...form, siteTitle: e.target.value })}
          className="w-full bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]"
          placeholder="VARADAYSE PHOTOBOOTH — Interactive Studio"
          required
        />
      </div>

      <div>
        <label className="block font-bold mb-1">Favicon (upload a PNG/ICO or paste a URL)</label>
        <div className="flex flex-wrap items-center gap-2">
          <img
            src={form.faviconUrl}
            alt="Favicon Preview"
            className="w-9 h-9 object-contain border border-[#3D3D3F] bg-[#E9ECE9] p-1 shrink-0"
          />
          <input
            type="text"
            value={form.faviconUrl}
            onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })}
            className="flex-1 min-w-[8rem] bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]"
          />
          <label className="btn-pop cursor-pointer bg-[#3D3D3F] hover:bg-[#101014] text-[#E9ECE9] px-3 py-2 text-xs font-bold shrink-0">
            {uploading ? 'Uploading...' : 'Upload File'}
            <input
              type="file"
              accept="image/png,image/x-icon,image/svg+xml"
              className="hidden"
              onChange={(e) => handleFileUpload(e, 'faviconUrl')}
            />
          </label>
        </div>
      </div>

      <div>
        <label className="block font-bold mb-1">SEO Description (Meta Description)</label>
        <textarea
          rows={3}
          value={form.metaDescription}
          onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
          className="w-full bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]"
          placeholder="Short description of the app shown in Google search results..."
        />
      </div>

      <div>
        <label className="block font-bold mb-1">SEO Keywords (comma-separated)</label>
        <input
          type="text"
          value={form.metaKeywords}
          onChange={(e) => setForm({ ...form, metaKeywords: e.target.value })}
          className="w-full bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]"
          placeholder="photobooth, varadayse, photo studio, live photo"
        />
      </div>

      <div>
        <label className="block font-bold mb-1">Banner Preview Link / Social Share (OG Image)</label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={form.ogImageUrl}
            onChange={(e) => setForm({ ...form, ogImageUrl: e.target.value })}
            className="flex-1 min-w-[8rem] bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]"
          />
          <label className="btn-pop cursor-pointer bg-[#3D3D3F] hover:bg-[#101014] text-[#E9ECE9] px-3 py-2 text-xs font-bold shrink-0">
            Upload Banner
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleFileUpload(e, 'ogImageUrl')}
            />
          </label>
        </div>
      </div>

      <details className="border border-[#3D3D3F] p-3">
        <summary className="font-bold uppercase cursor-pointer">Advanced SEO & Google Search Console</summary>
        {hasAdvanced ? (
        <div className="space-y-3 mt-3">
          <label className="block">
            <span className="block font-bold mb-1">Website address</span>
            <input
              type="text"
              value={advanced.site_url}
              onChange={(e) => setAdvanced({ ...advanced, site_url: e.target.value })}
              placeholder="https://yourdomain.com"
              className="w-full bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]"
            />
            <p className="mt-1 text-[11px] text-[#3D3D3F]">Used for the canonical link, sitemap.xml and robots.txt. No trailing slash.</p>
          </label>
          <label className="block">
            <span className="block font-bold mb-1">Google Search Console verification</span>
            <input
              type="text"
              value={advanced.google_verification}
              onChange={(e) => setAdvanced({ ...advanced, google_verification: e.target.value })}
              placeholder="Paste the meta tag or its content value"
              className="w-full bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]"
            />
            <p className="mt-1 text-[11px] text-[#3D3D3F]">Search Console › URL prefix › HTML tag. Save here first, then press Verify.</p>
          </label>
          <label className="block">
            <span className="block font-bold mb-1">Author</span>
            <input
              type="text"
              value={advanced.author}
              onChange={(e) => setAdvanced({ ...advanced, author: e.target.value })}
              placeholder="Your name"
              className="w-full bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]"
            />
          </label>
          <label className="block">
            <span className="block font-bold mb-1">Behind Us: title on Google</span>
            <input
              type="text" maxLength={60}
              value={advanced.behind_title}
              onChange={(e) => setAdvanced({ ...advanced, behind_title: e.target.value })}
              placeholder="Behind Us | VARADAYSE"
              className="w-full bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]"
            />
          </label>
          <label className="block">
            <span className="block font-bold mb-1">Behind Us: description on Google</span>
            <textarea
              rows={3} maxLength={160}
              value={advanced.behind_description}
              onChange={(e) => setAdvanced({ ...advanced, behind_description: e.target.value })}
              placeholder="Short description"
              className="w-full bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]"
            />
          </label>
          <label className="flex items-center gap-2 font-bold">
            <input
              type="checkbox"
              checked={advanced.noindex}
              onChange={(e) => setAdvanced({ ...advanced, noindex: e.target.checked })}
            />
            Hide the whole site from Google (noindex)
          </label>
          <p className="text-[11px] text-[#3D3D3F] break-all">
            Sitemap to submit: {(advanced.site_url || window.location.origin).replace(/\/+$/, '')}/sitemap.xml
          </p>
        </div>
        ) : (
          <p className="mt-2">Run supabase/migrations/008_advanced_seo.sql in Supabase, then reload this page.</p>
        )}
      </details>

      {statusMsg && <p className="text-xs font-semibold text-[#4D674F]">{statusMsg}</p>}

      <button
        type="submit"
        disabled={saving}
        className="btn-pop bg-[#8B1232] text-[#E9ECE9] px-4 py-2 text-xs font-bold"
      >
        {saving ? 'Saving...' : 'Save SEO & Branding Settings'}
      </button>
    </form>
  );
};
