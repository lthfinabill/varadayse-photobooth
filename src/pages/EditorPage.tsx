import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SignaturePad from 'signature_pad';
import { QRCodeSVG } from 'qrcode.react';
import {
  Image as ImageIcon,
  Radio,
  Grid,
  RotateCcw,
  Share2,
  Undo2,
  Redo2,
  Trash2,
  Move,
} from 'lucide-react';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { LiveStripPreview } from '../components/editor/LiveStripPreview';
import { photoSlotNumbers } from '../config/photoLayouts';
import { useBooth } from '../contexts/BoothContext';
import { renderHighResComposite } from '../services/exportService';
import { buildAppleLivePhotoBundle, prefetchLiveMovs } from '../services/livePhotoService';
import { generateSessionGif } from '../services/gifService';
import { persistSessionAndUpload } from '../services/sessionService';
import { PlacedSticker } from '../types/booth';

function resolveGalleryShareUrl(
  rawUrl?: string,
  token?: string
): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const cleanToken = (token || '').trim();

  if (cleanToken) {
    return origin ? `${origin}/gallery/${cleanToken}` : `/gallery/${cleanToken}`;
  }

  if (rawUrl && rawUrl.trim()) {
    const trimmed = rawUrl.trim();
    if (trimmed.includes('/gallery/')) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed, origin || undefined);
      if (parsed.pathname === '/' || parsed.pathname === '') {
        return origin || parsed.toString();
      }
      return parsed.toString();
    } catch {
      return trimmed;
    }
  }

  return origin;
}

