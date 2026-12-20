import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type PortalKind = "amir_sector" | "committee";
type PositionRole =
  | "general_amir"
  | "general_leader"
  | "deputy_leader"
  | "secretary"
  | "writer"
  | "moderator"
  | "content_manager"
  | "coordinator"
  | "member";

const MAX_AMIR_LEADERSHIP_ACCOUNTS = 15;
const PRIMARY_COMMITTEE_ACCOUNTS = 5;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const DEFAULT_PORTAL_UNITS: Array<{
  portal_kind: PortalKind;
  slug: string;
  name: string;
  description: string;
  sort_order: number;
}> = [
  { portal_kind: "amir_sector", slug: "main", name: "Main Sector", description: "Overall leadership, cross-sector coordination, university liaison, and community vision.", sort_order: 1 },
  { portal_kind: "amir_sector", slug: "qiraat", name: "Qira'at Sector", description: "Qur'an recitation circles, tajweed coaching, hifz competitions, and Zikr challenges.", sort_order: 2 },
  { portal_kind: "amir_sector", slug: "academic", name: "Academic Sector", description: "Senior-freshman tutoring schedules, study materials, exam calendars, and mentoring.", sort_order: 3 },
  { portal_kind: "amir_sector", slug: "financial", name: "Financial Sector", description: "Sadaqah & Zakat campaigns, meal card subsidies, scholarships, and open financial ledger.", sort_order: 4 },
  { portal_kind: "amir_sector", slug: "social", name: "Social Sector", description: "Halal social events, lost-and-found recovery, dorm welfare, and peer well-being.", sort_order: 5 },
  { portal_kind: "amir_sector", slug: "dawah", name: "Da'wah & Outreach Sector", description: "Campus da'wah campaigns, new-Muslim care, mosque halqas, and inter-campus outreach.", sort_order: 6 },
  { portal_kind: "amir_sector", slug: "tarbiyah", name: "Tarbiyah & Media Sector", description: "Character mentoring circles, campus media publishing, ethics workshops, and digital storytelling.", sort_order: 7 },
  { portal_kind: "committee", slug: "election", name: "Election & Shura Committee", description: "Annual sector nominations, verified anonymous balloting, vote tallying, and council resolutions.", sort_order: 1 },
  { portal_kind: "committee", slug: "khadim", name: "Khadim Service Committee", description: "Ramadan & regular volunteer approvals, fair randomized shift generation, and dining hall coordination.", sort_order: 2 },
  { portal_kind: "committee", slug: "welfare", name: "Grievance & Oversight Committee", description: "Confidential grievance intake, halal privacy audits, and sector report sign-offs.", sort_order: 3 },
  { portal_kind: "committee", slug: "audit", name: "Shura Audit & Compliance Committee", description: "Independent ledger inspection, subsidy auditing, and cross-sector policy compliance checks.", sort_order: 4 },
  { portal_kind: "committee", slug: "ethics", name: "Ethics & Arbitration Committee", description: "Conflict mediation, leadership code-of-conduct review, and campus harmony arbitration.", sort_order: 5 },
];

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function generateSecureTempPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$";
  const bytes = new Uint8Array(14);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

async function resolveUniversityUuid(
  adminClient: SupabaseClient,
  rawUniversityId: string
): Promise<string | null> {
  const trimmed = rawUniversityId.trim();
  if (UUID_REGEX.test(trimmed)) {
    const { data } = await adminClient
      .from("universities")
      .select("id")
      .eq("id", trimmed)
      .maybeSingle();
    if (data?.id) return data.id as string;
  }

  const lookupShort = (trimmed || "ASTU").toUpperCase();
  const { data: matched } = await adminClient
    .from("universities")
    .select("id")
    .ilike("short_name", lookupShort)
    .limit(1)
    .maybeSingle();
  if (matched?.id) return matched.id as string;

  const { data: fallback } = await adminClient
    .from("universities")
    .select("id")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  return (fallback?.id as string | undefined) ?? null;
}

