import React from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { Image as ImageIcon, Radio, Grid, RotateCcw, Share2, Download } from 'lucide-react';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { LiveStripPreview } from '../components/editor/LiveStripPreview';
import { useBooth } from '../contexts/BoothContext';

interface SessionResultWithToken {
  galleryUrl?: string;
  shareToken?: string;
  share_token?: string;
  galleryToken?: string;
  sessionId?: string;
  id?: string;
  framedBlob?: Blob;
  framedDataUrl?: string;
  gifBlob?: Blob;
  liveZipBlob?: Blob;
}

export const FinalResultPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    snaps,
    selectedFrame,
    selectedFilter,
    slotTransforms,
    placedStickers,
    livePhotoEnabled,
    setLivePhotoEnabled,
    savedSessionResult,
    resetSession,
  } = useBooth();

  const sessionResult = savedSessionResult as SessionResultWithToken | null;
  const galleryToken =
    sessionResult?.shareToken ||
    sessionResult?.share_token ||
    sessionResult?.galleryToken ||
    sessionResult?.sessionId ||
    sessionResult?.id ||
    '';

  const galleryUrl =
    sessionResult?.galleryUrl ||
    (galleryToken ? `${window.location.origin}/gallery/${galleryToken}` : window.location.href);

  const hasGalleryLink = Boolean(sessionResult?.galleryUrl || galleryToken);

  // URL sementara untuk pratinjau GIF & Live Photo.
  const [preview, setPreview] = React.useState<{ gif?: string; live?: string }>({});
  const liveClip = snaps.find((s) => s.liveVideoBlob?.size)?.liveVideoBlob;
  const gifBlob = sessionResult?.gifBlob;
  React.useEffect(() => {
    const next = {
      gif: gifBlob ? URL.createObjectURL(gifBlob) : undefined,
      live: liveClip ? URL.createObjectURL(liveClip) : undefined,
    };
    setPreview(next);
    return () => Object.values(next).forEach((u) => u && URL.revokeObjectURL(u));
  }, [gifBlob, liveClip]);
  const previewClass = 'w-full h-full min-h-0 object-contain';

  const downloadBlob = (blob: Blob | undefined, name: string) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    // Jangan langsung dicabut: sebagian browser (Safari/iOS) belum selesai mengunduh.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const handleDownloadAll = () => {
    snaps.forEach((s, idx) => downloadBlob(s.stillBlob, `VARADAYSE_STILL_${idx + 1}.jpg`));
    if (sessionResult?.framedBlob) {
      downloadBlob(sessionResult.framedBlob, 'VARADAYSE_FRAMED_STRIP.png');
    }
    if (sessionResult?.gifBlob) {
      downloadBlob(sessionResult.gifBlob, 'VARADAYSE_ANIMATED.gif');
    }
    if (sessionResult?.liveZipBlob) {
      downloadBlob(sessionResult.liveZipBlob, 'VARADAYSE_APPLE_LIVE_PHOTO.zip');
    }
  };

  const handleShareOrCopy = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'VARADAYSE PHOTOBOOTH', url: galleryUrl });
      } else {
        await navigator.clipboard.writeText(galleryUrl);
        alert('Link galeri disalin!');
      }
    } catch (err) {
      // AbortError = pengguna menutup menu share.
      if ((err as DOMException).name !== 'AbortError') window.prompt('Salin link galeri:', galleryUrl);
    }
  };

  return (
    <div className="min-h-app flex flex-col relative overflow-x-hidden">
      <Header />

      {/* Latar Split */}
      <div aria-hidden="true" className="fixed inset-0 flex z-0 pointer-events-none">
        <div className="w-full md:w-[44%] bg-[#E9ECE9]" />
        <div className="hidden md:block flex-1 bg-[#382F29]" />
      </div>

      <main className="flex-1 relative z-10 max-w-6xl w-full mx-auto px-4 md:px-10 py-6 flex flex-col justify-between gap-6">
        <div className="flex flex-col md:flex-row items-center md:items-end justify-center gap-5">
          <div className="w-full max-w-[440px] bg-[#D9D9D9] p-4 shadow-vara-card">
            <div className="bg-[#8B1232] px-4 py-2.5 flex items-center justify-between mb-3">
              <span className="text-[#E9ECE9] font-bold text-xl">Enjoyy!!</span>
              <button
                onClick={() => setLivePhotoEnabled(!livePhotoEnabled)}
                className="btn-pop bg-[#E9ECE9] pl-3 pr-1 py-1 flex items-center gap-2 text-xs font-medium text-[#101014]"
              >
                <span>Live Photo</span>
                <span
                  className={`px-2.5 py-0.5 text-[#E9ECE9] font-semibold ${
                    livePhotoEnabled ? 'bg-[#4D674F]' : 'bg-[#3D3D3F]'
                  }`}
                >
                  {livePhotoEnabled ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            <div className="bg-[#3D3D3F] py-6 px-4 flex items-center justify-center">
              {snaps.length > 0 ? (
                <div className="-rotate-[2deg] shadow-xl bg-[#E9ECE9]">
                  <LiveStripPreview
                    snaps={snaps}
                    frame={selectedFrame}
                    cssFilter={selectedFilter.css_filter}
                    livePhotoEnabled={livePhotoEnabled}
                    slotTransforms={slotTransforms}
                    placedStickers={placedStickers}
                    previewScale={0.22}
                    interactive={false}
                  />
                </div>
              ) : sessionResult?.framedDataUrl ? (
                <img
                  src={sessionResult.framedDataUrl}
                  alt="Final Photo Strip"
                  className="max-h-[380px] w-auto -rotate-[2deg] shadow-xl"
                />
              ) : (
                <div className="text-[#E9ECE9] text-sm">Memuat hasil akhir...</div>
              )}
            </div>
          </div>

          <div className="flex md:flex-col gap-2.5 w-full md:w-32">
            <button
              onClick={() => {
                resetSession();
                navigate('/');
              }}
              className="btn-pop flex-1 bg-[#E9ECE9] hover:bg-[#D9D9D9] text-[#101014] border-2 border-[#3D3D3F] md:border-0 px-3 py-2 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start Over!</span>
            </button>
            <button
              onClick={handleShareOrCopy}
              className="btn-pop flex-1 bg-[#E9ECE9] hover:bg-[#D9D9D9] text-[#101014] border-2 border-[#3D3D3F] md:border-0 px-3 py-2 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-5 flex flex-col gap-3">
            <button
              onClick={() =>
                snaps.forEach((s, i) => downloadBlob(s.stillBlob, `VARADAYSE_STILL_${i + 1}.jpg`))
              }
              className="btn-pop w-full bg-[#382F29] hover:bg-[#2a231e] p-2.5 flex items-center justify-between"
            >
              <div className="w-24 h-11 bg-[#D9D9D9] flex items-center justify-center text-[#194765]">
                <ImageIcon className="w-5 h-5" />
              </div>
              <div className="text-right pr-2">
                <div className="text-[#E9ECE9] font-bold text-sm">Save Still Photo</div>
                <div className="text-[#D9D9D9] text-[10px]">A moment captured, just as it is.</div>
              </div>
            </button>

            <button
              onClick={() =>
                downloadBlob(sessionResult?.liveZipBlob, 'VARADAYSE_APPLE_LIVE_PHOTO.zip')
              }
              className="btn-pop w-full bg-[#382F29] hover:bg-[#2a231e] p-2.5 flex items-center justify-between"
            >
              <div className="w-24 h-11 bg-[#D9D9D9] flex items-center justify-center text-[#194765]">
                <Radio className="w-5 h-5" />
              </div>
              <div className="text-right pr-2">
                <div className="text-[#E9ECE9] font-bold text-sm">Save Live Photo</div>
                <div className="text-[#D9D9D9] text-[10px]">A moment in motion, saved forever.</div>
              </div>
            </button>

            <button
              onClick={() =>
                downloadBlob(sessionResult?.framedBlob, 'VARADAYSE_FRAMED_PHOTO.png')
              }
              className="btn-pop w-full bg-[#382F29] hover:bg-[#2a231e] p-2.5 flex items-center justify-between"
            >
              <div className="w-24 h-11 bg-[#D9D9D9] flex items-center justify-center text-[#194765]">
                <Grid className="w-5 h-5" />
              </div>
              <div className="text-right pr-2">
                <div className="text-[#E9ECE9] font-bold text-sm">Save Framed Photo</div>
                <div className="text-[#D9D9D9] text-[10px]">Your photo, dressed in a frame.</div>
              </div>
            </button>
          </div>

          <div className="lg:col-span-7 flex gap-3 overflow-x-auto pb-1">
            <button
              onClick={() =>
                downloadBlob(sessionResult?.liveZipBlob, 'VARADAYSE_APPLE_LIVE_PHOTO.zip')
              }
              className="btn-pop min-w-[185px] h-[165px] bg-[#D9D9D9] hover:bg-[#E9ECE9] flex flex-col items-center justify-center p-2 text-[#101014] font-semibold text-lg shrink-0"
            >
              {preview.live ? (
                <video src={preview.live} autoPlay loop muted playsInline className={previewClass} style={snaps[0]?.liveMirrored ? { transform: 'scaleX(-1)' } : undefined} />
              ) : (
                <img src={snaps[0]?.stillDataUrl} alt="Live Photo preview" className={previewClass} />
              )}
              <span className="text-xs mt-1.5">Live Photo</span>
            </button>

            <button
              onClick={() =>
                downloadBlob(sessionResult?.framedBlob, 'VARADAYSE_PHOTO_STRIP.png')
              }
              className="btn-pop min-w-[185px] h-[165px] bg-[#D9D9D9] hover:bg-[#E9ECE9] flex flex-col items-center justify-center p-2 text-[#101014] font-semibold text-lg shrink-0"
            >
              <img src={sessionResult?.framedDataUrl} alt="Framed photo preview" className={previewClass} />
              <span className="text-xs mt-1.5">Photo Frame</span>
            </button>

            <button
              onClick={() => downloadBlob(sessionResult?.gifBlob, 'VARADAYSE_ANIMATED.gif')}
              className="btn-pop min-w-[165px] h-[165px] bg-[#D9D9D9] hover:bg-[#E9ECE9] flex flex-col items-center justify-center p-2 text-[#101014] font-semibold text-lg shrink-0"
            >
              {preview.gif ? (
                <img src={preview.gif} alt="GIF preview" className={previewClass} />
              ) : (
                <span className="text-[11px] font-normal">GIF not available</span>
              )}
              <span className="text-xs mt-1.5">Save GIF</span>
            </button>

            <button
              onClick={handleShareOrCopy}
              title={galleryUrl}
              className="btn-pop min-w-[165px] h-[165px] bg-[#D9D9D9] hover:bg-[#E9ECE9] flex flex-col items-center justify-center p-3 text-[#101014] shrink-0"
            >
              <div className="bg-[#E9ECE9] p-1.5 border border-[#3D3D3F]/30">
                <QRCodeCanvas
                  value={galleryUrl}
                  size={104}
                  bgColor="#E9ECE9"
                  fgColor="#101014"
                  level="M"
                />
              </div>
              <span className="text-[11px] font-bold mt-1.5">
                {hasGalleryLink ? 'Scan My Gallery' : 'QR Session Link'}
              </span>
            </button>

            <button
              onClick={handleDownloadAll}
              className="btn-pop min-w-[165px] h-[165px] bg-[#8B1232] hover:bg-[#700e28] text-[#E9ECE9] flex flex-col items-center justify-center p-4 font-bold text-base shrink-0"
            >
              <Download className="w-6 h-6 mb-1.5" />
              <span>Download All</span>
            </button>
          </div>
        </div>
      </main>

      <LiveTimeBadge />
    </div>
  );
};
