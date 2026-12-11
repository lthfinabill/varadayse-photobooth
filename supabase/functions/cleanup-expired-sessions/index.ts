import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const PRIVATE_BUCKETS = [
  'session-photos',
  'session-strips',
  'session-gifs',
  'session-videos',
  'session-live-photos',
];

serve(async () => {
  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const nowIso = new Date().toISOString();
  const { data: expiredSessions, error } = await supabaseAdmin
    .from('sessions')
    .select('id')
    .lt('expires_at', nowIso);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  let deletedCount = 0;

  for (const session of expiredSessions ?? []) {
    for (const bucket of PRIVATE_BUCKETS) {
      const { data: files } = await supabaseAdmin.storage.from(bucket).list(session.id);
      if (files && files.length > 0) {
        const paths = files.map((f) => `${session.id}/${f.name}`);
        await supabaseAdmin.storage.from(bucket).remove(paths);
      }
    }

    await supabaseAdmin.from('sessions').delete().eq('id', session.id);
    deletedCount++;
  }

  await supabaseAdmin.from('activity_logs').insert({
    actor_email: 'system@cron',
    action: 'AUTO_CLEANUP_EXPIRED_SESSIONS',
    entity_type: 'sessions',
    details: { deletedCount, executedAt: nowIso },
  });

  return new Response(
    JSON.stringify({ success: true, deletedSessions: deletedCount }),
    { headers: { 'Content-Type': 'application/json' }, status: 200 }
  );
});
