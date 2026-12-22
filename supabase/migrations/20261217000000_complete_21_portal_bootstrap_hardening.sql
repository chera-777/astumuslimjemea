-- ============================================================================
-- Consolidated Idempotent Convergence & Hardening Migration
-- Timestamp > 20261216181737 so `supabase db push` applies cleanly on top of
-- production (`vipijigpdrfhnpbszfql`) without data loss or policy regression.
-- Covers:
--   1. Profile & Master Super Admin columns + protect_profile_fields() trigger
--   2. Student Verification schema, storage buckets, audit logs & RPCs
--   3. 21-Portal governance tables (15 Amir Sectors + 5 Committees + 1 Super Admin)
--   4. Hardened private.* / public.* RPCs & clean university-scoped RLS policies
-- ============================================================================

-- 1. Guarantee required columns on public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS online_status TEXT NOT NULL DEFAULT 'recently',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deactivated_by UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS semester TEXT,
  ADD COLUMN IF NOT EXISTS academic_school TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_online_status_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_online_status_check
      CHECK (online_status IN ('online', 'recently', 'offline'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_unique_idx
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL AND length(trim(username)) > 0;

-- 2. Harden protect_profile_fields() so service_role & bootstrap work safely,
--    while students/ordinary admins cannot tamper with is_super_admin or active status
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _bypass boolean := current_setting('app.bypass_profile_protection', true) = 'on'
    OR auth.role() = 'service_role'
    OR current_user = 'service_role'
    OR coalesce((current_setting('request.jwt.claims', true)::jsonb ->> 'role'), '') = 'service_role';
  _caller_is_super_admin boolean := false;
BEGIN
  IF _bypass THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(is_super_admin, false) INTO _caller_is_super_admin
  FROM public.profiles
  WHERE id = auth.uid();

  IF TG_OP = 'INSERT' THEN
    IF NEW.is_super_admin IS TRUE THEN
      RAISE EXCEPTION 'Master Super Admin status can only be provisioned via bootstrap';
    END IF;
    IF NOT public.has_role(auth.uid(), 'admin'::public.app_role)
       AND (NEW.is_verified IS TRUE OR NEW.is_cafe_student IS TRUE) THEN
      RAISE EXCEPTION 'Protected profile fields (is_verified, is_cafe_student) can only be set by admins';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.is_super_admin IS DISTINCT FROM OLD.is_super_admin AND NOT _caller_is_super_admin THEN
    RAISE EXCEPTION 'Only a Master Super Admin or server bootstrap may modify Master Super Admin status';
  END IF;

  IF OLD.is_super_admin IS TRUE AND NEW.is_active IS DISTINCT FROM OLD.is_active AND NOT _caller_is_super_admin THEN
    RAISE EXCEPTION 'Only a Master Super Admin may change active status of a Master Super Admin';
  END IF;

  IF public.has_role(auth.uid(), 'admin'::public.app_role) OR _caller_is_super_admin THEN
    RETURN NEW;
  END IF;

  IF (NEW.is_verified IS DISTINCT FROM OLD.is_verified)
     OR (NEW.is_cafe_student IS DISTINCT FROM OLD.is_cafe_student)
     OR (NEW.university_id IS DISTINCT FROM OLD.university_id)
     OR (NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    RAISE EXCEPTION 'Protected profile fields (is_verified, is_cafe_student, university_id, is_active) can only be changed by admins';
  END IF;

  RETURN NEW;
END;
$$;

-- 3. Student Verification tables, buckets, RLS & RPCs (idempotent, preserves data)
CREATE TABLE IF NOT EXISTS public.student_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'unverified',
  full_name TEXT NOT NULL,
  student_id TEXT,
  department TEXT,
  batch_year TEXT,
  semester TEXT,
  academic_school TEXT,
  id_card_url TEXT,
  verification_method TEXT NOT NULL DEFAULT 'name_lookup',
  admission_year TEXT,
  enrollment_status TEXT,
  portal_photo_url TEXT,
  matched_record JSONB,
  ocr_extracted JSONB,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  rejection_reason TEXT,
  admin_notes TEXT,
  verified_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT verification_status_check CHECK (
    status IN (
      'unverified',
      'pending_automated',
      'automatically_verified',
      'additional_identification_required',
      'pending_admin_review',
      'verified',
      'rejected'
    )
  )
);

ALTER TABLE public.student_verifications
  ADD COLUMN IF NOT EXISTS verification_method TEXT NOT NULL DEFAULT 'name_lookup',
  ADD COLUMN IF NOT EXISTS admission_year TEXT,
  ADD COLUMN IF NOT EXISTS enrollment_status TEXT,
  ADD COLUMN IF NOT EXISTS portal_photo_url TEXT,
  ADD COLUMN IF NOT EXISTS matched_record JSONB,
  ADD COLUMN IF NOT EXISTS ocr_extracted JSONB,
  ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS semester TEXT,
  ADD COLUMN IF NOT EXISTS academic_school TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS student_verifications_user_idx
  ON public.student_verifications (user_id);

CREATE TABLE IF NOT EXISTS public.verification_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_id UUID NOT NULL REFERENCES public.student_verifications(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id),
  previous_status TEXT,
  new_status TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.student_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_verifications, public.verification_audit_logs FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.student_verifications TO authenticated;
GRANT SELECT, INSERT ON public.verification_audit_logs TO authenticated;
GRANT ALL ON public.student_verifications, public.verification_audit_logs TO service_role;

DROP POLICY IF EXISTS "Users can view own verification" ON public.student_verifications;
CREATE POLICY "Users can view own verification" ON public.student_verifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.is_amir_or_admin());

DROP POLICY IF EXISTS "Users can insert own verification" ON public.student_verifications;
CREATE POLICY "Users can insert own verification" ON public.student_verifications
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own verification or admins can review" ON public.student_verifications;
CREATE POLICY "Users can update own verification or admins can review" ON public.student_verifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR private.is_amir_or_admin())
  WITH CHECK (user_id = auth.uid() OR private.is_amir_or_admin());

