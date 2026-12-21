import { useEffect, useState } from 'react';
import { DEFAULT_BEHIND_US, BehindUsContent, mergeBehindUs } from '../config/behindUs';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

let cached: BehindUsContent | null = null;

/** Membaca isi Behind Us dari database; jika belum ada atau gagal, memakai isi bawaan. */
export async function fetchBehindUs(): Promise<BehindUsContent> {
  if (!isSupabaseConfigured) return mergeBehindUs(null);
  try {
    const { data, error } = await supabase.from('app_settings').select('behind_us').eq('id', 1).maybeSingle();
    if (error) return mergeBehindUs(null);
    cached = mergeBehindUs((data as { behind_us?: unknown } | null)?.behind_us);
    return cached;
  } catch {
    return mergeBehindUs(null);
  }
}

/** Menyimpan isi Behind Us. Hanya OWNER yang diizinkan oleh aturan database. */
export async function saveBehindUs(content: BehindUsContent | null): Promise<string | null> {
  const { data, error } = await supabase
    .from('app_settings')
    .update({ behind_us: content })
    .eq('id', 1)
    .select('id');
  if (error) return error.message;
  // Tanpa izin, update tidak mengubah baris apa pun dan tidak mengembalikan error.
  if (!data || data.length === 0) return 'Tidak ada baris yang diubah. Hanya OWNER yang boleh menyimpan.';
  cached = content ? mergeBehindUs(content) : null;
  return null;
}

export function useBehindUs(): { content: BehindUsContent; loading: boolean } {
  const [content, setContent] = useState<BehindUsContent>(cached ?? DEFAULT_BEHIND_US);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    let active = true;
    fetchBehindUs().then((fresh) => {
      if (!active) return;
      setContent(fresh);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return { content, loading };
}