async function ensurePortalUnit(
  adminClient: SupabaseClient,
  universityUuid: string,
  portalKind: PortalKind,
  slug: string
) {
  const { data: existing } = await adminClient
    .from("portal_units")
    .select("id")
    .eq("university_id", universityUuid)
    .eq("portal_kind", portalKind)
    .eq("slug", slug)
    .maybeSingle();
  if (existing) return existing;

  const def = DEFAULT_PORTAL_UNITS.find((u) => u.portal_kind === portalKind && u.slug === slug);
  if (!def) return null;

  const { data: created } = await adminClient
    .from("portal_units")
    .upsert(
      {
        university_id: universityUuid,
        portal_kind: def.portal_kind,
        slug: def.slug,
        name: def.name,
        description: def.description,
        sort_order: def.sort_order,
        is_active: true,
      },
      { onConflict: "university_id,portal_kind,slug" }
    )
    .select("id")
    .single();
  return created ?? null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !serviceKey) {
      return jsonResponse({ error: "Server auth configuration missing." }, 500);
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!jwt) {
      return jsonResponse({ error: "Missing authorization token." }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 1. Validate caller identity strictly server-side
    const { data: callerAuth, error: callerError } = await adminClient.auth.getUser(jwt);
    if (callerError || !callerAuth.user) {
      return jsonResponse({ error: "Invalid or expired session." }, 401);
    }
    const callerId = callerAuth.user.id;

    // 2. Load caller roles & unit memberships
    const [{ data: callerRoleRows }, { data: callerMemberships }, { data: callerProfile }] = await Promise.all([
      adminClient.from("user_roles").select("role").eq("user_id", callerId),
      adminClient.from("unit_memberships").select("*").eq("user_id", callerId).eq("is_active", true),
      adminClient.from("profiles").select("university_id, is_active, is_super_admin").eq("id", callerId).maybeSingle(),
    ]);

    if (callerProfile && callerProfile.is_active === false) {
      return jsonResponse({ error: "Deactivated accounts cannot administer staff accounts." }, 403);
    }

    const callerRoles = (callerRoleRows ?? []).map((r) => r.role as string);
    const isSuperAdmin = Boolean(callerProfile?.is_super_admin);
    const isAdmin = isSuperAdmin || callerRoles.includes("admin");
    const isGeneralAmir = isSuperAdmin || (callerMemberships ?? []).some((m) => m.position_role === "general_amir");
    const body = await req.json();
    const action = String(body.action ?? "");
    const rawUniversityId = String(body.universityId ?? callerProfile?.university_id ?? "ASTU");
    const universityId = await resolveUniversityUuid(adminClient, rawUniversityId);
    if (!universityId) {
      return jsonResponse({ error: "Unable to resolve target university record." }, 400);
    }

    // Helper: enforce caller authority over a target unit & leadership tier
    const assertCanManageTarget = (
      unitId: string,
      portalKind: PortalKind,
      positionRole: PositionRole
    ): string | null => {
      if (isAdmin) return null;

      if (isGeneralAmir) {
        if (portalKind !== "amir_sector") {
          return "General Amir can manage Amir sector accounts only.";
        }
        if (positionRole === "general_amir") {
          return "Only system admins may transfer the General Amir appointment.";
        }
        return null;
      }

      const unitLead = (callerMemberships ?? []).find(
        (m) =>
          m.unit_id === unitId &&
          m.portal_kind === portalKind &&
          m.position_role === "general_leader"
      );
      if (!unitLead) {
        return "You do not have team management authority for this sector or committee.";
      }
      if (["general_amir", "general_leader"].includes(positionRole)) {
        return "Sector/Committee Leaders may appoint Deputies and team officers, not replace General Leaders.";
      }
      return null;
    };

    // ------------------------------------------------------------------------
    // ACTION 0: Ensure all default Amir & Committee units exist for university
    // ------------------------------------------------------------------------
    if (action === "ensure_default_units") {
      if (!isAdmin && !isGeneralAmir) {
        return jsonResponse({ error: "Only Admins or General Amir may initialize portal units." }, 403);
      }
      const rows = DEFAULT_PORTAL_UNITS.map((u) => ({
        university_id: universityId,
        portal_kind: u.portal_kind,
        slug: u.slug,
        name: u.name,
        description: u.description,
        sort_order: u.sort_order,
        is_active: true,
      }));
      const { error: seedErr } = await adminClient
        .from("portal_units")
        .upsert(rows, { onConflict: "university_id,portal_kind,slug" });
      if (seedErr) {
        return jsonResponse({ error: seedErr.message }, 500);
      }
      return jsonResponse({ ok: true, count: rows.length, universityId });
    }

    // ------------------------------------------------------------------------
    // ACTION A: Provision brand-new controlled Amir/Committee account
    // ------------------------------------------------------------------------
    if (action === "create_staff_account") {
      const email = String(body.email ?? "").trim().toLowerCase();
      const fullName = String(body.fullName ?? "").trim();
      const username = body.username
        ? String(body.username).trim().toLowerCase().replace(/^@/, "")
        : email.split("@")[0];
      const gender = body.gender === "female" ? "female" : "male";
      const department = String(body.department ?? "Engineering");
      const batchYear = String(body.batchYear ?? "4th Year");
      const portalKind = (body.portalKind === "committee" ? "committee" : "amir_sector") as PortalKind;
      const unitSlug = String(body.unitSlug ?? "main");
      const division = (body.division === "sisters" || body.division === "both" ? body.division : "brothers") as string;
      const positionRole = String(body.positionRole ?? "member") as PositionRole;
      const customTitle = body.customTitle ? String(body.customTitle).trim() : null;
      const permissions = (body.permissions && typeof body.permissions === "object") ? body.permissions : {};

      if (!email || !fullName) {
        return jsonResponse({ error: "Full name and assigned email are required." }, 400);
      }

      const unitRow = await ensurePortalUnit(adminClient, universityId, portalKind, unitSlug);
      if (!unitRow) {
        return jsonResponse({ error: `Target unit '${unitSlug}' was not found.` }, 404);
      }

      const permError = assertCanManageTarget(unitRow.id, portalKind, positionRole);
      if (permError) return jsonResponse({ error: permError }, 403);

      // Enforce 10->15 Amir leadership ceiling & 5-seat primary Committee allocation
      if (
        portalKind === "amir_sector" &&
        (positionRole === "general_amir" || positionRole === "general_leader" || positionRole === "deputy_leader")
      ) {
        const { data: activeLeaders } = await adminClient
          .from("unit_memberships")
          .select("id, unit_id, division, position_role")
          .eq("university_id", universityId)
          .eq("portal_kind", "amir_sector")
          .eq("is_active", true)
          .in("position_role", ["general_amir", "general_leader", "deputy_leader"]);

        const replacesSlot =
          (positionRole === "general_leader" || positionRole === "deputy_leader") &&
          (activeLeaders ?? []).some(
            (m) => m.unit_id === unitRow.id && m.division === division && m.position_role === positionRole
          );

        if (!replacesSlot && (activeLeaders?.length ?? 0) >= MAX_AMIR_LEADERSHIP_ACCOUNTS) {
          return jsonResponse(
            {
              error: `Amir leadership capacity (${MAX_AMIR_LEADERSHIP_ACCOUNTS}) reached. Revoke or deactivate an existing slot before adding another.`,
            },
            400
          );
        }
      } else if (portalKind === "committee" && !(isAdmin && Boolean(body.allowExpandedCommittee))) {
        const { data: activeCommittee } = await adminClient
          .from("unit_memberships")
          .select("user_id")
          .eq("university_id", universityId)
          .eq("portal_kind", "committee")
          .eq("is_active", true);

        const uniqueCommitteeUsers = new Set((activeCommittee ?? []).map((r) => r.user_id));
        if (uniqueCommitteeUsers.size >= PRIMARY_COMMITTEE_ACCOUNTS) {
          return jsonResponse(
            {
              error: `Primary Committee limit (${PRIMARY_COMMITTEE_ACCOUNTS} accounts) reached. Enable admin expansion override if scaling beyond ${PRIMARY_COMMITTEE_ACCOUNTS}.`,
            },
            400
          );
        }
      }

      // Generate server-side temporary password; Supabase hashes it securely (never stored plaintext)
      const initialPassword =
        typeof body.initialPassword === "string" && body.initialPassword.length >= 8
          ? body.initialPassword
          : generateSecureTempPassword();

      const { data: createdAuth, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password: initialPassword,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

      if (createErr || !createdAuth.user) {
        return jsonResponse({ error: createErr?.message ?? "Failed to provision user." }, 400);
      }

      const newUserId = createdAuth.user.id;

      // Ensure profile record exists & is active + verified
      const { error: profileErr } = await adminClient.from("profiles").upsert({
        id: newUserId,
        full_name: fullName,
        username,
        gender,
        university_id: universityId,
        department,
        batch_year: batchYear,
        is_verified: true,
        is_active: true,
      });

      if (profileErr) {
        await adminClient.auth.admin.deleteUser(newUserId);
        return jsonResponse({ error: profileErr.message }, 400);
      }

      // Grant portal app_role ('amir' or 'committee') + 'student'
      const appRole = portalKind === "committee" ? "committee" : "amir";
      const { error: roleErr } = await adminClient.from("user_roles").upsert(
        [
          { user_id: newUserId, role: "student" },
          { user_id: newUserId, role: appRole },
        ],
        { onConflict: "user_id,role" }
      );

      if (roleErr) {
        await adminClient.auth.admin.deleteUser(newUserId);
        return jsonResponse({ error: roleErr.message }, 400);
      }

      // Replace single-slot leader if appointing general_leader or deputy_leader
      if (positionRole === "general_leader" || positionRole === "deputy_leader") {
        await adminClient
          .from("unit_memberships")
          .update({ is_active: false })
          .eq("unit_id", unitRow.id)
          .eq("division", division)
          .eq("position_role", positionRole)
          .eq("is_active", true);
      }

      const { data: membership, error: memErr } = await adminClient
        .from("unit_memberships")
        .insert({
          university_id: universityId,
          user_id: newUserId,
          unit_id: unitRow.id,
          portal_kind: portalKind,
          division,
          position_role: positionRole,
          custom_title: customTitle,
          permissions,
          assigned_by: callerId,
          is_active: true,
        })
        .select("*")
        .single();

      if (memErr) {
        await adminClient.auth.admin.deleteUser(newUserId);
        return jsonResponse({ error: memErr.message }, 400);
      }

      // Generate a one-time password setup / recovery link so user can set their own password immediately
      const origin = req.headers.get("origin") ?? supabaseUrl;
      const { data: linkData } = await adminClient.auth.admin.generateLink({
        type: "recovery",
        email,
        options: { redirectTo: `${origin}/reset-password` },
      });

      await adminClient.from("audit_log").insert({
        actor_id: callerId,
        action: "provision_portal_account",
        target_type: portalKind,
        target_id: newUserId,
        meta: { unitSlug, division, positionRole, username },
      });

      return jsonResponse({
        ok: true,
        userId: newUserId,
        email,
        username,
        membership,
        recoveryLink: linkData?.properties?.action_link ?? null,
        temporaryPassword: typeof body.initialPassword === "string" && body.initialPassword.length >= 8 ? null : initialPassword,
      });
    }

    // ------------------------------------------------------------------------
    // ACTION B: Assign or update an existing user's unit role & permissions
    // ------------------------------------------------------------------------
    if (action === "assign_unit_membership") {
      const targetUserId = String(body.targetUserId ?? "");
      const portalKind = (body.portalKind === "committee" ? "committee" : "amir_sector") as PortalKind;
      const unitSlug = String(body.unitSlug ?? "main");
      const division = (body.division === "sisters" || body.division === "both" ? body.division : "brothers") as string;
      const positionRole = String(body.positionRole ?? "member") as PositionRole;
      const customTitle = body.customTitle ? String(body.customTitle).trim() : null;
      const permissions = (body.permissions && typeof body.permissions === "object") ? body.permissions : {};

      const unitRow = await ensurePortalUnit(adminClient, universityId, portalKind, unitSlug);
      if (!unitRow || !targetUserId) {
        return jsonResponse({ error: "Valid target user and portal unit are required." }, 400);
      }

      const permError = assertCanManageTarget(unitRow.id, portalKind, positionRole);
      if (permError) return jsonResponse({ error: permError }, 403);

      // Strictly separate Amir sector accounts from Committee accounts
      const { data: oppositeRoles } = await adminClient
        .from("unit_memberships")
        .select("id")
        .eq("user_id", targetUserId)
        .eq("is_active", true)
        .neq("portal_kind", portalKind)
        .limit(1);

      if ((oppositeRoles?.length ?? 0) > 0) {
        return jsonResponse(
          {
            error: "Cannot mix Amir sector roles and Committee roles on the same account. Revoke existing portal memberships first.",
          },
          400
        );
      }

      if (
        portalKind === "amir_sector" &&
        (positionRole === "general_amir" || positionRole === "general_leader" || positionRole === "deputy_leader")
      ) {
        const { data: activeLeaders } = await adminClient
          .from("unit_memberships")
          .select("user_id, unit_id, division, position_role")
          .eq("university_id", universityId)
          .eq("portal_kind", "amir_sector")
          .eq("is_active", true)
          .in("position_role", ["general_amir", "general_leader", "deputy_leader"]);

        const replacesSlot =
          (positionRole === "general_leader" || positionRole === "deputy_leader") &&
          (activeLeaders ?? []).some(
            (m) => m.unit_id === unitRow.id && m.division === division && m.position_role === positionRole
          );
        const alreadySame = (activeLeaders ?? []).some(
          (m) =>
            m.user_id === targetUserId &&
            m.unit_id === unitRow.id &&
            m.division === division &&
            m.position_role === positionRole
        );

        if (!replacesSlot && !alreadySame && (activeLeaders?.length ?? 0) >= MAX_AMIR_LEADERSHIP_ACCOUNTS) {
          return jsonResponse(
            { error: `Amir leadership capacity (${MAX_AMIR_LEADERSHIP_ACCOUNTS}) reached.` },
            400
          );
        }
      } else if (portalKind === "committee" && !(isAdmin && Boolean(body.allowExpandedCommittee))) {
        const { data: activeCommittee } = await adminClient
          .from("unit_memberships")
          .select("user_id")
          .eq("university_id", universityId)
          .eq("portal_kind", "committee")
          .eq("is_active", true);
        const uniqueCommitteeUsers = new Set((activeCommittee ?? []).map((r) => r.user_id));
        if (!uniqueCommitteeUsers.has(targetUserId) && uniqueCommitteeUsers.size >= PRIMARY_COMMITTEE_ACCOUNTS) {
          return jsonResponse(
            {
              error: `Primary Committee limit (${PRIMARY_COMMITTEE_ACCOUNTS} accounts) reached. Enable admin expansion override to exceed ${PRIMARY_COMMITTEE_ACCOUNTS}.`,
            },
            400
          );
        }
      }

      const appRole = portalKind === "committee" ? "committee" : "amir";
      await adminClient.from("user_roles").upsert(
        [{ user_id: targetUserId, role: appRole }],
        { onConflict: "user_id,role" }
      );

      if (positionRole === "general_leader" || positionRole === "deputy_leader") {
        await adminClient
          .from("unit_memberships")
          .update({ is_active: false })
          .eq("unit_id", unitRow.id)
          .eq("division", division)
          .eq("position_role", positionRole)
          .neq("user_id", targetUserId)
          .eq("is_active", true);
      }

      const { data: membership, error: upsertErr } = await adminClient
        .from("unit_memberships")
        .upsert(
          {
            university_id: universityId,
            user_id: targetUserId,
            unit_id: unitRow.id,
            portal_kind: portalKind,
            division,
            position_role: positionRole,
            custom_title: customTitle,
            permissions,
            is_active: true,
            assigned_by: callerId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,unit_id,division" }
        )
        .select("*")
        .single();

      if (upsertErr) return jsonResponse({ error: upsertErr.message }, 400);

      await adminClient.from("audit_log").insert({
        actor_id: callerId,
        action: "assign_unit_membership",
        target_type: portalKind,
        target_id: targetUserId,
        meta: { unitSlug, division, positionRole },
      });

      return jsonResponse({ ok: true, membership });
    }

    // ------------------------------------------------------------------------
    // ACTION C: Revoke membership, deactivate/reactivate account, or reset link
    // ------------------------------------------------------------------------
    if (action === "revoke_membership") {
      const membershipId = String(body.membershipId ?? "");
      const { data: targetMem } = await adminClient
        .from("unit_memberships")
        .select("*")
        .eq("id", membershipId)
        .maybeSingle();
      if (!targetMem) return jsonResponse({ error: "Membership record not found." }, 404);

      const permError = assertCanManageTarget(
        targetMem.unit_id,
        targetMem.portal_kind as PortalKind,
        targetMem.position_role as PositionRole
      );
      if (permError) return jsonResponse({ error: permError }, 403);

      await adminClient
        .from("unit_memberships")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("id", membershipId);

      await adminClient.from("audit_log").insert({
        actor_id: callerId,
        action: "revoke_unit_membership",
        target_type: targetMem.portal_kind,
        target_id: targetMem.user_id,
        meta: { membershipId, positionRole: targetMem.position_role },
      });

      return jsonResponse({ ok: true });
    }

    if (action === "toggle_account_status") {
      if (!isAdmin && !isGeneralAmir) {
        return jsonResponse({ error: "Only Admins or General Amir may deactivate/reactivate accounts." }, 403);
      }
      const targetUserId = String(body.targetUserId ?? "");
      const nextActive = Boolean(body.isActive);
      if (!targetUserId || targetUserId === callerId) {
        return jsonResponse({ error: "Cannot alter your own active status." }, 400);
      }

      const { data: targetProfile } = await adminClient
        .from("profiles")
        .select("is_super_admin")
        .eq("id", targetUserId)
        .maybeSingle();

      if (targetProfile?.is_super_admin && !isSuperAdmin) {
        return jsonResponse({ error: "Only a Master Super Admin may alter another Master Super Admin account." }, 403);
      }

      await adminClient.from("profiles").update({
        is_active: nextActive,
        deactivated_at: nextActive ? null : new Date().toISOString(),
        deactivated_by: nextActive ? null : callerId,
      }).eq("id", targetUserId);

      // Ban/unban in Supabase Auth so existing sessions cannot mint new tokens
      await adminClient.auth.admin.updateUserById(targetUserId, {
        ban_duration: nextActive ? "none" : "87600h",
      });

      await adminClient.from("audit_log").insert({
        actor_id: callerId,
        action: nextActive ? "reactivate_portal_account" : "deactivate_portal_account",
        target_type: "profile",
        target_id: targetUserId,
      });

      return jsonResponse({ ok: true, isActive: nextActive });
    }

    if (action === "issue_password_reset") {
      if (!isAdmin && !isGeneralAmir) {
        return jsonResponse({ error: "Only Admins or General Amir may issue recovery links." }, 403);
      }
      const targetUserId = String(body.targetUserId ?? "");
      const { data: targetAuth } = await adminClient.auth.admin.getUserById(targetUserId);
      const email = targetAuth?.user?.email;
      if (!email) return jsonResponse({ error: "Account email not found." }, 404);

      const origin = req.headers.get("origin") ?? supabaseUrl;
      const { data: linkData, error: linkErr } = await adminClient.auth.admin.generateLink({
        type: "recovery",
        email,
        options: { redirectTo: `${origin}/reset-password` },
      });
      if (linkErr) return jsonResponse({ error: linkErr.message }, 400);

      return jsonResponse({
        ok: true,
        email,
        recoveryLink: linkData?.properties?.action_link ?? null,
      });
    }

    return jsonResponse({ error: `Unsupported action '${action}'.` }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error";
    return jsonResponse({ error: message }, 500);
  }
});
