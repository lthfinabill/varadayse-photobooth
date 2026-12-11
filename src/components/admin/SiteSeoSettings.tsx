import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { SiteMetadata, applyMetadataToDOM } from '../../hooks/useSiteMetadata';

export const SiteSeoSettings: React.FC = () => {
  const [form, setForm] = useState<SiteMetadata>({
    siteTitle: 'VARADAY6E PHOTOBOOTH — Interactive Studio',
    faviconUrl: '/favicon.png',
    metaDescription: '',
    metaKeywords: '',
    ogImageUrl: '/og-banner.png',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    supabase
      .from('app_settings')
      .select('site_title, favicon_url, meta_description, meta_keywords, og_image_url')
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
      setStatusMsg(`Gagal upload: ${uploadError.message}`);
    }
    setUploading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');

    const { error } = await supabase
      .from('app_settings')
      .update({
        site_title: form.siteTitle,
        favicon_url: form.faviconUrl,
        meta_description: form.metaDescription,
        meta_keywords: form.metaKeywords,
        og_image_url: form.ogImageUrl,
      })
      .eq('id', 1);

    if (error) {
      setStatusMsg(`Gagal menyimpan: ${error.message}`);
    } else {
      applyMetadataToDOM(form);
      setStatusMsg('Pengaturan Web, Favicon & SEO berhasil diperbarui!');
    }
    setSaving(false);
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 border border-neutral-800 p-6 bg-neutral-900/60">
      <h3 className="text-lg font-semibold tracking-wide">IDENTITAS WEB, FAVICON & SEO</h3>

      <div>
        <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-1">
          Nama Web (Judul Tab Browser)
        </label>
        <input
          type="text"
          value={form.siteTitle}
          onChange={(e) => setForm({ ...form, siteTitle: e.target.value })}
          className="w-full bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm"
          placeholder="VARADAY6E PHOTOBOOTH — Interactive Studio"
          required
        />
      </div>

      <div>
        <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-1">
          Favicon (Upload PNG/ICO atau Tempel URL)
        </label>
        <div className="flex items-center gap-3">
          <img
            src={form.faviconUrl}
            alt="Favicon Preview"
            className="w-9 h-9 object-contain border border-neutral-700 bg-neutral-950 p-1"
          />
          <input
            type="text"
            value={form.faviconUrl}
            onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })}
            className="flex-1 bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm"
          />
          <label className="cursor-pointer bg-neutral-800 hover:bg-neutral-700 px-3 py-2 text-xs">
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
        <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-1">
          Deskripsi SEO (Meta Description)
        </label>
        <textarea
          rows={3}
          value={form.metaDescription}
          onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
          className="w-full bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm"
          placeholder="Deskripsi singkat aplikasi yang muncul di hasil pencarian Google..."
        />
      </div>

      <div>
        <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-1">
          Kata Kunci SEO (Pisahkan dengan koma)
        </label>
        <input
          type="text"
          value={form.metaKeywords}
          onChange={(e) => setForm({ ...form, metaKeywords: e.target.value })}
          className="w-full bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm"
          placeholder="photobooth, varadayse, studio foto, live photo"
        />
      </div>

      <div>
        <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-1">
          Banner Preview Link / Social Share (OG Image)
        </label>
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={form.ogImageUrl}
            onChange={(e) => setForm({ ...form, ogImageUrl: e.target.value })}
            className="flex-1 bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm"
          />
          <label className="cursor-pointer bg-neutral-800 hover:bg-neutral-700 px-3 py-2 text-xs">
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

      {statusMsg && <p className="text-xs text-emerald-400">{statusMsg}</p>}

      <button
        type="submit"
        disabled={saving}
        className="bg-[#8b1528] hover:bg-[#a11930] text-white px-5 py-2.5 text-xs font-semibold tracking-wider uppercase"
      >
        {saving ? 'Menyimpan...' : 'Simpan Pengaturan SEO & Branding'}
      </button>
    </form>
  );
};
