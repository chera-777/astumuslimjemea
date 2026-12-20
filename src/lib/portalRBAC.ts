import type { GenderDivision } from "./portalWorkflows";

export type PortalKind = "amir_sector" | "committee";

export type PositionRole =
  | "general_amir"
  | "general_leader"
  | "deputy_leader"
  | "secretary"
  | "writer"
  | "moderator"
  | "content_manager"
  | "coordinator"
  | "member";

export type PermissionKey =
  | "manage_team"
  | "publish_content"
  | "manage_programs"
  | "manage_finance"
  | "manage_elections"
  | "manage_khadims"
  | "manage_grievances"
  | "submit_reports"
  | "review_reports";

export type PermissionMap = Partial<Record<PermissionKey, boolean>>;

export interface UnitMembershipRecord {
  id: string;
  userId: string;
  universityId: string;
  unitId: string;
  unitSlug: string;
  unitName: string;
  portalKind: PortalKind;
  division: GenderDivision | "both";
  positionRole: PositionRole;
  customTitle: string | null;
  permissions: PermissionMap;
  isActive: boolean;
}

export interface RBACContext {
  userId: string | null;
  roles: string[];
  memberships: UnitMembershipRecord[];
  isActiveAccount: boolean;
}

export const POSITION_ROLE_LABELS: Record<PositionRole, string> = {
  general_amir: "General Amir",
  general_leader: "General Sector / Committee Leader",
  deputy_leader: "Deputy Leader",
  secretary: "Secretary",
  writer: "Writer / Author",
  moderator: "Moderator",
  content_manager: "Content Manager",
  coordinator: "Coordinator",
  member: "Team Member",
};

export const PERMISSION_LABELS: Record<PermissionKey, { label: string; hint: string }> = {
  manage_team: {
    label: "Manage Team & Roles",
    hint: "Assign/revoke writers, secretaries, and moderators within this unit",
  },
  publish_content: {
    label: "Publish News & Resources",
    hint: "Post Islamic kits, study guides, announcements, and news updates",
  },
  manage_programs: {
    label: "Manage Sector Programs",
    hint: "Create and edit tutoring clinics, events, challenges, and schedules",
  },
  manage_finance: {
    label: "Manage Campaigns & Ledger",
    hint: "Create sadaqah campaigns and record financial transparency entries",
  },
  manage_elections: {
    label: "Run Elections & Ballots",
    hint: "Create elections, manage candidates, and publish official tallies",
  },
  manage_khadims: {
    label: "Schedule Khadims",
    hint: "Approve volunteers and run fair Ramadan/service shift rosters",
  },
  manage_grievances: {
    label: "Handle Grievances",
    hint: "Review and resolve confidential student welfare/grievance tickets",
  },
  submit_reports: {
    label: "Submit Reports",
    hint: "Submit official sector reports to General Amir & Committee Oversight",
  },
  review_reports: {
    label: "Review & Sign Off Reports",
    hint: "Audit and approve sector reports across divisions",
  },
};

export const DEFAULT_ROLE_PERMISSIONS: Record<PositionRole, PermissionMap> = {
  general_amir: {
    manage_team: true,
    publish_content: true,
    manage_programs: true,
    manage_finance: true,
    manage_elections: false,
    manage_khadims: false,
    manage_grievances: false,
    submit_reports: true,
    review_reports: true,
  },
  general_leader: {
    manage_team: true,
    publish_content: true,
    manage_programs: true,
    manage_finance: true,
    manage_elections: true,
    manage_khadims: true,
    manage_grievances: true,
    submit_reports: true,
    review_reports: true,
  },
  deputy_leader: {
    manage_team: false,
    publish_content: true,
    manage_programs: true,
    manage_finance: true,
    manage_elections: true,
    manage_khadims: true,
    manage_grievances: true,
    submit_reports: true,
    review_reports: true,
  },
  secretary: {
    publish_content: true,
    submit_reports: true,
    manage_grievances: true,
  },
  writer: {
    publish_content: true,
  },
  moderator: {
    manage_grievances: true,
    review_reports: false,
    publish_content: true,
  },
  content_manager: {
    publish_content: true,
    manage_programs: true,
  },
  coordinator: {
    manage_programs: true,
    manage_khadims: true,
    submit_reports: true,
  },
  member: {
    publish_content: false,
    submit_reports: false,
  },
};

export function normalizeUnitSlug(slug?: string): string {
  return (slug || "main").toLowerCase().trim().replace(/-s$/, "");
}

export function buildRBACContext(params: {
  userId?: string | null;
  roles: readonly string[];
  memberships?: readonly UnitMembershipRecord[];
  isActiveAccount?: boolean;
}): RBACContext {
  return {
    userId: params.userId ?? null,
    roles: [...params.roles],
    memberships: (params.memberships ?? []).filter((m) => m.isActive),
    isActiveAccount: params.isActiveAccount ?? true,
  };
}

export function isMasterSuperAdmin(ctx: RBACContext): boolean {
  return ctx.isActiveAccount && ctx.roles.includes("super_admin");
}

