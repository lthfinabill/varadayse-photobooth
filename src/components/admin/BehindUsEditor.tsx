import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import {
  BehindUsContent,
  DEFAULT_BEHIND_US,
  MAX_BEHIND_US_STEPS,
  initialsOf,
} from '../../config/behindUs';
import { supabase } from '../../lib/supabase';
import { fetchBehindUs, saveBehindUs } from '../../services/behindUsService';

const INPUT = 'w-full bg-[#E9ECE9] border border-[#3D3D3F] p-2 text-xs text-[#101014]';

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({
  label,
  hint,
  children,
}) => (
  <div>
    <label className="block font-bold mb-1">{label}</label>
    {children}
    {hint && <p className="mt-1 text-[11px] text-[#3D3D3F]">{hint}</p>}
  </div>
);

const Panel: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="bg-[#D9D9D9] p-5 border-2 border-[#3D3D3F] space-y-3 text-xs text-[#101014]">
    <h3 className="font-bold text-sm uppercase">{title}</h3>
    {children}
  </section>
);

interface Props {
  /** Hanya OWNER yang diizinkan menyimpan oleh aturan database. */
  canEdit: boolean;
}

export const BehindUsEditor: React.FC<Props> = ({ canEdit }) => {
  const [form, setForm] = useState<BehindUsContent>(DEFAULT_BEHIND_US);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setPreviewFailed(false);
  }, [form.makerPhoto]);

  useEffect(() => {
    fetchBehindUs().then((content) => {
      setForm(content);
      setLoaded(true);
    });
  }, []);

  const set = <K extends keyof BehindUsContent>(key: K, value: BehindUsContent[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setStatus(null);
  };

  const setStep = (index: number, patch: Partial<{ title: string; text: string }>) =>
    set(
      'steps',
      form.steps.map((s, i) => (i === index ? { ...s, ...patch } : s))
    );

  const moveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= form.steps.length) return;
    const steps = [...form.steps];
    [steps[index], steps[target]] = [steps[target], steps[index]];
    set('steps', steps);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatus({ ok: false, text: 'File harus berupa gambar (JPG, PNG, atau WebP).' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatus({ ok: false, text: 'Ukuran foto maksimal 5 MB.' });
      return;
    }
    setUploading(true);
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `site/behind-us-maker-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('frames').upload(path, file, { upsert: false });
    if (error) {
      setStatus({ ok: false, text: `Gagal upload foto: ${error.message}` });
    } else {
      const { data } = supabase.storage.from('frames').getPublicUrl(path);
      set('makerPhoto', data.publicUrl);
      setStatus({ ok: true, text: 'Foto terunggah. Tekan "Simpan" untuk menerapkannya.' });
    }
    setUploading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    const error = await saveBehindUs(form);
    setSaving(false);
    setStatus(
      error
        ? {
            ok: false,
            text: `Gagal menyimpan: ${error}. Pastikan migration 007_behind_us_content.sql sudah dijalankan di Supabase.`,
          }
        : { ok: true, text: 'Halaman Behind Us berhasil diperbarui!' }
    );
  };

  const handleReset = async () => {
    if (!canEdit) return;
    if (!window.confirm('Kembalikan semua isi Behind Us ke teks bawaan? Perubahan yang sudah disimpan akan hilang.')) {
      return;
    }
    setSaving(true);
    const error = await saveBehindUs(null);
    setSaving(false);
    if (error) {
      setStatus({ ok: false, text: `Gagal mengembalikan: ${error}` });
      return;
    }
    setForm(DEFAULT_BEHIND_US);
    setStatus({ ok: true, text: 'Isi Behind Us dikembalikan ke teks bawaan.' });
  };

  if (!loaded) {
    return <div className="text-xs font-semibold">Memuat isi Behind Us…</div>;
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#3D3D3F] max-w-xl">
          Ubah teks, foto, dan tautan halaman Behind Us di sini.{' '}
          {canEdit ? '' : 'Hanya OWNER yang bisa menyimpan perubahan.'}
        </p>
        <a
          href="/behind-us"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-pop bg-[#3D3D3F] hover:bg-[#101014] text-[#E9ECE9] px-3 py-2 text-xs font-bold"
        >
          Lihat halaman
        </a>
      </div>

      <Panel title="Pembuka">
        <Field label="Kalimat di bawah judul">
          <input
            type="text"
            value={form.intro}
            onChange={(e) => set('intro', e.target.value)}
            className={INPUT}
            disabled={!canEdit}
          />
        </Field>
      </Panel>

      <Panel title="Awal pembuatan">
        <Field label="Judul bagian">
          <input
            type="text"
            value={form.storyHeading}
            onChange={(e) => set('storyHeading', e.target.value)}
            className={INPUT}
            disabled={!canEdit}
          />
        </Field>
        <Field label="Cerita" hint="Pisahkan paragraf dengan satu baris kosong.">
          <textarea
            value={form.story}
            onChange={(e) => set('story', e.target.value)}
            rows={7}
            className={INPUT}
            disabled={!canEdit}
          />
        </Field>
      </Panel>

      <Panel title="Pembuat">
        <Field label="Judul bagian">
          <input
            type="text"
            value={form.makerHeading}
            onChange={(e) => set('makerHeading', e.target.value)}
            className={INPUT}
            disabled={!canEdit}
          />
        </Field>
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Nama">
            <input
              type="text"
              value={form.makerName}
              onChange={(e) => set('makerName', e.target.value)}
              className={INPUT}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Peran">
            <input
              type="text"
              value={form.makerRole}
              onChange={(e) => set('makerRole', e.target.value)}
              className={INPUT}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Lokasi">
            <input
              type="text"
              value={form.makerLocation}
              onChange={(e) => set('makerLocation', e.target.value)}
              className={INPUT}
              disabled={!canEdit}
            />
          </Field>
        </div>
        <Field label="Foto (unggah atau tempel URL)" hint="Kosongkan untuk menampilkan inisial nama. Rasio 4:5 (potret) paling pas.">
          <div className="flex flex-wrap items-center gap-2">
            {form.makerPhoto && !previewFailed ? (
              <img
                src={form.makerPhoto}
                alt="Pratinjau foto"
                onError={() => setPreviewFailed(true)}
                className="w-14 h-[70px] object-cover border border-[#3D3D3F] bg-[#E9ECE9] shrink-0"
              />
            ) : (
              <div className="w-14 h-[70px] border border-[#3D3D3F] bg-[#3D3D3F] text-[#E9ECE9] flex items-center justify-center text-lg font-semibold shrink-0">
                {initialsOf(form.makerName)}
              </div>
            )}
            <input
              type="text"
              value={form.makerPhoto}
              onChange={(e) => set('makerPhoto', e.target.value)}
              className={`${INPUT} flex-1 min-w-[8rem]`}
              placeholder="/assets/behind-us/luthfi.jpg"
              disabled={!canEdit}
            />
            {canEdit && (
              <>
                <label className="btn-pop cursor-pointer bg-[#3D3D3F] hover:bg-[#101014] text-[#E9ECE9] px-3 py-2 text-xs font-bold shrink-0">
                  {uploading ? 'Uploading...' : 'Upload Foto'}
                  <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                </label>
                {form.makerPhoto && (
                  <button
                    type="button"
                    onClick={() => set('makerPhoto', '')}
                    className="btn-pop bg-[#8B1232] text-[#E9ECE9] px-3 py-2 text-xs font-bold shrink-0"
                  >
                    Hapus
                  </button>
                )}
              </>
            )}
          </div>
        </Field>
        <Field label="Tentang pembuat" hint="Pisahkan paragraf dengan satu baris kosong.">
          <textarea
            value={form.makerBio}
            onChange={(e) => set('makerBio', e.target.value)}
            rows={5}
            className={INPUT}
            disabled={!canEdit}
          />
        </Field>
      </Panel>

      <Panel title="Cara kerja">
        <Field label="Judul bagian">
          <input
            type="text"
            value={form.howHeading}
            onChange={(e) => set('howHeading', e.target.value)}
            className={INPUT}
            disabled={!canEdit}
          />
        </Field>
        <div className="space-y-2">
          {form.steps.map((step, i) => (
            <div key={i} className="flex flex-wrap items-start gap-2 bg-[#E9ECE9]/60 p-2 border border-[#3D3D3F]/40">
              <span className="w-6 h-6 rounded-full bg-[#3D3D3F] text-[#E9ECE9] flex items-center justify-center font-bold shrink-0 mt-1">
                {i + 1}
              </span>
              <input
                type="text"
                value={step.title}
                onChange={(e) => setStep(i, { title: e.target.value })}
                className={`${INPUT} sm:w-40 sm:flex-none flex-1 min-w-[6rem]`}
                placeholder="Judul"
                disabled={!canEdit}
              />
              <input
                type="text"
                value={step.text}
                onChange={(e) => setStep(i, { text: e.target.value })}
                className={`${INPUT} flex-1 min-w-[10rem]`}
                placeholder="Penjelasan singkat"
                disabled={!canEdit}
              />
              {canEdit && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveStep(i, -1)}
                    disabled={i === 0}
                    aria-label="Naikkan"
                    className="btn-pop p-2 bg-[#3D3D3F] text-[#E9ECE9] disabled:opacity-40"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveStep(i, 1)}
                    disabled={i === form.steps.length - 1}
                    aria-label="Turunkan"
                    className="btn-pop p-2 bg-[#3D3D3F] text-[#E9ECE9] disabled:opacity-40"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => set('steps', form.steps.filter((_, idx) => idx !== i))}
                    aria-label="Hapus langkah"
                    className="btn-pop p-2 bg-[#8B1232] text-[#E9ECE9]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          ))}
          {canEdit && form.steps.length < MAX_BEHIND_US_STEPS && (
            <button
              type="button"
              onClick={() => set('steps', [...form.steps, { title: '', text: '' }])}
              className="btn-pop inline-flex items-center gap-1.5 bg-[#4D674F] text-[#E9ECE9] px-3 py-2 text-xs font-bold"
            >
              <Plus size={14} /> Tambah langkah
            </button>
          )}
        </div>
      </Panel>

      <Panel title="Kontak">
        <Field label="Judul bagian">
          <input
            type="text"
            value={form.contactHeading}
            onChange={(e) => set('contactHeading', e.target.value)}
            className={INPUT}
            disabled={!canEdit}
          />
        </Field>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Email" hint="Kosongkan untuk menyembunyikan tombol email dan tombol kirim desain.">
            <input
              type="email"
              value={form.contactEmail}
              onChange={(e) => set('contactEmail', e.target.value)}
              className={INPUT}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Behance" hint="Kosongkan untuk menyembunyikan tombolnya.">
            <input
              type="url"
              value={form.behanceUrl}
              onChange={(e) => set('behanceUrl', e.target.value)}
              className={INPUT}
              placeholder="https://www.behance.net/…"
              disabled={!canEdit}
            />
          </Field>
          <Field label="LinkedIn">
            <input
              type="url"
              value={form.linkedinUrl}
              onChange={(e) => set('linkedinUrl', e.target.value)}
              className={INPUT}
              placeholder="https://www.linkedin.com/in/…"
              disabled={!canEdit}
            />
          </Field>
          <Field label="Instagram">
            <input
              type="url"
              value={form.instagramUrl}
              onChange={(e) => set('instagramUrl', e.target.value)}
              className={INPUT}
              placeholder="https://www.instagram.com/…"
              disabled={!canEdit}
            />
          </Field>
        </div>
      </Panel>

      <Panel title="Tombol kirim desain">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Teks tombol" hint="Kosongkan untuk menyembunyikan tombolnya.">
            <input
              type="text"
              value={form.submitLabel}
              onChange={(e) => set('submitLabel', e.target.value)}
              className={INPUT}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Subjek email">
            <input
              type="text"
              value={form.submitSubject}
              onChange={(e) => set('submitSubject', e.target.value)}
              className={INPUT}
              disabled={!canEdit}
            />
          </Field>
        </div>
        <Field label="Catatan di bawah tombol">
          <input
            type="text"
            value={form.submitNote}
            onChange={(e) => set('submitNote', e.target.value)}
            className={INPUT}
            disabled={!canEdit}
          />
        </Field>
        <Field label="Isi email otomatis" hint="Teks ini sudah terisi di email baru saat tombol ditekan.">
          <textarea
            value={form.submitBody}
            onChange={(e) => set('submitBody', e.target.value)}
            rows={6}
            className={INPUT}
            disabled={!canEdit}
          />
        </Field>
      </Panel>

      <div className="flex flex-wrap items-center gap-2">
        {canEdit && (
          <>
            <button
              type="submit"
              disabled={saving || uploading}
              className="btn-pop bg-[#8B1232] text-[#E9ECE9] px-5 py-2.5 text-xs font-bold disabled:opacity-60"
            >
              {saving ? 'Menyimpan…' : 'Simpan'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="btn-pop bg-[#3D3D3F] hover:bg-[#101014] text-[#E9ECE9] px-4 py-2.5 text-xs font-bold"
            >
              Kembalikan ke teks bawaan
            </button>
          </>
        )}
        {status && (
          <span className={`text-xs font-semibold ${status.ok ? 'text-[#4D674F]' : 'text-[#8B1232]'}`}>
            {status.text}
          </span>
        )}
      </div>
    </form>
  );
};
