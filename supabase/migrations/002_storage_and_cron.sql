INSERT INTO storage.buckets (id, name, public) VALUES
  ('frames', 'frames', TRUE),
  ('stickers', 'stickers', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) VALUES
  ('session-photos', 'session-photos', FALSE),
  ('session-strips', 'session-strips', FALSE),
  ('session-gifs', 'session-gifs', FALSE),
  ('session-videos', 'session-videos', FALSE),
  ('session-live-photos', 'session-live-photos', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read frames bucket" ON storage.objects FOR SELECT USING (bucket_id = 'frames');
CREATE POLICY "Staff write frames bucket" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'frames' AND public.is_staff(auth.uid()));
CREATE POLICY "Admin delete frames bucket" ON storage.objects FOR DELETE USING (bucket_id = 'frames' AND public.get_admin_role(auth.uid()) IN ('OWNER', 'ADMIN'));

CREATE POLICY "Public read stickers bucket" ON storage.objects FOR SELECT USING (bucket_id = 'stickers');
CREATE POLICY "Staff write stickers bucket" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'stickers' AND public.is_staff(auth.uid()));
CREATE POLICY "Admin delete stickers bucket" ON storage.objects FOR DELETE USING (bucket_id = 'stickers' AND public.get_admin_role(auth.uid()) IN ('OWNER', 'ADMIN'));

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'varaday6e-7day-cleanup',
  '0 3 * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.edge_function_base_url') || '/cleanup-expired-sessions',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
    ),
    body := '{}'::jsonb
  );
  $$
);