export function isGeneralAmirUser(ctx: RBACContext): boolean {
  if (!ctx.isActiveAccount) return false;
  if (ctx.roles.includes("super_admin") || ctx.roles.includes("admin")) return true;
  const amirMemberships = ctx.memberships.filter((m) => m.portalKind === "amir_sector" && m.isActive);
  if (amirMemberships.some((m) => m.positionRole === "general_amir")) {
    return true;
  }
  // Backwards compatibility for legacy 'amir' users before granular unit assignments exist
  return ctx.roles.includes("amir") && amirMemberships.length === 0;
}

export function hasUnitAccess(
  ctx: RBACContext,
  portalKind: PortalKind,
  unitSlug: string,
  division?: GenderDivision
): boolean {
  if (!ctx.isActiveAccount) return false;
  if (ctx.roles.includes("super_admin") || ctx.roles.includes("admin")) return true;
  if (portalKind === "amir_sector" && isGeneralAmirUser(ctx)) return true;

  const targetSlug = normalizeUnitSlug(unitSlug);
  const portalRoleRequired = portalKind === "committee" ? "committee" : "amir";
  if (!ctx.roles.includes(portalRoleRequired)) return false;

  const relevant = ctx.memberships.filter((m) => m.portalKind === portalKind && m.isActive);
  // Legacy support when a committee user has role='committee' but no rows in unit_memberships yet
  if (relevant.length === 0) return true;

  return relevant.some((m) => {
    const slugMatches = normalizeUnitSlug(m.unitSlug) === targetSlug;
    const divisionMatches = !division || m.division === "both" || m.division === division;
    return slugMatches && divisionMatches;
  });
}

export function hasUnitPermission(
  ctx: RBACContext,
  portalKind: PortalKind,
  unitSlug: string,
  permission: PermissionKey,
  division?: GenderDivision
): boolean {
  if (!hasUnitAccess(ctx, portalKind, unitSlug, division)) return false;
  if (ctx.roles.includes("super_admin") || ctx.roles.includes("admin")) return true;
  if (portalKind === "amir_sector" && isGeneralAmirUser(ctx)) return true;

  const targetSlug = normalizeUnitSlug(unitSlug);
  const relevant = ctx.memberships.filter((m) => m.portalKind === portalKind && m.isActive);
  if (relevant.length === 0) return true;

  return relevant.some((m) => {
    if (normalizeUnitSlug(m.unitSlug) !== targetSlug) return false;
    if (division && m.division !== "both" && m.division !== division) return false;
    if (typeof m.permissions?.[permission] === "boolean") {
      return Boolean(m.permissions[permission]);
    }
    return Boolean(DEFAULT_ROLE_PERMISSIONS[m.positionRole]?.[permission]);
  });
}

export function canManageUnitTeam(
  ctx: RBACContext,
  portalKind: PortalKind,
  unitSlug: string,
  division?: GenderDivision
): boolean {
  if (!ctx.isActiveAccount) return false;
  if (ctx.roles.includes("super_admin") || ctx.roles.includes("admin")) return true;
  if (portalKind === "amir_sector" && isGeneralAmirUser(ctx)) return true;
  return hasUnitPermission(ctx, portalKind, unitSlug, "manage_team", division);
}

export function canAppointLeadershipTier(
  ctx: RBACContext,
  portalKind: PortalKind,
  targetRole: PositionRole
): boolean {
  if (!ctx.isActiveAccount) return false;
  if (ctx.roles.includes("super_admin") || ctx.roles.includes("admin")) return true;
  if (portalKind === "amir_sector" && isGeneralAmirUser(ctx)) {
    return targetRole !== "general_amir";
  }
  return !["general_amir", "general_leader"].includes(targetRole);
}

export function getAccessibleUnitSlugs(ctx: RBACContext, portalKind: PortalKind): string[] | "all" {
  if (!ctx.isActiveAccount) return [];
  if (ctx.roles.includes("super_admin") || ctx.roles.includes("admin")) return "all";
  if (portalKind === "amir_sector" && isGeneralAmirUser(ctx)) return "all";

  const relevant = ctx.memberships.filter((m) => m.portalKind === portalKind && m.isActive);
  if (relevant.length === 0) {
    const neededRole = portalKind === "committee" ? "committee" : "amir";
    return ctx.roles.includes(neededRole) ? "all" : [];
  }
  return Array.from(new Set(relevant.map((m) => normalizeUnitSlug(m.unitSlug))));
}

export const PRIMARY_AMIR_SECTORS = [
  "main",
  "qiraat",
  "academic",
  "financial",
  "social",
] as const;

export const ALL_AMIR_SECTORS = [
  "main",
  "qiraat",
  "academic",
  "financial",
  "social",
  "dawah",
  "tarbiyah",
] as const;

export const PRIMARY_AMIR_LEADERSHIP_ACCOUNTS = 10; // 5 sectors x (General Amir + Deputy Amir)
export const MAX_AMIR_LEADERSHIP_ACCOUNTS = 15; // Expandable up to 15 leadership accounts
export const PRIMARY_COMMITTEE_ACCOUNTS = 5; // Cleanly separated Committee accounts