DROP POLICY IF EXISTS "Admins can view audit logs" ON public.verification_audit_logs;
DROP POLICY IF EXISTS "Owners and admins can view verification audit logs" ON public.verification_audit_logs;
CREATE POLICY "Owners and admins can view verification audit logs"
  ON public.verification_audit_logs FOR SELECT TO authenticated
  USING (
    private.is_amir_or_admin()
    OR EXISTS (
      SELECT 1 FROM public.student_verifications sv
      WHERE sv.id = verification_id AND sv.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users and admins can insert audit logs" ON public.verification_audit_logs;
DROP POLICY IF EXISTS "Owners and admins insert own verification audit logs" ON public.verification_audit_logs;
CREATE POLICY "Owners and admins insert own verification audit logs"
  ON public.verification_audit_logs FOR INSERT TO authenticated
  WITH CHECK (
    private.is_amir_or_admin()
    OR EXISTS (
      SELECT 1 FROM public.student_verifications sv
      WHERE sv.id = verification_id AND sv.user_id = auth.uid()
    )
  );

DROP TRIGGER IF EXISTS student_verifications_updated_at ON public.student_verifications;
CREATE TRIGGER student_verifications_updated_at
  BEFORE UPDATE ON public.student_verifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'community-attachments',
  'community-attachments',
  true,
  26214400,
  ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm',
    'audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp4',
    'application/pdf', 'text/plain',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'id_cards',
  'id_cards',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Authenticated read community attachments" ON storage.objects;
DROP POLICY IF EXISTS "Users upload own community attachments" ON storage.objects;
DROP POLICY IF EXISTS "Users delete own community attachments" ON storage.objects;

DO $$
BEGIN
  IF to_regprocedure('private.can_access_community_attachment(text,boolean)') IS NOT NULL THEN
    DROP POLICY IF EXISTS community_attachment_read ON storage.objects;
    CREATE POLICY community_attachment_read ON storage.objects FOR SELECT TO authenticated
      USING (bucket_id = 'community-attachments' AND private.can_access_community_attachment(name, false));

    DROP POLICY IF EXISTS community_attachment_upload ON storage.objects;
    CREATE POLICY community_attachment_upload ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'community-attachments' AND private.can_access_community_attachment(name, true));

    DROP POLICY IF EXISTS community_attachment_remove ON storage.objects;
    CREATE POLICY community_attachment_remove ON storage.objects FOR DELETE TO authenticated
      USING (
        bucket_id = 'community-attachments'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
        AND private.can_access_community_attachment(name, false)
      );
  END IF;
END $$;

DROP POLICY IF EXISTS "Owner or admin read id_cards" ON storage.objects;
CREATE POLICY "Owner or admin read id_cards"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'id_cards'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR private.is_amir_or_admin()
    )
  );

DROP POLICY IF EXISTS "Owner upload id_cards" ON storage.objects;
CREATE POLICY "Owner upload id_cards"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'id_cards'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owner update id_cards" ON storage.objects;
CREATE POLICY "Owner update id_cards"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'id_cards'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owner delete id_cards" ON storage.objects;
CREATE POLICY "Owner delete id_cards"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'id_cards'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Keep a single unambiguous 9-arg submit_student_verification with defaults
DROP FUNCTION IF EXISTS public.submit_student_verification(text, text, text, text, text);
DROP FUNCTION IF EXISTS public.submit_student_verification(text, text, text, text, text, text, jsonb);
DROP FUNCTION IF EXISTS public.submit_student_verification(text, text, text, text, text, text, jsonb, text, text);

