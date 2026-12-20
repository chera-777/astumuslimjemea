import type { PortalInitStatusRow, PortalUnitRecord, StaffDirectoryMember } from "./portalDataStore";
import { normalizeUnitSlug, type PortalKind, type PositionRole } from "./portalRBAC";
import type { GenderDivision } from "./portalWorkflows";

export type PortalDirectoryStatus =
  | "Successfully initialized"
  | "Administrator account created"
  | "Awaiting administrator registration"
  | "Not initialized"
  | "Configuration or deployment required";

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
  signInRoute: string;
  isAdministrativePortal: boolean;
  portalKind?: PortalKind;
  unitSlug?: string;
  defaultPositionRole?: PositionRole;
}

export interface PortalDirectoryEntry extends PortalDirectoryDefinition {
  status: PortalDirectoryStatus;
  activeAccountsCount: number;
  signedInCount: number;
  assignedLeads: string[];
  inspectable: boolean;
  canProvision: boolean;
}

export const PORTAL_DIRECTORY_DEFINITIONS: PortalDirectoryDefinition[] = [
  // ============================================================================
  // 1 MASTER SUPER ADMIN PORTAL
  // ============================================================================
  {
    id: "master-super-admin",
    name: "Master Super Admin Console",
    category: "admin",
    division: "shared",
    roleLabel: "Master Super Admin",
    responsibilities:
      "Top-level governance authority with full portal inspection, first-administrator provisioning across all 21 admin portals, and system-wide oversight.",
    features: [
      "21-Portal Initialization Hub",
      "Amir & Committee provisioning",
      "Role & audit log enforcement",
    ],
    route: "/admin?tab=directory",
    signInRoute: "/?staffAuth=admin",
    isAdministrativePortal: true,
  },
  // Operational campus administration console (shares Admin role with Master Super Admin)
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
    signInRoute: "/?staffAuth=admin",
    isAdministrativePortal: false,
  },

  // ============================================================================
  // 15 AMIR SECTOR PORTALS (1 General Amir Hub + 7 Brothers + 7 Sisters)
  // ============================================================================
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "main",
    defaultPositionRole: "general_amir",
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "main",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "qiraat",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "academic",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "financial",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "social",
    defaultPositionRole: "general_leader",
  },
  {
    id: "amir-dawah-brothers",
    name: "Da'wah & Outreach Sector (Brothers)",
    category: "amir",
    division: "brothers",
    roleLabel: "Da'wah Sector Amir & Team",
    responsibilities:
      "Leads campus da'wah halqas, freshman welcome outreach, Khutbah reflection circles, and inter-university exchange initiatives.",
    features: [
      "Campus da'wah halqas",
      "Outreach campaigns & news",
      "New-student Islamic kits",
    ],
    route: "/portal/amirs/dawah",
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "dawah",
    defaultPositionRole: "general_leader",
  },
  {
    id: "amir-tarbiyah-brothers",
    name: "Tarbiyah & Media Sector (Brothers)",
    category: "amir",
    division: "brothers",
    roleLabel: "Tarbiyah Sector Amir & Team",
    responsibilities:
      "Oversees Murabbi character mentoring circles, campus Islamic publications, ethics workshops, and digital storytelling.",
    features: [
      "Murabbi mentoring tracks",
      "Campus media publishing",
      "Leadership ethics workshops",
    ],
    route: "/portal/amirs/tarbiyah",
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "tarbiyah",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "main",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "qiraat",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "academic",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "financial",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "social",
    defaultPositionRole: "general_leader",
  },
  {
    id: "amir-dawah-sisters",
    name: "Da'wah & Outreach Sector (Sisters)",
    category: "amir",
    division: "sisters",
    roleLabel: "Da'wah Sector Amirah & Team",
    responsibilities:
      "Leads sisters-only campus da'wah halqas, welcoming freshman orientation circles, and verified Islamic reminder guides.",
    features: [
      "Sisters-only campus halqas",
      "Freshman welcoming circles",
      "Verified Islamic reminders",
    ],
    route: "/portal/amirs/dawah-s",
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "dawah",
    defaultPositionRole: "general_leader",
  },
  {
    id: "amir-tarbiyah-sisters",
    name: "Tarbiyah & Media Sector (Sisters)",
    category: "amir",
    division: "sisters",
    roleLabel: "Tarbiyah Sector Amirah & Team",
    responsibilities:
      "Coordinates sisters' Murshida mentoring circles, editorial campus digests, and leadership character-building workshops.",
    features: [
      "Murshida mentoring tracks",
      "Editorial reflections & media",
      "Character workshops",
    ],
    route: "/portal/amirs/tarbiyah-s",
    signInRoute: "/?staffAuth=amir",
    isAdministrativePortal: true,
    portalKind: "amir_sector",
    unitSlug: "tarbiyah",
    defaultPositionRole: "general_leader",
  },

  // ============================================================================
  // 5 COMMITTEE PORTALS
  // ============================================================================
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
    signInRoute: "/?staffAuth=committee",
    isAdministrativePortal: true,
    portalKind: "committee",
    unitSlug: "election",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=committee",
    isAdministrativePortal: true,
    portalKind: "committee",
    unitSlug: "khadim",
    defaultPositionRole: "general_leader",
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
    signInRoute: "/?staffAuth=committee",
    isAdministrativePortal: true,
    portalKind: "committee",
    unitSlug: "welfare",
    defaultPositionRole: "general_leader",
  },
  {
    id: "committee-audit",
    name: "Shura Audit & Compliance Committee",
    category: "committee",
    division: "shared",
    roleLabel: "Audit & Compliance Officers",
    responsibilities:
      "Conducts independent financial ledger audits, Ramadan meal subsidy verification, and cross-sector governance compliance reviews.",
    features: [
      "Independent ledger reviews",
      "Subsidy & receipt sign-off",
      "Policy compliance audits",
    ],
    route: "/portal/committee?unit=audit",
    signInRoute: "/?staffAuth=committee",
    isAdministrativePortal: true,
    portalKind: "committee",
    unitSlug: "audit",
    defaultPositionRole: "general_leader",
  },
  {
    id: "committee-ethics",
    name: "Ethics & Arbitration Committee",
    category: "committee",
    division: "shared",
    roleLabel: "Ethics & Arbitration Council",
    responsibilities:
      "Mediates student and inter-sector disputes, safeguards Islamic adab and halal boundaries, and adjudicates code-of-conduct cases.",
    features: [
      "Confidential mediation desk",
      "Code-of-conduct rulings",
      "Halal boundary compliance",
    ],
    route: "/portal/committee?unit=ethics",
    signInRoute: "/?staffAuth=committee",
    isAdministrativePortal: true,
    portalKind: "committee",
    unitSlug: "ethics",
    defaultPositionRole: "general_leader",
  },

  // ============================================================================
  // COMMUNITY PORTALS (STUDENT & GUEST)
  // ============================================================================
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
    signInRoute: "/",
    isAdministrativePortal: false,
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
    signInRoute: "/portal/guest",
    isAdministrativePortal: false,
  },
];

