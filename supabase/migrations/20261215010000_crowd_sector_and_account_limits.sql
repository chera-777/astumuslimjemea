-- ============================================================================
-- Crowd Sector Support, Amir Leadership Cap (10 primary, max 15),
-- and Strict Amir <-> Committee Role Separation
-- ============================================================================

-- 1. Seed Crowd Sector alongside the primary 5 sectors (preserving Qira'at)
INSERT INTO public.portal_units (university_id, portal_kind, slug, name, description, sort_order)
VALUES (
  'astu',
  'amir_sector',
  'crowd',
  'Crowd Sector',
  'Campus mobilization, Masjid & Iftar crowd flow, Jumu''ah hall stewardship, and event capacity coordination.',
  3
)
ON CONFLICT (university_id, portal_kind, slug) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    is_active = true;

UPDATE public.portal_units SET sort_order = 2 WHERE university_id = 'astu' AND portal_kind = 'amir_sector' AND slug = 'academic';
UPDATE public.portal_units SET sort_order = 3 WHERE university_id = 'astu' AND portal_kind = 'amir_sector' AND slug = 'crowd';
UPDATE public.portal_units SET sort_order = 4 WHERE university_id = 'astu' AND portal_kind = 'amir_sector' AND slug = 'financial';
UPDATE public.portal_units SET sort_order = 5 WHERE university_id = 'astu' AND portal_kind = 'amir_sector' AND slug = 'social';
UPDATE public.portal_units SET sort_order = 6 WHERE university_id = 'astu' AND portal_kind = 'amir_sector' AND slug = 'qiraat';

-- 2. Database-level guard enforcing Amir <-> Committee separation & max 15 Amir leadership accounts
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

  -- Prevent mixing Amir sector and Committee portal memberships on the same account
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

  -- Enforce 15-account maximum cap across active Amir leadership slots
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