export function isLeadershipSlot(role: PositionRole): boolean {
  return role === "general_amir" || role === "general_leader" || role === "deputy_leader";
}

export function validatePortalRoleSeparation(
  existingMemberships: readonly UnitMembershipRecord[],
  targetUserId: string,
  targetPortalKind: PortalKind
): { ok: true } | { ok: false; reason: string } {
  const conflict = existingMemberships.find(
    (m) =>
      m.isActive &&
      m.userId === targetUserId &&
      m.portalKind !== targetPortalKind
  );
  if (conflict) {
    return {
      ok: false,
      reason: `Account already holds an active ${conflict.portalKind === "committee" ? "Committee" : "Amir Sector"} role. Keep Amir and Committee accounts separated.`,
    };
  }
  return { ok: true };
}

export function countActiveAmirLeadershipAccounts(
  existingMemberships: readonly UnitMembershipRecord[]
): number {
  const uniqueLeaders = new Set(
    existingMemberships
      .filter(
        (m) =>
          m.isActive &&
          m.portalKind === "amir_sector" &&
          isLeadershipSlot(m.positionRole)
      )
      .map((m) => `${m.userId}|${m.unitId}|${m.division}|${m.positionRole}`)
  );
  return uniqueLeaders.size;
}

export function validateAmirLeadershipQuota(
  existingMemberships: readonly UnitMembershipRecord[],
  candidate: {
    userId: string;
    unitId: string;
    division: GenderDivision | "both";
    positionRole: PositionRole;
  },
  maxCap: number = MAX_AMIR_LEADERSHIP_ACCOUNTS
): { ok: true; activeCount: number } | { ok: false; activeCount: number; reason: string } {
  const activeCount = countActiveAmirLeadershipAccounts(existingMemberships);
  if (!isLeadershipSlot(candidate.positionRole)) {
    return { ok: true, activeCount };
  }

  // Replacing an existing active General/Deputy slot holder does not increase the leadership headcount
  const replacesExistingSlot =
    (candidate.positionRole === "general_leader" || candidate.positionRole === "deputy_leader") &&
    existingMemberships.some(
      (m) =>
        m.isActive &&
        m.portalKind === "amir_sector" &&
        m.unitId === candidate.unitId &&
        m.division === candidate.division &&
        m.positionRole === candidate.positionRole
    );

  const alreadyCountedSameSlot = existingMemberships.some(
    (m) =>
      m.isActive &&
      m.portalKind === "amir_sector" &&
      m.userId === candidate.userId &&
      m.unitId === candidate.unitId &&
      m.division === candidate.division &&
      m.positionRole === candidate.positionRole
  );

  if (!replacesExistingSlot && !alreadyCountedSameSlot && activeCount >= maxCap) {
    return {
      ok: false,
      activeCount,
      reason: `Amir leadership capacity reached (${activeCount}/${maxCap} active leadership accounts). Deactivate or revoke a leadership slot first.`,
    };
  }

  return { ok: true, activeCount };
}

export function validateCommitteeAccountQuota(
  existingMemberships: readonly UnitMembershipRecord[],
  candidateUserId: string,
  options: { maxCap?: number; allowExpanded?: boolean } = {}
): { ok: true; activeCount: number } | { ok: false; activeCount: number; reason: string } {
  const activeUsers = new Set(
    existingMemberships
      .filter((m) => m.isActive && m.portalKind === "committee")
      .map((m) => m.userId)
  );
  const activeCount = activeUsers.size;
  const cap = options.maxCap ?? PRIMARY_COMMITTEE_ACCOUNTS;

  if (!options.allowExpanded && !activeUsers.has(candidateUserId) && activeCount >= cap) {
    return {
      ok: false,
      activeCount,
      reason: `Primary Committee allocation (${cap} accounts) is full. Enable expansion override if adding additional committee seats.`,
    };
  }
  return { ok: true, activeCount };
}

export function validateLeaderUniqueness(
  existingMemberships: readonly UnitMembershipRecord[],
  candidate: {
    userId: string;
    unitId: string;
    division: GenderDivision | "both";
    positionRole: PositionRole;
  }
): { ok: true } | { ok: false; reason: string } {
  if (candidate.positionRole !== "general_leader" && candidate.positionRole !== "deputy_leader") {
    return { ok: true };
  }

  const conflict = existingMemberships.find(
    (m) =>
      m.isActive &&
      m.unitId === candidate.unitId &&
      m.division === candidate.division &&
      m.positionRole === candidate.positionRole &&
      m.userId !== candidate.userId
  );

  if (conflict) {
    const label = candidate.positionRole === "general_leader" ? "General Leader" : "Deputy Leader";
    return {
      ok: false,
      reason: `This unit & division already has an active ${label}. Revoke or reassign them first.`,
    };
  }
  return { ok: true };
}

export function formatPositionBadge(role: PositionRole, customTitle?: string | null): string {
  if (customTitle && customTitle.trim()) return customTitle.trim();
  return POSITION_ROLE_LABELS[role] ?? "Team Member";
}
