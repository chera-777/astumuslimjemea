DROP POLICY IF EXISTS "Avatar read for signed-in users" ON storage.objects;
DROP POLICY IF EXISTS "Own avatar read" ON storage.objects;
CREATE POLICY "Own avatar read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'avatars' AND ((storage.foldername(name))[1] = (select auth.uid())::text OR public.has_role((select auth.uid()), 'admin'::public.app_role)));