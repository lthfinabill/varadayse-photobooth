import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Server yang menentukan tujuan upload; bucket & nama file dari klien tidak dipercaya.
const EXPORTS: Record<string, { bucket: string; fileName: string; exportType: string; mimeType: string }> = {
  framed: { bucket: 'session-strips', fileName: 'framed_strip.png', exportType: 'PHOTO_STRIP', mimeType: 'image/png' },
  gif: { bucket: 'session-gifs', fileName: 'animated.gif', exportType: 'GIF', mimeType: 'image/gif' },
  liveZip: { bucket: 'session-live-photos', fileName: 'apple_live_photo.zip', exportType: 'LIVE_PHOTO_BUNDLE', mimeType: 'application/zip' },
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { frameId, filterSlug, livePhotoEnabled, exportsManifest } = await req.json();

    // Rem anti-spam: maksimal 60 sesi baru per 10 menit untuk seluruh situs.
    const { count } = await supabaseAdmin
      .from('sessions')
      .select('id', { count: 'exact', head: true })
      .gt('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString());
    if ((count ?? 0) >= 60) {
      return new Response(JSON.stringify({ error: 'Terlalu banyak sesi. Coba lagi beberapa menit.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 429,
      });
    }

    const { data: settings } = await supabaseAdmin
      .from('app_settings')
      .select('retention_days')
      .eq('id', 1)
      .single();

    const retentionDays = settings?.retention_days ?? 7;
    const expiresAt = new Date(Date.now() + retentionDays * 86400 * 1000).toISOString();
    const sessionCode = `VRD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    const { data: session, error: sessionError } = await supabaseAdmin
      .from('sessions')
      .insert({
        session_code: sessionCode,
        selected_frame_id: frameId || null,
        selected_filter_slug: filterSlug || 'original',
        live_photo_enabled: Boolean(livePhotoEnabled),
        expires_at: expiresAt,
      })
      .select('id, session_code, access_token, expires_at')
      .single();

    if (sessionError) throw sessionError;

    const signedUploads: Record<string, { bucket: string; path: string; signedUrl: string; token: string }> = {};

    const requested = new Set((Array.isArray(exportsManifest) ? exportsManifest : []).map((i) => i?.key));
    for (const [key, item] of Object.entries(EXPORTS)) {
      if (!requested.has(key)) continue;
      const storagePath = `${session.id}/${item.fileName}`;
      const { data: uploadData, error: uploadErr } = await supabaseAdmin.storage
        .from(item.bucket)
        .createSignedUploadUrl(storagePath);

      if (uploadErr) throw uploadErr;

      signedUploads[key] = {
        bucket: item.bucket,
        path: storagePath,
        signedUrl: uploadData.signedUrl,
        token: uploadData.token,
      };

      await supabaseAdmin.from('session_exports').insert({
        session_id: session.id,
        export_type: item.exportType,
        storage_bucket: item.bucket,
        storage_path: storagePath,
        mime_type: item.mimeType,
      });
    }

    // Foto satuan (maks. 8), supaya tersimpan 7 hari dan terhitung di dashboard.
    for (let slot = 1; slot <= 8; slot++) {
      if (!requested.has(`still${slot}`)) continue;
      const path = `${session.id}/still_${slot}.png`;
      const { data: up } = await supabaseAdmin.storage.from('session-photos').createSignedUploadUrl(path);
      if (!up) continue;
      const { error } = await supabaseAdmin
        .from('session_photos')
        .insert({ session_id: session.id, slot_index: slot, still_storage_path: path });
      if (error) console.error('session_photos', error.message);
      else signedUploads[`still${slot}`] = { bucket: 'session-photos', path, signedUrl: up.signedUrl, token: up.token };
    }

    return new Response(
      JSON.stringify({ session, signedUploads }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    );
  }
});
