import React, { useEffect, useState } from 'react';
import { RefreshCw, Check, Sliders } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { useAuth } from '../contexts/AuthContext';
import { useBooth } from '../contexts/BoothContext';
import { SiteSeoSettings } from '../components/admin/SiteSeoSettings';
import {
  DEFAULT_4R_SLOTS,
  GITHUB_ASSET_CONFIG,
  clearAssetsCache,
  loadResolvedBoothAssets,
  syncGitHubAssetsToSupabase,
} from '../services/githubAssetService';

type AdminTab =
  | 'overview'
  | 'frames'
  | 'camera_slots'
  | 'stickers'
  | 'filters'
  | 'settings'
  | 'admins';

export const AdminDashboardPage: React.FC = () => {
  const { user, role, signOut } = useAuth();
  const { refreshAssets } = useBooth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState({ totalSessions: 0, totalPhotos: 0, totalExports: 0 });
  const [frames, setFrames] = useState<any[]>([]);
  const [selectedFrameId, setSelectedFrameId] = useState<string>('');
  const [slots, setSlots] = useState<any[]>([]);
  const [stickers, setStickers] = useState<any[]>([]);
  const [filters, setFilters] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [admins, setAdmins] = useState<any[]>([]);
  const [syncingGithub, setSyncingGithub] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncIsError, setSyncIsError] = useState(false);

  const isOwner = role === 'OWNER';
  const isOwnerOrAdmin = role === 'OWNER' || role === 'ADMIN';

  const loadDashboardData = async (autoSyncGithub = false) => {
    if (autoSyncGithub && GITHUB_ASSET_CONFIG.owner) {
      try {
        await syncGitHubAssetsToSupabase();
      } catch {
        // Tetap muat data walau rate-limit GitHub sementara
      }
    }

    const [{ count: sCount }, { count: pCount }, { count: eCount }] = await Promise.all([
      supabase.from('sessions').select('*', { count: 'exact', head: true }),
      supabase.from('session_photos').select('*', { count: 'exact', head: true }),
      supabase.from('session_exports').select('*', { count: 'exact', head: true }),
    ]);
    setStats({
      totalSessions: sCount ?? 0,
      totalPhotos: pCount ?? 0,
      totalExports: eCount ?? 0,
    });

    const resolved = await loadResolvedBoothAssets({
      includeInactive: true,
      forceRefresh: true,
    });
    setFrames(resolved.frames);
    if (resolved.frames[0] && !selectedFrameId) {
      setSelectedFrameId(resolved.frames[0].id);
    }
    setStickers(resolved.stickers);

    const { data: fltData } = await supabase.from('filters').select('*').order('sort_order');
    setFilters(fltData ?? []);

    const { data: cfgData } = await supabase.from('app_settings').select('*').eq('id', 1).single();
    setSettings(cfgData);

    const { data: admData } = await supabase
      .from('admin_roles')
      .select('id, role, profiles(email, full_name)');
    setAdmins(admData ?? []);
  };

  useEffect(() => {
    loadDashboardData(true);
  }, []);

  useEffect(() => {
    if (!selectedFrameId) return;
    if (selectedFrameId.startsWith('default-') || selectedFrameId.startsWith('gh-frame-')) {
      setSlots(DEFAULT_4R_SLOTS.map((s) => ({ ...s, frame_id: selectedFrameId })));
      return;
    }
    supabase
      .from('frame_slots')
      .select('*')
      .eq('frame_id', selectedFrameId)
      .order('slot_index')
      .then(({ data }) => {
        if (data && data.length > 0) {
          setSlots(data);
        } else {
          setSlots(DEFAULT_4R_SLOTS.map((s) => ({ ...s, frame_id: selectedFrameId })));
        }
      });
  }, [selectedFrameId]);

  const handleManualSyncGithub = async () => {
    setSyncingGithub(true);
    setSyncNotice(null);
    try {
      const res = await syncGitHubAssetsToSupabase();
      await loadDashboardData(false);
      await refreshAssets();
      const parts = [
        `Sinkronisasi selesai: ${res.framesFound} frame & ${res.stickersFound} sticker ditemukan di GitHub.`,
      ];
      if (res.framesFound + res.stickersFound === 0 && res.issues.length === 0) {
        parts.push(
          `Tidak ada file gambar (.png, .webp, .jpg, .svg) di folder ${res.folders.join(', ')} pada branch ${GITHUB_ASSET_CONFIG.branch}. Pastikan file sudah ter-commit ke branch tersebut.`
        );
      }
      if (res.issues.length > 0) parts.push(`Masalah: ${res.issues.join(' | ')}`);
      setSyncIsError(res.issues.length > 0 || res.framesFound + res.stickersFound === 0);
      setSyncNotice(parts.join(' '));
    } catch (err) {
      setSyncIsError(true);
      setSyncNotice(`Gagal sinkronisasi: ${(err as Error).message}`);
    } finally {
      setSyncingGithub(false);
    }
  };

  const handleSaveFrameEdit = async (frame: any) => {
    const payload = {
      name: frame.name,
      category: frame.category || '4R Strip',
      image_path: frame.github_path || frame.image_path || 'github',
      image_url: frame.image_url,
      canvas_width: frame.canvas_width || 1200,
      canvas_height: frame.canvas_height || 1800,
      slot_count: frame.slot_count || 4,
      is_active: frame.is_active,
      sort_order: Number(frame.sort_order) || 0,
      source: frame.source || 'github',
      github_path: frame.github_path || null,
      github_sha: frame.github_sha || null,
    };

    if (frame.github_path) {
      await supabase.from('frames').upsert(payload, { onConflict: 'github_path' });
    } else if (!String(frame.id).startsWith('default-')) {
      await supabase.from('frames').update(payload).eq('id', frame.id);
    }

    clearAssetsCache();
    await loadDashboardData(false);
    await refreshAssets();
    alert(`Frame "${frame.name}" berhasil disimpan.`);
  };

  const handleSaveStickerEdit = async (sticker: any) => {
    const payload = {
      name: sticker.name,
      category: sticker.category || 'Editorial',
      image_path: sticker.github_path || sticker.image_path || 'github',
      image_url: sticker.image_url,
      is_active: sticker.is_active,
      sort_order: Number(sticker.sort_order) || 0,
      source: sticker.source || 'github',
      github_path: sticker.github_path || null,
      github_sha: sticker.github_sha || null,
    };

    if (sticker.github_path) {
      await supabase.from('stickers').upsert(payload, { onConflict: 'github_path' });
    } else if (!String(sticker.id).startsWith('st-')) {
      await supabase.from('stickers').update(payload).eq('id', sticker.id);
    }

    clearAssetsCache();
    await loadDashboardData(false);
    await refreshAssets();
    alert(`Sticker "${sticker.name}" berhasil disimpan.`);
  };

  const handleUploadFrame = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const path = `${Date.now()}_${file.name}`;
    const { error: upErr } = await supabase.storage.from('frames').upload(path, file);
    if (upErr) return alert(upErr.message);

    const { data: pub } = supabase.storage.from('frames').getPublicUrl(path);
    const { data: newFrame } = await supabase
      .from('frames')
      .insert({
        name: file.name.replace(/\.png$/i, ''),
        category: '4R Strip',
        image_path: path,
        image_url: pub.publicUrl,
        source: 'supabase',
      })
      .select()
      .single();

    if (newFrame) {
      await supabase.from('frame_slots').insert([
        { frame_id: newFrame.id, slot_index: 1, x_percent: 7.2, y_percent: 5.151, width_percent: 38.4, height_percent: 36.9449 },
        { frame_id: newFrame.id, slot_index: 2, x_percent: 54.6667, y_percent: 5.151, width_percent: 38.1333, height_percent: 36.9449 },
        { frame_id: newFrame.id, slot_index: 3, x_percent: 7.2, y_percent: 48.135, width_percent: 38.4, height_percent: 36.9449 },
        { frame_id: newFrame.id, slot_index: 4, x_percent: 54.6667, y_percent: 48.135, width_percent: 38.1333, height_percent: 36.9449 },
      ]);
      clearAssetsCache();
      await loadDashboardData(false);
      await refreshAssets();
    }
  };

  const handleUploadSticker = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const path = `${Date.now()}_${file.name}`;
    const { error: upErr } = await supabase.storage.from('stickers').upload(path, file);
    if (upErr) return alert(upErr.message);

    const { data: pub } = supabase.storage.from('stickers').getPublicUrl(path);
    await supabase.from('stickers').insert({
      name: file.name.replace(/\.png$/i, ''),
      category: 'Editorial',
      image_path: path,
      image_url: pub.publicUrl,
      source: 'supabase',
    });
    clearAssetsCache();
    await loadDashboardData(false);
    await refreshAssets();
  };

  const handleSaveSlotConfig = async (slot: any) => {
    if (!isOwnerOrAdmin) return;
    if (String(slot.id).startsWith('slot-')) {
      await supabase.from('frame_slots').upsert(
        {
          frame_id: selectedFrameId,
          slot_index: slot.slot_index,
          x_percent: slot.x_percent,
          y_percent: slot.y_percent,
          width_percent: slot.width_percent,
          height_percent: slot.height_percent,
          default_zoom: slot.default_zoom,
          offset_x: slot.offset_x,
          offset_y: slot.offset_y,
        },
        { onConflict: 'frame_id,slot_index' }
      );
    } else {
      await supabase
        .from('frame_slots')
        .update({
          x_percent: slot.x_percent,
          y_percent: slot.y_percent,
          width_percent: slot.width_percent,
          height_percent: slot.height_percent,
          default_zoom: slot.default_zoom,
          offset_x: slot.offset_x,
          offset_y: slot.offset_y,
        })
        .eq('id', slot.id);
    }
    clearAssetsCache();
    await refreshAssets();
    alert(`Konfigurasi Slot #${slot.slot_index} tersimpan.`);
  };

  const githubFolderLabel = GITHUB_ASSET_CONFIG.owner
    ? `${GITHUB_ASSET_CONFIG.owner}/${GITHUB_ASSET_CONFIG.repo}/${GITHUB_ASSET_CONFIG.basePath}`
    : `${GITHUB_ASSET_CONFIG.repo}/${GITHUB_ASSET_CONFIG.basePath} (set VITE_GITHUB_OWNER di Vercel)`;

  return (
    <div className="min-h-screen flex flex-col bg-[#E9ECE9] text-[#101014]">
      <Header />

      <div className="bg-[#382F29] text-[#E9ECE9] px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-lg">VARADAYSE STUDIO ADMIN</h1>
          <p className="text-xs text-[#D9D9D9]">
            Login: {user?.email} — Role: <strong className="text-[#E9ECE9]">{role}</strong>
          </p>
        </div>
        <button
          onClick={signOut}
          className="btn-pop bg-[#8B1232] px-4 py-1.5 text-xs font-semibold text-[#E9ECE9]"
        >
          Keluar
        </button>
      </div>

      <nav className="bg-[#D9D9D9] px-6 py-2 flex flex-wrap gap-2 border-b-2 border-[#3D3D3F]">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'frames', label: 'Frames' },
          { id: 'camera_slots', label: 'Camera & Frame Slots' },
          { id: 'stickers', label: 'Stickers' },
          { id: 'filters', label: 'Filters & LUT' },
          { id: 'settings', label: 'General Settings' },
          { id: 'admins', label: 'Multi-Admin' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as AdminTab)}
            className={`btn-pop px-4 py-2 text-xs font-bold ${
              tab === item.id
                ? 'bg-[#3D3D3F] text-[#E9ECE9]'
                : 'bg-[#E9ECE9] text-[#101014] hover:bg-[#3D3D3F]/15'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <main className="flex-1 max-w-6xl w-full mx-auto p-6">
        {tab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-[#8B1232] text-[#E9ECE9] p-6 shadow-vara-card">
              <div className="text-xs uppercase">Total Sesi Aktif</div>
              <div className="text-4xl font-black mt-2">{stats.totalSessions}</div>
            </div>
            <div className="bg-[#4D674F] text-[#E9ECE9] p-6 shadow-vara-card">
              <div className="text-xs uppercase">Total Foto Tersimpan</div>
              <div className="text-4xl font-black mt-2">{stats.totalPhotos}</div>
            </div>
            <div className="bg-[#194765] text-[#E9ECE9] p-6 shadow-vara-card">
              <div className="text-xs uppercase">Total File Export & Live Photo</div>
              <div className="text-4xl font-black mt-2">{stats.totalExports}</div>
            </div>
          </div>
        )}

        {tab === 'frames' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#D9D9D9] p-4 border-2 border-[#3D3D3F]">
              <div>
                <div className="font-bold text-sm">Auto-Sync GitHub Folder & Upload Frame</div>
                <div className="text-[11px] text-[#3D3D3F]">
                  Folder GitHub: <strong>{githubFolderLabel}/frame</strong> (atau <strong>public/assets/frames</strong>)
                </div>
                {syncNotice && (
                  <div
                    className={`text-[11px] font-semibold mt-1 ${
                      syncIsError ? 'text-[#8B1232]' : 'text-[#4D674F]'
                    }`}
                  >
                    {syncNotice}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleManualSyncGithub}
                  disabled={syncingGithub}
                  className="btn-pop bg-[#194765] text-[#E9ECE9] px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingGithub ? 'animate-spin' : ''}`} />
                  <span>{syncingGithub ? 'Syncing...' : 'Sync GitHub'}</span>
                </button>
                <input type="file" accept="image/png" onChange={handleUploadFrame} className="text-xs" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {frames.map((f, idx) => (
                <div key={f.id} className="bg-[#D9D9D9] p-3 border-2 border-[#3D3D3F] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 bg-[#3D3D3F] text-[#E9ECE9]">
                        {f.source || 'github'}
                      </span>
                      <span className="text-[10px] text-[#3D3D3F]">#{f.sort_order ?? idx + 1}</span>
                    </div>
                    <img src={f.image_url} alt={f.name} className="h-44 mx-auto object-contain bg-[#E9ECE9]/60 w-full p-1" />

                    <div className="mt-2 space-y-1.5 text-xs">
                      <input
                        type="text"
                        value={f.name}
                        onChange={(e) => {
                          const copy = [...frames];
                          copy[idx] = { ...f, name: e.target.value };
                          setFrames(copy);
                        }}
                        placeholder="Nama Frame"
                        className="w-full bg-[#E9ECE9] px-2 py-1 border border-[#3D3D3F] font-bold text-xs"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={f.category || '4R Strip'}
                          onChange={(e) => {
                            const copy = [...frames];
                            copy[idx] = { ...f, category: e.target.value };
                            setFrames(copy);
                          }}
                          placeholder="Kategori"
                          className="bg-[#E9ECE9] px-2 py-1 border border-[#3D3D3F] text-[11px]"
                        />
                        <input
                          type="number"
                          value={f.sort_order ?? idx + 1}
                          onChange={(e) => {
                            const copy = [...frames];
                            copy[idx] = { ...f, sort_order: parseInt(e.target.value, 10) || 0 };
                            setFrames(copy);
                          }}
                          placeholder="Urutan"
                          title="Urutan Tampil"
                          className="bg-[#E9ECE9] px-2 py-1 border border-[#3D3D3F] text-[11px]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between items-center gap-1.5 mt-3 pt-2 border-t border-[#3D3D3F]/20">
                    <button
                      onClick={() => handleSaveFrameEdit(f)}
                      className="btn-pop px-2 py-1 text-[11px] font-bold bg-[#194765] text-[#E9ECE9] inline-flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Simpan</span>
                    </button>
                    <button
                      onClick={() => {
                        setSelectedFrameId(f.id);
                        setTab('camera_slots');
                      }}
                      title="Atur Posisi Slot Foto"
                      className="btn-pop px-2 py-1 text-[11px] font-bold bg-[#382F29] text-[#E9ECE9] inline-flex items-center gap-1"
                    >
                      <Sliders className="w-3 h-3" />
                      <span>Slot</span>
                    </button>
                    <button
                      onClick={async () => {
                        const updated = { ...f, is_active: !f.is_active };
                        await handleSaveFrameEdit(updated);
                      }}
                      className={`btn-pop px-2 py-1 text-[11px] font-bold text-[#E9ECE9] ${
                        f.is_active ? 'bg-[#4D674F]' : 'bg-[#3D3D3F]'
                      }`}
                    >
                      {f.is_active ? 'Aktif' : 'Nonaktif'}
                    </button>
                    {isOwnerOrAdmin && f.source !== 'github' && !String(f.id).startsWith('default-') && (
                      <button
                        onClick={async () => {
                          await supabase.from('frames').delete().eq('id', f.id);
                          clearAssetsCache();
                          await loadDashboardData(false);
                          await refreshAssets();
                        }}
                        className="btn-pop px-2 py-1 text-[11px] bg-[#8B1232] text-[#E9ECE9]"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'camera_slots' && (
          <div className="space-y-4">
            <select
              value={selectedFrameId}
              onChange={(e) => setSelectedFrameId(e.target.value)}
              className="bg-[#D9D9D9] border-2 border-[#3D3D3F] px-3 py-2 text-sm font-bold"
            >
              {frames.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {slots.map((slot, i) => (
                <div key={slot.id || slot.slot_index} className="bg-[#D9D9D9] p-4 border-2 border-[#3D3D3F] space-y-2">
                  <div className="font-bold text-sm">Slot Foto #{slot.slot_index}</div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {(['x_percent', 'y_percent', 'width_percent', 'height_percent', 'default_zoom'] as const).map(
                      (field) => (
                        <label key={field} className="flex flex-col">
                          <span>{field}</span>
                          <input
                            type="number"
                            step="0.1"
                            value={slot[field]}
                            onChange={(e) => {
                              const copy = [...slots];
                              copy[i] = { ...slot, [field]: parseFloat(e.target.value) };
                              setSlots(copy);
                            }}
                            className="bg-[#E9ECE9] px-2 py-1 border border-[#3D3D3F]"
                          />
                        </label>
                      )
                    )}
                  </div>
                  {isOwnerOrAdmin && (
                    <button
                      onClick={() => handleSaveSlotConfig(slot)}
                      className="btn-pop bg-[#194765] text-[#E9ECE9] px-3 py-1.5 text-xs font-bold"
                    >
                      Simpan Slot #{slot.slot_index}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'stickers' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#D9D9D9] p-4 border-2 border-[#3D3D3F]">
              <div>
                <div className="font-bold text-sm">Auto-Sync GitHub Folder & Upload Sticker</div>
                <div className="text-[11px] text-[#3D3D3F]">
                  Folder GitHub: <strong>{githubFolderLabel}/sticker</strong> (atau <strong>public/assets/stickers</strong>)
                </div>
                {syncNotice && (
                  <div
                    className={`text-[11px] font-semibold mt-1 ${
                      syncIsError ? 'text-[#8B1232]' : 'text-[#4D674F]'
                    }`}
                  >
                    {syncNotice}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleManualSyncGithub}
                  disabled={syncingGithub}
                  className="btn-pop bg-[#194765] text-[#E9ECE9] px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingGithub ? 'animate-spin' : ''}`} />
                  <span>{syncingGithub ? 'Syncing...' : 'Sync GitHub'}</span>
                </button>
                <input type="file" accept="image/png" onChange={handleUploadSticker} className="text-xs" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {stickers.map((st, idx) => (
                <div key={st.id} className="bg-[#D9D9D9] p-3 border-2 border-[#3D3D3F] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 bg-[#3D3D3F] text-[#E9ECE9]">
                        {st.source || 'github'}
                      </span>
                      <span className="text-[10px] text-[#3D3D3F]">#{st.sort_order ?? idx + 1}</span>
                    </div>
                    <img src={st.image_url} alt={st.name} className="h-32 mx-auto object-contain bg-[#E9ECE9]/60 w-full p-2" />

                    <div className="mt-2 space-y-1.5 text-xs">
                      <input
                        type="text"
                        value={st.name}
                        onChange={(e) => {
                          const copy = [...stickers];
                          copy[idx] = { ...st, name: e.target.value };
                          setStickers(copy);
                        }}
                        placeholder="Nama Sticker"
                        className="w-full bg-[#E9ECE9] px-2 py-1 border border-[#3D3D3F] font-bold text-xs"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={st.category || 'Editorial'}
                          onChange={(e) => {
                            const copy = [...stickers];
                            copy[idx] = { ...st, category: e.target.value };
                            setStickers(copy);
                          }}
                          placeholder="Kategori"
                          className="bg-[#E9ECE9] px-2 py-1 border border-[#3D3D3F] text-[11px]"
                        />
                        <input
                          type="number"
                          value={st.sort_order ?? idx + 1}
                          onChange={(e) => {
                            const copy = [...stickers];
                            copy[idx] = { ...st, sort_order: parseInt(e.target.value, 10) || 0 };
                            setStickers(copy);
                          }}
                          placeholder="Urutan"
                          title="Urutan Tampil"
                          className="bg-[#E9ECE9] px-2 py-1 border border-[#3D3D3F] text-[11px]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between items-center gap-1.5 mt-3 pt-2 border-t border-[#3D3D3F]/20">
                    <button
                      onClick={() => handleSaveStickerEdit(st)}
                      className="btn-pop px-2 py-1 text-[11px] font-bold bg-[#194765] text-[#E9ECE9] inline-flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Simpan</span>
                    </button>
                    <button
                      onClick={async () => {
                        const updated = { ...st, is_active: !st.is_active };
                        await handleSaveStickerEdit(updated);
                      }}
                      className={`btn-pop px-2 py-1 text-[11px] font-bold text-[#E9ECE9] ${
                        st.is_active ? 'bg-[#4D674F]' : 'bg-[#3D3D3F]'
                      }`}
                    >
                      {st.is_active ? 'Aktif' : 'Nonaktif'}
                    </button>
                    {isOwnerOrAdmin && st.source !== 'github' && !String(st.id).startsWith('st-') && (
                      <button
                        onClick={async () => {
                          await supabase.from('stickers').delete().eq('id', st.id);
                          clearAssetsCache();
                          await loadDashboardData(false);
                          await refreshAssets();
                        }}
                        className="btn-pop px-2 py-1 text-[11px] bg-[#8B1232] text-[#E9ECE9]"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'filters' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filters.map((flt) => (
              <div
                key={flt.id}
                className="bg-[#D9D9D9] p-3 border-2 border-[#3D3D3F] flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-sm">{flt.name}</div>
                  <div className="text-[11px] font-mono text-[#3D3D3F]">{flt.css_filter}</div>
                </div>
                {isOwnerOrAdmin && (
                  <button
                    onClick={async () => {
                      await supabase
                        .from('filters')
                        .update({ is_active: !flt.is_active })
                        .eq('id', flt.id);
                      loadDashboardData(false);
                    }}
                    className={`btn-pop px-3 py-1 text-xs font-bold text-[#E9ECE9] ${
                      flt.is_active ? 'bg-[#4D674F]' : 'bg-[#3D3D3F]'
                    }`}
                  >
                    {flt.is_active ? 'Aktif' : 'Nonaktif'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'settings' && settings && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="bg-[#D9D9D9] p-5 border-2 border-[#3D3D3F] space-y-3 text-xs">
              <h3 className="font-bold text-sm uppercase">Pengaturan Sesi Booth</h3>
              <label className="block">
                <span className="font-bold">Countdown (Detik)</span>
                <input
                  type="number"
                  disabled={!isOwner}
                  value={settings.countdown_seconds}
                  onChange={(e) =>
                    setSettings({ ...settings, countdown_seconds: parseInt(e.target.value, 10) })
                  }
                  className="w-full mt-1 p-2 bg-[#E9ECE9] border border-[#3D3D3F]"
                />
              </label>
              <label className="block">
                <span className="font-bold">Masa Penyimpanan Otomatis (Hari)</span>
                <input
                  type="number"
                  disabled={!isOwner}
                  value={settings.retention_days}
                  onChange={(e) =>
                    setSettings({ ...settings, retention_days: parseInt(e.target.value, 10) })
                  }
                  className="w-full mt-1 p-2 bg-[#E9ECE9] border border-[#3D3D3F]"
                />
              </label>
              {isOwner ? (
                <button
                  onClick={async () => {
                    await supabase
                      .from('app_settings')
                      .update({
                        countdown_seconds: settings.countdown_seconds,
                        retention_days: settings.retention_days,
                      })
                      .eq('id', 1);
                    alert('Pengaturan aplikasi diperbarui.');
                  }}
                  className="btn-pop bg-[#8B1232] text-[#E9ECE9] px-4 py-2 font-bold"
                >
                  Simpan Pengaturan
                </button>
              ) : (
                <p className="text-[#8B1232] font-semibold">
                  Hanya role OWNER yang dapat mengubah pengaturan kritis.
                </p>
              )}
            </div>

            {isOwnerOrAdmin && <SiteSeoSettings />}
          </div>
        )}

        {tab === 'admins' && (
          <div className="space-y-3">
            {admins.map((adm) => (
              <div
                key={adm.id}
                className="bg-[#D9D9D9] p-3 border-2 border-[#3D3D3F] flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold">{adm.profiles?.email}</span>
                </div>
                <span className="px-2.5 py-1 bg-[#194765] text-[#E9ECE9] font-bold">
                  {adm.role}
                </span>
              </div>
            ))}
          </div>
        )}
      </main>

      <LiveTimeBadge />
    </div>
  );
};
