import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PORTAL_DIRECTORY_DEFINITIONS,
  buildPortalDirectoryCatalog,
  filterPortalDirectory,
} from "./portalDirectory.ts";
import type { StaffDirectoryMember } from "./portalDataStore.ts";

const makeStaff = (overrides: Partial<StaffDirectoryMember>): StaffDirectoryMember => ({
  user_id: "u-staff",
  full_name: "Ustaz Yusuf",
  membership_id: "membership-staff",
  username: "@yusuf",
  department: "Computer Science & Engineering",
  is_verified: true,
  unit_id: "unit-qiraat",
  permissions: {},
  assigned_at: "2026-12-16T00:00:00Z",
  gender: "male",
  portal_kind: "amir_sector",
  unit_slug: "qiraat",
  unit_name: "Qira'at Sector",
  division: "brothers",
  position_role: "general_leader",
  custom_title: null,
  is_active: true,
  ...overrides,
});

describe("portalDirectory catalog & status computation", () => {
  it("lists all 18 portals including General Admin, Master Super Admin, 10 division sectors, 3 committees, Student, and Guest", () => {
    assert.equal(PORTAL_DIRECTORY_DEFINITIONS.length, 18);
    assert.ok(PORTAL_DIRECTORY_DEFINITIONS.some((p) => p.id === "amir-qiraat-brothers"));
    assert.ok(PORTAL_DIRECTORY_DEFINITIONS.some((p) => p.id === "amir-qiraat-sisters"));
    assert.ok(PORTAL_DIRECTORY_DEFINITIONS.some((p) => p.id === "committee-khadim"));
    assert.ok(PORTAL_DIRECTORY_DEFINITIONS.some((p) => p.id === "committee-welfare"));
  });

  it("computes Active, Account not created, Access not configured, and Temporarily unavailable accurately", () => {
    const entries = buildPortalDirectoryCatalog({
      roster: [
        makeStaff({ unit_slug: "qiraat", division: "brothers", is_active: true }),
        makeStaff({
          user_id: "u-inactive",
          unit_slug: "academic",
          division: "sisters",
          is_active: false,
        }),
      ],
      isSuperAdmin: true,
      isAdmin: true,
      hasSuperAdminAccount: true,
    });

    const master = entries.find((e) => e.id === "master-super-admin");
    const qiraatBrothers = entries.find((e) => e.id === "amir-qiraat-brothers");
    const financialBrothers = entries.find((e) => e.id === "amir-financial-brothers");
    const academicSisters = entries.find((e) => e.id === "amir-academic-sisters");

    assert.equal(master?.status, "Active");
    assert.equal(qiraatBrothers?.status, "Active");
    assert.equal(qiraatBrothers?.inspectable, true);
    assert.equal(financialBrothers?.status, "Account not created");
    assert.equal(financialBrothers?.inspectable, true);
    assert.equal(financialBrothers?.canProvision, true);
    assert.equal(academicSisters?.status, "Access not configured");

    const degraded = buildPortalDirectoryCatalog({
      roster: [],
      isSuperAdmin: true,
      isAdmin: false,
      hasSuperAdminAccount: true,
      serviceAvailable: false,
    });
    assert.equal(degraded.find((e) => e.id === "committee-election")?.status, "Temporarily unavailable");
    assert.equal(degraded.find((e) => e.id === "student-portal")?.status, "Active");
  });

  it("filters entries by category and keyword search", () => {
    const entries = buildPortalDirectoryCatalog({
      roster: [],
      isSuperAdmin: true,
      isAdmin: true,
      hasSuperAdminAccount: false,
    });

    const committees = filterPortalDirectory(entries, { filter: "committee", query: "" });
    assert.equal(committees.length, 3);

    const qiraatOnly = filterPortalDirectory(entries, { filter: "all", query: "Qira'at" });
    assert.equal(qiraatOnly.length, 2);
  });
});
