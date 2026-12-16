import { untypedSupabase } from "@/integrations/supabase/untyped";
import { createContext, useContext, useEffect, useState, useCallback, useRef, useMemo, ReactNode } from "react";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";
import {
  buildRBACContext,
  type PermissionMap,
  type PortalKind,
  type PositionRole,
  type RBACContext,
  type UnitMembershipRecord,
} from "@/lib/portalRBAC";
import type { GenderDivision } from "@/lib/portalWorkflows";
import {
  PREVIEW_AUTH_CHANGE_EVENT,
  getPreviewSession,
  signOutPreview,
} from "@/lib/previewAuthStore";

export interface Profile {
  id: string;
  full_name: string;
  username?: string | null;
  bio?: string | null;
  phone: string | null;
  gender: string;
  university_id: string;
  department: string | null;
  batch_year: string | null;
  semester?: string | null;
  academic_school?: string | null;
  student_id: string | null;
  is_cafe_student: boolean;
  profile_photo_url: string | null;
  id_card_url: string | null;
  is_verified: boolean;
  is_active?: boolean;
  is_super_admin?: boolean;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: string[];
  memberships: UnitMembershipRecord[];
  isActiveAccount: boolean;
  isSuperAdmin: boolean;
  rbac: RBACContext;
  loading: boolean;
  authError: string | null;
  oauthError: string | null;
  clearOAuthError: () => void;
  retryAuth: () => Promise<void>;
  signOut: () => Promise<void>;
  signOutOtherDevices: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const DEFAULT_RBAC = buildRBACContext({ roles: [], memberships: [], isActiveAccount: true });

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  roles: [],
  memberships: [],
  isActiveAccount: true,
  isSuperAdmin: false,
  rbac: DEFAULT_RBAC,
  loading: true,
  authError: null,
  oauthError: null,
  clearOAuthError: () => {},
  retryAuth: async () => {},
  signOut: async () => {},
  signOutOtherDevices: async () => {},
  refreshProfile: async () => {},
});

function extractOAuthErrorFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const errCode = searchParams.get("error") ?? hashParams.get("error");
  const errDesc = searchParams.get("error_description") ?? hashParams.get("error_description");
  if (!errCode && !errDesc) return null;

  const cleanUrl = window.location.pathname;
  window.history.replaceState({}, document.title, cleanUrl);

  if (errCode === "access_denied") {
    return "Google sign-in was cancelled. You can try again anytime.";
  }
  return (errDesc ?? errCode ?? "Google sign-in failed.").replace(/\+/g, " ");
}

interface RawMembershipRow {
  id: string;
  user_id: string;
  university_id: string;
  unit_id: string;
  portal_kind: string;
  division: string;
  position_role: string;
  custom_title: string | null;
  permissions: Record<string, boolean> | null;
  is_active: boolean;
  portal_units?: { slug?: string; name?: string } | { slug?: string; name?: string }[] | null;
}

