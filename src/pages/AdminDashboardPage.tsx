import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { useAuth } from '../contexts/AuthContext';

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
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState({ totalSessions: 0, totalPhotos: 0, totalExports: 0 });
  const [frames, setFrames] = useState<any[]>([]);
  const [selectedFrameId, setSelectedFrameId] = useState<string>('');
  const [slots, setSlots] = useState<any[]>([]);
  const [stickers, setStickers] = useState<any[]>([]);
  const [filters, setFilters] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [admins, setAdmins] = useState<any[]>([]);

  const isOwner = role === 'OWNER';
  const isOwnerOrAdmin = role === 'OWNER' || role === 'ADMIN';

  const loadDashboardData = async () => {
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

    const { data: fData } = await supabase.from('frames').select('*').order('sort_order');
    setFrames(fData ?? []);
    if (fData?.[0] && !selectedFrameId) setSelectedFrameId(fData[0].id);

    const { data: stData } = await supabase.from('stickers').select('*').order('sort_order');
    setStickers(stData ?? []);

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
    loadDashboardData();
  }, []);

  useEffect(() => {
    if (!selectedFrameId) return;
    supabase
      .from('frame_slots')
      .select('*')
      .eq('frame_id', selectedFrameId)
      .order('slot_index')
      .then(({ data }) => setSlots(data ?? []));
  }, [selectedFrameId]);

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
      loadDashboardData();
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
    });
    loadDashboardData();
  };

  const handleSaveSlotConfig = async (slot: any) => {
    if (!isOwnerOrAdmin) return;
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
    alert(`Konfigurasi Slot #${slot.slot_index} tersimpan.`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#E9ECE9] text-[#101014]">
      <Header />

      <div className="bg-[#382F29] text-[#E9ECE9] px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-lg">VARADAY6E STUDIO ADMIN</h1>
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
            <div className="flex items-center justify-between bg-[#D9D9D9] p-4">
              <span className="font-bold text-sm">Upload Frame PNG Transparan</span>
              <input type="file" accept="image/png" onChange={handleUploadFrame} />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {frames.map((f) => (
                <div key={f.id} className="bg-[#D9D9D9] p-3 border-2 border-[#3D3D3F]">
                  <img src={f.image_url} alt={f.name} className="h-44 mx-auto object-contain" />
                  <div className="mt-2 font-bold text-xs">{f.name}</div>
                  <div className="flex justify-between items-center mt-2">
                    <button
                      onClick={async () => {
                        await supabase
                          .from('frames')
                          .update({ is_active: !f.is_active })
                          .eq('id', f.id);
                        loadDashboardData();
                      }}
                      className={`btn-pop px-2 py-1 text-[11px] font-bold text-[#E9ECE9] ${
                        f.is_active ? 'bg-[#4D674F]' : 'bg-[#3D3D3F]'
                      }`}
                    >
                      {f.is_active ? 'Aktif' : 'Nonaktif'}
                    </button>
                    {isOwnerOrAdmin && (
                      <button
                        onClick={async () => {
                          await supabase.from('frames').delete().eq('id', f.id);
                          loadDashboardData();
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
                <div key={slot.id} className="bg-[#D9D9D9] p-4 border-2 border-[#3D3D3F] space-y-2">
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
            <div className="flex items-center justify-between bg-[#D9D9D9] p-4">
              <span className="font-bold text-sm">Upload Sticker PNG Transparan</span>
              <input type="file" accept="image/png" onChange={handleUploadSticker} />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {stickers.map((st) => (
                <div key={st.id} className="bg-[#D9D9D9] p-3 border-2 border-[#3D3D3F]">
                  <img src={st.image_url} alt={st.name} className="h-32 mx-auto object-contain" />
                  <div className="mt-2 font-bold text-xs">{st.name}</div>
                  <div className="flex justify-between items-center mt-2">
                    <button
                      onClick={async () => {
                        await supabase
                          .from('stickers')
                          .update({ is_active: !st.is_active })
                          .eq('id', st.id);
                        loadDashboardData();
                      }}
                      className={`btn-pop px-2 py-1 text-[11px] font-bold text-[#E9ECE9] ${
                        st.is_active ? 'bg-[#4D674F]' : 'bg-[#3D3D3F]'
                      }`}
                    >
                      {st.is_active ? 'Aktif' : 'Nonaktif'}
                    </button>
                    {isOwnerOrAdmin && (
                      <button
                        onClick={async () => {
                          await supabase.from('stickers').delete().eq('id', st.id);
                          loadDashboardData();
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
                      loadDashboardData();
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
          <div className="bg-[#D9D9D9] p-5 border-2 border-[#3D3D3F] max-w-lg space-y-3 text-xs">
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
                  await supabase.from('app_settings').update(settings).eq('id', 1);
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
