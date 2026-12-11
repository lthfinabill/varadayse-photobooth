import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { frameId, filterSlug, livePhotoEnabled, exportsManifest } = await req.json();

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

    for (const item of exportsManifest as Array<{
      key: string;
      bucket: string;
      fileName: string;
      exportType: string;
      mimeType: string;
    }>) {
      const storagePath = `${session.id}/${item.fileName}`;
      const { data: uploadData, error: uploadErr } = await supabaseAdmin.storage
        .from(item.bucket)
        .createSignedUploadUrl(storagePath);

      if (uploadErr) throw uploadErr;

      signedUploads[item.key] = {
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
