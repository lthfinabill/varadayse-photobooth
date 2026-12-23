import React, { useEffect, useState } from 'react';
import { RefreshCw, Check, Sliders } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { useAuth } from '../contexts/AuthContext';
import { useBooth } from '../contexts/BoothContext';
import { SiteSeoSettings } from '../components/admin/SiteSeoSettings';
import {
  PHOTO_COUNTS,
  PHOTO_LAYOUTS,
  buildDefaultSlots,
  inferPhotoCountFromName,
  isPhotoCount,
  photoCountLabel,
  slotSideLabel,
} from '../config/photoLayouts';
import { PhotoCount } from '../types/booth';
import { SlotLayoutPreview, SlotGeometryPatch } from '../components/admin/SlotLayoutPreview';
import { BehindUsEditor } from '../components/admin/BehindUsEditor';
import {
  GITHUB_ASSET_CONFIG,
  clearAssetsCache,
  loadResolvedBoothAssets,
  syncGitHubAssetsToSupabase,
} from '../services/githubAssetService';

type AdminTab =
  | 'overview'
  | 'frames'
  | 'behind_us'
  | 'camera_slots'
  | 'stickers'
  | 'filters'
  | 'settings'
  | 'admins';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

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
  const [newFrameLayout, setNewFrameLayout] = useState<PhotoCount>(4);
  // Resolusi asli gambar frame, untuk memperingatkan frame yang terlalu kecil
  const [frameSizes, setFrameSizes] = useState<Record<string, { w: number; h: number }>>({});
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(0);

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

  const selectedFrame = frames.find((f) => f.id === selectedFrameId);
  const selectedLayout: PhotoCount = isPhotoCount(selectedFrame?.photo_count) ? selectedFrame.photo_count : 4;

  useEffect(() => {
    setSelectedSlotIdx(0);
  }, [selectedFrameId]);

  useEffect(() => {
    if (!selectedFrameId) return;
    const layoutCount: PhotoCount = isPhotoCount(frames.find((f) => f.id === selectedFrameId)?.photo_count)
      ? frames.find((f) => f.id === selectedFrameId)!.photo_count
      : 4;
    const defaults = () =>
      buildDefaultSlots(layoutCount).map((slot) => ({ ...slot, frame_id: selectedFrameId }));

    if (selectedFrameId.startsWith('default-') || selectedFrameId.startsWith('gh-frame-')) {
      setSlots(defaults());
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
          setSlots(defaults());
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFrameId, selectedFrame?.photo_count]);

  const handleManualSyncGithub = async () => {
    setSyncingGithub(true);
    setSyncNotice(null);
    try {
      const res = await syncGitHubAssetsToSupabase();
      await loadDashboardData(false);
      await refreshAssets();
      const parts = [
        `Sync finished: found ${plural(res.framesFound, 'frame')} and ${plural(res.stickersFound, 'sticker')} on GitHub.`,
      ];
      if (res.framesFound + res.stickersFound === 0 && res.issues.length === 0) {
        parts.push(
          `No image files (.png, .webp, .jpg, .svg) found in ${res.folders.join(', ')} on branch ${GITHUB_ASSET_CONFIG.branch}. Make sure the files are committed to that branch.`
        );
      }
      if (res.issues.length > 0) parts.push(`Problems: ${res.issues.join(' | ')}`);
      setSyncIsError(res.issues.length > 0 || res.framesFound + res.stickersFound === 0);
      setSyncNotice(parts.join(' '));
    } catch (err) {
      setSyncIsError(true);
      setSyncNotice(`Sync failed: ${(err as Error).message}`);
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
      photo_count: isPhotoCount(frame.photo_count) ? frame.photo_count : 4,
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
    alert(`Frame "${frame.name}" saved.`);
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
    alert(`Sticker "${sticker.name}" saved.`);
  };

  const handleUploadFrame = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const path = `${Date.now()}_${file.name}`;
    const { error: upErr } = await supabase.storage.from('frames').upload(path, file);
    if (upErr) return alert(upErr.message);

    const { data: pub } = supabase.storage.from('frames').getPublicUrl(path);
    const layout = newFrameLayout ?? inferPhotoCountFromName(file.name);
    const defaultSlots = buildDefaultSlots(layout);
    const { data: newFrame } = await supabase
      .from('frames')
      .insert({
        name: file.name.replace(/\.png$/i, ''),
        category: '4R Strip',
        image_path: path,
        image_url: pub.publicUrl,
        slot_count: defaultSlots.length,
        photo_count: layout,
        source: 'supabase',
      })
      .select()
      .single();

    if (newFrame) {
      await supabase.from('frame_slots').insert(
        defaultSlots.map((slot) => ({
          frame_id: newFrame.id,
          slot_index: slot.slot_index,
          photo_index: slot.photo_index ?? slot.slot_index,
          x_percent: slot.x_percent,
          y_percent: slot.y_percent,
          width_percent: slot.width_percent,
          height_percent: slot.height_percent,
          aspect_ratio: slot.aspect_ratio,
        }))
      );
      clearAssetsCache();
      await loadDashboardData(false);
      await refreshAssets();
    }
  };

  /** Change a frame's photo layout. Slot positions are reset to the defaults of the new layout. */
  const handleChangePhotoLayout = async (frame: any, count: PhotoCount) => {
    if (frame.photo_count === count) return;
    if (String(frame.id).startsWith('default-')) {
      alert('Built-in frames cannot change layout. Upload your own frame or sync one from GitHub.');
      return;
    }
    const ok = window.confirm(
      `Change the layout of "${frame.name}" to ${PHOTO_LAYOUTS[count].title}?\n\n` +
        `Arrangement: ${PHOTO_LAYOUTS[count].arrangement}.\n` +
        'Slot positions will be reset to the defaults of this layout (adjust them again in the Camera & Frame Slots tab if needed).'
    );
    if (!ok) return;

    const defaultSlots = buildDefaultSlots(count);
    const payload = {
      name: frame.name,
      category: frame.category || '4R Strip',
      image_path: frame.github_path || frame.image_path || 'github',
      image_url: frame.image_url,
      canvas_width: frame.canvas_width || 1200,
      canvas_height: frame.canvas_height || 1800,
      slot_count: defaultSlots.length,
      photo_count: count,
      is_active: frame.is_active,
      sort_order: Number(frame.sort_order) || 0,
      source: frame.source || 'github',
      github_path: frame.github_path || null,
      github_sha: frame.github_sha || null,
    };

    let frameId: string | null = String(frame.id);
    if (frame.github_path) {
      const { data, error } = await supabase
        .from('frames')
        .upsert(payload, { onConflict: 'github_path' })
        .select('id')
        .single();
      if (error || !data?.id) return alert(`Failed to save the layout: ${error?.message ?? 'frame not found'}`);
      frameId = data.id;
    } else {
      // Hanya ubah kolom layout agar image_path (path storage) tidak tertimpa.
      const { error } = await supabase
        .from('frames')
        .update({ photo_count: count, slot_count: defaultSlots.length })
        .eq('id', frame.id);
      if (error) return alert(`Failed to save the layout: ${error.message}`);
    }

    await supabase.from('frame_slots').delete().eq('frame_id', frameId);
    const { error: slotsError } = await supabase.from('frame_slots').insert(
      defaultSlots.map((slot) => ({
        frame_id: frameId,
        slot_index: slot.slot_index,
        photo_index: slot.photo_index ?? slot.slot_index,
        x_percent: slot.x_percent,
        y_percent: slot.y_percent,
        width_percent: slot.width_percent,
        height_percent: slot.height_percent,
        aspect_ratio: slot.aspect_ratio,
        default_zoom: slot.default_zoom,
        offset_x: slot.offset_x,
        offset_y: slot.offset_y,
        rotation_deg: slot.rotation_deg,
      }))
    );
    if (slotsError) alert(`Layout saved, but the slots could not be created: ${slotsError.message}`);

    clearAssetsCache();
    await loadDashboardData(false);
    await refreshAssets();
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

  const isPersistedFrameId = (id: string) => !id.startsWith('default-') && !id.startsWith('gh-frame-');

  /** Simpan satu slot ke database. Mengembalikan pesan error, atau null jika berhasil. */
  const saveSlotRow = async (slot: any): Promise<string | null> => {
    const base = {
      photo_index: slot.photo_index ?? slot.slot_index,
      x_percent: Number(slot.x_percent) || 0,
      y_percent: Number(slot.y_percent) || 0,
      width_percent: Number(slot.width_percent) || 0,
      height_percent: Number(slot.height_percent) || 0,
      default_zoom: Number(slot.default_zoom) || 1,
      offset_x: Number(slot.offset_x) || 0,
      offset_y: Number(slot.offset_y) || 0,
    };
    if (String(slot.id).startsWith('slot-')) {
      const { error } = await supabase
        .from('frame_slots')
        .upsert(
          { frame_id: selectedFrameId, slot_index: slot.slot_index, ...base },
          { onConflict: 'frame_id,slot_index' }
        );
      return error?.message ?? null;
    }
    const { error } = await supabase.from('frame_slots').update(base).eq('id', slot.id);
    return error?.message ?? null;
  };

  const handleSaveSlotConfig = async (slot: any) => {
    if (!isOwnerOrAdmin) return;
    if (!isPersistedFrameId(selectedFrameId)) {
      alert('This frame is not saved in the database yet. Press "Sync GitHub" in the Frames tab first.');
      return;
    }
    const error = await saveSlotRow(slot);
    clearAssetsCache();
    await refreshAssets();
    alert(error ? `Failed to save Slot #${slot.slot_index}: ${error}` : `Slot #${slot.slot_index} saved.`);
  };

  const handleSaveAllSlots = async () => {
    if (!isOwnerOrAdmin) return;
    if (!isPersistedFrameId(selectedFrameId)) {
      alert('This frame is not saved in the database yet. Press "Sync GitHub" in the Frames tab first.');
      return;
    }
    const errors: string[] = [];
    for (const slot of slots) {
      const error = await saveSlotRow(slot);
      if (error) errors.push(`Slot #${slot.slot_index}: ${error}`);
    }
    clearAssetsCache();
    await refreshAssets();
    alert(
      errors.length > 0
        ? `Some slots could not be saved:\n${errors.join('\n')}`
        : `All ${slots.length} slots saved.`
    );
  };

  const handlePreviewChange = (index: number, patch: SlotGeometryPatch) => {
    setSlots((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const githubFolderLabel = GITHUB_ASSET_CONFIG.owner
    ? `${GITHUB_ASSET_CONFIG.owner}/${GITHUB_ASSET_CONFIG.repo}/${GITHUB_ASSET_CONFIG.basePath}`
    : `${GITHUB_ASSET_CONFIG.repo}/${GITHUB_ASSET_CONFIG.basePath} (set VITE_GITHUB_OWNER in Vercel)`;

  return (
    <div className="min-h-app flex flex-col bg-[#E9ECE9] text-[#101014]">
      <Header />

      <div className="bg-[#382F29] text-[#E9ECE9] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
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
          Sign out
        </button>
      </div>

      <nav className="bg-[#D9D9D9] px-4 sm:px-6 py-2 flex gap-2 overflow-x-auto sm:flex-wrap border-b-2 border-[#3D3D3F]">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'frames', label: 'Frames' },
          { id: 'camera_slots', label: 'Camera & Frame Slots' },
          { id: 'stickers', label: 'Stickers' },
          { id: 'filters', label: 'Filters & LUT' },
          { id: 'behind_us', label: 'Behind Us' },
          { id: 'settings', label: 'General Settings' },
          { id: 'admins', label: 'Multi-Admin' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as AdminTab)}
            className={`btn-pop shrink-0 whitespace-nowrap px-4 py-2 text-xs font-bold ${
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
              <div className="text-xs uppercase">Active Sessions</div>
              <div className="text-4xl font-black mt-2">{stats.totalSessions}</div>
            </div>
            <div className="bg-[#4D674F] text-[#E9ECE9] p-6 shadow-vara-card">
              <div className="text-xs uppercase">Saved Photos</div>
              <div className="text-4xl font-black mt-2">{stats.totalPhotos}</div>
            </div>
            <div className="bg-[#194765] text-[#E9ECE9] p-6 shadow-vara-card">
              <div className="text-xs uppercase">Exported Files & Live Photos</div>
              <div className="text-4xl font-black mt-2">{stats.totalExports}</div>
            </div>
          </div>
        )}

        {tab === 'frames' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#D9D9D9] p-4 border-2 border-[#3D3D3F]">
              <div>
                <div className="font-bold text-sm">GitHub Folder Auto-Sync & Frame Upload</div>
                <div className="text-[11px] text-[#3D3D3F]">
                  GitHub folder: <strong>{githubFolderLabel}/frame</strong> (or <strong>public/assets/frames</strong>)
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
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <span>New frame for</span>
                  <select
                    value={newFrameLayout}
                    onChange={(e) => setNewFrameLayout(Number(e.target.value) as PhotoCount)}
                    className="bg-[#E9ECE9] px-2 py-1 border border-[#3D3D3F] text-xs"
                  >
                    {PHOTO_COUNTS.map((count) => (
                      <option key={count} value={count}>
                        {PHOTO_LAYOUTS[count].title}
                      </option>
                    ))}
                  </select>
                </label>
                <input type="file" accept="image/png" onChange={handleUploadFrame} className="text-xs" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {frames.map((f, idx) => (
                <div key={f.id} className="bg-[#D9D9D9] p-3 border-2 border-[#3D3D3F] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="flex items-center gap-1">
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 bg-[#3D3D3F] text-[#E9ECE9]">
                          {f.source || 'github'}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#8B1232] text-[#E9ECE9]">
                          {photoCountLabel(f.photo_count ?? 4)}
                        </span>
                      </span>
                      <span className="text-[10px] text-[#3D3D3F]">#{f.sort_order ?? idx + 1}</span>
                    </div>
                    <img
                      src={f.image_url}
                      alt={f.name}
                      onLoad={(e) => {
                        const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                        setFrameSizes((prev) => (prev[f.id]?.w === w ? prev : { ...prev, [f.id]: { w, h } }));
                      }}
                      className="h-44 mx-auto object-contain bg-[#E9ECE9]/60 w-full p-1"
                    />
                    {frameSizes[f.id] && (
                      <div
                        className={`mt-1 text-[10px] font-semibold ${
                          frameSizes[f.id].w < (f.canvas_width || 1200) * 0.95 ? 'text-[#8B1232]' : 'text-[#4D674F]'
                        }`}
                      >
                        {frameSizes[f.id].w}×{frameSizes[f.id].h} px
                        {frameSizes[f.id].w < (f.canvas_width || 1200) * 0.95 &&
                          ` — low resolution: the exported image may look blurry. Re-export the frame at least ${
                            f.canvas_width || 1200
                          }×${f.canvas_height || 1800} px (ideally 2× larger).`}
                      </div>
                    )}

                    <div className="mt-2 space-y-1.5 text-xs">
                      <input
                        type="text"
                        value={f.name}
                        onChange={(e) => {
                          const copy = [...frames];
                          copy[idx] = { ...f, name: e.target.value };
                          setFrames(copy);
                        }}
                        placeholder="Frame name"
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
                          placeholder="Category"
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
                          placeholder="Order"
                          title="Display order"
                          className="bg-[#E9ECE9] px-2 py-1 border border-[#3D3D3F] text-[11px]"
                        />
                      </div>
                      <label className="flex flex-col gap-0.5">
                        <span className="text-[10px] font-bold">Photo layout</span>
                        <select
                          value={f.photo_count ?? 4}
                          disabled={!isOwnerOrAdmin || String(f.id).startsWith('default-')}
                          onChange={(e) => handleChangePhotoLayout(f, Number(e.target.value) as PhotoCount)}
                          title={
                            String(f.id).startsWith('default-')
                              ? 'Built-in frames cannot change layout'
                              : 'Choose which photo set this frame is for'
                          }
                          className="bg-[#E9ECE9] px-2 py-1 border border-[#3D3D3F] text-[11px]"
                        >
                          {PHOTO_COUNTS.map((count) => (
                            <option key={count} value={count}>
                              {PHOTO_LAYOUTS[count].title} — {PHOTO_LAYOUTS[count].arrangement}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between items-center gap-1.5 mt-3 pt-2 border-t border-[#3D3D3F]/20">
                    <button
                      onClick={() => handleSaveFrameEdit(f)}
                      className="btn-pop px-2 py-1 text-[11px] font-bold bg-[#194765] text-[#E9ECE9] inline-flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Save</span>
                    </button>
                    <button
                      onClick={() => {
                        setSelectedFrameId(f.id);
                        setTab('camera_slots');
                      }}
                      title="Adjust photo slot positions"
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
                      {f.is_active ? 'Active' : 'Inactive'}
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
                        Delete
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
                  {f.name} ({photoCountLabel(f.photo_count ?? 4)})
                </option>
              ))}
            </select>

            {selectedFrame && (
              <div className="bg-[#E9ECE9] border-2 border-[#3D3D3F] p-3 text-xs space-y-2">
                <div>
                  <strong>Layout: {PHOTO_LAYOUTS[selectedLayout].title}</strong> —{' '}
                  {PHOTO_LAYOUTS[selectedLayout].arrangement}.
                </div>
                {selectedLayout === 3 && (
                  <div className="text-[#3D3D3F]">
                    Slots 1–3 are in the left column and slots 4–6 in the right column. Slots assigned the same
                    photo number show the same photo, and zoom/position changes in the editor apply to both.
                  </div>
                )}
                {isOwnerOrAdmin && (
                  <button
                    onClick={() => {
                      if (!window.confirm('Reset all slots to the default positions of this layout? (not saved yet)')) return;
                      setSlots(
                        buildDefaultSlots(selectedLayout).map((slot, i) => ({
                          ...slots[i],
                          ...slot,
                          id: slots[i]?.id ?? slot.id,
                          frame_id: selectedFrameId,
                        }))
                      );
                    }}
                    className="btn-pop bg-[#382F29] text-[#E9ECE9] px-3 py-1.5 text-xs font-bold"
                  >
                    Reset positions to default {PHOTO_LAYOUTS[selectedLayout].title}
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(280px,360px)_1fr] gap-4 items-start">
              <div className="lg:sticky lg:top-16 bg-[#D9D9D9] p-3 border-2 border-[#3D3D3F] space-y-3">
                {selectedFrame && slots.length > 0 && (
                  <SlotLayoutPreview
                    frameUrl={selectedFrame.image_url}
                    canvasWidth={selectedFrame.canvas_width || 1200}
                    canvasHeight={selectedFrame.canvas_height || 1800}
                    slots={slots.map((s) => ({
                      slot_index: s.slot_index,
                      photo_index: s.photo_index,
                      x_percent: Number(s.x_percent) || 0,
                      y_percent: Number(s.y_percent) || 0,
                      width_percent: Number(s.width_percent) || 0,
                      height_percent: Number(s.height_percent) || 0,
                    }))}
                    selectedIndex={selectedSlotIdx}
                    onSelect={(i) => {
                      setSelectedSlotIdx(i);
                      document
                        .getElementById(`slot-card-${i}`)
                        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                    }}
                    onChange={handlePreviewChange}
                    disabled={!isOwnerOrAdmin}
                  />
                )}
                {isOwnerOrAdmin && (
                  <button
                    onClick={handleSaveAllSlots}
                    className="btn-pop w-full bg-[#4D674F] text-[#E9ECE9] px-3 py-2 text-xs font-bold"
                  >
                    Save All Slots
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {slots.map((slot, i) => (
                <div
                  key={slot.id || slot.slot_index}
                  id={`slot-card-${i}`}
                  onClick={() => setSelectedSlotIdx(i)}
                  className={`bg-[#D9D9D9] p-4 border-2 space-y-2 ${
                    selectedSlotIdx === i ? 'border-[#8B1232] ring-2 ring-[#8B1232]/30' : 'border-[#3D3D3F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-sm">
                      Slot #{slot.slot_index}
                      {slotSideLabel(selectedLayout, slot.slot_index) && (
                        <span className="ml-1.5 text-[10px] font-semibold text-[#3D3D3F]">
                          ({slotSideLabel(selectedLayout, slot.slot_index)})
                        </span>
                      )}
                    </div>
                    <label className="flex items-center gap-1 text-xs font-semibold">
                      <span>Holds photo</span>
                      <select
                        value={slot.photo_index ?? slot.slot_index}
                        onChange={(e) => {
                          const copy = [...slots];
                          copy[i] = { ...slot, photo_index: Number(e.target.value) };
                          setSlots(copy);
                        }}
                        className="bg-[#E9ECE9] px-1.5 py-0.5 border border-[#3D3D3F]"
                      >
                        {Array.from({ length: selectedLayout }, (_, n) => n + 1).map((n) => (
                          <option key={n} value={n}>
                            #{n}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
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
                      Save Slot #{slot.slot_index}
                    </button>
                  )}
                </div>
              ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'stickers' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#D9D9D9] p-4 border-2 border-[#3D3D3F]">
              <div>
                <div className="font-bold text-sm">GitHub Folder Auto-Sync & Sticker Upload</div>
                <div className="text-[11px] text-[#3D3D3F]">
                  GitHub folder: <strong>{githubFolderLabel}/sticker</strong> (or <strong>public/assets/stickers</strong>)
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
                        placeholder="Sticker name"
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
                          placeholder="Category"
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
                          placeholder="Order"
                          title="Display order"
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
                      <span>Save</span>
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
                      {st.is_active ? 'Active' : 'Inactive'}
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
                        Delete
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
                    {flt.is_active ? 'Active' : 'Inactive'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'settings' && settings && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="bg-[#D9D9D9] p-5 border-2 border-[#3D3D3F] space-y-3 text-xs">
              <h3 className="font-bold text-sm uppercase">Booth Session Settings</h3>
              <label className="block">
                <span className="font-bold">Countdown (seconds)</span>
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
                <span className="font-bold">Automatic Retention (days)</span>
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
              <div className="block">
                <span className="font-bold">Photo-count options on the "Choose your Option" page</span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {PHOTO_COUNTS.map((count) => {
                    const key = `enable_${count}_photo` as
                      | 'enable_1_photo'
                      | 'enable_3_photo'
                      | 'enable_4_photo'
                      | 'enable_6_photo';
                    const enabled = settings[key] !== false;
                    return (
                      <button
                        key={count}
                        type="button"
                        disabled={!isOwner}
                        onClick={() => setSettings({ ...settings, [key]: !enabled })}
                        className={`btn-pop px-3 py-1.5 font-bold text-[#E9ECE9] ${
                          enabled ? 'bg-[#4D674F]' : 'bg-[#3D3D3F]'
                        }`}
                      >
                        {PHOTO_LAYOUTS[count].title}: {enabled ? 'Active' : 'Inactive'}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[11px] text-[#3D3D3F]">
                  If only one option is on, guests go straight to the photo session without choosing. If all
                  of them are turned off, all stay visible.
                </p>
              </div>
              {isOwner ? (
                <button
                  onClick={async () => {
                    const { error } = await supabase
                      .from('app_settings')
                      .update({
                        countdown_seconds: settings.countdown_seconds,
                        retention_days: settings.retention_days,
                        enable_1_photo: settings.enable_1_photo !== false,
                        enable_3_photo: settings.enable_3_photo !== false,
                        enable_4_photo: settings.enable_4_photo !== false,
                        enable_6_photo: settings.enable_6_photo !== false,
                      })
                      .eq('id', 1);
                    if (error) {
                      alert(`Failed to save: ${error.message}\n\nMake sure migrations 005 and 006 (photo layouts) have been run in Supabase.`);
                      return;
                    }
                    alert('Settings updated.');
                  }}
                  className="btn-pop bg-[#8B1232] text-[#E9ECE9] px-4 py-2 font-bold"
                >
                  Save Settings
                </button>
              ) : (
                <p className="text-[#8B1232] font-semibold">
                  Only the OWNER role can change these settings.
                </p>
              )}
            </div>

            {isOwnerOrAdmin && <SiteSeoSettings />}
          </div>
        )}

        {tab === 'behind_us' && (
          <div className="max-w-3xl">
            <BehindUsEditor canEdit={isOwner} />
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
