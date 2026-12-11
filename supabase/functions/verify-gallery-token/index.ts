import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { token } = await req.json();
    if (!token || typeof token !== 'string' || token.length < 32) {
      return new Response(JSON.stringify({ error: 'Token galeri tidak valid.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .select('id, session_code, expires_at, live_photo_enabled, created_at')
      .eq('access_token', token)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (error || !session) {
      return new Response(JSON.stringify({ error: 'Sesi tidak ditemukan atau sudah kedaluwarsa (7 hari).' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: exportsList } = await supabaseAdmin
      .from('session_exports')
      .select('id, export_type, storage_bucket, storage_path, mime_type')
      .eq('session_id', session.id);

    const signedFiles = [];
    for (const item of exportsList ?? []) {
      const { data: signed } = await supabaseAdmin.storage
        .from(item.storage_bucket)
        .createSignedUrl(item.storage_path, 3600);

      if (signed?.signedUrl) {
        signedFiles.push({
          id: item.id,
          exportType: item.export_type,
          mimeType: item.mime_type,
          url: signed.signedUrl,
        });
      }
    }

    return new Response(
      JSON.stringify({ session, files: signedFiles }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