export const EditorPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    snaps,
    availableFrames,
    photoCount,
    stickers: availableStickers,
    filters,
    selectedFrame,
    setSelectedFrame,
    selectedFilter,
    setSelectedFilter,
    livePhotoEnabled,
    setLivePhotoEnabled,
    slotTransforms,
    updateSlotTransform,
    placedStickers,
    setPlacedStickers,
    undoEditor,
    redoEditor,
    resetEditor,
    resetSession,
    savedSessionResult,
    setSavedSessionResult,
  } = useBooth();

  const [activeTab, setActiveTab] = useState<'frame' | 'sticker' | 'filter' | 'signature'>('frame');
  const [selectedStickerUid, setSelectedStickerUid] = useState<string | null>(null);
  const [activeSlotForAdjust, setActiveSlotForAdjust] = useState<number>(1);
  const [sessionShareUrl, setSessionShareUrl] = useState<string>(() => {
    const existing = savedSessionResult as
      | (typeof savedSessionResult & { shareToken?: string; share_token?: string; galleryToken?: string })
      | null;
    const token =
      existing?.shareToken ||
      existing?.share_token ||
      existing?.galleryToken ||
      '';
    return resolveGalleryShareUrl(existing?.galleryUrl, token);
  });
  const [isExporting, setIsExporting] = useState(false);
  const [liveProgress, setLiveProgress] = useState<string | null>(null);
  const reportLiveProgress = (done: number, total: number) =>
    setLiveProgress(total > 0 ? `Memproses video ${Math.min(done + 1, total)}/${total}…` : null);

  // Konversi video Live Photo di latar belakang selagi pengguna mengedit, supaya penyimpanan tidak menunggu.
  useEffect(() => {
    prefetchLiveMovs(snaps);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const existing = savedSessionResult as
      | (typeof savedSessionResult & { shareToken?: string; share_token?: string; galleryToken?: string })
      | null;
    const token =
      existing?.shareToken ||
      existing?.share_token ||
      existing?.galleryToken ||
      '';
    const nextUrl = resolveGalleryShareUrl(existing?.galleryUrl, token);
    if (nextUrl) {
      setSessionShareUrl(nextUrl);
    }
  }, [savedSessionResult]);

  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigPadRef = useRef<SignaturePad | null>(null);

  useEffect(() => {
    if (activeTab === 'signature' && sigCanvasRef.current) {
      sigPadRef.current = new SignaturePad(sigCanvasRef.current, {
        backgroundColor: 'rgba(0,0,0,0)',
        penColor: '#101014',
        minWidth: 2,
        maxWidth: 4.5,
      });
    }
  }, [activeTab]);

  const handleAddSticker = (src: string, name: string, isSignature = false) => {
    const newItem: PlacedSticker = {
      uid: crypto.randomUUID(),
      src,
      name,
      x: selectedFrame.canvas_width * 0.32,
      y: selectedFrame.canvas_height * 0.35,
      width: isSignature ? 360 : 220,
      height: isSignature ? 160 : 220,
      rotation: 0,
      isSignature,
    };
    setPlacedStickers([...placedStickers, newItem]);
    setSelectedStickerUid(newItem.uid);
  };

  const handleDeleteSelectedSticker = () => {
    if (!selectedStickerUid) return;
    setPlacedStickers(placedStickers.filter((s) => s.uid !== selectedStickerUid));
    setSelectedStickerUid(null);
  };

  const handleSaveSignatureAsSticker = () => {
    if (!sigPadRef.current || sigPadRef.current.isEmpty()) return;
    const pngDataUrl = sigPadRef.current.toDataURL('image/png');
    handleAddSticker(pngDataUrl, 'Signature', true);
    sigPadRef.current.clear();
  };

  const triggerBrowserDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveStillPhoto = async () => {
    snaps.forEach((s, i) => {
      triggerBrowserDownload(s.stillBlob, `VARADAYSE_STILL_${i + 1}.jpg`);
    });
  };

  const handleSaveLivePhoto = async () => {
    setIsExporting(true);
    try {
      const zipBlob = await buildAppleLivePhotoBundle(snaps, { onProgress: reportLiveProgress });
      triggerBrowserDownload(zipBlob, `VARADAYSE_APPLE_LIVE_PHOTO.zip`);
    } finally {
      setLiveProgress(null);
      setIsExporting(false);
    }
  };

  const handleSaveFramedAndFinalize = async (download = true) => {
    setIsExporting(true);
    try {
      const composite = await renderHighResComposite({
        snaps,
        frame: selectedFrame,
        cssFilter: selectedFilter.css_filter,
        slotTransforms,
        stickers: placedStickers,
      });

      if (download) triggerBrowserDownload(composite.blob, `VARADAYSE_FRAMED_${Date.now()}.png`);

      // GIF / Live Photo boleh gagal (tergantung browser); galeri & QR tetap dibuat.
      const optional = (p: Promise<Blob>) => p.catch((e) => (console.error(e), undefined));
      const gifBlob = await optional(generateSessionGif(snaps, selectedFilter.css_filter));
      const liveZipBlob = await optional(buildAppleLivePhotoBundle(snaps, { onProgress: reportLiveProgress }));

      const persisted = await persistSessionAndUpload({
        snaps,
        frameId: selectedFrame.id,
        filterSlug: selectedFilter.slug,
        livePhotoEnabled,
        framedBlob: composite.blob,
        gifBlob,
        liveZipBlob,
      });

      const persistedAny = persisted as typeof persisted & {
        shareToken?: string;
        share_token?: string;
        galleryToken?: string;
      };
      const token =
        persistedAny.shareToken ||
        persistedAny.share_token ||
        persistedAny.galleryToken ||
        '';
      const finalGalleryUrl = resolveGalleryShareUrl(persisted.galleryUrl, token);

      setSessionShareUrl(finalGalleryUrl);
      setSavedSessionResult({
        ...persisted,
        galleryUrl: finalGalleryUrl,
        framedDataUrl: composite.dataUrl,
        framedBlob: composite.blob,
        gifBlob,
        liveZipBlob,
      });
      navigate(`/result/${persisted.sessionId}`);
    } catch (err) {
      console.error(err);
      alert(`Galeri gagal disimpan: ${(err as Error).message}`);
    } finally {
      setLiveProgress(null);
      setIsExporting(false);
    }
  };

  const handleShare = async () => {
    // Belum ada galeri: simpan dulu, supaya yang dibagikan bukan alamat beranda.
    if (!savedSessionResult?.galleryUrl) return handleSaveFramedAndFinalize(false);
    if (navigator.share) {
      await navigator.share({
        title: 'VARADAYSE PHOTOBOOTH',
        text: 'Lihat hasil photo booth VARADAYSE saya!',
        url: sessionShareUrl,
      });
    } else {
      await navigator.clipboard.writeText(sessionShareUrl);
      alert('Link galeri berhasil disalin ke clipboard!');
    }
  };

  const currentSlotTr = slotTransforms[activeSlotForAdjust] ?? {
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
  };

  return (
    <div className="min-h-app flex flex-col relative overflow-x-hidden">
      <Header />

      {/* Latar Split 50/50 */}
      <div aria-hidden="true" className="fixed inset-0 flex z-0 pointer-events-none">
        <div className="w-full lg:w-1/2 bg-[#E9ECE9]" />
        <div className="hidden lg:block w-1/2 bg-[#382F29]" />
      </div>

      <main className="flex-1 relative z-10 max-w-6xl w-full mx-auto px-4 md:px-10 py-6 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* AREA KIRI */}
        <div className="flex flex-col items-center">
          <div className="w-full max-w-[440px] bg-[#D9D9D9] p-4 shadow-vara-card">
            <div className="bg-[#8B1232] px-4 py-2.5 flex items-center justify-between mb-3">
              <span className="text-[#E9ECE9] font-bold text-xl tracking-tight">Enjoyy!!</span>

              <button
                onClick={() => setLivePhotoEnabled(!livePhotoEnabled)}
                className="btn-pop bg-[#E9ECE9] pl-3 pr-1 py-1 flex items-center gap-2 text-xs font-medium text-[#101014]"
              >
                <span>Live Photo</span>
                <span
                  className={`px-2.5 py-0.5 text-[#E9ECE9] font-semibold transition-colors ${
                    livePhotoEnabled ? 'bg-[#4D674F]' : 'bg-[#3D3D3F]'
                  }`}
                >
                  {livePhotoEnabled ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            <div className="bg-[#3D3D3F] py-5 px-3 flex flex-col items-center justify-center relative">
              <div className="-rotate-[1.5deg] shadow-xl bg-[#E9ECE9]">
                <LiveStripPreview
                  snaps={snaps}
                  frame={selectedFrame}
                  cssFilter={selectedFilter.css_filter}
                  livePhotoEnabled={livePhotoEnabled}
                  slotTransforms={slotTransforms}
                  onUpdateSlotTransform={updateSlotTransform}
                  activeSlotForAdjust={activeSlotForAdjust}
                  onSelectSlot={setActiveSlotForAdjust}
                  placedStickers={placedStickers}
                  onUpdateStickers={setPlacedStickers}
                  selectedStickerUid={selectedStickerUid}
                  onSelectSticker={setSelectedStickerUid}
                  previewScale={0.25}
                  interactive
                />
              </div>

              {/* Panel Kontrol Geser Posisi (Pan) + Zoom Foto di Dalam Slot */}
              <div className="mt-3.5 w-full bg-[#101014]/45 rounded-lg p-2.5 text-[11px] text-[#E9ECE9] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <Move className="w-3.5 h-3.5 text-[#D9D9D9]" />
                    <span className="font-semibold">Foto #{activeSlotForAdjust}</span>
                    <span className="text-[10px] text-[#D9D9D9]">(Seret foto di preview)</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {photoSlotNumbers(photoCount ?? 4).map((num) => (
                      <button
                        key={num}
                        onClick={() => setActiveSlotForAdjust(num)}
                        className={`btn-pop w-9 h-9 md:w-5 md:h-5 rounded text-sm md:text-[10px] font-bold ${
                          activeSlotForAdjust === num
                            ? 'bg-[#8B1232] text-[#E9ECE9]'
                            : 'bg-[#E9ECE9]/20 text-[#E9ECE9]'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 items-center">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-[#D9D9D9]">
                      Zoom ({currentSlotTr.zoom.toFixed(2)}x)
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={2.4}
                      step={0.05}
                      value={currentSlotTr.zoom}
                      onChange={(e) =>
                        updateSlotTransform(activeSlotForAdjust, {
                          zoom: parseFloat(e.target.value),
                        })
                      }
                      className="w-full h-7 md:h-auto accent-[#8B1232]"
                    />
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-[#D9D9D9]">
                      Geser X ({currentSlotTr.offsetX})
                    </span>
                    <input
                      type="range"
                      min={-250}
                      max={250}
                      step={5}
                      value={currentSlotTr.offsetX}
                      onChange={(e) =>
                        updateSlotTransform(activeSlotForAdjust, {
                          offsetX: parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full h-7 md:h-auto accent-[#4D674F]"
                    />
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-[#D9D9D9]">
                      Geser Y ({currentSlotTr.offsetY})
                    </span>
                    <input
                      type="range"
                      min={-250}
                      max={250}
                      step={5}
                      value={currentSlotTr.offsetY}
                      onChange={(e) =>
                        updateSlotTransform(activeSlotForAdjust, {
                          offsetY: parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full h-7 md:h-auto accent-[#194765]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 md:pt-1 border-t border-[#E9ECE9]/15">
                  <button
                    onClick={() =>
                      updateSlotTransform(activeSlotForAdjust, { zoom: 1, offsetX: 0, offsetY: 0 })
                    }
                    className="btn-pop px-3 py-2.5 md:px-2 md:py-0.5 bg-[#E9ECE9]/15 hover:bg-[#E9ECE9]/25 rounded text-xs md:text-[10px]"
                  >
                    Reset Posisi Foto #{activeSlotForAdjust}
                  </button>

                  <div className="flex items-center gap-1">
                    {selectedStickerUid && (
                      <button
                        onClick={handleDeleteSelectedSticker}
                        title="Hapus Stiker Terpilih"
                        className="btn-pop p-2.5 md:p-1 bg-[#8B1232] hover:bg-[#700d27] rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={undoEditor}
                      title="Undo"
                      className="btn-pop p-2.5 md:p-1 bg-[#E9ECE9]/15 hover:bg-[#E9ECE9]/25 rounded"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={redoEditor}
                      title="Redo"
                      className="btn-pop p-2.5 md:p-1 bg-[#E9ECE9]/15 hover:bg-[#E9ECE9]/25 rounded"
                    >
                      <Redo2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={resetEditor}
                      title="Reset Semua Dekorasi"
                      className="btn-pop px-3 py-2.5 md:px-1.5 md:py-0.5 bg-[#E9ECE9]/15 hover:bg-[#E9ECE9]/25 rounded text-xs md:text-[10px]"
                    >
                      Reset All
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Tombol Save */}
          <div className="w-full max-w-[440px] flex flex-col gap-3 mt-5">
            <button
              onClick={handleSaveStillPhoto}
              className="btn-pop w-full bg-[#382F29] hover:bg-[#2b241f] p-2.5 flex items-center justify-between"
            >
              <div className="w-28 h-12 bg-[#D9D9D9] flex items-center justify-center text-[#194765]">
                <ImageIcon className="w-6 h-6" />
              </div>
              <div className="text-right pr-3">
                <div className="text-[#E9ECE9] font-bold text-sm md:text-base">Save Still Photo</div>
                <div className="text-[#D9D9D9] text-[11px]">A moment captured, just as it is.</div>
              </div>
            </button>

            <button
              onClick={handleSaveLivePhoto}
              disabled={isExporting}
              className="btn-pop w-full bg-[#382F29] hover:bg-[#2b241f] p-2.5 flex items-center justify-between"
            >
              <div className="w-28 h-12 bg-[#D9D9D9] flex items-center justify-center text-[#194765]">
                <Radio className="w-6 h-6" />
              </div>
              <div className="text-right pr-3">
                <div className="text-[#E9ECE9] font-bold text-sm md:text-base">Save Live Photo</div>
                <div className="text-[#D9D9D9] text-[11px]">
                  {liveProgress ?? 'A moment in motion, saved forever.'}
                </div>
              </div>
            </button>

            <button
              onClick={() => handleSaveFramedAndFinalize()}
              disabled={isExporting}
              className="btn-pop w-full bg-[#382F29] hover:bg-[#2b241f] p-2.5 flex items-center justify-between"
            >
              <div className="w-28 h-12 bg-[#D9D9D9] flex items-center justify-center text-[#194765]">
                <Grid className="w-6 h-6" />
              </div>
              <div className="text-right pr-3">
                <div className="text-[#E9ECE9] font-bold text-sm md:text-base">
                  {isExporting ? 'Processing Studio...' : 'Save Framed Photo'}
                </div>
                <div className="text-[#D9D9D9] text-[11px]">Your photo, dressed in a frame.</div>
              </div>
            </button>
          </div>
        </div>

        {/* AREA KANAN */}
        <div className="flex flex-col gap-5 w-full max-w-[440px] mx-auto">
          <div className="bg-[#E9ECE9] rounded-[24px] overflow-hidden shadow-vara-card flex flex-col">
            <div className="p-4 pb-2 flex flex-col gap-2.5">
              <div className="grid grid-cols-3 gap-2.5">
                {(['frame', 'sticker', 'filter'] as const).map((tab) => {
                  const isActive = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`btn-pop py-2 px-3 rounded-lg text-sm font-medium capitalize ${
                        isActive
                          ? 'bg-[#E9ECE9] text-[#101014] border-2 border-dashed border-[#3D3D3F]'
                          : 'bg-[#194765] text-[#E9ECE9] hover:opacity-95'
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => setActiveTab('signature')}
                className={`btn-pop w-full py-2 px-3 rounded-lg text-sm font-medium ${
                  activeTab === 'signature'
                    ? 'bg-[#E9ECE9] text-[#101014] border-2 border-dashed border-[#3D3D3F]'
                    : 'bg-[#194765] text-[#E9ECE9] hover:opacity-95'
                }`}
              >
                Signature
              </button>
            </div>

            <div className="px-4 py-3 h-[370px] overflow-y-auto">
              {activeTab === 'frame' && (
                <div className="grid grid-cols-2 gap-4">
                  {availableFrames.map((frame) => (
                    <button
                      key={frame.id}
                      onClick={() => setSelectedFrame(frame)}
                      className="btn-pop flex flex-col items-center group"
                    >
                      <div
                        className={`w-full aspect-[2/3] bg-[#D9D9D9] p-2 border-2 transition-all ${
                          selectedFrame.id === frame.id
                            ? 'border-[#8B1232]'
                            : 'border-transparent group-hover:border-[#3D3D3F]'
                        }`}
                      >
                        <img
                          src={frame.image_url}
                          alt={frame.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <span className="mt-1.5 text-xs font-semibold text-[#101014]">
                        {frame.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {activeTab === 'sticker' && (
                <div className="grid grid-cols-2 gap-4">
                  {availableStickers.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => handleAddSticker(st.image_url, st.name)}
                      className="btn-pop flex flex-col items-center group"
                    >
                      <div className="w-full aspect-square bg-[#D9D9D9] p-4 flex items-center justify-center border-2 border-transparent group-hover:border-[#194765]">
                        <img
                          src={st.image_url}
                          alt={st.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <span className="mt-1.5 text-xs font-semibold text-[#101014]">{st.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {activeTab === 'filter' && (
                <div className="grid grid-cols-2 gap-3">
                  {filters.map((flt) => (
                    <button
                      key={flt.id}
                      onClick={() => setSelectedFilter(flt)}
                      className={`btn-pop p-3 bg-[#D9D9D9] text-left border-2 transition-all ${
                        selectedFilter.slug === flt.slug
                          ? 'border-[#8B1232]'
                          : 'border-transparent hover:border-[#3D3D3F]'
                      }`}
                    >
                      <div
                        className="w-full h-20 bg-[#3D3D3F] mb-2 overflow-hidden"
                        style={{ filter: flt.css_filter }}
                      >
                        {snaps[0] && (
                          <img
                            src={snaps[0].stillDataUrl}
                            alt={flt.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <span className="text-xs font-bold text-[#101014]">{flt.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {activeTab === 'signature' && (
                <div className="flex flex-col h-full justify-between">
                  <p className="text-xs text-[#3D3D3F] mb-2">
                    Gambar tanda tangan dengan jari atau mouse, lalu tempelkan ke photo strip:
                  </p>
                  <canvas
                    ref={sigCanvasRef}
                    width={360}
                    height={220}
                    className="w-full h-[220px] bg-[#D9D9D9] border-2 border-dashed border-[#3D3D3F] rounded-lg touch-none"
                  />
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => sigPadRef.current?.clear()}
                      className="btn-pop flex-1 py-2 bg-[#3D3D3F] text-[#E9ECE9] text-xs font-semibold rounded"
                    >
                      Hapus Coretan
                    </button>
                    <button
                      onClick={handleSaveSignatureAsSticker}
                      className="btn-pop flex-1 py-2 bg-[#8B1232] text-[#E9ECE9] text-xs font-semibold rounded"
                    >
                      Tempel ke Foto
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-[#8B1232] text-[#E9ECE9] text-center py-2 text-sm font-semibold">
              Scroll it down!
            </div>
          </div>

          <div className="bg-[#4D674F] p-4 flex items-stretch justify-between gap-4 shadow-vara-card">
            <div className="w-32 h-32 bg-[#E9ECE9] p-2 flex flex-col items-center justify-center shrink-0">
              {savedSessionResult?.galleryUrl ? (
                <QRCodeSVG value={sessionShareUrl} size={108} bgColor="#E9ECE9" fgColor="#101014" />
              ) : (
                <button
                  onClick={() => handleSaveFramedAndFinalize(false)}
                  disabled={isExporting}
                  className="btn-pop w-full h-full bg-[#382F29] text-[#E9ECE9] text-xs font-semibold"
                >
                  {isExporting ? 'Saving…' : 'Get QR Code'}
                </button>
              )}
            </div>

            <div className="flex-1 flex flex-col justify-between items-end">
              <div className="flex flex-col gap-2 w-32">
                <button
                  onClick={() => {
                    resetSession();
                    navigate('/');
                  }}
                  className="btn-pop bg-[#E9ECE9] hover:bg-[#D9D9D9] text-[#101014] px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Start Over!</span>
                </button>
                <button
                  onClick={handleShare}
                  className="btn-pop bg-[#E9ECE9] hover:bg-[#D9D9D9] text-[#101014] px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>

              <blockquote className="text-right text-[10px] leading-tight text-[#E9ECE9]/95 max-w-[190px] mt-3">
                “Taking pictures is savoring life intensely, every hundredth of a second.”
                <footer className="font-bold mt-0.5">~ Marc Riboud</footer>
              </blockquote>
            </div>
          </div>
        </div>
      </main>

      <LiveTimeBadge />
    </div>
  );
};
