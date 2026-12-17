import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  DEFAULT_FILTERS,
  DEFAULT_FRAMES,
  DEFAULT_SETTINGS,
  DEFAULT_STICKERS,
} from '../config/defaultAssets';
import { PHOTO_COUNTS } from '../config/photoLayouts';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { loadResolvedBoothAssets } from '../services/githubAssetService';
import {
  AppSettingsConfig,
  CapturedSnap,
  FilterConfig,
  FrameAsset,
  PhotoCount,
  PlacedSticker,
  SavedSessionResult,
  SlotTransform,
  StickerAsset,
} from '../types/booth';

interface BoothContextValue {
  snaps: CapturedSnap[];
  setSnapAtSlot: (snap: CapturedSnap) => void;
  retakeTargetSlot: number | null;
  setRetakeTargetSlot: (slot: number | null) => void;
  /** Jumlah foto yang dipilih di halaman pilih opsi (null = belum memilih). */
  photoCount: PhotoCount | null;
  setPhotoCount: (count: PhotoCount | null) => void;
  /** Pilihan jumlah foto yang diaktifkan di panel admin. */
  enabledPhotoCounts: PhotoCount[];
  frames: FrameAsset[];
  /** Frame aktif untuk jumlah foto yang dipilih (jatuh ke frame bawaan jika belum ada). */
  availableFrames: FrameAsset[];
  stickers: StickerAsset[];
  filters: FilterConfig[];
  settings: AppSettingsConfig;
  refreshAssets: () => Promise<void>;
  selectedFrame: FrameAsset;
  setSelectedFrame: (frame: FrameAsset) => void;
  selectedFilter: FilterConfig;
  setSelectedFilter: (filter: FilterConfig) => void;
  livePhotoEnabled: boolean;
  setLivePhotoEnabled: (enabled: boolean) => void;
  slotTransforms: Record<number, SlotTransform>;
  updateSlotTransform: (slotIndex: number, partial: Partial<SlotTransform>) => void;
  placedStickers: PlacedSticker[];
  setPlacedStickers: (next: PlacedSticker[]) => void;
  undoEditor: () => void;
  redoEditor: () => void;
  resetEditor: () => void;
  resetSession: () => void;
  savedSessionResult: SavedSessionResult | null;
  setSavedSessionResult: (res: SavedSessionResult | null) => void;
}

const BoothContext = createContext<BoothContextValue | null>(null);

function normalizeSessionResult(res: SavedSessionResult | null): SavedSessionResult | null {
  if (!res) return null;

  const raw = res as SavedSessionResult & {
    shareToken?: string;
    share_token?: string;
    galleryToken?: string;
    sessionId?: string;
    id?: string;
  };

  const token =
    raw.shareToken ||
    raw.share_token ||
    raw.galleryToken ||
    raw.sessionId ||
    raw.id ||
    '';

  const resolvedGalleryUrl =
    raw.galleryUrl ||
    (token && typeof window !== 'undefined' ? `${window.location.origin}/gallery/${token}` : undefined);

  return {
    ...res,
    ...(resolvedGalleryUrl ? { galleryUrl: resolvedGalleryUrl } : {}),
  };
}

