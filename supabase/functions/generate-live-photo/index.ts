import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Spesifikasi Endpoint Pairing Apple Live Photo:
 * Jika di-deploy bersama worker FFmpeg (misal Cloud Run / Fly.io dengan ffmpeg CLI),
 * perintah berikut menyuntikkan QuickTime mdta atom agar iOS Photos mengenali pasangan MOV + JPG:
 *
 * ffmpeg -i input.webm -c:v libx264 -profile:v high -pix_fmt yuv420p -c:a aac -movflags use_metadata_tags \
 *   -metadata "com.apple.quicktime.content.identifier=<UUID>" \
 *   -metadata "com.apple.quicktime.still-image-time=0" output.mov
 */
serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const { contentUuid } = await req.json();
  return new Response(
    JSON.stringify({
      contentUuid,
      quicktimeKeys: {
        contentIdentifier: 'com.apple.quicktime.content.identifier',
        stillImageTime: 'com.apple.quicktime.still-image-time',
      },
      ffmpegCommandTemplate: `ffmpeg -i input.webm -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags use_metadata_tags -metadata "com.apple.quicktime.content.identifier=${contentUuid}" output.mov`,
    }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
  );
});
