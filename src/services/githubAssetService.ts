import { DEFAULT_FRAMES, DEFAULT_STICKERS } from '../config/defaultAssets';
import {
  buildDefaultSlots,
  inferPhotoCountFromName,
  isPhotoCount,
} from '../config/photoLayouts';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { FrameAsset, FrameSlotConfig, StickerAsset } from '../types/booth';

interface GitHubAssetFile {
  name: string;
  path: string;
  sha: string;
  /** URL gambar (jsDelivr yang dikunci ke commit terbaru, sehingga tidak kena cache branch). */
  url: string;
}

export interface GitHubScanResult {
  frames: GitHubAssetFile[];
  stickers: GitHubAssetFile[];
  /** Folder yang dipindai. */
  folders: string[];
  /** Masalah yang ditemukan (rate limit, repo/branch salah, dsb). Kosong jika semuanya lancar. */
  issues: string[];
}

const IMAGE_EXT_REGEX = /\.(png|webp|jpg|jpeg|svg)$/i;
const CACHE_KEY = 'varaday6e_github_assets_cache_v1';
const LAST_GOOD_KEY = 'varaday6e_github_assets_last_good_v1';
const CACHE_TTL_MS = 3 * 60 * 1000;

export const GITHUB_ASSET_CONFIG = {
  owner: (import.meta.env.VITE_GITHUB_OWNER || 'lthfinabill').trim(),
  repo: (import.meta.env.VITE_GITHUB_REPO || 'varadayse-photobooth').trim(),
  branch: (import.meta.env.VITE_GITHUB_BRANCH || 'main').trim(),
  basePath: (import.meta.env.VITE_GITHUB_ASSET_PATH || 'asset').replace(/^\/+|\/+$/g, ''),
};

export const DEFAULT_4R_SLOTS: FrameSlotConfig[] = buildDefaultSlots(4);

