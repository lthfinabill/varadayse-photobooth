import { DEFAULT_FRAMES, DEFAULT_STICKERS } from '../config/defaultAssets';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { FrameAsset, FrameSlotConfig, StickerAsset } from '../types/booth';

interface GitHubContentItem {
  name: string;
  path: string;
  sha: string;
  type: 'file' | 'dir';
  download_url: string | null;
}

const IMAGE_EXT_REGEX = /\.(png|webp|jpg|jpeg|svg)$/i;
const CACHE_KEY = 'varaday6e_github_assets_cache_v1';
const CACHE_TTL_MS = 3 * 60 * 1000;

export const GITHUB_ASSET_CONFIG = {
  owner: (import.meta.env.VITE_GITHUB_OWNER || '').trim(),
  repo: (import.meta.env.VITE_GITHUB_REPO || 'varadayse-photobooth').trim(),
  branch: (import.meta.env.VITE_GITHUB_BRANCH || 'main').trim(),
  basePath: (import.meta.env.VITE_GITHUB_ASSET_PATH || 'asset').replace(/^\/+|\/+$/g, ''),
};

export const DEFAULT_4R_SLOTS: FrameSlotConfig[] = DEFAULT_FRAMES[0].slots.map((s) => ({ ...s }));

function formatDisplayName(filename: string): string {
  return filename
    .replace(IMAGE_EXT_REGEX, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function buildGitHubCdnUrl(repoPath: string, fallbackUrl?: string | null): string {
  const { owner, repo, branch } = GITHUB_ASSET_CONFIG;
  if (!owner || !repo) {
    return fallbackUrl || '';
  }
  const cleanPath = repoPath.replace(/^\/+/, '');
  return `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${cleanPath}`;
}

async function fetchGitHubFolderFiles(folderCandidates: string[]): Promise<GitHubContentItem[]> {
  const { owner, repo, branch } = GITHUB_ASSET_CONFIG;
  if (!owner || !repo) return [];

  for (const folder of folderCandidates) {
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${folder}?ref=${encodeURIComponent(
      branch
    )}`;
    try {
      const res = await fetch(apiUrl, {
        headers: { Accept: 'application/vnd.github.v3+json' },
      });
      if (!res.ok) continue;
      const json: unknown = await res.json();
      if (!Array.isArray(json)) continue;

      return (json as GitHubContentItem[]).filter(
        (item) => item.type === 'file' && IMAGE_EXT_REGEX.test(item.name)
      );
    } catch {
      // Coba kandidat folder berikutnya
    }
  }

  return [];
}

export function clearAssetsCache() {
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    // Abaikan jika storage dibatasi
  }
}

export async function syncGitHubAssetsToSupabase(): Promise<{
  framesFound: number;
  stickersFound: number;
}> {
  const base = GITHUB_ASSET_CONFIG.basePath;
  const [ghFrames, ghStickers] = await Promise.all([
    fetchGitHubFolderFiles([`${base}/frame`, `${base}/frames`]),
    fetchGitHubFolderFiles([`${base}/sticker`, `${base}/stickers`]),
  ]);

  if (!isSupabaseConfigured) {
    clearAssetsCache();
    return { framesFound: ghFrames.length, stickersFound: ghStickers.length };
  }

  // Sinkronkan Frame dari GitHub ke Supabase (tanpa menimpa nama/status yang sudah diedit Admin)
  if (ghFrames.length > 0) {
    const { data: existingFrames } = await supabase
      .from('frames')
      .select('id, github_path, github_sha');
    const existingByPath = new Map<string, { id: string; github_sha: string | null }>();
    (existingFrames ?? []).forEach((row: any) => {
      if (row.github_path) existingByPath.set(row.github_path, row);
    });

    for (let i = 0; i < ghFrames.length; i++) {
      const file = ghFrames[i];
      const cdnUrl = buildGitHubCdnUrl(file.path, file.download_url);
      const existing = existingByPath.get(file.path);

      if (existing) {
        await supabase
          .from('frames')
          .update({
            image_url: cdnUrl,
            image_path: file.path,
            github_sha: file.sha,
            source: 'github',
          })
          .eq('id', existing.id);
      } else {
        const { data: insertedFrame } = await supabase
          .from('frames')
          .insert({
            name: formatDisplayName(file.name),
            category: '4R Strip',
            image_path: file.path,
            image_url: cdnUrl,
            canvas_width: 1200,
            canvas_height: 1800,
            slot_count: 4,
            is_active: true,
            sort_order: i + 1,
            source: 'github',
            github_path: file.path,
            github_sha: file.sha,
          })
          .select('id')
          .single();

        if (insertedFrame?.id) {
          await supabase.from('frame_slots').insert(
            DEFAULT_4R_SLOTS.map((slot) => ({
              frame_id: insertedFrame.id,
              slot_index: slot.slot_index,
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
        }
      }
    }
  }

  // Sinkronkan Sticker dari GitHub ke Supabase
  if (ghStickers.length > 0) {
    const { data: existingStickers } = await supabase
      .from('stickers')
      .select('id, github_path, github_sha');
    const existingByPath = new Map<string, { id: string; github_sha: string | null }>();
    (existingStickers ?? []).forEach((row: any) => {
      if (row.github_path) existingByPath.set(row.github_path, row);
    });

    for (let i = 0; i < ghStickers.length; i++) {
      const file = ghStickers[i];
      const cdnUrl = buildGitHubCdnUrl(file.path, file.download_url);
      const existing = existingByPath.get(file.path);

      if (existing) {
        await supabase
          .from('stickers')
          .update({
            image_url: cdnUrl,
            image_path: file.path,
            github_sha: file.sha,
            source: 'github',
          })
          .eq('id', existing.id);
      } else {
        await supabase.from('stickers').insert({
          name: formatDisplayName(file.name),
          category: 'Editorial',
          image_path: file.path,
          image_url: cdnUrl,
          is_active: true,
          sort_order: i + 1,
          source: 'github',
          github_path: file.path,
          github_sha: file.sha,
        });
      }
    }
  }

  clearAssetsCache();
  return { framesFound: ghFrames.length, stickersFound: ghStickers.length };
}

export async function loadResolvedBoothAssets(options?: {
  includeInactive?: boolean;
  forceRefresh?: boolean;
}): Promise<{
  frames: FrameAsset[];
  stickers: StickerAsset[];
}> {
  const includeInactive = options?.includeInactive ?? false;
  const forceRefresh = options?.forceRefresh ?? false;

  if (!forceRefresh && !includeInactive) {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          ts: number;
          frames: FrameAsset[];
          stickers: StickerAsset[];
        };
        if (Date.now() - parsed.ts < CACHE_TTL_MS && parsed.frames.length > 0) {
          return { frames: parsed.frames, stickers: parsed.stickers };
        }
      }
    } catch {
      // Abaikan error cache
    }
  }

  const base = GITHUB_ASSET_CONFIG.basePath;
  const [ghFrames, ghStickers, remoteFramesRes, remoteStickersRes] = await Promise.all([
    fetchGitHubFolderFiles([`${base}/frame`, `${base}/frames`]),
    fetchGitHubFolderFiles([`${base}/sticker`, `${base}/stickers`]),
    isSupabaseConfigured
      ? supabase.from('frames').select('*, frame_slots(*)').order('sort_order', { ascending: true })
      : Promise.resolve({ data: null }),
    isSupabaseConfigured
      ? supabase.from('stickers').select('*').order('sort_order', { ascending: true })
      : Promise.resolve({ data: null }),
  ]);

  const dbFrames = (remoteFramesRes.data as any[] | null) ?? [];
  const dbStickers = (remoteStickersRes.data as any[] | null) ?? [];

  const dbFrameByGhPath = new Map<string, any>();
  dbFrames.forEach((row) => {
    if (row.github_path) dbFrameByGhPath.set(row.github_path, row);
  });

  const mergedFrames: FrameAsset[] = [];

  // 1. File dari folder GitHub (digabung dengan metadata edit Admin dari Supabase jika ada)
  ghFrames.forEach((file, idx) => {
    const existing = dbFrameByGhPath.get(file.path);
    const dbSlots = existing?.frame_slots ?? [];
    const sortedSlots: FrameSlotConfig[] =
      dbSlots.length > 0
        ? [...dbSlots].sort((a: any, b: any) => a.slot_index - b.slot_index)
        : DEFAULT_4R_SLOTS;

    mergedFrames.push({
      id: existing?.id || `gh-frame-${file.sha.slice(0, 12)}`,
      name: existing?.name || formatDisplayName(file.name),
      category: existing?.category || '4R Strip',
      image_url: buildGitHubCdnUrl(file.path, file.download_url),
      canvas_width: existing?.canvas_width || 1200,
      canvas_height: existing?.canvas_height || 1800,
      slot_count: existing?.slot_count || sortedSlots.length || 4,
      is_active: existing?.is_active ?? true,
      sort_order: existing?.sort_order ?? idx + 1,
      source: 'github',
      github_path: file.path,
      github_sha: file.sha,
      slots: sortedSlots,
    });
    dbFrameByGhPath.delete(file.path);
  });

  // 2. Frame lain yang di-upload manual di Supabase
  dbFrames.forEach((row) => {
    if (!row.github_path) {
      const dbSlots = row.frame_slots ?? [];
      mergedFrames.push({
        id: row.id,
        name: row.name,
        category: row.category || '4R Strip',
        image_url: row.image_url,
        canvas_width: row.canvas_width || 1200,
        canvas_height: row.canvas_height || 1800,
        slot_count: row.slot_count || 4,
        is_active: row.is_active ?? true,
        sort_order: row.sort_order ?? mergedFrames.length + 1,
        source: row.source || 'supabase',
        github_path: null,
        github_sha: null,
        slots:
          dbSlots.length > 0
            ? [...dbSlots].sort((a: any, b: any) => a.slot_index - b.slot_index)
            : DEFAULT_4R_SLOTS,
      });
    }
  });

  const dbStickerByGhPath = new Map<string, any>();
  dbStickers.forEach((row) => {
    if (row.github_path) dbStickerByGhPath.set(row.github_path, row);
  });

  const mergedStickers: StickerAsset[] = [];

  // 1. Sticker dari folder GitHub
  ghStickers.forEach((file, idx) => {
    const existing = dbStickerByGhPath.get(file.path);
    mergedStickers.push({
      id: existing?.id || `gh-sticker-${file.sha.slice(0, 12)}`,
      name: existing?.name || formatDisplayName(file.name),
      category: existing?.category || 'Editorial',
      image_url: buildGitHubCdnUrl(file.path, file.download_url),
      is_active: existing?.is_active ?? true,
      sort_order: existing?.sort_order ?? idx + 1,
      source: 'github',
      github_path: file.path,
      github_sha: file.sha,
    });
    dbStickerByGhPath.delete(file.path);
  });

  // 2. Sticker lain yang di-upload manual di Supabase
  dbStickers.forEach((row) => {
    if (!row.github_path) {
      mergedStickers.push({
        id: row.id,
        name: row.name,
        category: row.category || 'Editorial',
        image_url: row.image_url,
        is_active: row.is_active ?? true,
        sort_order: row.sort_order ?? mergedStickers.length + 1,
        source: row.source || 'supabase',
        github_path: null,
        github_sha: null,
      });
    }
  });

  const finalFrames = (mergedFrames.length > 0 ? mergedFrames : DEFAULT_FRAMES)
    .filter((f) => includeInactive || f.is_active)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  const finalStickers = (mergedStickers.length > 0 ? mergedStickers : DEFAULT_STICKERS)
    .filter((s) => includeInactive || s.is_active)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  if (!includeInactive) {
    try {
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          ts: Date.now(),
          frames: finalFrames,
          stickers: finalStickers,
        })
      );
    } catch {
      // Abaikan error cache
    }
  }

  return { frames: finalFrames, stickers: finalStickers };
}
