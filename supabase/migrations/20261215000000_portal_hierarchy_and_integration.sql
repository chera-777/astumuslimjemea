-- ============================================================================
-- Hierarchical Amir & Committee Governance + Cross-Portal Integration Schema
-- ============================================================================

-- 1. Account active-status control on profiles (enables controlled deactivation)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deactivated_by UUID REFERENCES auth.users(id);

-- 2. Dynamic Portal Units (Amir Sectors + Committee Units; extensible 5-6+ units)
CREATE TABLE IF NOT EXISTS public.portal_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id TEXT NOT NULL DEFAULT 'astu',
  portal_kind TEXT NOT NULL CHECK (portal_kind IN ('amir_sector', 'committee')),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  division_scope TEXT NOT NULL DEFAULT 'parallel' CHECK (division_scope IN ('parallel', 'shared')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 10,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (university_id, portal_kind, slug)
);

-- Seed default 5 Amir sectors + 3 Committee units for ASTU
INSERT INTO public.portal_units (university_id, portal_kind, slug, name, description, sort_order)
VALUES
  ('astu', 'amir_sector', 'main', 'Main Sector', 'Overall leadership, cross-sector coordination, university liaison, and community vision.', 1),
  ('astu', 'amir_sector', 'qiraat', 'Qira''at Sector', 'Qur''an recitation circles, tajweed coaching, hifz competitions, and Zikr challenges.', 2),
  ('astu', 'amir_sector', 'academic', 'Academic Sector', 'Senior-freshman tutoring schedules, study materials, exam calendars, and mentoring.', 3),
  ('astu', 'amir_sector', 'financial', 'Financial Sector', 'Sadaqah & Zakat campaigns, meal card subsidies, scholarships, and open financial ledger.', 4),
  ('astu', 'amir_sector', 'social', 'Social Sector', 'Halal social events, lost-and-found recovery, dorm welfare, and peer well-being.', 5),
  ('astu', 'committee', 'election', 'Election & Shura Committee', 'Annual sector nominations, verified anonymous balloting, vote tallying, and council resolutions.', 1),
  ('astu', 'committee', 'khadim', 'Khadim Service Committee', 'Ramadan & regular volunteer approvals, fair randomized shift generation, and dining hall coordination.', 2),
  ('astu', 'committee', 'welfare', 'Grievance & Oversight Committee', 'Confidential grievance intake, halal privacy audits, and sector report sign-offs.', 3)
ON CONFLICT (university_id, portal_kind, slug) DO NOTHING;

-- 3. Hierarchical Unit Memberships
CREATE TABLE IF NOT EXISTS public.unit_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id TEXT NOT NULL DEFAULT 'astu',
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES public.portal_units(id) ON DELETE CASCADE,
  portal_kind TEXT NOT NULL CHECK (portal_kind IN ('amir_sector', 'committee')),
  division TEXT NOT NULL DEFAULT 'brothers' CHECK (division IN ('brothers', 'sisters', 'both')),
  position_role TEXT NOT NULL CHECK (
    position_role IN (
      'general_amir',
      'general_leader',
      'deputy_leader',
      'secretary',
      'writer',
      'moderator',
      'content_manager',
      'coordinator',
      'member'
    )
  ),
  custom_title TEXT,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assigned_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, unit_id, division)
);

-- Enforce max 1 active General Leader and max 1 active Deputy Leader per unit & division
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_general_leader_per_unit
  ON public.unit_memberships (unit_id, division)
  WHERE is_active = true AND position_role = 'general_leader';

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_deputy_leader_per_unit
  ON public.unit_memberships (unit_id, division)
  WHERE is_active = true AND position_role = 'deputy_leader';

-- 4. Sector Directives & Submitted Reports (General Amir <-> Sectors <-> Committee Oversight)
CREATE TABLE IF NOT EXISTS public.sector_directives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id TEXT NOT NULL DEFAULT 'astu',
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
  university_id TEXT NOT NULL DEFAULT 'astu',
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