function mapMembershipRow(row: RawMembershipRow): UnitMembershipRecord {
  const unitInfo = Array.isArray(row.portal_units) ? row.portal_units[0] : row.portal_units;
  return {
    id: row.id,
    userId: row.user_id,
    universityId: row.university_id,
    unitId: row.unit_id,
    unitSlug: unitInfo?.slug ?? "main",
    unitName: unitInfo?.name ?? "Sector",
    portalKind: (row.portal_kind === "committee" ? "committee" : "amir_sector") as PortalKind,
    division: (row.division === "sisters" || row.division === "both" ? row.division : "brothers") as GenderDivision | "both",
    positionRole: row.position_role as PositionRole,
    customTitle: row.custom_title,
    permissions: (row.permissions ?? {}) as PermissionMap,
    isActive: row.is_active,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [memberships, setMemberships] = useState<UnitMembershipRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(() => extractOAuthErrorFromUrl());

  const clearOAuthError = useCallback(() => setOAuthError(null), []);

  const currentUserId = useRef<string | null>(null);
  const inFlightLoadRef = useRef<{ userId: string; promise: Promise<boolean | undefined> } | null>(null);

  const loadUserRecords = useCallback(async (userId: string) => {
    if (!isSupabaseConfigured) {
      const preview = getPreviewSession();
      if (preview) {
        currentUserId.current = preview.user.id;
        setUser(preview.user);
        setSession(preview.session);
        setProfile(preview.profile);
        setRoles(preview.roles);
        setMemberships(preview.memberships);
      }
      setAuthError(null);
      setLoading(false);
      return true;
    }

    if (inFlightLoadRef.current?.userId === userId) {
      return inFlightLoadRef.current.promise;
    }
    const promise = (async () => {
      try {
        const [profileResult, roleResult, membershipResult] = await Promise.all([
          untypedSupabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
          untypedSupabase.from("user_roles").select("role").eq("user_id", userId),
          untypedSupabase
            .from("unit_memberships")
            .select("id, user_id, university_id, unit_id, portal_kind, division, position_role, custom_title, permissions, is_active, portal_units(slug, name)")
            .eq("user_id", userId)
            .eq("is_active", true),
        ]);

        if (currentUserId.current !== userId) return;
        if (profileResult.error || roleResult.error) {
          throw new Error("Could not load your profile and portal access. Please try again.");
        }

        const loadedProfile = profileResult.data as Profile | null;
        if (loadedProfile && loadedProfile.is_active === false) {
          await supabase.auth.signOut();
          currentUserId.current = null;
          setUser(null);
          setSession(null);
          setProfile(null);
          setRoles([]);
          setMemberships([]);
          setAuthError("This portal account has been deactivated by an administrator.");
          return false;
        }

        const baseRoles = roleResult.data?.map((r) => r.role as string) ?? [];
        const resolvedRoles = loadedProfile?.is_super_admin
          ? Array.from(new Set(["super_admin", ...baseRoles]))
          : baseRoles;

        setProfile(loadedProfile);
        setRoles(resolvedRoles);
        if (!membershipResult.error && Array.isArray(membershipResult.data)) {
          setMemberships(
            (membershipResult.data as unknown as RawMembershipRow[]).map(mapMembershipRow)
          );
        } else {
          setMemberships([]);
        }
        setAuthError(null);
        return true;
      } catch {
        if (currentUserId.current === userId) {
          setAuthError("Could not load your profile and portal access. Please try again.");
        }
        return false;
      } finally {
        if (inFlightLoadRef.current?.userId === userId) {
          inFlightLoadRef.current = null;
        }
        if (currentUserId.current === userId) setLoading(false);
      }
    })();
    inFlightLoadRef.current = { userId, promise };
    return promise;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!isSupabaseConfigured) {
      await loadUserRecords(user?.id ?? "preview");
      return;
    }
    if (user && !(await loadUserRecords(user.id))) {
      throw new Error("Your changes were saved, but your profile could not be refreshed. Please try again.");
    }
  }, [user, loadUserRecords]);

  const retryAuth = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    await loadUserRecords(user.id);
  }, [user, loadUserRecords]);

  useEffect(() => {
    let active = true;
    let sessionRevision = 0;

    const applySession = (nextSession: Session | null) => {
      if (!active) return;
      const nextId = nextSession?.user.id ?? null;
      if (nextId !== currentUserId.current) {
        setProfile(null);
        setRoles([]);
        setMemberships([]);
      }
      currentUserId.current = nextId;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextId) {
        setOauthError(null);
        setLoading(true);
        setTimeout(() => {
          if (active) void loadUserRecords(nextId);
        }, 0);
      } else {
        setAuthError(null);
        setLoading(false);
      }
    };

    if (!isSupabaseConfigured) {
      const syncPreview = () => {
        if (!active) return;
        const preview = getPreviewSession();
        if (preview) {
          currentUserId.current = preview.user.id;
          setUser(preview.user);
          setSession(preview.session);
          setProfile(preview.profile);
          setRoles(preview.roles);
          setMemberships(preview.memberships);
        } else {
          currentUserId.current = null;
          setUser(null);
          setSession(null);
          setProfile(null);
          setRoles([]);
          setMemberships([]);
        }
        setAuthError(null);
        setLoading(false);
      };

      syncPreview();
      if (typeof window !== "undefined") {
        window.addEventListener(PREVIEW_AUTH_CHANGE_EVENT, syncPreview);
      }
      return () => {
        active = false;
        currentUserId.current = null;
        if (typeof window !== "undefined") {
          window.removeEventListener(PREVIEW_AUTH_CHANGE_EVENT, syncPreview);
        }
      };
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      sessionRevision += 1;
      applySession(nextSession);
    });

    const initialRevision = sessionRevision;
    supabase.auth
      .getSession()
      .then(async ({ data: { session: stored } }) => {
        if (!active || sessionRevision !== initialRevision) return;
        if (!stored) {
          applySession(null);
          return;
        }
        const { data: { user: validUser }, error } = await supabase.auth.getUser();
        if (!active || sessionRevision !== initialRevision) return;
        if (error || !validUser) {
          applySession(null);
          return;
        }
        applySession(stored);
      })
      .catch(() => {
        if (active && sessionRevision === initialRevision) applySession(null);
      });

    return () => {
      active = false;
      currentUserId.current = null;
      subscription.unsubscribe();
    };
  }, [loadUserRecords]);

  const signOut = async () => {
    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } else {
      signOutPreview();
    }
    currentUserId.current = null;
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
    setMemberships([]);
    setAuthError(null);
    setLoading(false);
  };

  const signOutOtherDevices = async () => {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.auth.signOut({ scope: "others" });
    if (error) throw error;
  };

  const isActiveAccount = profile ? profile.is_active !== false : true;
  const isSuperAdmin = Boolean(profile?.is_super_admin) || roles.includes("super_admin");
  const rbac = useMemo(
    () =>
      buildRBACContext({
        userId: user?.id ?? null,
        roles: !isSupabaseConfigured && !user && roles.length === 0 ? ["student"] : roles,
        memberships,
        isActiveAccount,
      }),
    [user, roles, memberships, isActiveAccount]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        roles,
        memberships,
        isActiveAccount,
        isSuperAdmin,
        rbac,
        loading,
        authError,
        oauthError,
        clearOAuthError,
        retryAuth,
        signOut,
        signOutOtherDevices,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
