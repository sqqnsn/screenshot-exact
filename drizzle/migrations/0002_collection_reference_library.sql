CREATE TABLE public.collection_references (
 collection_id uuid NOT NULL REFERENCES public.archive_collections(id) ON DELETE CASCADE,
 reference_id uuid NOT NULL REFERENCES public.harvester_records(id) ON DELETE CASCADE,
 user_id uuid NOT NULL DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (collection_id, reference_id)
);
CREATE INDEX collection_references_reference_idx ON public.collection_references(reference_id);
CREATE INDEX collection_references_user_idx ON public.collection_references(user_id, collection_id);
GRANT SELECT, INSERT, DELETE ON public.collection_references TO authenticated;
GRANT ALL ON public.collection_references TO service_role;
ALTER TABLE public.collection_references ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own assignments" ON public.collection_references FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Assign own references" ON public.collection_references FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND collection_id IN (SELECT id FROM public.archive_collections WHERE user_id = (select auth.uid())) AND reference_id IN (SELECT id FROM public.harvester_records WHERE user_id = (select auth.uid())));
CREATE POLICY "Remove own assignments" ON public.collection_references FOR DELETE TO authenticated USING (user_id = (select auth.uid()));