-- 5. Sector Operations Tables Synced to Student Portal
CREATE TABLE IF NOT EXISTS public.academic_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id TEXT NOT NULL DEFAULT 'astu',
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
  university_id TEXT NOT NULL DEFAULT 'astu',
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
  university_id TEXT NOT NULL DEFAULT 'astu',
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
  university_id TEXT NOT NULL DEFAULT 'astu',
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
  university_id TEXT NOT NULL DEFAULT 'astu',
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

-- 6. Committee Decisions + Integrated Elections & Anonymous Ballot Box
CREATE TABLE IF NOT EXISTS public.committee_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id TEXT NOT NULL DEFAULT 'astu',
  committee_slug TEXT NOT NULL DEFAULT 'election',
  division TEXT NOT NULL DEFAULT 'brothers',
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  votes_for INTEGER NOT NULL DEFAULT 0,
  votes_against INTEGER NOT NULL DEFAULT 0,
  outcome TEXT NOT NULL DEFAULT 'Passed',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.elections
  ADD COLUMN IF NOT EXISTS sector_slug TEXT NOT NULL DEFAULT 'main',
  ADD COLUMN IF NOT EXISTS division TEXT NOT NULL DEFAULT 'brothers',
  ADD COLUMN IF NOT EXISTS phase TEXT NOT NULL DEFAULT 'voting_open';

CREATE TABLE IF NOT EXISTS public.election_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id),
  full_name TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'Engineering',
  manifesto TEXT NOT NULL DEFAULT '',
  verified_identity BOOLEAN NOT NULL DEFAULT true,
  is_shortlisted BOOLEAN NOT NULL DEFAULT true,
  vote_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Separate anonymous vote tracking prevents duplicate ballots without exposing voter choices
CREATE TABLE IF NOT EXISTS public.election_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE CASCADE,
  voter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cast_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (election_id, voter_id)
);

-- 7. Security-Hardened RPCs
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
      AND EXISTS (
        SELECT 1 FROM public.user_roles r
        WHERE r.user_id = u.id AND r.role IN ('admin', 'amir', 'committee')
      )
    LIMIT 1;
    RETURN found_email;
  END IF;

  SELECT u.email INTO found_email
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.id
  WHERE lower(p.username) = cleaned
    AND p.is_active = true
    AND EXISTS (
      SELECT 1 FROM public.user_roles r
      WHERE r.user_id = p.id AND r.role IN ('admin', 'amir', 'committee')
    )
  LIMIT 1;

  RETURN found_email;
END;
$$;

CREATE OR REPLACE FUNCTION public.cast_election_vote(_election_id UUID, _candidate_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
  el_phase TEXT;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to cast a verified ballot.';
  END IF;

  SELECT phase INTO el_phase FROM public.elections WHERE id = _election_id;
  IF el_phase IS NULL OR el_phase <> 'voting_open' THEN
    RAISE EXCEPTION 'Voting is not currently open for this sector election.';
  END IF;

  INSERT INTO public.election_votes (election_id, voter_id)
  VALUES (_election_id, uid);

  UPDATE public.election_candidates
  SET vote_count = vote_count + 1
  WHERE id = _candidate_id AND election_id = _election_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected candidate does not belong to this election.';
  END IF;

  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.portal_staff_directory()
RETURNS TABLE (
  membership_id UUID,
  user_id UUID,
  full_name TEXT,
  username TEXT,
  department TEXT,
  gender TEXT,
  is_verified BOOLEAN,
  is_active BOOLEAN,
  unit_id UUID,
  unit_slug TEXT,
  unit_name TEXT,
  portal_kind TEXT,
  division TEXT,
  position_role TEXT,
  custom_title TEXT,
  permissions JSONB,
  assigned_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    m.id AS membership_id,
    m.user_id,
    p.full_name,
    p.username,
    p.department,
    p.gender,
    p.is_verified,
    p.is_active,
    m.unit_id,
    u.slug AS unit_slug,
    u.name AS unit_name,
    m.portal_kind,
    m.division,
    m.position_role,
    m.custom_title,
    m.permissions,
    m.created_at AS assigned_at
  FROM public.unit_memberships m
  JOIN public.profiles p ON p.id = m.user_id
  JOIN public.portal_units u ON u.id = m.unit_id
  WHERE (
    EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin')
    OR EXISTS (
      SELECT 1 FROM public.unit_memberships me
      WHERE me.user_id = auth.uid()
        AND me.is_active = true
        AND (
          me.position_role = 'general_amir'
          OR (me.unit_id = m.unit_id AND me.position_role IN ('general_leader', 'deputy_leader'))
        )
    )
  )
  ORDER BY u.sort_order ASC, m.division ASC, m.created_at ASC;
$$;

-- 8. Row-Level Security Policies
ALTER TABLE public.portal_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unit_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sector_directives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sector_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.islamic_resources_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.welfare_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.committee_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.election_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.election_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Portal units readable by signed-in users"
  ON public.portal_units FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins and General Amir manage portal units"
  ON public.portal_units FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.unit_memberships m
      WHERE m.user_id = auth.uid() AND m.is_active = true AND m.position_role = 'general_amir'
    )
  );

