import type { StaffDirectoryMember } from "./portalDataStore";
import { normalizeUnitSlug, type PortalKind } from "./portalRBAC";
import type { GenderDivision } from "./portalWorkflows";

export type PortalDirectoryStatus =
  | "Active"
  | "Account not created"
  | "Access not configured"
  | "Temporarily unavailable";

export type PortalDirectoryCategory =
  | "admin"
  | "amir"
  | "committee"
  | "student"
  | "guest";

export type PortalDirectoryFilter =
  | "all"
  | "admin"
  | "amir-brothers"
  | "amir-sisters"
  | "committee"
  | "community";

export interface PortalDirectoryDefinition {
  id: string;
  name: string;
  category: PortalDirectoryCategory;
  division: GenderDivision | "shared";
  roleLabel: string;
  responsibilities: string;
  features: string[];
  route: string;
  portalKind?: PortalKind;
  unitSlug?: string;
}

export interface PortalDirectoryEntry extends PortalDirectoryDefinition {
  status: PortalDirectoryStatus;
  activeAccountsCount: number;
  assignedLeads: string[];
  inspectable: boolean;
  canProvision: boolean;
}

export const PORTAL_DIRECTORY_DEFINITIONS: PortalDirectoryDefinition[] = [
  {
    id: "master-super-admin",
    name: "Master Super Admin Console",
    category: "admin",
    division: "shared",
    roleLabel: "Master Super Admin",
    responsibilities:
      "Top-level governance authority with full portal inspection, controlled leadership account provisioning, and system-wide oversight.",
    features: [
      "Portal Directory & live inspection",
      "Amir & Committee provisioning",
      "Role & audit log enforcement",
    ],
    route: "/admin?tab=directory",
  },
  {
    id: "general-admin",
    name: "General Admin Portal",
    category: "admin",
    division: "shared",
    roleLabel: "System Administrator",
    responsibilities:
      "Manages student ID verifications, 14-student groups, Khadim rosters, safety moderation, university campuses, and announcements.",
    features: [
      "Student ID verification queue",
      "14-student group balancing",
      "Safety & content moderation",
    ],
    route: "/admin?tab=community",
  },
  {
    id: "general-amir",
    name: "General Amir Hub",
    category: "amir",
    division: "shared",
    roleLabel: "General Amir",
    responsibilities:
      "Coordinates all Brothers and Sisters Amir sectors, assigns cross-sector directives, reviews sector reports, and broadcasts campus notices.",
    features: [
      "Cross-sector directives",
      "Sector report reviews",
      "Division-wide broadcasts",
    ],
    route: "/portal/amirs",
    portalKind: "amir_sector",
    unitSlug: "main",
  },
  {
    id: "amir-main-brothers",
    name: "Main Sector (Brothers)",
    category: "amir",
    division: "brothers",
    roleLabel: "Main Sector Amir & Team",
    responsibilities:
      "Oversees brothers' overall Jemea leadership, university administration liaison, strategic planning, and official campus news.",
    features: [
      "Campus news publishing",
      "Strategic tasks & council sync",
      "Sector activity reports",
    ],
    route: "/portal/amirs/main",
    portalKind: "amir_sector",
    unitSlug: "main",
  },
  {
    id: "amir-qiraat-brothers",
    name: "Qira'at Sector (Brothers)",
    category: "amir",
    division: "brothers",
    roleLabel: "Qira'at Sector Amir & Team",
    responsibilities:
      "Manages Qur'an recitation halaqas, Tajweed mastery classes, Hifz competitions, Kitab libraries, and Zikr challenges.",
    features: [
      "Tajweed & Hifz circles",
      "Kitab & lecture publishing",
      "Zikr & Tilawah challenges",
    ],
    route: "/portal/amirs/qiraat",
    portalKind: "amir_sector",
    unitSlug: "qiraat",
  },
  {
    id: "amir-academic-brothers",
    name: "Academic Sector (Brothers)",
    category: "amir",
    division: "brothers",
    roleLabel: "Academic Sector Amir & Team",
    responsibilities:
      "Coordinates senior-freshman tutoring clinics, study materials, exam countdown schedules, and peer academic mentoring.",
    features: [
      "Peer tutoring schedules",
      "Past exam & study notes",
      "Senior mentor matching",
    ],
    route: "/portal/amirs/academic",
    portalKind: "amir_sector",
    unitSlug: "academic",
  },
  {
    id: "amir-financial-brothers",
    name: "Financial Sector (Brothers)",
    category: "amir",
    division: "brothers",
    roleLabel: "Financial Sector Amir & Team",
    responsibilities:
      "Administers Sadaqah and Zakat campaigns, non-café meal card subsidies, scholarships, and the open transparency ledger.",
    features: [
      "Sadaqah & Zakat campaigns",
      "Meal card aid tracking",
      "Public transparency ledger",
    ],
    route: "/portal/amirs/financial",
    portalKind: "amir_sector",
    unitSlug: "financial",
  },
  {
    id: "amir-social-brothers",
    name: "Social Sector (Brothers)",
    category: "amir",
    division: "brothers",
    roleLabel: "Social Sector Amir & Team",
    responsibilities:
      "Organizes halal brotherhood events, freshman welfare check-ins, dorm coordination, and campus lost-and-found recovery.",
    features: [
      "Lost & found recovery board",
      "Student welfare outreach",
      "Halal campus gatherings",
    ],
    route: "/portal/amirs/social",
    portalKind: "amir_sector",
    unitSlug: "social",
  },
  {
    id: "amir-main-sisters",
    name: "Main Sector (Sisters)",
    category: "amir",
    division: "sisters",
    roleLabel: "Main Sector Amirah & Team",
    responsibilities:
      "Leads the Sisters Division, enforces halal privacy safeguards, coordinates with campus units, and publishes official notices.",
    features: [
      "Sisters' division coordination",
      "Halal privacy stewardship",
      "Official notices & reports",
    ],
    route: "/portal/amirs/main-s",
    portalKind: "amir_sector",
    unitSlug: "main",
  },
  {
    id: "amir-qiraat-sisters",
    name: "Qira'at Sector (Sisters)",
    category: "amir",
    division: "sisters",
    roleLabel: "Qira'at Sector Amirah & Team",
    responsibilities:
      "Runs Sisters' Tajweed correction halaqas, Juz Amma and Tabarak Hifz mentorship, Kitab sessions, and Zikr challenges.",
    features: [
      "Sisters' Hifz & Tajweed tracks",
      "Kitab & video lectures",
      "Zikr challenge milestones",
    ],
    route: "/portal/amirs/qiraat-s",
    portalKind: "amir_sector",
    unitSlug: "qiraat",
  },
  {
    id: "amir-academic-sisters",
    name: "Academic Sector (Sisters)",
    category: "amir",
    division: "sisters",
    roleLabel: "Academic Sector Amirah & Team",
    responsibilities:
      "Delivers freshman-to-senior sisters' tutoring clinics, study pack distributions, exam prep reminders, and academic mentoring.",
    features: [
      "Sisters' tutoring clinics",
      "Study pack library",
      "Exam readiness tracking",
    ],
    route: "/portal/amirs/academic-s",
    portalKind: "amir_sector",
    unitSlug: "academic",
  },
  {
    id: "amir-financial-sisters",
    name: "Financial Sector (Sisters)",
    category: "amir",
    division: "sisters",
    roleLabel: "Financial Sector Amirah & Team",
    responsibilities:
      "Coordinates sisters' sadaqah drives, private emergency meal/tuition stipends, and audited financial transparency entries.",
    features: [
      "Sisters' welfare stipends",
      "Campaign disbursements",
      "Transparency ledger logging",
    ],
    route: "/portal/amirs/financial-s",
    portalKind: "amir_sector",
    unitSlug: "financial",
  },
  {
    id: "amir-social-sisters",
    name: "Social Sector (Sisters)",
    category: "amir",
    division: "sisters",
    roleLabel: "Social Sector Amirah & Team",
    responsibilities:
      "Coordinates halal sisters' retreats, dormitory wellness support, peer listening circles, and lost-and-found recovery.",
    features: [
      "Dorm welfare check-ins",
      "Halal social workshops",
      "Lost & found desk",
    ],
    route: "/portal/amirs/social-s",
    portalKind: "amir_sector",
    unitSlug: "social",
  },
  {
    id: "committee-election",
    name: "Election & Shura Committee",
    category: "committee",
    division: "shared",
    roleLabel: "Election Committee Chair & Officers",
    responsibilities:
      "Prepares official sector ballots, vets verified nominees, oversees duplicate-free anonymous voting, and publishes results.",
    features: [
      "Gender-segregated ballots",
      "Verified candidate vetting",
      "Live vote tallying & phases",
    ],
    route: "/portal/committee?unit=election",
    portalKind: "committee",
    unitSlug: "election",
  },
  {
    id: "committee-khadim",
    name: "Khadim Service Committee",
    category: "committee",
    division: "shared",
    roleLabel: "Khadim Coordinator & Committee",
    responsibilities:
      "Approves Ramadan and regular Khadim volunteers and generates fair, capacity-balanced daily iftar and suhoor shift rosters.",
    features: [
      "Volunteer pool approvals",
      "Fair randomized shift engine",
      "Daily meal station quotas",
    ],
    route: "/portal/committee?unit=khadim",
    portalKind: "committee",
    unitSlug: "khadim",
  },
  {
    id: "committee-welfare",
    name: "Grievance & Oversight Committee",
    category: "committee",
    division: "shared",
    roleLabel: "Oversight & Grievance Officers",
    responsibilities:
      "Handles confidential student grievances, signs off on sector reports, records Shura resolutions, and verifies policy compliance.",
    features: [
      "Confidential grievance desk",
      "Amir sector report audits",
      "Shura vote & decision log",
    ],
    route: "/portal/committee?unit=welfare",
    portalKind: "committee",
    unitSlug: "welfare",
  },
  {
    id: "student-portal",
    name: "Student Portal",
    category: "student",
    division: "shared",
    roleLabel: "Enrolled & Verified Students",
    responsibilities:
      "Main campus experience with prayer times, Qur'an reader, academic tutoring, 14-student groups, ID verification, and Shura voting.",
    features: [
      "Daily dashboard & prayer hub",
      "14-student groups & channels",
      "Enrollment & ID verification",
    ],
    route: "/dashboard",
  },
  {
    id: "guest-portal",
    name: "Guest Portal",
    category: "guest",
    division: "shared",
    roleLabel: "Visitors & Prospective Students",
    responsibilities:
      "Read-only welcoming portal showcasing public Jemea news, Adama prayer schedules, campus overview, and public Sadaqah drives.",
    features: [
      "Public campus highlights",
      "Adama prayer schedule",
      "Islamic library & campaigns",
    ],
    route: "/portal/guest",
  },
];

