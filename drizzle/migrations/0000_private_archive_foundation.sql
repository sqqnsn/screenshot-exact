CREATE TABLE public.archive_collections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
 house text NOT NULL DEFAULT '', season text NOT NULL DEFAULT '',
 year integer NOT NULL CHECK (year BETWEEN 1800 AND 2200),
 category text NOT NULL DEFAULT '', looks text[] NOT NULL DEFAULT '{}',
 source_url text NOT NULL DEFAULT '', attribution text NOT NULL DEFAULT '',
 rights text NOT NULL DEFAULT 'unconfirmed' CHECK (rights IN ('authorized','restricted','unconfirmed')),
 evidence text NOT NULL DEFAULT '', notes text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.archive_collections TO authenticated;
GRANT ALL ON public.archive_collections TO service_role;
ALTER TABLE public.archive_collections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own collections" ON public.archive_collections FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Create own collections" ON public.archive_collections FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Update own collections" ON public.archive_collections FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Delete own collections" ON public.archive_collections FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX archive_collections_owner_created_idx ON public.archive_collections (user_id, created_at DESC, id);
CREATE POLICY "Read own archive images" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'archive-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Upload own archive images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'archive-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Update own archive images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'archive-images' AND (storage.foldername(name))[1] = (select auth.uid())::text) WITH CHECK (bucket_id = 'archive-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Delete own archive images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'archive-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);