CREATE POLICY "Users view own unit memberships and leaders view unit roster"
  ON public.unit_memberships FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.unit_memberships m
      WHERE m.user_id = auth.uid()
        AND m.is_active = true
        AND (m.position_role = 'general_amir' OR m.unit_id = unit_memberships.unit_id)
    )
  );

CREATE POLICY "Authorized leaders and admins manage memberships"
  ON public.unit_memberships FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.unit_memberships m
      WHERE m.user_id = auth.uid()
        AND m.is_active = true
        AND (
          m.position_role = 'general_amir'
          OR (
            m.unit_id = unit_memberships.unit_id
            AND m.position_role = 'general_leader'
            AND unit_memberships.position_role NOT IN ('general_amir', 'general_leader')
          )
        )
    )
  );

CREATE POLICY "Staff view directives and reports"
  ON public.sector_directives FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir') OR public.has_role(auth.uid(), 'committee'));

CREATE POLICY "Amirs and Admins write directives"
  ON public.sector_directives FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir'));

CREATE POLICY "Staff view sector reports"
  ON public.sector_reports FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir') OR public.has_role(auth.uid(), 'committee'));

CREATE POLICY "Amirs submit reports and General Amir or Committee reviews"
  ON public.sector_reports FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir') OR public.has_role(auth.uid(), 'committee'));

CREATE POLICY "Academic programs readable by authenticated university community"
  ON public.academic_programs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Academic managers publish academic programs"
  ON public.academic_programs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir'));

CREATE POLICY "Islamic resource items readable by authenticated community"
  ON public.islamic_resources_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "Qiraat managers publish islamic resources"
  ON public.islamic_resources_items FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir'));

CREATE POLICY "Financial campaigns readable by authenticated community"
  ON public.financial_campaigns FOR SELECT TO authenticated USING (true);
CREATE POLICY "Financial managers manage campaigns"
  ON public.financial_campaigns FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir'));

CREATE POLICY "Financial ledger readable for transparency"
  ON public.financial_ledger_entries FOR SELECT TO authenticated USING (true);
CREATE POLICY "Financial managers record ledger entries"
  ON public.financial_ledger_entries FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir'));

CREATE POLICY "Welfare items readable by community"
  ON public.welfare_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "Social sector and Committee manage welfare items"
  ON public.welfare_items FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'amir') OR public.has_role(auth.uid(), 'committee'));

CREATE POLICY "Committee decisions readable by staff"
  ON public.committee_decisions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'committee') OR public.has_role(auth.uid(), 'amir'));
CREATE POLICY "Committee records decisions"
  ON public.committee_decisions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'committee'));

CREATE POLICY "Candidates readable by authenticated voters"
  ON public.election_candidates FOR SELECT TO authenticated USING (true);
CREATE POLICY "Committee manages election candidates"
  ON public.election_candidates FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'committee'));

CREATE POLICY "Voters view only their own ballot lock"
  ON public.election_votes FOR SELECT TO authenticated USING (voter_id = auth.uid());