export const ADMIN_PORTAL_COUNTS = {
  superAdmin: 1,
  amirSectors: 15,
  committees: 5,
  totalAdministrative: 21,
} as const;

export function buildPortalDirectoryCatalog(params: {
  roster: readonly StaffDirectoryMember[];
  isSuperAdmin: boolean;
  isAdmin: boolean;
  hasSuperAdminAccount: boolean;
  serviceAvailable?: boolean;
  initStatusRows?: readonly PortalInitStatusRow[];
  units?: readonly PortalUnitRecord[];
}): PortalDirectoryEntry[] {
  const available = params.serviceAvailable !== false;
  const canInspectAll = params.isSuperAdmin || params.isAdmin;
  const hasInitTelemetry = Boolean(params.initStatusRows);

  return PORTAL_DIRECTORY_DEFINITIONS.map((def) => {
    if (!available && (def.category === "admin" || def.category === "amir" || def.category === "committee")) {
      return {
        ...def,
        status: "Configuration or deployment required",
        activeAccountsCount: 0,
        signedInCount: 0,
        assignedLeads: [],
        inspectable: false,
        canProvision: false,
      };
    }

    if (def.id === "master-super-admin") {
      const saRow = params.initStatusRows?.find((r) => r.portal_kind === "super_admin");
      const activeCount = params.hasSuperAdminAccount ? Math.max(1, saRow?.active_count ?? 1) : 0;
      const signedInCount = saRow ? saRow.signed_in_count : params.hasSuperAdminAccount ? 1 : 0;

      let status: PortalDirectoryStatus = "Not initialized";
      if (params.hasSuperAdminAccount) {
        status =
          !hasInitTelemetry || signedInCount > 0
            ? "Successfully initialized"
            : "Administrator account created";
      }

      return {
        ...def,
        status,
        activeAccountsCount: activeCount,
        signedInCount,
        assignedLeads: params.hasSuperAdminAccount ? ["Master Super Admin"] : [],
        inspectable: canInspectAll,
        canProvision: false,
      };
    }

    if (def.id === "general-admin") {
      const status: PortalDirectoryStatus = !params.hasSuperAdminAccount
        ? "Not initialized"
        : canInspectAll
          ? "Successfully initialized"
          : "Awaiting administrator registration";
      return {
        ...def,
        status,
        activeAccountsCount: canInspectAll ? 1 : 0,
        signedInCount: canInspectAll ? 1 : 0,
        assignedLeads: canInspectAll ? ["Admin Console"] : [],
        inspectable: canInspectAll,
        canProvision: false,
      };
    }

    if (def.category === "student" || def.category === "guest") {
      return {
        ...def,
        status: "Successfully initialized",
        activeAccountsCount: 1,
        signedInCount: 1,
        assignedLeads: [],
        inspectable: true,
        canProvision: false,
      };
    }

    // Check whether unit exists when units telemetry is supplied
    if (params.units && def.portalKind && def.unitSlug) {
      const unitPresent = params.units.some(
        (u) => u.portal_kind === def.portalKind && u.slug === def.unitSlug && u.is_active
      );
      if (!unitPresent) {
        return {
          ...def,
          status: "Not initialized",
          activeAccountsCount: 0,
          signedInCount: 0,
          assignedLeads: [],
          inspectable: canInspectAll,
          canProvision: canInspectAll,
        };
      }
    }

    if (def.id === "general-amir") {
      const genMatches = params.roster.filter(
        (m) => m.portal_kind === "amir_sector" && m.position_role === "general_amir"
      );
      const activeGen = genMatches.filter((m) => m.is_active);
      const genStatusRows = (params.initStatusRows ?? []).filter(
        (r) => r.portal_kind === "amir_sector" && r.position_role === "general_amir"
      );
      const signedInCount = hasInitTelemetry
        ? genStatusRows.reduce((sum, r) => sum + r.signed_in_count, 0)
        : activeGen.length;

      let status: PortalDirectoryStatus = "Awaiting administrator registration";
      if (activeGen.length > 0) {
        status = signedInCount > 0 || !hasInitTelemetry
          ? "Successfully initialized"
          : "Administrator account created";
      } else if (genMatches.length > 0) {
        status = "Configuration or deployment required";
      }

      return {
        ...def,
        status,
        activeAccountsCount: activeGen.length,
        signedInCount,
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
    const matchingInitRows = (params.initStatusRows ?? []).filter((r) => {
      if (r.portal_kind !== def.portalKind) return false;
      if (normalizeUnitSlug(r.unit_slug) !== def.unitSlug) return false;
      if (def.division === "shared") return true;
      return r.division === "both" || r.division === def.division;
    });

    const signedInCount = hasInitTelemetry
      ? matchingInitRows.reduce((sum, r) => sum + r.signed_in_count, 0)
      : activeMatches.length;

    let status: PortalDirectoryStatus = "Awaiting administrator registration";
    if (activeMatches.length > 0) {
      status = signedInCount > 0 || !hasInitTelemetry
        ? "Successfully initialized"
        : "Administrator account created";
    } else if (matchingRoster.length > 0) {
      status = "Configuration or deployment required";
    }

    return {
      ...def,
      status,
      activeAccountsCount: activeMatches.length,
      signedInCount,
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
      entry.unitSlug ?? "",
      ...entry.features,
      ...entry.assignedLeads,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  });
}
