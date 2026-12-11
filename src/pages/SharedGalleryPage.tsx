import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Download, FileArchive } from 'lucide-react';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface GalleryFileItem {
  id: string;
  exportType: string;
  mimeType: string;
  url: string;
}

export const SharedGalleryPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionInfo, setSessionInfo] = useState<any>(null);
  const [files, setFiles] = useState<GalleryFileItem[]>([]);

  useEffect(() => {
    if (!token) {
      setError('Token galeri tidak ditemukan.');
      setLoading(false);
      return;
    }

    if (!isSupabaseConfigured) {
      setError('Mode demo lokal: hubungkan Supabase untuk membuka galeri QR lintas perangkat.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    supabase.functions
      .invoke('verify-gallery-token', { body: { token } })
      .then(({ data, error: fnErr }) => {
        if (fnErr || data?.error) {
          setError(data?.error || fnErr?.message || 'Galeri tidak tersedia.');
        } else {
          setSessionInfo(data.session ?? null);
          setFiles(data.files ?? []);
        }
      })
      .catch((err) => {
        setError((err as Error)?.message || 'Gagal memuat galeri sesi.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const formattedExpiry = sessionInfo?.expires_at
    ? new Date(sessionInfo.expires_at).toLocaleString('id-ID')
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#E9ECE9] text-[#101014]">
      <Header />

      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-8">
        <div className="bg-[#D9D9D9] p-6 border-2 border-[#3D3D3F] shadow-vara-card">
          <div className="bg-[#8B1232] text-[#E9ECE9] px-4 py-3 mb-4 flex items-center justify-between gap-2">
            <h1 className="font-bold text-lg">VARADAYSE SESSION GALLERY</h1>
            {sessionInfo?.session_code && (
              <span className="text-xs font-mono">{sessionInfo.session_code}</span>
            )}
          </div>

          {loading && <p className="text-sm">Memverifikasi token akses galeri...</p>}
          {error && <p className="text-sm text-[#8B1232] font-semibold">{error}</p>}

          {!loading && !error && (
            <div className="space-y-4">
              {formattedExpiry && (
                <p className="text-xs text-[#3D3D3F]">
                  File tersimpan otomatis hingga: <strong>{formattedExpiry}</strong>
                </p>
              )}

              {files.length === 0 ? (
                <p className="text-sm text-[#3D3D3F]">
                  Belum ada file hasil export yang tersedia untuk sesi ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {files.map((f) => {
                    const isImage = f.mimeType?.startsWith('image/');
                    const isVideo = f.mimeType?.startsWith('video/');

                    return (
                      <div
                        key={f.id}
                        className="bg-[#E9ECE9] p-3 border border-[#3D3D3F] flex flex-col justify-between"
                      >
                        {isImage && (
                          <img
                            src={f.url}
                            alt={f.exportType}
                            className="w-full h-56 object-contain mb-3 bg-[#3D3D3F]"
                          />
                        )}
                        {isVideo && (
                          <video
                            src={f.url}
                            controls
                            playsInline
                            className="w-full h-56 object-contain mb-3 bg-[#3D3D3F]"
                          />
                        )}
                        {!isImage && !isVideo && (
                          <div className="w-full h-56 mb-3 bg-[#3D3D3F] text-[#E9ECE9] flex flex-col items-center justify-center gap-2 p-4 text-center">
                            <FileArchive className="w-8 h-8" />
                            <span className="text-xs font-mono break-all">{f.mimeType || 'FILE'}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs">{f.exportType}</span>
                          <a
                            href={f.url}
                            download
                            target="_blank"
                            rel="noreferrer"
                            className="btn-pop bg-[#194765] text-[#E9ECE9] px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Unduh</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-[#3D3D3F]/20">
            <Link to="/" className="text-xs font-bold underline text-[#194765]">
              ← Kembali ke VARADAYSE Photobooth
            </Link>
          </div>
        </div>
      </main>

      <LiveTimeBadge />
    </div>
  );
};
