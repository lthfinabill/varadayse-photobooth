import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    let payload: { token?: unknown };
    try {
      payload = await req.json();
    } catch {
      return jsonResponse({ error: 'Format permintaan tidak valid.' }, 400);
    }

    const token = typeof payload?.token === 'string' ? payload.token.trim() : '';
    if (!token || token.length < 32) {
      return jsonResponse({ error: 'Token galeri tidak valid.' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Konfigurasi server Supabase belum lengkap.' }, 500);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const { data: session, error: sessionError } = await supabaseAdmin
      .from('sessions')
      .select('id, session_code, expires_at, live_photo_enabled, created_at')
      .eq('access_token', token)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (sessionError || !session) {
      return jsonResponse(
        { error: 'Sesi tidak ditemukan atau sudah kedaluwarsa (7 hari).' },
        404
      );
    }

    const { data: exportsList, error: exportsError } = await supabaseAdmin
      .from('session_exports')
      .select('id, export_type, storage_bucket, storage_path, mime_type')
      .eq('session_id', session.id);

    if (exportsError) {
      return jsonResponse({ error: 'Gagal memuat daftar file sesi.' }, 500);
    }

    const signedResults = await Promise.all(
      (exportsList ?? []).map(async (item) => {
        if (!item.storage_bucket || !item.storage_path) return null;

        const { data: signed, error: signError } = await supabaseAdmin.storage
          .from(item.storage_bucket)
          .createSignedUrl(item.storage_path, 3600);

        if (signError || !signed?.signedUrl) return null;

        return {
          id: item.id,
          exportType: item.export_type,
          mimeType: item.mime_type,
          url: signed.signedUrl,
        };
      })
    );

    const files = signedResults.filter(
      (item): item is { id: string; exportType: string; mimeType: string; url: string } =>
        item !== null
    );

    return jsonResponse({ session, files }, 200);
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
