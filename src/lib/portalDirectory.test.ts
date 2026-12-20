import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_PORTAL_COUNTS,
  PORTAL_DIRECTORY_DEFINITIONS,
  buildPortalDirectoryCatalog,
  filterPortalDirectory,
} from "./portalDirectory.ts";
import type { PortalInitStatusRow, PortalUnitRecord, StaffDirectoryMember } from "./portalDataStore.ts";

const makeStaff = (overrides: Partial<StaffDirectoryMember>): StaffDirectoryMember => ({
  membership_id: "mem-staff",
  user_id: "u-staff",
  full_name: "Ustaz Yusuf",
  username: "yusuf",
  department: "Software Engineering",
  gender: "male",
  is_verified: true,
  is_active: true,
  unit_id: "unit-qiraat",
  unit_slug: "qiraat",
  unit_name: "Qira'at Sector",
  portal_kind: "amir_sector",
  division: "brothers",
  position_role: "general_leader",
  custom_title: null,
  permissions: {},
  assigned_at: "2026-12-17T00:00:00Z",
  ...overrides,
});

const makeInitRow = (overrides: Partial<PortalInitStatusRow>): PortalInitStatusRow => ({
  portal_kind: "amir_sector",
  unit_slug: "qiraat",
  division: "brothers",
  position_role: "general_leader",
  active_count: 1,
  inactive_count: 0,
  signed_in_count: 1,
  ...overrides,
});

describe("portalDirectory catalog & 21-portal lifecycle computation", () => {
  it("lists all 24 portals including 21 administrative portals (1 Super Admin + 15 Amir Sectors + 5 Committees), General Admin, Student, and Guest", () => {
    assert.equal(PORTAL_DIRECTORY_DEFINITIONS.length, 24);
    const adminPortals = PORTAL_DIRECTORY_DEFINITIONS.filter((p) => p.isAdministrativePortal);
    assert.equal(adminPortals.length, ADMIN_PORTAL_COUNTS.totalAdministrative);
    assert.equal(adminPortals.filter((p) => p.category === "admin").length, 1);
    assert.equal(adminPortals.filter((p) => p.category === "amir").length, 15);
    assert.equal(adminPortals.filter((p) => p.category === "committee").length, 5);

    assert.ok(PORTAL_DIRECTORY_DEFINITIONS.some((p) => p.id === "general-amir"));
    assert.ok(PORTAL_DIRECTORY_DEFINITIONS.some((p) => p.id === "amir-dawah-brothers"));
    assert.ok(PORTAL_DIRECTORY_DEFINITIONS.some((p) => p.id === "amir-tarbiyah-sisters"));
    assert.ok(PORTAL_DIRECTORY_DEFINITIONS.some((p) => p.id === "committee-audit"));
    assert.ok(PORTAL_DIRECTORY_DEFINITIONS.some((p) => p.id === "committee-ethics"));
  });

  it("computes all 5 lifecycle statuses accurately", () => {
    const units: PortalUnitRecord[] = [
      {
        id: "unit-qiraat",
        university_id: "astu",
        portal_kind: "amir_sector",
        slug: "qiraat",
        name: "Qira'at Sector",
        description: "",
        division_scope: "parallel",
        is_active: true,
        sort_order: 2,
      },
      {
        id: "unit-financial",
        university_id: "astu",
        portal_kind: "amir_sector",
        slug: "financial",
        name: "Financial Sector",
        description: "",
        division_scope: "parallel",
        is_active: true,
        sort_order: 4,
      },
      {
        id: "unit-dawah",
        university_id: "astu",
        portal_kind: "amir_sector",
        slug: "dawah",
        name: "Da'wah & Outreach Sector",
        description: "",
        division_scope: "parallel",
        is_active: true,
        sort_order: 6,
      },
      {
        id: "unit-academic",
        university_id: "astu",
        portal_kind: "amir_sector",
        slug: "academic",
        name: "Academic Sector",
        description: "",
        division_scope: "parallel",
        is_active: true,
        sort_order: 3,
      },
    ];

    const entries = buildPortalDirectoryCatalog({
      roster: [
        makeStaff({ unit_slug: "qiraat", division: "brothers", is_active: true }),
        makeStaff({
          user_id: "u-dawah",
          unit_id: "unit-dawah",
          unit_slug: "dawah",
          division: "brothers",
          is_active: true,
        }),
        makeStaff({
          user_id: "u-inactive",
          unit_id: "unit-academic",
          unit_slug: "academic",
          division: "sisters",
          is_active: false,
        }),
      ],
      initStatusRows: [
        makeInitRow({ portal_kind: "super_admin", unit_slug: "master-super-admin", division: "both", position_role: "super_admin", active_count: 1, signed_in_count: 1 }),
        makeInitRow({ unit_slug: "qiraat", division: "brothers", active_count: 1, signed_in_count: 1 }),
        makeInitRow({ unit_slug: "dawah", division: "brothers", active_count: 1, signed_in_count: 0 }),
      ],
      units,
      isSuperAdmin: true,
      isAdmin: true,
      hasSuperAdminAccount: true,
    });

    assert.equal(entries.find((e) => e.id === "master-super-admin")?.status, "Successfully initialized");
    assert.equal(entries.find((e) => e.id === "amir-qiraat-brothers")?.status, "Successfully initialized");
    assert.equal(entries.find((e) => e.id === "amir-dawah-brothers")?.status, "Administrator account created");
    assert.equal(entries.find((e) => e.id === "amir-financial-brothers")?.status, "Awaiting administrator registration");
    assert.equal(entries.find((e) => e.id === "amir-academic-sisters")?.status, "Configuration or deployment required");
    // Missing from seeded units list => Not initialized
    assert.equal(entries.find((e) => e.id === "committee-ethics")?.status, "Not initialized");

    const degraded = buildPortalDirectoryCatalog({
      roster: [],
      isSuperAdmin: true,
      isAdmin: false,
      hasSuperAdminAccount: false,
      serviceAvailable: false,
    });
    assert.equal(
      degraded.find((e) => e.id === "committee-election")?.status,
      "Configuration or deployment required"
    );
    assert.equal(degraded.find((e) => e.id === "student-portal")?.status, "Successfully initialized");
  });

  it("filters entries by category and keyword search", () => {
    const entries = buildPortalDirectoryCatalog({
      roster: [],
      isSuperAdmin: true,
      isAdmin: true,
      hasSuperAdminAccount: false,
    });

    const committees = filterPortalDirectory(entries, { filter: "committee", query: "" });
    assert.equal(committees.length, 5);

    const brothersAmirs = filterPortalDirectory(entries, { filter: "amir-brothers", query: "" });
    assert.equal(brothersAmirs.length, 8); // General Amir Hub + 7 Brothers sectors

    const sistersAmirs = filterPortalDirectory(entries, { filter: "amir-sisters", query: "" });
    assert.equal(sistersAmirs.length, 8); // General Amir Hub + 7 Sisters sectors

    const qiraatOnly = filterPortalDirectory(entries, { filter: "all", query: "Qira'at" });
    assert.equal(qiraatOnly.length, 2);
  });
});
