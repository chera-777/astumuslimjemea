import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({
  isSupabaseConfigured: false,
  supabase: { from: vi.fn(), rpc: vi.fn() },
}));
import {
  bootstrapPreviewSuperAdmin,
  hasPreviewSuperAdmin,
  signInPreviewStaff,
  updatePreviewPassword,
  upsertPreviewStaffCredential,
} from "@/lib/previewAuthStore";
import {
  fetchPortalInitializationStatus,
  fetchPortalUnits,
} from "@/lib/portalDataStore";
import {
  ADMIN_PORTAL_COUNTS,
  buildPortalDirectoryCatalog,
} from "@/lib/portalDirectory";
import { portalHome } from "@/lib/portalAccess";
import { buildSidebarConfig } from "@/components/layout/sidebarNavigation";

describe("21-portal first-admin initialization, handoff & strict routing flow", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("bootstraps Master Super Admin once, provisions Amir & Committee first admins, tracks all lifecycle transitions, and resets passwords", async () => {
    expect(hasPreviewSuperAdmin()).toBe(false);

    // 1. Claim Master Super Admin
    const saSession = await bootstrapPreviewSuperAdmin({
      fullName: "Master Admin Ibrahim",
      email: "superadmin@astu.edu.et",
      username: "superadmin",
      password: "SuperAdmin#2026",
    });
    expect(hasPreviewSuperAdmin()).toBe(true);
    expect(portalHome(saSession.roles, saSession.memberships)).toBe("/admin");

    // Duplicate bootstrap must fail closed
    await expect(
      bootstrapPreviewSuperAdmin({
        fullName: "Attacker",
        email: "attacker@astu.edu.et",
        username: "attacker",
        password: "Password#2026",
      })
    ).rejects.toThrow(/already initialized/i);

    const units = await fetchPortalUnits("astu");
    let init = await fetchPortalInitializationStatus();
    let catalog = buildPortalDirectoryCatalog({
      roster: [],
      isSuperAdmin: true,
      isAdmin: true,
      hasSuperAdminAccount: true,
      initStatusRows: init.rows,
      units,
    });

    expect(catalog.filter((e) => e.isAdministrativePortal).length).toBe(
      ADMIN_PORTAL_COUNTS.totalAdministrative
    );
    expect(catalog.find((e) => e.id === "master-super-admin")?.status).toBe(
      "Successfully initialized"
    );
    expect(catalog.find((e) => e.id === "amir-dawah-brothers")?.status).toBe(
      "Awaiting administrator registration"
    );
    expect(catalog.find((e) => e.id === "committee-audit")?.status).toBe(
      "Awaiting administrator registration"
    );

    // 2. Provision first admin for Da'wah & Outreach Sector (Brothers) & Audit Committee
    const dawahCreds = await upsertPreviewStaffCredential({
      userId: "u-dawah-1",
      fullName: "Amir Bilal Kedir",
      email: "dawah.brothers@astu.edu.et",
      username: "dawah_lead",
      gender: "male",
      department: "Software Engineering",
      batchYear: "4th year",
      roles: ["amir"],
      membership: {
        id: "loc-dawah-1",
        userId: "u-dawah-1",
        universityId: "astu",
        unitId: "unit-dawah",
        unitSlug: "dawah",
        unitName: "Da'wah & Outreach Sector",
        portalKind: "amir_sector",
        division: "brothers",
        positionRole: "general_leader",
        customTitle: null,
        permissions: { manage_programs: true, publish_content: true },
        isActive: true,
      },
    });
    expect(dawahCreds.temporaryPassword.length).toBeGreaterThanOrEqual(8);

    const auditCreds = await upsertPreviewStaffCredential({
      userId: "u-audit-1",
      fullName: "Auditor Hasan Taha",
      email: "audit.lead@astu.edu.et",
      username: "audit_lead",
      gender: "male",
      department: "Applied Physics",
      batchYear: "5th year",
      roles: ["committee"],
      membership: {
        id: "loc-audit-1",
        userId: "u-audit-1",
        universityId: "astu",
        unitId: "unit-audit",
        unitSlug: "audit",
        unitName: "Shura Audit & Compliance Committee",
        portalKind: "committee",
        division: "both",
        positionRole: "general_leader",
        customTitle: null,
        permissions: { review_reports: true },
        isActive: true,
      },
    });

    const dawahRosterItem = {
      membership_id: "loc-dawah-1",
      user_id: "u-dawah-1",
      full_name: "Amir Bilal Kedir",
      username: "dawah_lead",
      department: "Software Engineering",
      gender: "male",
      is_verified: true,
      is_active: true,
      unit_id: "unit-dawah",
      unit_slug: "dawah",
      unit_name: "Da'wah & Outreach Sector",
      portal_kind: "amir_sector" as const,
      division: "brothers" as const,
      position_role: "general_leader" as const,
      custom_title: null,
      permissions: {},
      assigned_at: new Date().toISOString(),
    };
    const auditRosterItem = {
      ...dawahRosterItem,
      membership_id: "loc-audit-1",
      user_id: "u-audit-1",
      full_name: "Auditor Hasan Taha",
      username: "audit_lead",
      unit_id: "unit-audit",
      unit_slug: "audit",
      unit_name: "Shura Audit & Compliance Committee",
      portal_kind: "committee" as const,
      division: "both" as const,
    };

    init = await fetchPortalInitializationStatus();
    catalog = buildPortalDirectoryCatalog({
      roster: [dawahRosterItem, auditRosterItem],
      isSuperAdmin: true,
      isAdmin: true,
      hasSuperAdminAccount: true,
      initStatusRows: init.rows,
      units,
    });

    // Before first sign-in, both must reflect "Administrator account created"
    expect(catalog.find((e) => e.id === "amir-dawah-brothers")?.status).toBe(
      "Administrator account created"
    );
    expect(catalog.find((e) => e.id === "committee-audit")?.status).toBe(
      "Administrator account created"
    );

    // 3. Sign in with @username + temp password and verify strict isolated routing
    const dawahSession = await signInPreviewStaff("@dawah_lead", dawahCreds.temporaryPassword);
    expect(portalHome(dawahSession.roles, dawahSession.memberships)).toBe("/portal/amirs/dawah");

    const auditSession = await signInPreviewStaff("@audit_lead", auditCreds.temporaryPassword);
    expect(portalHome(auditSession.roles, auditSession.memberships)).toBe("/portal/committee?unit=audit");
    const sidebarCfg = buildSidebarConfig(auditSession.roles, auditSession.memberships);
    expect(sidebarCfg.sections[0]?.items[0]?.url).toBe("/portal/committee?unit=audit");

    // 4. After sign-in, lifecycle status flips to "Successfully initialized"
    init = await fetchPortalInitializationStatus();
    catalog = buildPortalDirectoryCatalog({
      roster: [dawahRosterItem, auditRosterItem],
      isSuperAdmin: true,
      isAdmin: true,
      hasSuperAdminAccount: true,
      initStatusRows: init.rows,
      units,
    });
    expect(catalog.find((e) => e.id === "amir-dawah-brothers")?.status).toBe(
      "Successfully initialized"
    );
    expect(catalog.find((e) => e.id === "committee-audit")?.status).toBe(
      "Successfully initialized"
    );

    // 5. Password reset replaces temporary password cleanly
    const updated = await updatePreviewPassword("u-audit-1", "NewSecurePass#2026");
    expect(updated).toBe(true);
    await expect(signInPreviewStaff("@audit_lead", auditCreds.temporaryPassword)).rejects.toThrow(
      /invalid/i
    );
    const afterReset = await signInPreviewStaff("@audit_lead", "NewSecurePass#2026");
    expect(afterReset.user.id).toBe("u-audit-1");
  });
});