CREATE OR REPLACE FUNCTION public.submit_student_verification(
  _full_name text,
  _student_id text DEFAULT NULL,
  _department text DEFAULT NULL,
  _batch_year text DEFAULT NULL,
  _id_card_url text DEFAULT NULL,
  _verification_method text DEFAULT 'name_lookup',
  _ocr_extracted jsonb DEFAULT NULL,
  _semester text DEFAULT NULL,
  _academic_school text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _v_id uuid;
  _existing_status text;
  _new_status text;
  _normalized_name text;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  _normalized_name := trim(regexp_replace(coalesce(_full_name, ''), '\s+', ' ', 'g'));
  IF length(_normalized_name) < 3 THEN
    RAISE EXCEPTION 'Please enter your official full name';
  END IF;

  IF _id_card_url IS NOT NULL AND length(trim(_id_card_url)) > 0 THEN
    _new_status := 'pending_admin_review';
  ELSE
    _new_status := 'additional_identification_required';
  END IF;

  SELECT id, status INTO _v_id, _existing_status
  FROM public.student_verifications
  WHERE user_id = _uid;

  IF _v_id IS NOT NULL THEN
    UPDATE public.student_verifications
    SET
      full_name = _normalized_name,
      student_id = coalesce(nullif(trim(_student_id), ''), student_id),
      department = coalesce(nullif(trim(_department), ''), department),
      batch_year = coalesce(nullif(trim(_batch_year), ''), batch_year),
      semester = coalesce(nullif(trim(_semester), ''), semester),
      academic_school = coalesce(nullif(trim(_academic_school), ''), academic_school),
      id_card_url = coalesce(nullif(trim(_id_card_url), ''), id_card_url),
      verification_method = coalesce(_verification_method, verification_method),
      ocr_extracted = coalesce(_ocr_extracted, ocr_extracted),
      rejection_reason = CASE WHEN _new_status = 'pending_admin_review' THEN NULL ELSE rejection_reason END,
      status = _new_status,
      attempt_count = attempt_count + 1,
      updated_at = now()
    WHERE id = _v_id;
  ELSE
    INSERT INTO public.student_verifications (
      user_id, full_name, student_id, department, batch_year, semester, academic_school,
      id_card_url, verification_method, ocr_extracted, status
    ) VALUES (
      _uid, _normalized_name, nullif(trim(_student_id), ''), nullif(trim(_department), ''),
      nullif(trim(_batch_year), ''), nullif(trim(_semester), ''), nullif(trim(_academic_school), ''),
      nullif(trim(_id_card_url), ''), coalesce(_verification_method, 'name_lookup'), _ocr_extracted, _new_status
    )
    RETURNING id INTO _v_id;
  END IF;

  INSERT INTO public.verification_audit_logs (
    verification_id, actor_id, previous_status, new_status, notes
  ) VALUES (
    _v_id,
    _uid,
    _existing_status,
    _new_status,
    CASE
      WHEN _new_status = 'pending_admin_review' THEN 'Submitted Student ID card for administrator review'
      ELSE 'Submitted student details; additional ID verification requested'
    END
  );

  INSERT INTO public.notifications (user_id, title, body, deep_link, category)
  VALUES (
    _uid,
    CASE
      WHEN _new_status = 'pending_admin_review' THEN 'Verification submitted for review'
      ELSE 'Verification details updated'
    END,
    CASE
      WHEN _new_status = 'pending_admin_review' THEN 'Your ASTU student ID document has been queued for administrator review.'
      ELSE 'Automated lookup could not confirm a unique match. You may retry or upload your Student ID card.'
    END,
    '/verification',
    'verification'
  );

  RETURN _v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_student_verification(text, text, text, text, text, text, jsonb, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_student_verification(text, text, text, text, text, text, jsonb, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.review_student_verification(
  _verification_id uuid,
  _decision text,
  _notes text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _reviewer uuid := auth.uid();
  _rec record;
  _next_status text;
BEGIN
  IF NOT private.is_amir_or_admin() THEN
    RAISE EXCEPTION 'Only ASTU Jemea Amirs or Administrators can review student verifications';
  END IF;
  IF _decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected';
  END IF;

  SELECT * INTO _rec FROM public.student_verifications WHERE id = _verification_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verification record not found';
  END IF;

  _next_status := CASE WHEN _decision = 'approved' THEN 'verified' ELSE 'rejected' END;

  UPDATE public.student_verifications
  SET
    status = _next_status,
    reviewed_by = _reviewer,
    verified_at = CASE WHEN _next_status = 'verified' THEN now() ELSE NULL END,
    admin_notes = nullif(trim(_notes), ''),
    rejection_reason = CASE WHEN _next_status = 'rejected' THEN COALESCE(nullif(trim(_notes), ''), 'Verification could not be confirmed.') ELSE NULL END,
    updated_at = now()
  WHERE id = _verification_id;

  PERFORM set_config('app.bypass_profile_protection', 'on', true);

  UPDATE public.profiles
  SET
    is_verified = (_next_status = 'verified'),
    full_name = CASE WHEN _next_status = 'verified' THEN COALESCE(_rec.full_name, full_name) ELSE full_name END,
    student_id = CASE WHEN _next_status = 'verified' THEN COALESCE(_rec.student_id, student_id) ELSE student_id END,
    department = CASE WHEN _next_status = 'verified' THEN COALESCE(_rec.department, department) ELSE department END,
    batch_year = CASE WHEN _next_status = 'verified' THEN COALESCE(_rec.batch_year, batch_year) ELSE batch_year END,
    semester = CASE WHEN _next_status = 'verified' THEN COALESCE(_rec.semester, semester) ELSE semester END,
    academic_school = CASE WHEN _next_status = 'verified' THEN COALESCE(_rec.academic_school, academic_school) ELSE academic_school END,
    id_card_url = CASE WHEN _next_status = 'verified' THEN COALESCE(_rec.id_card_url, id_card_url) ELSE id_card_url END
  WHERE id = _rec.user_id;

  INSERT INTO public.verification_audit_logs (
    verification_id, actor_id, previous_status, new_status, notes
  ) VALUES (
    _verification_id,
    _reviewer,
    _rec.status,
    _next_status,
    COALESCE(nullif(trim(_notes), ''), CASE WHEN _next_status = 'verified' THEN 'Approved by administrator' ELSE 'Rejected by administrator' END)
  );

  INSERT INTO public.notifications (user_id, title, body, deep_link, category)
  VALUES (
    _rec.user_id,
    CASE WHEN _next_status = 'verified' THEN 'Student status verified' ELSE 'Verification needs attention' END,
    CASE
      WHEN _next_status = 'verified' THEN 'Your ASTU student verification has been approved. Full campus features are now unlocked.'
      ELSE COALESCE(nullif(trim(_notes), ''), 'Your verification could not be confirmed. Review reviewer notes and resubmit.')
    END,
    '/verification',
    'verification'
  );
END;
$$;

DROP FUNCTION IF EXISTS public.admin_student_verifications();
CREATE OR REPLACE FUNCTION public.admin_student_verifications()
RETURNS TABLE (
  id uuid,
  user_id uuid,
  status text,
  full_name text,
  student_id text,
  department text,
  batch_year text,
  semester text,
  academic_school text,
  id_card_url text,
  verification_method text,
  admission_year text,
  enrollment_status text,
  matched_record jsonb,
  ocr_extracted jsonb,
  rejection_reason text,
  admin_notes text,
  attempt_count integer,
  verified_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT private.is_amir_or_admin() THEN
    RAISE EXCEPTION 'Only ASTU Jemea Amirs or Administrators can inspect verification queue';
  END IF;

  RETURN QUERY
  SELECT
    sv.id, sv.user_id, sv.status, sv.full_name, sv.student_id, sv.department,
    sv.batch_year, sv.semester, sv.academic_school, sv.id_card_url, sv.verification_method,
    sv.admission_year, sv.enrollment_status, sv.matched_record, sv.ocr_extracted,
    sv.rejection_reason, sv.admin_notes, sv.attempt_count, sv.verified_at,
    sv.created_at, sv.updated_at
  FROM public.student_verifications sv
  JOIN public.profiles p ON p.id = sv.user_id
  WHERE p.university_id = private.caller_university()
  ORDER BY
    CASE sv.status
      WHEN 'pending_admin_review' THEN 1
      WHEN 'additional_identification_required' THEN 2
      WHEN 'rejected' THEN 3
      ELSE 4
    END,
    sv.updated_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.review_student_verification(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_student_verifications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_student_verification(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_student_verifications() TO authenticated;

-- 4. Sector Operations & Leadership Tables (from 20261215000000)
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_general_leader_per_unit
  ON public.unit_memberships (unit_id, division)
  WHERE is_active = true AND position_role = 'general_leader';

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_deputy_leader_per_unit
  ON public.unit_memberships (unit_id, division)
  WHERE is_active = true AND position_role = 'deputy_leader';

CREATE TABLE IF NOT EXISTS public.sector_directives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID REFERENCES public.universities(id),
  sector_slug TEXT NOT NULL,
  division TEXT NOT NULL DEFAULT 'brothers',
  title TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('high', 'normal', 'low')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in-progress', 'completed')),
  due_label TEXT NOT NULL DEFAULT 'Upcoming',
  assignee_name TEXT NOT NULL DEFAULT 'Sector Lead',
  assigned_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sector_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID REFERENCES public.universities(id),
  sector_slug TEXT NOT NULL,
  division TEXT NOT NULL DEFAULT 'brothers',
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_id UUID REFERENCES auth.users(id),
  review_status TEXT NOT NULL DEFAULT 'submitted' CHECK (review_status IN ('submitted', 'reviewed', 'needs_revision')),
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.academic_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID REFERENCES public.universities(id),
  kind TEXT NOT NULL CHECK (kind IN ('tutoring', 'material', 'exam', 'mentor')),
  division TEXT NOT NULL DEFAULT 'both' CHECK (division IN ('brothers', 'sisters', 'both')),
  title TEXT NOT NULL,
  instructor TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT 'General',
  level_label TEXT NOT NULL DEFAULT 'All',
  schedule_label TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT 'ASTU Campus',
  spots_label TEXT NOT NULL DEFAULT '',
  pages_count INTEGER,
  downloads_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.islamic_resources_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID REFERENCES public.universities(id),
  kind TEXT NOT NULL CHECK (kind IN ('kitab', 'video', 'challenge', 'tajweed_session')),
  division TEXT NOT NULL DEFAULT 'both',
  title TEXT NOT NULL,
  author_or_speaker TEXT NOT NULL DEFAULT 'ASTU Qira''at Sector',
  category TEXT NOT NULL DEFAULT 'General',
  description TEXT NOT NULL DEFAULT '',
  duration_or_pages TEXT NOT NULL DEFAULT '',
  xp_reward INTEGER NOT NULL DEFAULT 25,
  schedule_label TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT 'ASTU Mosque',
  status TEXT NOT NULL DEFAULT 'active',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.financial_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID REFERENCES public.universities(id),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  goal_amount NUMERIC NOT NULL DEFAULT 10000,
  category TEXT NOT NULL DEFAULT 'general',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (university_id, slug)
);

CREATE TABLE IF NOT EXISTS public.financial_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID REFERENCES public.universities(id),
  campaign_slug TEXT NOT NULL DEFAULT 'general',
  entry_type TEXT NOT NULL CHECK (entry_type IN ('disbursement', 'meal_card_aid', 'scholarship', 'receipt')),
  title TEXT NOT NULL,
  amount NUMERIC NOT NULL CHECK (amount >= 0),
  notes TEXT NOT NULL DEFAULT '',
  division TEXT NOT NULL DEFAULT 'both',
  recorded_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.welfare_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID REFERENCES public.universities(id),
  kind TEXT NOT NULL CHECK (kind IN ('lost_found', 'welfare_program', 'halal_event')),
  division TEXT NOT NULL DEFAULT 'both',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT 'ASTU Campus',
  schedule_label TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'recovered', 'active', 'closed')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sector_directives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sector_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.islamic_resources_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.welfare_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.sector_directives, public.sector_reports, public.academic_programs, public.islamic_resources_items, public.financial_campaigns, public.financial_ledger_entries, public.welfare_items FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sector_directives, public.sector_reports, public.academic_programs, public.islamic_resources_items, public.financial_campaigns, public.financial_ledger_entries, public.welfare_items TO authenticated;
GRANT ALL ON public.sector_directives, public.sector_reports, public.academic_programs, public.islamic_resources_items, public.financial_campaigns, public.financial_ledger_entries, public.welfare_items TO service_role;

-- University-scoped RLS for sector operations tables
DROP POLICY IF EXISTS "Staff view directives and reports" ON public.sector_directives;
CREATE POLICY "Staff view directives and reports"
  ON public.sector_directives FOR SELECT TO authenticated
  USING (
    (university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin'))
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir') OR public.has_role(auth.uid(), 'committee'))
  );

DROP POLICY IF EXISTS "Amirs and Admins write directives" ON public.sector_directives;
CREATE POLICY "Amirs and Admins write directives"
  ON public.sector_directives FOR ALL TO authenticated
  USING (
    (university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin'))
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir'))
  )
  WITH CHECK (
    (university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin'))
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir'))
  );

DROP POLICY IF EXISTS "Staff view sector reports" ON public.sector_reports;
CREATE POLICY "Staff view sector reports"
  ON public.sector_reports FOR SELECT TO authenticated
  USING (
    (university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin'))
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir') OR public.has_role(auth.uid(), 'committee'))
  );

DROP POLICY IF EXISTS "Amirs submit reports and General Amir or Committee reviews" ON public.sector_reports;
CREATE POLICY "Amirs submit reports and General Amir or Committee reviews"
  ON public.sector_reports FOR ALL TO authenticated
  USING (
    (university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin'))
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir') OR public.has_role(auth.uid(), 'committee'))
  )
  WITH CHECK (
    (university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin'))
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir') OR public.has_role(auth.uid(), 'committee'))
  );

DROP POLICY IF EXISTS "Academic programs readable by authenticated university community" ON public.academic_programs;
CREATE POLICY "Academic programs readable by authenticated university community"
  ON public.academic_programs FOR SELECT TO authenticated
  USING (university_id = private.caller_university() OR university_id IS NULL OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Academic managers publish academic programs" ON public.academic_programs;
CREATE POLICY "Academic managers publish academic programs"
  ON public.academic_programs FOR ALL TO authenticated
  USING ((university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin')) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir')))
  WITH CHECK ((university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin')) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir')));

DROP POLICY IF EXISTS "Islamic resource items readable by authenticated community" ON public.islamic_resources_items;
CREATE POLICY "Islamic resource items readable by authenticated community"
  ON public.islamic_resources_items FOR SELECT TO authenticated
  USING (university_id = private.caller_university() OR university_id IS NULL OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Qiraat managers publish islamic resources" ON public.islamic_resources_items;
CREATE POLICY "Qiraat managers publish islamic resources"
  ON public.islamic_resources_items FOR ALL TO authenticated
  USING ((university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin')) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir')))
  WITH CHECK ((university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin')) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir')));

DROP POLICY IF EXISTS "Financial campaigns readable by authenticated community" ON public.financial_campaigns;
CREATE POLICY "Financial campaigns readable by authenticated community"
  ON public.financial_campaigns FOR SELECT TO authenticated
  USING (university_id = private.caller_university() OR university_id IS NULL OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Financial managers manage campaigns" ON public.financial_campaigns;
CREATE POLICY "Financial managers manage campaigns"
  ON public.financial_campaigns FOR ALL TO authenticated
  USING ((university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin')) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir')))
  WITH CHECK ((university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin')) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir')));

DROP POLICY IF EXISTS "Financial ledger readable for transparency" ON public.financial_ledger_entries;
CREATE POLICY "Financial ledger readable for transparency"
  ON public.financial_ledger_entries FOR SELECT TO authenticated
  USING (university_id = private.caller_university() OR university_id IS NULL OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Financial managers record ledger entries" ON public.financial_ledger_entries;
CREATE POLICY "Financial managers record ledger entries"
  ON public.financial_ledger_entries FOR ALL TO authenticated
  USING ((university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin')) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir')))
  WITH CHECK ((university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin')) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir')));

DROP POLICY IF EXISTS "Welfare items readable by community" ON public.welfare_items;
CREATE POLICY "Welfare items readable by community"
  ON public.welfare_items FOR SELECT TO authenticated
  USING (university_id = private.caller_university() OR university_id IS NULL OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Social sector and Committee manage welfare items" ON public.welfare_items;
CREATE POLICY "Social sector and Committee manage welfare items"
  ON public.welfare_items FOR ALL TO authenticated
  USING ((university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin')) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir') OR public.has_role(auth.uid(), 'committee')))
  WITH CHECK ((university_id = private.caller_university() OR public.has_role(auth.uid(), 'admin')) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir') OR public.has_role(auth.uid(), 'committee')));

-- 5. Guarantee all 7 Amir sector units + 5 Committee units exist for ASTU (and deactivate legacy 'crowd')
UPDATE public.portal_units
SET is_active = false
WHERE university_id IN (SELECT id FROM public.universities WHERE short_name = 'ASTU')
  AND portal_kind = 'amir_sector' AND slug = 'crowd';

INSERT INTO public.portal_units (university_id, portal_kind, slug, name, description, sort_order)
SELECT u.id, v.portal_kind, v.slug, v.name, v.description, v.sort_order
FROM public.universities u
CROSS JOIN (
  VALUES
    ('amir_sector', 'main', 'Main Sector', 'Overall leadership, cross-sector coordination, university liaison, and community vision.', 1),
    ('amir_sector', 'qiraat', 'Qira''at Sector', 'Qur''an recitation circles, tajweed coaching, hifz competitions, and Zikr challenges.', 2),
    ('amir_sector', 'academic', 'Academic Sector', 'Senior-freshman tutoring schedules, study materials, exam calendars, and mentoring.', 3),
    ('amir_sector', 'financial', 'Financial Sector', 'Sadaqah & Zakat campaigns, meal card subsidies, scholarships, and open financial ledger.', 4),
    ('amir_sector', 'social', 'Social Sector', 'Halal social events, lost-and-found recovery, dorm welfare, and peer well-being.', 5),
    ('amir_sector', 'dawah', 'Da''wah & Outreach Sector', 'Campus da''wah campaigns, new-Muslim care, mosque halqas, and inter-campus outreach.', 6),
    ('amir_sector', 'tarbiyah', 'Tarbiyah & Media Sector', 'Character mentoring circles, campus media publishing, ethics workshops, and digital storytelling.', 7),
    ('committee', 'election', 'Election & Shura Committee', 'Annual sector nominations, verified anonymous balloting, vote tallying, and council resolutions.', 1),
    ('committee', 'khadim', 'Khadim Service Committee', 'Ramadan & regular volunteer approvals, fair randomized shift generation, and dining hall coordination.', 2),
    ('committee', 'welfare', 'Grievance & Oversight Committee', 'Confidential grievance intake, halal privacy audits, and sector report sign-offs.', 3),
    ('committee', 'audit', 'Shura Audit & Compliance Committee', 'Independent ledger inspection, subsidy auditing, and cross-sector policy compliance checks.', 4),
    ('committee', 'ethics', 'Ethics & Arbitration Committee', 'Conflict mediation, leadership code-of-conduct review, and campus harmony arbitration.', 5)
) AS v(portal_kind, slug, name, description, sort_order)
WHERE u.short_name = 'ASTU'
ON CONFLICT (university_id, portal_kind, slug) DO UPDATE
SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  sort_order = EXCLUDED.sort_order,
  is_active = true;

-- 6. Re-assert membership rules trigger (strict separation + max 15 Amir leaders) & guard_unit_membership
CREATE OR REPLACE FUNCTION public.enforce_portal_membership_rules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  has_opposite BOOLEAN;
  active_amir_leaders INTEGER;
BEGIN
  IF NEW.is_active = false THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.unit_memberships m
    WHERE m.user_id = NEW.user_id
      AND m.is_active = true
      AND m.portal_kind <> NEW.portal_kind
      AND m.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
  ) INTO has_opposite;

  IF has_opposite THEN
    RAISE EXCEPTION 'Amir sector accounts and Committee accounts must remain strictly separated.';
  END IF;

  IF NEW.portal_kind = 'amir_sector'
     AND NEW.position_role IN ('general_amir', 'general_leader', 'deputy_leader') THEN
    SELECT COUNT(*) INTO active_amir_leaders
    FROM public.unit_memberships m
    WHERE m.university_id = NEW.university_id
      AND m.portal_kind = 'amir_sector'
      AND m.is_active = true
      AND m.position_role IN ('general_amir', 'general_leader', 'deputy_leader')
      AND m.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

    IF active_amir_leaders >= 15 THEN
      RAISE EXCEPTION 'Amir leadership capacity reached (15 active leadership accounts max).';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_portal_membership_rules ON public.unit_memberships;
CREATE TRIGGER trg_enforce_portal_membership_rules
  BEFORE INSERT OR UPDATE ON public.unit_memberships
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_portal_membership_rules();

CREATE OR REPLACE FUNCTION public.guard_unit_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p_rec record;
  u_rec record;
  expected_div text;
BEGIN
  IF TG_OP = 'UPDATE' AND (
    NEW.user_id <> OLD.user_id
    OR NEW.university_id <> OLD.university_id
    OR NEW.unit_id <> OLD.unit_id
  ) THEN
    RAISE EXCEPTION 'Unit membership identity cannot change';
  END IF;

  SELECT university_id, gender, is_active, COALESCE(is_super_admin, false) AS is_super_admin
  INTO p_rec
  FROM public.profiles
  WHERE id = NEW.user_id;

  IF NOT FOUND OR p_rec.is_active = false THEN
    RAISE EXCEPTION 'Active user profile required for unit membership';
  END IF;

  IF p_rec.university_id IS DISTINCT FROM NEW.university_id THEN
    RAISE EXCEPTION 'User university mismatch';
  END IF;

  SELECT university_id, portal_kind
  INTO u_rec
  FROM public.portal_units
  WHERE id = NEW.unit_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Portal unit not found';
  END IF;

  IF u_rec.university_id IS DISTINCT FROM NEW.university_id
     OR u_rec.portal_kind <> NEW.portal_kind THEN
    RAISE EXCEPTION 'Portal unit mismatch';
  END IF;

  expected_div := CASE WHEN lower(coalesce(p_rec.gender, 'male')) = 'female' THEN 'sisters' ELSE 'brothers' END;
  IF NOT (
    NEW.division = expected_div
    OR (NEW.division = 'both' AND (NEW.portal_kind = 'committee' OR NEW.position_role = 'general_amir'))
  ) THEN
    RAISE EXCEPTION 'Gender division mismatch';
  END IF;

  IF NEW.is_active AND EXISTS (
    SELECT 1
    FROM public.unit_memberships m
    WHERE m.user_id = NEW.user_id
      AND m.is_active = true
      AND m.portal_kind <> NEW.portal_kind
      AND m.id <> coalesce(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
  ) THEN
    RAISE EXCEPTION 'Cannot hold active Amir and Committee memberships simultaneously';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_unit_membership ON public.unit_memberships;
CREATE TRIGGER guard_unit_membership
  BEFORE INSERT OR UPDATE ON public.unit_memberships
  FOR EACH ROW EXECUTE FUNCTION public.guard_unit_membership();

-- 7. Drop any weaker/duplicate legacy RLS policies (if --include-all replayed older migrations)
--    and keep only the hardened 20261216180857 / 20261216181737 policies active.
DROP POLICY IF EXISTS "View accessible university conversations" ON public.community_conversations;
DROP POLICY IF EXISTS "Create conversations in own university" ON public.community_conversations;
DROP POLICY IF EXISTS "Update conversations as owner admin or direct participant" ON public.community_conversations;
DROP POLICY IF EXISTS "Delete conversations as creator or direct participant" ON public.community_conversations;
DROP POLICY IF EXISTS "View members of accessible conversations" ON public.community_members;
DROP POLICY IF EXISTS "Insert self or manage members" ON public.community_members;
DROP POLICY IF EXISTS "Update own preferences or admin member roles" ON public.community_members;
DROP POLICY IF EXISTS "Leave conversation or admin remove member" ON public.community_members;
DROP POLICY IF EXISTS "View messages in accessible conversations" ON public.community_messages;
DROP POLICY IF EXISTS "Send permitted messages" ON public.community_messages;
DROP POLICY IF EXISTS "Edit or delete or pin messages" ON public.community_messages;
DROP POLICY IF EXISTS "Delete own messages or admin purge" ON public.community_messages;
DROP POLICY IF EXISTS "View message reactions" ON public.community_message_reactions;
DROP POLICY IF EXISTS "Add own reaction" ON public.community_message_reactions;
DROP POLICY IF EXISTS "Remove own reaction" ON public.community_message_reactions;
DROP POLICY IF EXISTS "View poll votes" ON public.community_poll_votes;
DROP POLICY IF EXISTS "Vote in poll" ON public.community_poll_votes;
DROP POLICY IF EXISTS "Withdraw poll vote" ON public.community_poll_votes;
DROP POLICY IF EXISTS "Manage own community settings" ON public.community_user_settings;
DROP POLICY IF EXISTS "Authorized committee view meetings" ON public.committee_meetings;
DROP POLICY IF EXISTS "Authorized committee create meetings" ON public.committee_meetings;
DROP POLICY IF EXISTS "Host or amir manage meetings" ON public.committee_meetings;
DROP POLICY IF EXISTS "Authorized committee view meeting participants" ON public.committee_meeting_participants;
DROP POLICY IF EXISTS "Authorized committee join or manage participants" ON public.committee_meeting_participants;
DROP POLICY IF EXISTS "View calls in accessible conversations or own participation" ON public.community_calls;
DROP POLICY IF EXISTS "Create calls in accessible conversations" ON public.community_calls;
DROP POLICY IF EXISTS "Update calls as caller or participant" ON public.community_calls;
DROP POLICY IF EXISTS "View call participants" ON public.community_call_participants;
DROP POLICY IF EXISTS "Manage own call participant row or as host" ON public.community_call_participants;
DROP POLICY IF EXISTS "Portal units readable by signed-in users" ON public.portal_units;
DROP POLICY IF EXISTS "Admins and General Amir manage portal units" ON public.portal_units;
DROP POLICY IF EXISTS "Users view own unit memberships and leaders view unit roster" ON public.unit_memberships;
DROP POLICY IF EXISTS "Authorized leaders and admins manage memberships" ON public.unit_memberships;
DROP POLICY IF EXISTS "Committee decisions readable by staff" ON public.committee_decisions;
DROP POLICY IF EXISTS "Committee records decisions" ON public.committee_decisions;

-- Re-assert hardened community/call/election private.* functions & public.* SECURITY INVOKER wrappers
CREATE OR REPLACE FUNCTION private.can_view_community_conversation(_conversation_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.community_conversations c
    JOIN public.profiles owner ON owner.id = c.created_by
    WHERE c.id = _conversation_id
      AND c.university_id = private.caller_university()
      AND (c.type <> 'group' OR lower(owner.gender) = private.caller_gender())
      AND (c.created_by = auth.uid() OR private.is_community_member(c.id) OR (c.is_public AND c.type <> 'direct'))
  );
$$;

CREATE OR REPLACE FUNCTION private.can_send_community_message(_conversation_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.community_conversations c
    JOIN public.community_members m ON m.conversation_id = c.id AND m.user_id = auth.uid()
    WHERE c.id = _conversation_id
      AND private.can_view_community_conversation(c.id)
      AND (
        (c.type = 'direct' AND NOT EXISTS (
          SELECT 1 FROM public.community_members other
          WHERE other.conversation_id = c.id AND other.user_id <> auth.uid()
            AND private.is_blocked_between(auth.uid(), other.user_id)
        ))
        OR (c.type = 'group' AND (m.role IN ('owner', 'admin') OR coalesce((m.permissions ->> 'canSendMessages')::boolean, true)))
        OR (c.type = 'channel' AND m.role IN ('owner', 'admin'))
      )
  );
$$;

REVOKE ALL ON FUNCTION private.can_view_community_conversation(uuid), private.can_send_community_message(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_view_community_conversation(uuid), private.can_send_community_message(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.get_community_directory()
RETURNS TABLE(id uuid, full_name text, username text, bio text, department text, batch_year text, avatar_url text, online_status text, last_seen_at timestamptz, portal_roles text[], is_verified boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.full_name, p.username, p.bio, p.department, p.batch_year,
    CASE WHEN p.id = auth.uid() THEN p.profile_photo_url ELSE NULL END,
    CASE WHEN s.privacy_settings ->> 'lastSeenVisibility' = 'nobody' AND p.id <> auth.uid() THEN 'offline' ELSE p.online_status END,
    CASE WHEN s.privacy_settings ->> 'lastSeenVisibility' = 'nobody' AND p.id <> auth.uid() THEN NULL ELSE p.last_seen_at END,
    ARRAY(SELECT role::text FROM public.user_roles WHERE user_id = p.id),
    p.is_verified
  FROM public.profiles p
  LEFT JOIN public.community_user_settings s ON s.user_id = p.id
  WHERE p.university_id = private.caller_university()
  ORDER BY p.full_name;
$$;

CREATE OR REPLACE FUNCTION public.get_community_directory()
RETURNS TABLE(id uuid, full_name text, username text, bio text, department text, batch_year text, avatar_url text, online_status text, last_seen_at timestamptz, portal_roles text[], is_verified boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT * FROM private.get_community_directory();
$$;

CREATE OR REPLACE FUNCTION public.get_or_create_direct_conversation(_target_user_id uuid)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  SELECT private.get_or_create_direct_conversation(_target_user_id);
$$;

CREATE OR REPLACE FUNCTION public.boost_community_channel(_conversation_id uuid)
RETURNS integer LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  SELECT private.boost_community_channel(_conversation_id);
$$;

CREATE OR REPLACE FUNCTION public.create_community_call(_conversation_id uuid, _media_kind text, _call_scope text, _callee_ids uuid[] DEFAULT NULL)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  SELECT private.create_community_call(_conversation_id, _media_kind, _call_scope, _callee_ids);
$$;

CREATE OR REPLACE FUNCTION public.update_community_call_status(_call_id uuid, _status text, _duration_sec integer DEFAULT NULL)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  SELECT private.update_community_call_status(_call_id, _status, _duration_sec);
$$;

CREATE OR REPLACE FUNCTION public.invite_call_participants(_call_id uuid, _user_ids uuid[])
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  SELECT private.invite_call_participants(_call_id, _user_ids);
$$;

REVOKE ALL ON FUNCTION private.get_community_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_community_directory() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_community_directory(), public.get_or_create_direct_conversation(uuid), public.boost_community_channel(uuid), public.create_community_call(uuid, text, text, uuid[]), public.update_community_call_status(uuid, text, integer), public.invite_call_participants(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_community_directory(), public.get_or_create_direct_conversation(uuid), public.boost_community_channel(uuid), public.create_community_call(uuid, text, text, uuid[]), public.update_community_call_status(uuid, text, integer), public.invite_call_participants(uuid, uuid[]) TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON public.community_calls FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.community_call_participants FROM authenticated;
GRANT UPDATE(status, is_muted, is_video_on, is_screen_sharing, joined_at, left_at) ON public.community_call_participants TO authenticated;

-- 8. Master Super Admin check RPC (safe for anon/auth)
CREATE OR REPLACE FUNCTION public.has_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles r ON r.user_id = p.id
    WHERE COALESCE(p.is_super_admin, false) = true
      AND COALESCE(p.is_active, true) = true
      AND r.role = 'admin'::public.app_role
  );
$$;

REVOKE ALL ON FUNCTION public.has_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_super_admin() TO anon, authenticated, service_role;

-- 9. Staff login identifier lookup RPC (supports @username or email + Master Super Admin)
CREATE OR REPLACE FUNCTION public.resolve_staff_login_email(_identifier TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  cleaned TEXT;
  found_email TEXT;
BEGIN
  cleaned := lower(trim(leading '@' from trim(_identifier)));
  IF cleaned = '' THEN
    RETURN NULL;
  END IF;

  IF position('@' in cleaned) > 0 THEN
    SELECT u.email INTO found_email
    FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
    WHERE lower(u.email) = cleaned
      AND COALESCE(p.is_active, true) = true
      AND (
        COALESCE(p.is_super_admin, false) = true
        OR EXISTS (
          SELECT 1 FROM public.user_roles r
          WHERE r.user_id = u.id AND r.role IN ('admin', 'amir', 'committee')
        )
      )
    LIMIT 1;
    RETURN found_email;
  END IF;

  SELECT u.email INTO found_email
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.id
  WHERE lower(p.username) = cleaned
    AND COALESCE(p.is_active, true) = true
    AND (
      COALESCE(p.is_super_admin, false) = true
      OR EXISTS (
        SELECT 1 FROM public.user_roles r
        WHERE r.user_id = p.id AND r.role IN ('admin', 'amir', 'committee')
      )
    )
  LIMIT 1;

  RETURN found_email;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_staff_login_email(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_staff_login_email(TEXT) TO anon, authenticated, service_role;

-- 10. Staff directory RPC (authorizes Master Super Admin, Admin, General Amir, Unit Lead, or Committee)
CREATE OR REPLACE FUNCTION private.portal_staff_directory()
RETURNS TABLE(
  membership_id uuid,
  user_id uuid,
  full_name text,
  username text,
  department text,
  gender text,
  is_verified boolean,
  is_active boolean,
  unit_id uuid,
  unit_slug text,
  unit_name text,
  portal_kind text,
  division text,
  position_role text,
  custom_title text,
  permissions jsonb,
  assigned_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    m.id,
    m.user_id,
    p.full_name,
    p.username,
    p.department,
    p.gender,
    p.is_verified,
    m.is_active,
    m.unit_id,
    u.slug,
    u.name,
    m.portal_kind,
    m.division,
    m.position_role,
    m.custom_title,
    m.permissions,
    m.created_at
  FROM public.unit_memberships m
  JOIN public.profiles p ON p.id = m.user_id
  JOIN public.portal_units u ON u.id = m.unit_id
  WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
     OR EXISTS (
       SELECT 1 FROM public.profiles me
       WHERE me.id = auth.uid() AND COALESCE(me.is_super_admin, false) = true AND COALESCE(me.is_active, true) = true
     )
     OR (
       m.university_id = private.caller_university()
       AND (
         private.is_committee_member()
         OR EXISTS (
           SELECT 1 FROM public.unit_memberships um
           WHERE um.user_id = auth.uid()
             AND um.is_active = true
             AND (
               um.position_role = 'general_amir'
               OR (um.unit_id = m.unit_id AND um.position_role IN ('general_leader', 'deputy_leader'))
             )
         )
       )
     )
  ORDER BY u.sort_order ASC, m.division ASC, m.created_at ASC;
$$;

REVOKE ALL ON FUNCTION private.portal_staff_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.portal_staff_directory() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.portal_staff_directory()
RETURNS TABLE(
  membership_id uuid,
  user_id uuid,
  full_name text,
  username text,
  department text,
  gender text,
  is_verified boolean,
  is_active boolean,
  unit_id uuid,
  unit_slug text,
  unit_name text,
  portal_kind text,
  division text,
  position_role text,
  custom_title text,
  permissions jsonb,
  assigned_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT * FROM private.portal_staff_directory();
$$;

REVOKE ALL ON FUNCTION public.portal_staff_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portal_staff_directory() TO authenticated, service_role;

-- 11. Accurate Portal Initialization Status RPC (reports provisioned vs first sign-in completed)
CREATE OR REPLACE FUNCTION public.portal_initialization_status()
RETURNS TABLE(
  portal_kind text,
  unit_slug text,
  division text,
  position_role text,
  active_count bigint,
  inactive_count bigint,
  signed_in_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  WITH caller AS (
    SELECT
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND COALESCE(p.is_super_admin, false) = true AND COALESCE(p.is_active, true) = true
      )
      OR EXISTS (
        SELECT 1 FROM public.unit_memberships um
        WHERE um.user_id = auth.uid() AND um.is_active = true AND um.position_role = 'general_amir'
      ) AS allowed
  )
  SELECT
    m.portal_kind,
    u.slug AS unit_slug,
    m.division,
    m.position_role,
    COUNT(*) FILTER (WHERE m.is_active AND COALESCE(p.is_active, true)) AS active_count,
    COUNT(*) FILTER (WHERE NOT m.is_active OR NOT COALESCE(p.is_active, true)) AS inactive_count,
    COUNT(*) FILTER (WHERE m.is_active AND COALESCE(p.is_active, true) AND au.last_sign_in_at IS NOT NULL) AS signed_in_count
  FROM caller c
  JOIN public.unit_memberships m ON c.allowed
  JOIN public.portal_units u ON u.id = m.unit_id
  JOIN public.profiles p ON p.id = m.user_id
  LEFT JOIN auth.users au ON au.id = m.user_id
  GROUP BY m.portal_kind, u.slug, m.division, m.position_role
  UNION ALL
  SELECT
    'super_admin'::text AS portal_kind,
    'master-super-admin'::text AS unit_slug,
    'both'::text AS division,
    'super_admin'::text AS position_role,
    COUNT(*) FILTER (WHERE COALESCE(p.is_active, true)) AS active_count,
    COUNT(*) FILTER (WHERE NOT COALESCE(p.is_active, true)) AS inactive_count,
    COUNT(*) FILTER (WHERE COALESCE(p.is_active, true) AND au.last_sign_in_at IS NOT NULL) AS signed_in_count
  FROM caller c
  JOIN public.profiles p ON c.allowed AND COALESCE(p.is_super_admin, false) = true
  LEFT JOIN auth.users au ON au.id = p.id;
$$;

REVOKE ALL ON FUNCTION public.portal_initialization_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portal_initialization_status() TO authenticated, service_role;
