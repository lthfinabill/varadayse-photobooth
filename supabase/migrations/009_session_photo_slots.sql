ALTER TABLE public.session_photos DROP CONSTRAINT IF EXISTS session_photos_slot_index_check;
ALTER TABLE public.session_photos ADD CONSTRAINT session_photos_slot_index_check CHECK (slot_index BETWEEN 1 AND 8);
