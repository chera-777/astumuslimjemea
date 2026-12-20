import { describe, expect, it } from "vitest";
import {
  ALL_AMIR_SECTORS,
  MAX_AMIR_LEADERSHIP_ACCOUNTS,
  PRIMARY_AMIR_LEADERSHIP_ACCOUNTS,
  PRIMARY_AMIR_SECTORS,
  PRIMARY_COMMITTEE_ACCOUNTS,
  buildRBACContext,
  canAppointLeadershipTier,
  canManageUnitTeam,
  formatPositionBadge,
  getAccessibleUnitSlugs,
  hasUnitAccess,
  hasUnitPermission,
  isGeneralAmirUser,
  validateAmirLeadershipQuota,
  validateCommitteeAccountQuota,
  validateLeaderUniqueness,
  validatePortalRoleSeparation,
  type UnitMembershipRecord,
} from "./portalRBAC";
import { canSignInToPortal, portalHome } from "./portalAccess";

const makeMembership = (
  overrides: Partial<UnitMembershipRecord>
): UnitMembershipRecord => ({
  id: "mem-1",
  userId: "user-1",
  universityId: "astu",
  unitId: "unit-qiraat",
  unitSlug: "qiraat",
  unitName: "Qira'at Sector",
  portalKind: "amir_sector",
  division: "brothers",
  positionRole: "general_leader",
  customTitle: null,
  permissions: {},
  isActive: true,
  ...overrides,
});