function formatDisplayName(filename: string): string {
  return filename
    .replace(IMAGE_EXT_REGEX, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function encodeRepoPath(repoPath: string): string {
  return repoPath
    .replace(/^\/+/, '')
    .split('/')
    .map(encodeURIComponent)
    .join('/');
}

export function buildGitHubCdnUrl(repoPath: string, ref?: string): string {
  const { owner, repo, branch } = GITHUB_ASSET_CONFIG;
  return `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${ref || branch}/${encodeRepoPath(repoPath)}`;
}

/** Folder yang dipindai. `public/assets/...` ikut dipindai karena sering dipakai untuk upload. */
export function getAssetFolders() {
  const base = GITHUB_ASSET_CONFIG.basePath;
  return {
    frameFolders: [`${base}/frame`, `${base}/frames`, 'public/assets/frames'],
    stickerFolders: [`${base}/sticker`, `${base}/stickers`, 'public/assets/stickers'],
  };
}

/** Aset bawaan aplikasi (di public/) tidak ditampilkan dobel sebagai aset GitHub. */
function isBuiltInAsset(repoPath: string): boolean {
  if (!repoPath.startsWith('public/')) return false;
  const publicUrl = `/${repoPath.slice('public/'.length)}`;
  return (
    DEFAULT_FRAMES.some((f) => f.image_url === publicUrl) ||
    DEFAULT_STICKERS.some((st) => st.image_url === publicUrl)
  );
}

type GitHubJson = { ok: true; data: any } | { ok: false; issue: string };

async function githubJson(url: string): Promise<GitHubJson> {
  const { owner, repo, branch } = GITHUB_ASSET_CONFIG;
  try {
    const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
    if (res.ok) return { ok: true, data: await res.json() };

    if (res.status === 403 || res.status === 429) {
      const reset = Number(res.headers.get('x-ratelimit-reset'));
      const when = reset
        ? new Date(reset * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : null;
      return {
        ok: false,
        issue: `GitHub API rate limit reached${when ? `, try again around ${when}` : ''}.`,
      };
    }
    if (res.status === 404) {
      return {
        ok: false,
        issue: `Repository or branch not found (${owner}/${repo}@${branch}). Check VITE_GITHUB_OWNER, VITE_GITHUB_REPO, and VITE_GITHUB_BRANCH.`,
      };
    }
    return { ok: false, issue: `GitHub API responded with status ${res.status}.` };
  } catch {
    return { ok: false, issue: 'Could not reach GitHub (check the internet connection).' };
  }
}

/**
 * Memindai seluruh folder aset dengan 2 request saja (tree + commit terbaru), jadi jauh lebih
 * hemat dibanding satu request per folder terhadap batas 60 request/jam GitHub API.
 */
export async function scanGitHubAssets(): Promise<GitHubScanResult> {
  const { owner, repo, branch } = GITHUB_ASSET_CONFIG;
  const { frameFolders, stickerFolders } = getAssetFolders();
  const folders = [...frameFolders, ...stickerFolders];
  const base: GitHubScanResult = { frames: [], stickers: [], folders, issues: [] };

  const treeRes = await githubJson(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`
  );
  if (!treeRes.ok) return { ...base, issues: [treeRes.issue] };

  // Kunci URL gambar ke commit terbaru agar file baru langsung muncul (jsDelivr menyimpan cache branch hingga 12 jam).
  const commitRes = await githubJson(
    `https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(branch)}`
  );
  const ref = commitRes.ok && typeof commitRes.data?.sha === 'string' ? commitRes.data.sha : branch;

  const tree: Array<{ path: string; type: string; sha: string }> = treeRes.data?.tree ?? [];
  const issues: string[] = [];
  if (treeRes.data?.truncated) issues.push('The GitHub file list is too large and was truncated.');

  const pick = (dirs: string[]): GitHubAssetFile[] => {
    const seen = new Set<string>();
    const out: GitHubAssetFile[] = [];
    for (const dir of dirs) {
      for (const item of tree) {
        if (item.type !== 'blob' || !IMAGE_EXT_REGEX.test(item.path)) continue;
        const slash = item.path.lastIndexOf('/');
        if (item.path.slice(0, slash) !== dir) continue;
        if (seen.has(item.path) || isBuiltInAsset(item.path)) continue;
        seen.add(item.path);
        out.push({
          name: item.path.slice(slash + 1),
          path: item.path,
          sha: item.sha,
          url: buildGitHubCdnUrl(item.path, ref),
        });
      }
    }
    return out;
  };

  return { frames: pick(frameFolders), stickers: pick(stickerFolders), folders, issues };
}

type LastGood = { frames: GitHubAssetFile[]; stickers: GitHubAssetFile[] };

function readLastGood(): LastGood | null {
  try {
    const raw = localStorage.getItem(LAST_GOOD_KEY);
    return raw ? (JSON.parse(raw) as LastGood) : null;
  } catch {
    return null;
  }
}

function writeLastGood(value: LastGood) {
  try {
    localStorage.setItem(LAST_GOOD_KEY, JSON.stringify(value));
  } catch {
    // Abaikan jika storage dibatasi
  }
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
  folders: string[];
  issues: string[];
}> {
  const scan = await scanGitHubAssets();
  const ghFrames = scan.frames;
  const ghStickers = scan.stickers;
  const issues = [...scan.issues];
  const noteError = (label: string, error: { message?: string } | null | undefined) => {
    const text = `Supabase (${label}): ${error?.message ?? 'failed to save'}`;
    if (error && !issues.includes(text)) issues.push(text);
  };
  const result = () => ({
    framesFound: ghFrames.length,
    stickersFound: ghStickers.length,
    folders: scan.folders,
    issues,
  });

  if (!isSupabaseConfigured) {
    clearAssetsCache();
    return result();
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
      const cdnUrl = file.url;
      const existing = existingByPath.get(file.path);

      if (existing) {
        const { error: updateError } = await supabase
          .from('frames')
          .update({
            image_url: cdnUrl,
            image_path: file.path,
            github_sha: file.sha,
            source: 'github',
          })
          .eq('id', existing.id);
        noteError('frames', updateError);
      } else {
        const photoCount = inferPhotoCountFromName(file.name);
        const defaultSlots = buildDefaultSlots(photoCount);
        const { data: insertedFrame, error: insertError } = await supabase
          .from('frames')
          .insert({
            name: formatDisplayName(file.name),
            category: '4R Strip',
            image_path: file.path,
            image_url: cdnUrl,
            canvas_width: 1200,
            canvas_height: 1800,
            slot_count: defaultSlots.length,
            photo_count: photoCount,
            is_active: true,
            sort_order: i + 1,
            source: 'github',
            github_path: file.path,
            github_sha: file.sha,
          })
          .select('id')
          .single();
        noteError('frames', insertError);

        if (insertedFrame?.id) {
          const { error: slotsError } = await supabase.from('frame_slots').insert(
            defaultSlots.map((slot) => ({
              frame_id: insertedFrame.id,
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
          noteError('frame_slots', slotsError);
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
      const cdnUrl = file.url;
      const existing = existingByPath.get(file.path);

      if (existing) {
        const { error: updateError } = await supabase
          .from('stickers')
          .update({
            image_url: cdnUrl,
            image_path: file.path,
            github_sha: file.sha,
            source: 'github',
          })
          .eq('id', existing.id);
        noteError('stickers', updateError);
      } else {
        const { error: insertError } = await supabase.from('stickers').insert({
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
        noteError('stickers', insertError);
      }
    }
  }

  clearAssetsCache();
  return result();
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

  const [scan, remoteFramesRes, remoteStickersRes] = await Promise.all([
    scanGitHubAssets(),
    isSupabaseConfigured
      ? supabase.from('frames').select('*, frame_slots(*)').order('sort_order', { ascending: true })
      : Promise.resolve({ data: null }),
    isSupabaseConfigured
      ? supabase.from('stickers').select('*').order('sort_order', { ascending: true })
      : Promise.resolve({ data: null }),
  ]);

  let ghFrames = scan.frames;
  let ghStickers = scan.stickers;
  if (scan.issues.length > 0 && ghFrames.length === 0 && ghStickers.length === 0) {
    // GitHub tidak bisa dihubungi (mis. rate limit): pakai daftar terakhir yang berhasil, bukan aset bawaan.
    const lastGood = readLastGood();
    if (lastGood) {
      ghFrames = lastGood.frames;
      ghStickers = lastGood.stickers;
    }
  } else if (scan.issues.length === 0) {
    writeLastGood({ frames: ghFrames, stickers: ghStickers });
  }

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
    const photoCount = isPhotoCount(existing?.photo_count)
      ? existing.photo_count
      : inferPhotoCountFromName(file.name);
    const sortedSlots: FrameSlotConfig[] =
      dbSlots.length > 0
        ? [...dbSlots].sort((a: any, b: any) => a.slot_index - b.slot_index)
        : buildDefaultSlots(photoCount);

    mergedFrames.push({
      id: existing?.id || `gh-frame-${file.sha.slice(0, 12)}`,
      name: existing?.name || formatDisplayName(file.name),
      category: existing?.category || '4R Strip',
      image_url: file.url,
      canvas_width: existing?.canvas_width || 1200,
      canvas_height: existing?.canvas_height || 1800,
      slot_count: sortedSlots.length || existing?.slot_count || 4,
      photo_count: photoCount,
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
        photo_count: isPhotoCount(row.photo_count) ? row.photo_count : 4,
        is_active: row.is_active ?? true,
        sort_order: row.sort_order ?? mergedFrames.length + 1,
        source: row.source || 'supabase',
        github_path: null,
        github_sha: null,
        slots:
          dbSlots.length > 0
            ? [...dbSlots].sort((a: any, b: any) => a.slot_index - b.slot_index)
            : buildDefaultSlots(isPhotoCount(row.photo_count) ? row.photo_count : 4),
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
      image_url: file.url,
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
