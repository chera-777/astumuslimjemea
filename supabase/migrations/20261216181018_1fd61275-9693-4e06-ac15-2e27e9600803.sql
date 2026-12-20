DO $$
BEGIN
  IF to_regprocedure('private.get_community_directory()') IS NULL AND to_regprocedure('public.get_community_directory()') IS NOT NULL THEN
    ALTER FUNCTION public.get_community_directory() SET SCHEMA private;
  END IF;
  IF to_regprocedure('private.get_or_create_direct_conversation(uuid)') IS NULL AND to_regprocedure('public.get_or_create_direct_conversation(uuid)') IS NOT NULL THEN
    ALTER FUNCTION public.get_or_create_direct_conversation(uuid) SET SCHEMA private;
  END IF;
  IF to_regprocedure('private.boost_community_channel(uuid)') IS NULL AND to_regprocedure('public.boost_community_channel(uuid)') IS NOT NULL THEN
    ALTER FUNCTION public.boost_community_channel(uuid) SET SCHEMA private;
  END IF;
  IF to_regprocedure('private.create_community_call(uuid,text,text,uuid[])') IS NULL AND to_regprocedure('public.create_community_call(uuid,text,text,uuid[])') IS NOT NULL THEN
    ALTER FUNCTION public.create_community_call(uuid,text,text,uuid[]) SET SCHEMA private;
  END IF;
  IF to_regprocedure('private.update_community_call_status(uuid,text,integer)') IS NULL AND to_regprocedure('public.update_community_call_status(uuid,text,integer)') IS NOT NULL THEN
    ALTER FUNCTION public.update_community_call_status(uuid,text,integer) SET SCHEMA private;
  END IF;
  IF to_regprocedure('private.invite_call_participants(uuid,uuid[])') IS NULL AND to_regprocedure('public.invite_call_participants(uuid,uuid[])') IS NOT NULL THEN
    ALTER FUNCTION public.invite_call_participants(uuid,uuid[]) SET SCHEMA private;
  END IF;
  IF to_regprocedure('private.cast_election_vote(uuid,uuid)') IS NULL AND to_regprocedure('public.cast_election_vote(uuid,uuid)') IS NOT NULL THEN
    ALTER FUNCTION public.cast_election_vote(uuid,uuid) SET SCHEMA private;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.get_community_directory() RETURNS TABLE(id uuid,full_name text,username text,bio text,department text,batch_year text,avatar_url text,online_status text,last_seen_at timestamptz,portal_roles text[],is_verified boolean) LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT * FROM private.get_community_directory() $$;
CREATE OR REPLACE FUNCTION public.get_or_create_direct_conversation(_target_user_id uuid) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT private.get_or_create_direct_conversation(_target_user_id) $$;
CREATE OR REPLACE FUNCTION public.boost_community_channel(_conversation_id uuid) RETURNS integer LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT private.boost_community_channel(_conversation_id) $$;
CREATE OR REPLACE FUNCTION public.create_community_call(_conversation_id uuid,_media_kind text,_call_scope text,_callee_ids uuid[] DEFAULT NULL) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT private.create_community_call(_conversation_id,_media_kind,_call_scope,_callee_ids) $$;
CREATE OR REPLACE FUNCTION public.update_community_call_status(_call_id uuid,_status text,_duration_sec integer DEFAULT NULL) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT private.update_community_call_status(_call_id,_status,_duration_sec) $$;
CREATE OR REPLACE FUNCTION public.invite_call_participants(_call_id uuid,_user_ids uuid[]) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT private.invite_call_participants(_call_id,_user_ids) $$;
CREATE OR REPLACE FUNCTION public.cast_election_vote(_election_id uuid,_candidate_id uuid) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT private.cast_election_vote(_election_id,_candidate_id) $$;
REVOKE ALL ON FUNCTION public.get_community_directory(),public.get_or_create_direct_conversation(uuid),public.boost_community_channel(uuid),public.create_community_call(uuid,text,text,uuid[]),public.update_community_call_status(uuid,text,integer),public.invite_call_participants(uuid,uuid[]),public.cast_election_vote(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_community_directory(),public.get_or_create_direct_conversation(uuid),public.boost_community_channel(uuid),public.create_community_call(uuid,text,text,uuid[]),public.update_community_call_status(uuid,text,integer),public.invite_call_participants(uuid,uuid[]),public.cast_election_vote(uuid,uuid) TO authenticated;