describe("Hierarchical Amir & Committee RBAC engine", () => {
  it("grants General Amir full cross-sector access while respecting inactive account block", () => {
    const genAmir = buildRBACContext({
      userId: "u-ga",
      roles: ["student", "amir"],
      memberships: [
        makeMembership({
          userId: "u-ga",
          unitId: "unit-main",
          unitSlug: "main",
          positionRole: "general_amir",
        }),
      ],
      isActiveAccount: true,
    });

    expect(isGeneralAmirUser(genAmir)).toBe(true);
    expect(getAccessibleUnitSlugs(genAmir, "amir_sector")).toBe("all");
    expect(hasUnitAccess(genAmir, "amir_sector", "financial", "sisters")).toBe(true);
    expect(hasUnitPermission(genAmir, "amir_sector", "academic", "manage_programs")).toBe(true);
    expect(hasUnitAccess(genAmir, "committee", "election")).toBe(false);

    const deactivated = { ...genAmir, isActiveAccount: false };
    expect(isGeneralAmirUser(deactivated)).toBe(false);
    expect(hasUnitAccess(deactivated, "amir_sector", "main")).toBe(false);
    expect(canSignInToPortal(["amir"], "amir", { isActiveAccount: false })).toBe(false);
  });

  it("isolates Sector Leaders, Deputies, and specialized team roles to their assigned sector and division", () => {
    const qiraatWriter = buildRBACContext({
      userId: "u-qw",
      roles: ["student", "amir"],
      memberships: [
        makeMembership({
          userId: "u-qw",
          unitId: "unit-qiraat",
          unitSlug: "qiraat",
          division: "sisters",
          positionRole: "writer",
          permissions: { publish_content: true, manage_team: false },
        }),
      ],
    });

    expect(hasUnitAccess(qiraatWriter, "amir_sector", "qiraat-s", "sisters")).toBe(true);
    expect(hasUnitAccess(qiraatWriter, "amir_sector", "qiraat", "brothers")).toBe(false);
    expect(hasUnitAccess(qiraatWriter, "amir_sector", "financial", "sisters")).toBe(false);
    expect(hasUnitPermission(qiraatWriter, "amir_sector", "qiraat-s", "publish_content", "sisters")).toBe(true);
    expect(hasUnitPermission(qiraatWriter, "amir_sector", "qiraat-s", "manage_team", "sisters")).toBe(false);
    expect(canManageUnitTeam(qiraatWriter, "amir_sector", "qiraat-s", "sisters")).toBe(false);
  });

  it("allows Deputy Sector Leader operational work without elevating to General Amir", () => {
    const finDeputy = buildRBACContext({
      userId: "u-fd",
      roles: ["amir"],
      memberships: [
        makeMembership({
          userId: "u-fd",
          unitId: "unit-financial",
          unitSlug: "financial",
          division: "brothers",
          positionRole: "deputy_leader",
        }),
      ],
    });

    expect(hasUnitPermission(finDeputy, "amir_sector", "financial", "manage_finance", "brothers")).toBe(true);
    expect(canManageUnitTeam(finDeputy, "amir_sector", "financial", "brothers")).toBe(false);
    expect(canAppointLeadershipTier(finDeputy, "amir_sector", "general_leader")).toBe(false);
    expect(portalHome(["amir"], finDeputy.memberships)).toBe("/portal/amirs/financial");
  });

  it("enforces at most one General Leader and one Deputy Leader per unit & division while allowing unlimited team members", () => {
    const existing = [
      makeMembership({ id: "m1", userId: "u1", unitId: "unit-acad", division: "brothers", positionRole: "general_leader" }),
      makeMembership({ id: "m2", userId: "u2", unitId: "unit-acad", division: "brothers", positionRole: "deputy_leader" }),
      makeMembership({ id: "m3", userId: "u3", unitId: "unit-acad", division: "brothers", positionRole: "secretary" }),
    ];

    expect(
      validateLeaderUniqueness(existing, {
        userId: "u4",
        unitId: "unit-acad",
        division: "brothers",
        positionRole: "general_leader",
      }).ok
    ).toBe(false);

    expect(
      validateLeaderUniqueness(existing, {
        userId: "u4",
        unitId: "unit-acad",
        division: "brothers",
        positionRole: "deputy_leader",
      }).ok
    ).toBe(false);

    expect(
      validateLeaderUniqueness(existing, {
        userId: "u1",
        unitId: "unit-acad",
        division: "brothers",
        positionRole: "general_leader",
      }).ok
    ).toBe(true);

    expect(
      validateLeaderUniqueness(existing, {
        userId: "u5",
        unitId: "unit-acad",
        division: "sisters",
        positionRole: "general_leader",
      }).ok
    ).toBe(true);

    expect(
      validateLeaderUniqueness(existing, {
        userId: "u6",
        unitId: "unit-acad",
        division: "brothers",
        positionRole: "writer",
      }).ok
    ).toBe(true);

    expect(formatPositionBadge("content_manager")).toBe("Content Manager");
    expect(formatPositionBadge("writer", "Tajweed Lead Writer")).toBe("Tajweed Lead Writer");
  });

  it("keeps Committee and Amir portals separated cleanly and enforces 10->15 Amir & 5 Committee quotas", () => {
    expect([...PRIMARY_AMIR_SECTORS]).toEqual(["main", "qiraat", "academic", "financial", "social"]);
    expect([...ALL_AMIR_SECTORS]).toEqual([
      "main",
      "qiraat",
      "academic",
      "financial",
      "social",
      "dawah",
      "tarbiyah",
    ]);
    expect(PRIMARY_AMIR_LEADERSHIP_ACCOUNTS).toBe(10);
    expect(MAX_AMIR_LEADERSHIP_ACCOUNTS).toBe(15);
    expect(PRIMARY_COMMITTEE_ACCOUNTS).toBe(5);

    const committeeLead = buildRBACContext({
      userId: "u-cl",
      roles: ["committee"],
      memberships: [
        makeMembership({
          userId: "u-cl",
          unitId: "unit-election",
          unitSlug: "election",
          portalKind: "committee",
          division: "sisters",
          positionRole: "general_leader",
        }),
      ],
    });

    expect(hasUnitAccess(committeeLead, "committee", "election", "sisters")).toBe(true);
    expect(hasUnitAccess(committeeLead, "amir_sector", "main", "sisters")).toBe(false);
    expect(canSignInToPortal(["committee"], "amir")).toBe(false);
    expect(canSignInToPortal(["amir"], "amir")).toBe(true);

    expect(validatePortalRoleSeparation(committeeLead.memberships, "u-cl", "amir_sector").ok).toBe(false);
    expect(validatePortalRoleSeparation(committeeLead.memberships, "u-cl", "committee").ok).toBe(true);

    // 15 active Amir leadership accounts cap enforcement
    const fifteenLeaders: UnitMembershipRecord[] = Array.from({ length: 15 }, (_, idx) =>
      makeMembership({
        id: `l-${idx}`,
        userId: `u-l-${idx}`,
        unitId: `unit-${idx}`,
        unitSlug: "qiraat",
        division: idx % 2 === 0 ? "brothers" : "sisters",
        positionRole: idx % 2 === 0 ? "general_leader" : "deputy_leader",
      })
    );

    expect(
      validateAmirLeadershipQuota(fifteenLeaders, {
        userId: "u-new",
        unitId: "unit-extra",
        division: "brothers",
        positionRole: "general_leader",
      }).ok
    ).toBe(false);

    // Replacing existing slot holder stays allowed
    expect(
      validateAmirLeadershipQuota(fifteenLeaders, {
        userId: "u-replacement",
        unitId: "unit-0",
        division: "brothers",
        positionRole: "general_leader",
      }).ok
    ).toBe(true);

    // 5 primary Committee accounts cap with optional expansion override
    const fiveCommittee: UnitMembershipRecord[] = Array.from({ length: 5 }, (_, idx) =>
      makeMembership({
        id: `c-${idx}`,
        userId: `u-c-${idx}`,
        unitId: "unit-election",
        unitSlug: "election",
        portalKind: "committee",
        positionRole: "coordinator",
      })
    );
    expect(validateCommitteeAccountQuota(fiveCommittee, "u-c-new").ok).toBe(false);
    expect(validateCommitteeAccountQuota(fiveCommittee, "u-c-new", { allowExpanded: true }).ok).toBe(true);
  });

  it("grants Master Super Admin full oversight across all Amir sectors and Committee portals", () => {
    const superAdminCtx = buildRBACContext({
      userId: "u-sa",
      roles: ["super_admin", "admin", "student"],
      memberships: [],
      isActiveAccount: true,
    });

    expect(getAccessibleUnitSlugs(superAdminCtx, "amir_sector")).toBe("all");
    expect(getAccessibleUnitSlugs(superAdminCtx, "committee")).toBe("all");
    expect(hasUnitAccess(superAdminCtx, "amir_sector", "qiraat", "sisters")).toBe(true);
    expect(hasUnitAccess(superAdminCtx, "committee", "khadim")).toBe(true);
    expect(hasUnitPermission(superAdminCtx, "committee", "election", "manage_elections")).toBe(true);
    expect(canManageUnitTeam(superAdminCtx, "amir_sector", "financial", "brothers")).toBe(true);
    expect(canSignInToPortal(["super_admin"], "admin", { isActiveAccount: true })).toBe(true);
    expect(canSignInToPortal(["super_admin"], "amir", { isActiveAccount: true })).toBe(true);
    expect(canSignInToPortal(["super_admin"], "committee", { isActiveAccount: true })).toBe(true);
    expect(portalHome(["super_admin", "admin"])).toBe("/admin");
    expect(
      portalHome(
        ["committee"],
        [
          makeMembership({
            unitId: "unit-audit",
            unitSlug: "audit",
            portalKind: "committee",
            division: "both",
          }),
        ]
      )
    ).toBe("/portal/committee?unit=audit");
  });
});