export function buildPortalDirectoryCatalog(params: {
  roster: readonly StaffDirectoryMember[];
  isSuperAdmin: boolean;
  isAdmin: boolean;
  hasSuperAdminAccount: boolean;
  serviceAvailable?: boolean;
}): PortalDirectoryEntry[] {
  const available = params.serviceAvailable !== false;
  const canInspectAll = params.isSuperAdmin || params.isAdmin;

  return PORTAL_DIRECTORY_DEFINITIONS.map((def) => {
    if (!available && (def.category === "admin" || def.category === "amir" || def.category === "committee")) {
      return {
        ...def,
        status: "Temporarily unavailable",
        activeAccountsCount: 0,
        assignedLeads: [],
        inspectable: false,
        canProvision: false,
      };
    }

    if (def.id === "master-super-admin") {
      return {
        ...def,
        status: params.hasSuperAdminAccount ? "Active" : "Account not created",
        activeAccountsCount: params.hasSuperAdminAccount ? 1 : 0,
        assignedLeads: params.hasSuperAdminAccount ? ["Master Super Admin"] : [],
        inspectable: canInspectAll,
        canProvision: false,
      };
    }

    if (def.id === "general-admin") {
      return {
        ...def,
        status: canInspectAll || params.hasSuperAdminAccount ? "Active" : "Access not configured",
        activeAccountsCount: canInspectAll ? 1 : 0,
        assignedLeads: canInspectAll ? ["Admin Console"] : [],
        inspectable: canInspectAll,
        canProvision: false,
      };
    }

    if (def.category === "student" || def.category === "guest") {
      return {
        ...def,
        status: "Active",
        activeAccountsCount: 1,
        assignedLeads: [],
        inspectable: true,
        canProvision: false,
      };
    }

    if (def.id === "general-amir") {
      const genMatches = params.roster.filter(
        (m) => m.portal_kind === "amir_sector" && m.position_role === "general_amir"
      );
      const activeGen = genMatches.filter((m) => m.is_active);
      let status: PortalDirectoryStatus = "Account not created";
      if (activeGen.length > 0) status = "Active";
      else if (genMatches.length > 0) status = "Access not configured";

      return {
        ...def,
        status,
        activeAccountsCount: activeGen.length,
        assignedLeads: activeGen.map((m) => m.full_name),
        inspectable: canInspectAll || activeGen.length > 0,
        canProvision: canInspectAll,
      };
    }

    const matchingRoster = params.roster.filter((m) => {
      if (m.portal_kind !== def.portalKind) return false;
      if (normalizeUnitSlug(m.unit_slug) !== def.unitSlug) return false;
      if (def.division === "shared") return true;
      return m.division === "both" || m.division === def.division;
    });

    const activeMatches = matchingRoster.filter((m) => m.is_active);
    let status: PortalDirectoryStatus = "Account not created";
    if (activeMatches.length > 0) status = "Active";
    else if (matchingRoster.length > 0) status = "Access not configured";

    return {
      ...def,
      status,
      activeAccountsCount: activeMatches.length,
      assignedLeads: activeMatches.map((m) => m.full_name),
      inspectable: canInspectAll || activeMatches.length > 0,
      canProvision: canInspectAll && Boolean(def.portalKind),
    };
  });
}

export function filterPortalDirectory(
  entries: readonly PortalDirectoryEntry[],
  options: { filter: PortalDirectoryFilter; query: string }
): PortalDirectoryEntry[] {
  const q = options.query.trim().toLowerCase();

  return entries.filter((entry) => {
    const matchesCategory =
      options.filter === "all"
        ? true
        : options.filter === "admin"
          ? entry.category === "admin"
          : options.filter === "amir-brothers"
            ? entry.category === "amir" && (entry.division === "brothers" || entry.division === "shared")
            : options.filter === "amir-sisters"
              ? entry.category === "amir" && (entry.division === "sisters" || entry.division === "shared")
              : options.filter === "committee"
                ? entry.category === "committee"
                : entry.category === "student" || entry.category === "guest";

    if (!matchesCategory) return false;
    if (!q) return true;

    const haystack = [
      entry.name,
      entry.roleLabel,
      entry.responsibilities,
      entry.status,
      ...entry.features,
      ...entry.assignedLeads,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  });
}
