import type { UnitMembershipRecord } from "./portalRBAC";

export type StaffPortal = "admin" | "amir" | "committee";

// Use assigned database roles and hierarchical unit memberships, never editable metadata.
export function portalHome(
  roles: readonly string[],
  memberships: readonly UnitMembershipRecord[] = []
): string {
  if (roles.includes("super_admin") || roles.includes("admin")) return "/admin";
  if (roles.includes("committee")) {
    const activeCommitteeUnits = memberships.filter(
      (m) => m.portalKind === "committee" && m.isActive
    );
    const distinctSlugs = Array.from(new Set(activeCommitteeUnits.map((m) => m.unitSlug)));
    if (distinctSlugs.length === 1) {
      return `/portal/committee?unit=${distinctSlugs[0]}`;
    }
    return "/portal/committee";
  }
  if (roles.includes("amir")) {
    const activeAmirUnits = memberships.filter(
      (m) => m.portalKind === "amir_sector" && m.isActive
    );
    const hasGeneralAmir = activeAmirUnits.some((m) => m.positionRole === "general_amir");
    if (!hasGeneralAmir && activeAmirUnits.length === 1) {
      const only = activeAmirUnits[0];
      const suffix = only.division === "sisters" ? "-s" : "";
      return `/portal/amirs/${only.unitSlug}${suffix}`;
    }
    return "/portal/amirs";
  }
  if (roles.includes("student")) return "/dashboard";
  if (roles.includes("guest")) return "/portal/guest";
  return "/dashboard";
}

export function canSignInToPortal(
  roles: readonly string[],
  portal: StaffPortal,
  options?: { isActiveAccount?: boolean }
): boolean {
  if (options?.isActiveAccount === false) return false;
  if (roles.includes("super_admin") || roles.includes("admin")) return true;
  return roles.includes(portal);
}

export const studentPortalRoles = ["student", "super_admin", "admin", "amir", "committee"];