export const BoothProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snaps, setSnaps] = useState<CapturedSnap[]>([]);
  const [retakeTargetSlot, setRetakeTargetSlot] = useState<number | null>(null);
  const [photoCount, setPhotoCount] = useState<PhotoCount | null>(null);

  const [frames, setFrames] = useState<FrameAsset[]>(DEFAULT_FRAMES);
  const [stickers, setStickers] = useState<StickerAsset[]>(DEFAULT_STICKERS);
  const [filters, setFilters] = useState<FilterConfig[]>(DEFAULT_FILTERS);
  const [settings, setSettings] = useState<AppSettingsConfig>(DEFAULT_SETTINGS);

  const [selectedFrame, setSelectedFrame] = useState<FrameAsset>(DEFAULT_FRAMES[0]);
  const [selectedFilter, setSelectedFilter] = useState<FilterConfig>(DEFAULT_FILTERS[0]);
  const [livePhotoEnabled, setLivePhotoEnabled] = useState<boolean>(true);

  const [slotTransforms, setSlotTransforms] = useState<Record<number, SlotTransform>>({});
  const [placedStickers, setPlacedStickersState] = useState<PlacedSticker[]>([]);
  const [historyPast, setHistoryPast] = useState<PlacedSticker[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<PlacedSticker[][]>([]);

  const [savedSessionResult, setSavedSessionResultState] = useState<SavedSessionResult | null>(null);

  const enabledPhotoCounts = useMemo<PhotoCount[]>(() => {
    const flags: Record<PhotoCount, boolean | undefined> = {
      1: settings.enable_1_photo,
      3: settings.enable_3_photo,
      4: settings.enable_4_photo,
      6: settings.enable_6_photo,
    };
    const list = PHOTO_COUNTS.filter((count) => flags[count] !== false);
    return list.length > 0 ? list : PHOTO_COUNTS;
  }, [settings.enable_1_photo, settings.enable_3_photo, settings.enable_4_photo, settings.enable_6_photo]);

  const availableFrames = useMemo(() => {
    const count = photoCount ?? 4;
    const matching = frames.filter((f) => f.photo_count === count && f.is_active);
    return matching.length > 0 ? matching : DEFAULT_FRAMES.filter((f) => f.photo_count === count);
  }, [frames, photoCount]);

  // Pastikan frame terpilih selalu cocok dengan jumlah foto yang dipilih.
  useEffect(() => {
    if (photoCount === null) return;
    setSelectedFrame((prev) => availableFrames.find((f) => f.id === prev.id) ?? availableFrames[0] ?? prev);
  }, [availableFrames, photoCount]);

  const setSavedSessionResult = useCallback((res: SavedSessionResult | null) => {
    setSavedSessionResultState(normalizeSessionResult(res));
  }, []);

  const refreshAssets = useCallback(async () => {
    const resolved = await loadResolvedBoothAssets({ forceRefresh: true });
    if (resolved.frames.length > 0) {
      setFrames(resolved.frames);
      setSelectedFrame((prev) => {
        const stillExists = resolved.frames.find((f) => f.id === prev.id || f.image_url === prev.image_url);
        return stillExists || resolved.frames[0];
      });
    }
    if (resolved.stickers.length > 0) {
      setStickers(resolved.stickers);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadAllConfig() {
      const resolved = await loadResolvedBoothAssets();
      if (active) {
        if (resolved.frames.length > 0) {
          setFrames(resolved.frames);
          setSelectedFrame(resolved.frames[0]);
        }
        if (resolved.stickers.length > 0) {
          setStickers(resolved.stickers);
        }
      }

      if (!isSupabaseConfigured) return;

      const [{ data: remoteFilters }, { data: remoteSettings }] = await Promise.all([
        supabase.from('filters').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('app_settings').select('*').eq('id', 1).single(),
      ]);

      if (!active) return;

      if (remoteFilters && remoteFilters.length > 0) {
        setFilters(remoteFilters);
        setSelectedFilter(remoteFilters[0]);
      }
      if (remoteSettings) setSettings(remoteSettings);
    }

    loadAllConfig();
    return () => {
      active = false;
    };
  }, []);

  const setSnapAtSlot = useCallback((snap: CapturedSnap) => {
    setSnaps((prev) => {
      const withoutSame = prev.filter((item) => item.slotIndex !== snap.slotIndex);
      return [...withoutSame, snap].sort((a, b) => a.slotIndex - b.slotIndex);
    });
  }, []);

  const updateSlotTransform = useCallback((slotIndex: number, partial: Partial<SlotTransform>) => {
    setSlotTransforms((prev) => {
      const current = prev[slotIndex] ?? { zoom: 1, offsetX: 0, offsetY: 0 };
      return { ...prev, [slotIndex]: { ...current, ...partial } };
    });
  }, []);

  const setPlacedStickers = useCallback((next: PlacedSticker[]) => {
    setPlacedStickersState((prev) => {
      setHistoryPast((h) => [...h.slice(-20), prev]);
      setHistoryFuture([]);
      return next;
    });
  }, []);

  const undoEditor = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setPlacedStickersState((current) => {
        setHistoryFuture((f) => [current, ...f]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const redoEditor = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setPlacedStickersState((current) => {
        setHistoryPast((p) => [...p, current]);
        return next;
      });
      return future.slice(1);
    });
  }, []);

  const resetEditor = useCallback(() => {
    setSlotTransforms({});
    setPlacedStickersState([]);
    setHistoryPast([]);
    setHistoryFuture([]);
    setSelectedFilter(filters[0] ?? DEFAULT_FILTERS[0]);
  }, [filters]);

  const resetSession = useCallback(() => {
    setSnaps([]);
    setRetakeTargetSlot(null);
    setSavedSessionResultState(null);
    resetEditor();
  }, [resetEditor]);

  return (
    <BoothContext.Provider
      value={{
        snaps,
        setSnapAtSlot,
        retakeTargetSlot,
        setRetakeTargetSlot,
        photoCount,
        setPhotoCount,
        enabledPhotoCounts,
        frames,
        availableFrames,
        stickers,
        filters,
        settings,
        refreshAssets,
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
      }}
    >
      {children}
    </BoothContext.Provider>
  );
};

export function useBooth() {
  const ctx = useContext(BoothContext);
  if (!ctx) throw new Error('useBooth must be used inside BoothProvider');
  return ctx;
}
