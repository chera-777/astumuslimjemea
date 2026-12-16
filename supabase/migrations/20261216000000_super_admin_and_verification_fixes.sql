-- ============================================================================
-- Master Super Admin Hierarchy + Verification Schema & RPC Hardening
-- ============================================================================

-- 1. Add Master Super Admin flag and optional academic term/school columns on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS semester TEXT,
  ADD COLUMN IF NOT EXISTS academic_school TEXT;

-- 2. Add optional academic term/school columns on student_verifications
ALTER TABLE public.student_verifications
  ADD COLUMN IF NOT EXISTS semester TEXT,
  ADD COLUMN IF NOT EXISTS academic_school TEXT;

-- 3. Helper: safely check whether any active Master Super Admin exists (safe for anon/auth)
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
    WHERE p.is_super_admin = true
      AND p.is_active = true
      AND r.role = 'admin'::public.app_role
  );
$$;

REVOKE ALL ON FUNCTION public.has_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_super_admin() TO anon, authenticated, service_role;

-- 4. Update resolve_staff_login_email so Master Super Admin & active staff resolve cleanly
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
      AND p.is_active = true
      AND (
        p.is_super_admin = true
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
    AND p.is_active = true
    AND (
      p.is_super_admin = true
      OR EXISTS (
        SELECT 1 FROM public.user_roles r
        WHERE r.user_id = p.id AND r.role IN ('admin', 'amir', 'committee')
      )
    )
  LIMIT 1;

  RETURN found_email;
END;
$$;

-- 5. Harden protect_profile_fields so ordinary admins & students cannot alter is_super_admin
--    or deactivate a Master Super Admin, while students can still update allowed semester/school
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _bypass boolean := current_setting('app.bypass_profile_protection', true) = 'on'
    OR auth.role() = 'service_role';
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

-- 6. Update submit_student_verification with optional _semester and _academic_school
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
