import { untypedSupabase } from "@/integrations/supabase/untyped";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import type { GenderDivision } from "@/lib/portalWorkflows";
import type { PermissionMap, PortalKind, PositionRole } from "@/lib/portalRBAC";

export const PORTAL_DATA_SYNC_EVENT = "astu:portal-data-sync";

function emitSync(scope: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PORTAL_DATA_SYNC_EVENT, { detail: { scope } }));
  }
}

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T, scope: string) {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota issues
    }
  }
  emitSync(scope);
}

// ============================================================================
// 1. PORTAL UNITS & STAFF DIRECTORY
// ============================================================================
export interface PortalUnitRecord {
  id: string;
  university_id: string;
  portal_kind: PortalKind;
  slug: string;
  name: string;
  description: string;
  division_scope: "parallel" | "shared";
  is_active: boolean;
  sort_order: number;
}

export interface StaffDirectoryMember {
  membership_id: string;
  user_id: string;
  full_name: string;
  username: string | null;
  department: string | null;
  gender: string;
  is_verified: boolean;
  is_active: boolean;
  unit_id: string;
  unit_slug: string;
  unit_name: string;
  portal_kind: PortalKind;
  division: GenderDivision | "both";
  position_role: PositionRole;
  custom_title: string | null;
  permissions: PermissionMap;
  assigned_at: string;
}

const DEFAULT_UNITS: Omit<PortalUnitRecord, "university_id">[] = [
  { id: "unit-main", portal_kind: "amir_sector", slug: "main", name: "Main Sector", description: "Overall leadership, cross-sector alignment, university liaison, and community vision.", division_scope: "parallel", is_active: true, sort_order: 1 },
  { id: "unit-academic", portal_kind: "amir_sector", slug: "academic", name: "Academic Sector", description: "Senior-freshman tutoring clinics, study materials, exam calendars, and mentorship.", division_scope: "parallel", is_active: true, sort_order: 2 },
  { id: "unit-crowd", portal_kind: "amir_sector", slug: "crowd", name: "Crowd Sector", description: "Campus mobilization, Jumu'ah & Ramadan hall crowd flow, and student steward logistics.", division_scope: "parallel", is_active: true, sort_order: 3 },
  { id: "unit-financial", portal_kind: "amir_sector", slug: "financial", name: "Financial Sector", description: "Sadaqah & Zakat campaigns, meal card stipends, scholarships, and open financial ledger.", division_scope: "parallel", is_active: true, sort_order: 4 },
  { id: "unit-social", portal_kind: "amir_sector", slug: "social", name: "Social Sector", description: "Halal social gatherings, lost-and-found recovery, dorm welfare, and peer well-being.", division_scope: "parallel", is_active: true, sort_order: 5 },
  { id: "unit-qiraat", portal_kind: "amir_sector", slug: "qiraat", name: "Qira'at Sector", description: "Qur'an recitation circles, tajweed coaching, hifz competitions, and Zikr challenges.", division_scope: "parallel", is_active: true, sort_order: 6 },
  { id: "unit-election", portal_kind: "committee", slug: "election", name: "Election & Shura Committee", description: "Annual sector nominations, verified anonymous balloting, vote tallying, and council resolutions.", division_scope: "parallel", is_active: true, sort_order: 1 },
  { id: "unit-khadim", portal_kind: "committee", slug: "khadim", name: "Khadim Service Committee", description: "Ramadan and regular volunteer approvals, randomized fair scheduling, and meal hall coordination.", division_scope: "parallel", is_active: true, sort_order: 2 },
  { id: "unit-welfare", portal_kind: "committee", slug: "welfare", name: "Grievance & Oversight Committee", description: "Confidential grievance resolution, halal privacy compliance, and sector audit sign-offs.", division_scope: "parallel", is_active: true, sort_order: 3 },
];

export async function fetchPortalUnits(universityId?: string | null): Promise<PortalUnitRecord[]> {
  if (isSupabaseConfigured && universityId) {
    const { data, error } = await untypedSupabase
      .from("portal_units")
      .select("*")
      .eq("university_id", universityId)
      .order("sort_order", { ascending: true });
    if (!error && data && data.length > 0) {
      return data as PortalUnitRecord[];
    }
  }
  const extra = readLocal<PortalUnitRecord[]>("astu:custom_portal_units", []);
  const seeded = DEFAULT_UNITS.map((u) => ({ ...u, university_id: universityId || "astu" }));
  return [...seeded, ...extra];
}

export async function createPortalUnit(params: {
  universityId: string;
  portalKind: PortalKind;
  slug: string;
  name: string;
  description: string;
  createdBy?: string | null;
}): Promise<{ ok: boolean; error?: string; unit?: PortalUnitRecord }> {
  const cleanSlug = params.slug.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  if (!cleanSlug || !params.name.trim()) {
    return { ok: false, error: "Provide both a valid sector/committee name and slug." };
  }

  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("portal_units")
      .insert({
        university_id: params.universityId,
        portal_kind: params.portalKind,
        slug: cleanSlug,
        name: params.name.trim(),
        description: params.description.trim(),
        created_by: params.createdBy ?? null,
        sort_order: 10,
      })
      .select("*")
      .single();
    if (!error && data) {
      emitSync("portal_units");
      return { ok: true, unit: data as PortalUnitRecord };
    }
    if (error && !error.message.includes("does not exist")) {
      return { ok: false, error: error.message };
    }
  }

  const localUnit: PortalUnitRecord = {
    id: `unit-${cleanSlug}-${Date.now()}`,
    university_id: params.universityId,
    portal_kind: params.portalKind,
    slug: cleanSlug,
    name: params.name.trim(),
    description: params.description.trim(),
    division_scope: "parallel",
    is_active: true,
    sort_order: 10,
  };
  const prev = readLocal<PortalUnitRecord[]>("astu:custom_portal_units", []);
  writeLocal("astu:custom_portal_units", [...prev, localUnit], "portal_units");
  return { ok: true, unit: localUnit };
}

export async function fetchPortalStaffDirectory(): Promise<StaffDirectoryMember[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase.rpc("portal_staff_directory");
    if (!error && Array.isArray(data)) {
      return data as StaffDirectoryMember[];
    }
  }
  return [];
}

// ============================================================================
// 2. DIRECTIVES & REPORTS (General Amir <-> Sectors <-> Committee Oversight)
// ============================================================================
export interface SectorDirectiveRow {
  id: string;
  sector_slug: string;
  division: string;
  title: string;
  priority: "high" | "normal" | "low";
  status: "pending" | "in-progress" | "completed";
  due_label: string;
  assignee_name: string;
}

export interface SectorReportRow {
  id: string;
  sector_slug: string;
  division: string;
  title: string;
  summary: string;
  author_name: string;
  review_status: "submitted" | "reviewed" | "needs_revision";
  reviewer_notes: string | null;
  created_at: string;
}

const DEFAULT_DIRECTIVES: SectorDirectiveRow[] = [
  { id: "dir-1", sector_slug: "financial", division: "brothers", title: "Review Q2 budget & meal card reserve", priority: "high", status: "pending", due_label: "This Friday", assignee_name: "Amir Omar" },
  { id: "dir-2", sector_slug: "main", division: "brothers", title: "Approve Ramadan Khadim shift allocations", priority: "normal", status: "completed", due_label: "Completed", assignee_name: "Amir Ahmed" },
  { id: "dir-3", sector_slug: "academic", division: "brothers", title: "Publish freshman tutoring & Halaqa schedule", priority: "high", status: "in-progress", due_label: "Next Monday", assignee_name: "Amir Ibrahim" },
  { id: "dir-4", sector_slug: "qiraat", division: "sisters", title: "Confirm Tajweed coaches for Juz Amma qualifiers", priority: "normal", status: "pending", due_label: "Next Wednesday", assignee_name: "Amirah Khadija" },
];

const DEFAULT_REPORTS: SectorReportRow[] = [
  { id: "rep-1", sector_slug: "financial", division: "brothers", title: "Q1 Financial Transparency Statement", summary: "All Sadaqah receipts, scholarship awards, and meal card disbursements reconciled.", author_name: "Amir Omar", review_status: "reviewed", reviewer_notes: "Verified by Election & Oversight Committee.", created_at: "2026-03-22T10:00:00Z" },
  { id: "rep-2", sector_slug: "qiraat", division: "sisters", title: "Sisters Tajweed & Hifz Track Progress", summary: "11 weekly halaqas operating across dormitory wings with 91% circle retention.", author_name: "Amirah Khadija", review_status: "reviewed", reviewer_notes: "Approved by Oversight.", created_at: "2026-03-21T10:00:00Z" },
  { id: "rep-3", sector_slug: "academic", division: "brothers", title: "Midterm Clinic Attendance Summary", summary: "118 freshmen paired across 8 engineering departments with senior tutors.", author_name: "Amir Ibrahim", review_status: "submitted", reviewer_notes: null, created_at: "2026-03-27T10:00:00Z" },
];

export async function fetchSectorDirectives(universityId?: string | null, sectorSlug?: string): Promise<SectorDirectiveRow[]> {
  if (isSupabaseConfigured && universityId) {
    let query = untypedSupabase.from("sector_directives").select("*").eq("university_id", universityId).order("created_at", { ascending: false });
    if (sectorSlug) query = query.eq("sector_slug", sectorSlug);
    const { data, error } = await query;
    if (!error && data) {
      return data as SectorDirectiveRow[];
    }
  }
  const rows = readLocal<SectorDirectiveRow[]>("astu:sector_directives", DEFAULT_DIRECTIVES);
  return sectorSlug ? rows.filter((r) => r.sector_slug === sectorSlug) : rows;
}

export async function saveSectorDirective(params: {
  universityId: string;
  sectorSlug: string;
  division: GenderDivision | "both";
  title: string;
  priority: "high" | "normal" | "low";
  dueLabel: string;
  assigneeName: string;
  assignedBy?: string | null;
}): Promise<SectorDirectiveRow> {
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("sector_directives")
      .insert({
        university_id: params.universityId,
        sector_slug: params.sectorSlug,
        division: params.division,
        title: params.title,
        priority: params.priority,
        due_label: params.dueLabel,
        assignee_name: params.assigneeName,
        assigned_by: params.assignedBy ?? null,
      })
      .select("*")
      .single();
    if (!error && data) {
      emitSync("directives");
      return data as SectorDirectiveRow;
    }
  }

  const created: SectorDirectiveRow = {
    id: `dir-${Date.now()}`,
    sector_slug: params.sectorSlug,
    division: params.division,
    title: params.title,
    priority: params.priority,
    status: "pending",
    due_label: params.dueLabel,
    assignee_name: params.assigneeName,
  };
  const current = readLocal<SectorDirectiveRow[]>("astu:sector_directives", DEFAULT_DIRECTIVES);
  writeLocal("astu:sector_directives", [created, ...current], "directives");
  return created;
}

export async function updateDirectiveStatus(id: string, status: SectorDirectiveRow["status"]) {
  if (isSupabaseConfigured) {
    const { error } = await untypedSupabase.from("sector_directives").update({ status }).eq("id", id);
    if (!error) {
      emitSync("directives");
      return;
    }
  }
  const current = readLocal<SectorDirectiveRow[]>("astu:sector_directives", DEFAULT_DIRECTIVES);
  writeLocal("astu:sector_directives", current.map((d) => (d.id === id ? { ...d, status } : d)), "directives");
}

export async function fetchSectorReports(universityId?: string | null, sectorSlug?: string): Promise<SectorReportRow[]> {
  if (isSupabaseConfigured && universityId) {
    let query = untypedSupabase.from("sector_reports").select("*").eq("university_id", universityId).order("created_at", { ascending: false });
    if (sectorSlug) query = query.eq("sector_slug", sectorSlug);
    const { data, error } = await query;
    if (!error && data) {
      return data as SectorReportRow[];
    }
  }
  const rows = readLocal<SectorReportRow[]>("astu:sector_reports", DEFAULT_REPORTS);
  return sectorSlug ? rows.filter((r) => r.sector_slug === sectorSlug) : rows;
}

export async function submitSectorReport(params: {
  universityId: string;
  sectorSlug: string;
  division: GenderDivision;
  title: string;
  summary: string;
  authorName: string;
  authorId?: string | null;
}): Promise<SectorReportRow> {
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("sector_reports")
      .insert({
        university_id: params.universityId,
        sector_slug: params.sectorSlug,
        division: params.division,
        title: params.title,
        summary: params.summary,
        author_name: params.authorName,
        author_id: params.authorId ?? null,
      })
      .select("*")
      .single();
    if (!error && data) {
      emitSync("reports");
      return data as SectorReportRow;
    }
  }
  const created: SectorReportRow = {
    id: `rep-${Date.now()}`,
    sector_slug: params.sectorSlug,
    division: params.division,
    title: params.title,
    summary: params.summary,
    author_name: params.authorName,
    review_status: "submitted",
    reviewer_notes: null,
    created_at: new Date().toISOString(),
  };
  const current = readLocal<SectorReportRow[]>("astu:sector_reports", DEFAULT_REPORTS);
  writeLocal("astu:sector_reports", [created, ...current], "reports");
  return created;
}

export async function reviewSectorReport(params: {
  id: string;
  status: "reviewed" | "needs_revision";
  notes?: string;
  reviewerId?: string | null;
}) {
  if (isSupabaseConfigured) {
    const { error } = await untypedSupabase
      .from("sector_reports")
      .update({
        review_status: params.status,
        reviewer_notes: params.notes ?? null,
        reviewed_by: params.reviewerId ?? null,
      })
      .eq("id", params.id);
    if (!error) {
      emitSync("reports");
      return;
    }
  }
  const current = readLocal<SectorReportRow[]>("astu:sector_reports", DEFAULT_REPORTS);
  writeLocal(
    "astu:sector_reports",
    current.map((r) => (r.id === params.id ? { ...r, review_status: params.status, reviewer_notes: params.notes ?? r.reviewer_notes } : r)),
    "reports"
  );
}

// ============================================================================
// 3. ACADEMIC SECTOR <-> STUDENT /academic
// ============================================================================
export interface AcademicProgramItem {
  id: string;
  kind: "tutoring" | "material" | "exam" | "mentor";
  division: string;
  title: string;
  instructor: string;
  subject: string;
  level_label: string;
  schedule_label: string;
  location: string;
  spots_label: string;
  pages_count: number | null;
  downloads_count: number;
  status: string;
}

const DEFAULT_ACADEMIC: AcademicProgramItem[] = [
  { id: "ac-1", kind: "tutoring", division: "both", title: "Calculus II — Live Tutoring", instructor: "Br. Yusuf K.", subject: "Mathematics", level_label: "Year 2", schedule_label: "Mon/Wed · 2:00 PM", location: "Room 302", spots_label: "5 / 10", pages_count: null, downloads_count: 0, status: "active" },
  { id: "ac-2", kind: "tutoring", division: "sisters", title: "Programming Fundamentals", instructor: "Sr. Fatima A.", subject: "Computer Science", level_label: "Year 1", schedule_label: "Sat · 10:00 AM", location: "Lab 201", spots_label: "8 / 15", pages_count: null, downloads_count: 0, status: "active" },
  { id: "ac-3", kind: "tutoring", division: "both", title: "Arabic Grammar Intensive", instructor: "Sh. Bilal H.", subject: "Islamic Studies", level_label: "All", schedule_label: "Sun · 4:00 PM", location: "Masjid Hall", spots_label: "12 / 20", pages_count: null, downloads_count: 0, status: "active" },
  { id: "ac-4", kind: "material", division: "both", title: "Calculus II Complete Notes", instructor: "Academic Team", subject: "Mathematics", level_label: "Year 2", schedule_label: "", location: "Digital Library", spots_label: "", pages_count: 124, downloads_count: 340, status: "active" },
  { id: "ac-5", kind: "material", division: "both", title: "Programming Cheatsheet & Past Finals", instructor: "CS Mentors", subject: "Computer Science", level_label: "Year 1–2", schedule_label: "", location: "Digital Library", spots_label: "", pages_count: 18, downloads_count: 512, status: "active" },
  { id: "ac-6", kind: "exam", division: "both", title: "Applied Mathematics II Midterm", instructor: "ASTU Freshman", subject: "Mathematics", level_label: "Year 1", schedule_label: "May 20, 2026 · 9:00 AM", location: "Hall A", spots_label: "", pages_count: null, downloads_count: 0, status: "upcoming" },
  { id: "ac-7", kind: "exam", division: "both", title: "Tafsir of Surah Al-Kahf Assessment", instructor: "Qira'at & Academic", subject: "Islamic Studies", level_label: "All", schedule_label: "May 22, 2026 · 2:00 PM", location: "Masjid", spots_label: "", pages_count: null, downloads_count: 0, status: "upcoming" },
  { id: "ac-8", kind: "mentor", division: "brothers", title: "Dr. Ibrahim Salah", instructor: "45 students mentored", subject: "Mathematics", level_label: "Senior Faculty", schedule_label: "Thu · 3:00 PM", location: "Block 513", spots_label: "Open", pages_count: null, downloads_count: 0, status: "active" },
  { id: "ac-9", kind: "mentor", division: "sisters", title: "Sr. Fatima Ali", instructor: "56 sisters mentored", subject: "Computer Science", level_label: "5th Year", schedule_label: "Wed · 4:00 PM", location: "Sisters Study Wing", spots_label: "Open", pages_count: null, downloads_count: 0, status: "active" },
];

export async function fetchAcademicPrograms(universityId?: string | null): Promise<AcademicProgramItem[]> {
  if (isSupabaseConfigured && universityId) {
    const { data, error } = await untypedSupabase.from("academic_programs").select("*").eq("university_id", universityId).order("created_at", { ascending: false });
    if (!error && data && data.length > 0) return data as AcademicProgramItem[];
  }
  return readLocal<AcademicProgramItem[]>("astu:academic_programs", DEFAULT_ACADEMIC);
}

export async function createAcademicProgram(params: Omit<AcademicProgramItem, "id" | "downloads_count"> & { universityId: string; createdBy?: string | null }): Promise<AcademicProgramItem> {
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("academic_programs")
      .insert({
        university_id: params.universityId,
        kind: params.kind,
        division: params.division,
        title: params.title,
        instructor: params.instructor,
        subject: params.subject,
        level_label: params.level_label,
        schedule_label: params.schedule_label,
        location: params.location,
        spots_label: params.spots_label,
        pages_count: params.pages_count,
        status: params.status,
        created_by: params.createdBy ?? null,
      })
      .select("*")
      .single();
    if (!error && data) {
      emitSync("academic");
      return data as AcademicProgramItem;
    }
  }
  const item: AcademicProgramItem = { ...params, id: `ac-${Date.now()}`, downloads_count: 0 };
  const current = readLocal<AcademicProgramItem[]>("astu:academic_programs", DEFAULT_ACADEMIC);
  writeLocal("astu:academic_programs", [item, ...current], "academic");
  return item;
}

// ============================================================================
// 4. QIRA'AT SECTOR <-> STUDENT /resources & /challenges
// ============================================================================
export interface IslamicResourceItem {
  id: string;
  kind: "kitab" | "video" | "challenge" | "tajweed_session";
  division: string;
  title: string;
  author_or_speaker: string;
  category: string;
  description: string;
  duration_or_pages: string;
  xp_reward: number;
  schedule_label: string;
  location: string;
  status: string;
}

const DEFAULT_ISLAMIC_RESOURCES: IslamicResourceItem[] = [
  { id: "ir-1", kind: "challenge", division: "both", title: "Quran Memorization Sprint", author_or_speaker: "Qira'at Sector", category: "Hifz", description: "Memorize Juz Amma in 30 days", duration_or_pages: "12 days", xp_reward: 150, schedule_label: "Daily", location: "ASTU Mosque", status: "active" },
  { id: "ir-2", kind: "challenge", division: "both", title: "Daily Dhikr Streak", author_or_speaker: "Qira'at Sector", category: "Zikr", description: "Morning & evening adhkar daily", duration_or_pages: "Daily", xp_reward: 100, schedule_label: "Fajr & Asr", location: "Campus-wide", status: "active" },
  { id: "ir-3", kind: "challenge", division: "both", title: "40 Hadith Challenge", author_or_speaker: "Qira'at Sector", category: "Hadith", description: "Memorize 40 Nawawi hadiths", duration_or_pages: "60 days", xp_reward: 200, schedule_label: "Weekly review", location: "Halaqa Circles", status: "active" },
  { id: "ir-4", kind: "kitab", division: "both", title: "Riyadh as-Salihin", author_or_speaker: "Imam Nawawi", category: "Hadith", description: "Classic ethical and spiritual compilation studied in evening halaqas.", duration_or_pages: "372 chapters", xp_reward: 40, schedule_label: "", location: "Digital Library", status: "active" },
  { id: "ir-5", kind: "kitab", division: "both", title: "Tafsir Ibn Kathir", author_or_speaker: "Ibn Kathir", category: "Tafsir", description: "Comprehensive Quranic exegesis referenced in ASTU tafsir sessions.", duration_or_pages: "114 surahs", xp_reward: 50, schedule_label: "", location: "Digital Library", status: "active" },
  { id: "ir-6", kind: "kitab", division: "both", title: "Kitab at-Tawhid", author_or_speaker: "M. ibn Abd al-Wahhab", category: "Aqeedah", description: "Core aqeedah foundations taught weekly.", duration_or_pages: "67 chapters", xp_reward: 40, schedule_label: "", location: "Digital Library", status: "active" },
  { id: "ir-7", kind: "video", division: "both", title: "Tafsir of Surah Al-Kahf", author_or_speaker: "ASTU Qira'at Scholars", category: "Tafsir", description: "Weekly Friday tafsir series recorded for campus review.", duration_or_pages: "35:45", xp_reward: 25, schedule_label: "Fridays", location: "Masjid Hall", status: "active" },
  { id: "ir-8", kind: "video", division: "both", title: "Seerah & Campus Leadership Lessons", author_or_speaker: "Ustaz Bilal", category: "Seerah", description: "Practical lessons from Prophetic leadership for university students.", duration_or_pages: "48:20", xp_reward: 25, schedule_label: "Recorded", location: "Video Archive", status: "active" },
  { id: "ir-9", kind: "tajweed_session", division: "brothers", title: "Fajr Qur'an Correction Circle", author_or_speaker: "Amir Yusuf", category: "Tajweed", description: "Daily makharij and fluency correction after Fajr.", duration_or_pages: "45 min", xp_reward: 30, schedule_label: "Daily · After Fajr", location: "ASTU Mosque Wing A", status: "active" },
];

export async function fetchIslamicResources(universityId?: string | null): Promise<IslamicResourceItem[]> {
  if (isSupabaseConfigured && universityId) {
    const { data, error } = await untypedSupabase.from("islamic_resources_items").select("*").eq("university_id", universityId).order("created_at", { ascending: false });
    if (!error && data && data.length > 0) return data as IslamicResourceItem[];
  }
  return readLocal<IslamicResourceItem[]>("astu:islamic_resources", DEFAULT_ISLAMIC_RESOURCES);
}

export async function createIslamicResource(params: Omit<IslamicResourceItem, "id"> & { universityId: string; createdBy?: string | null }): Promise<IslamicResourceItem> {
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("islamic_resources_items")
      .insert({
        university_id: params.universityId,
        kind: params.kind,
        division: params.division,
        title: params.title,
        author_or_speaker: params.author_or_speaker,
        category: params.category,
        description: params.description,
        duration_or_pages: params.duration_or_pages,
        xp_reward: params.xp_reward,
        schedule_label: params.schedule_label,
        location: params.location,
        status: params.status,
        created_by: params.createdBy ?? null,
      })
      .select("*")
      .single();
    if (!error && data) {
      emitSync("qiraat");
      return data as IslamicResourceItem;
    }
  }
  const item: IslamicResourceItem = { ...params, id: `ir-${Date.now()}` };
  const current = readLocal<IslamicResourceItem[]>("astu:islamic_resources", DEFAULT_ISLAMIC_RESOURCES);
  writeLocal("astu:islamic_resources", [item, ...current], "qiraat");
  return item;
}

// ============================================================================
// 5. FINANCIAL SECTOR <-> STUDENT /donations & LEDGER
// ============================================================================
export interface FinancialCampaignItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  goal_amount: number;
  category: string;
  is_active: boolean;
}

export interface FinancialLedgerItem {
  id: string;
  campaign_slug: string;
  entry_type: "disbursement" | "meal_card_aid" | "scholarship" | "receipt";
  title: string;
  amount: number;
  notes: string;
  division: string;
  created_at: string;
}

const DEFAULT_CAMPAIGNS: FinancialCampaignItem[] = [
  { id: "fc-1", slug: "general", name: "General Sadaqah", description: "Support overall community programs", goal_amount: 50000, category: "general", is_active: true },
  { id: "fc-2", slug: "ramadan", name: "Ramadan Fund", description: "Iftar, suhoor & meal cards", goal_amount: 30000, category: "ramadan", is_active: true },
  { id: "fc-3", slug: "education", name: "Education Support", description: "Books, tutoring & scholarships", goal_amount: 20000, category: "education", is_active: true },
  { id: "fc-4", slug: "masjid", name: "Masjid Maintenance", description: "Prayer space upkeep", goal_amount: 40000, category: "masjid", is_active: true },
];

const DEFAULT_LEDGER: FinancialLedgerItem[] = [
  { id: "fl-1", campaign_slug: "ramadan", entry_type: "meal_card_aid", title: "36 Non-Café Meal Card Subsidies", amount: 28800, notes: "Verified need-based Ramadan meal support.", division: "both", created_at: "2026-03-25T10:00:00Z" },
  { id: "fl-2", campaign_slug: "education", entry_type: "scholarship", title: "12 Textbook & Lab Stipends", amount: 14400, notes: "Distributed to 1st & 2nd year engineering students.", division: "both", created_at: "2026-03-20T10:00:00Z" },
];

export async function fetchFinancialData(universityId?: string | null): Promise<{ campaigns: FinancialCampaignItem[]; ledger: FinancialLedgerItem[] }> {
  if (isSupabaseConfigured && universityId) {
    const [{ data: camps }, { data: ledg }] = await Promise.all([
      untypedSupabase.from("financial_campaigns").select("*").eq("university_id", universityId).eq("is_active", true).order("created_at", { ascending: true }),
      untypedSupabase.from("financial_ledger_entries").select("*").eq("university_id", universityId).order("created_at", { ascending: false }).limit(25),
    ]);
    if ((camps && camps.length > 0) || (ledg && ledg.length > 0)) {
      return {
        campaigns: camps && camps.length > 0 ? (camps as FinancialCampaignItem[]) : DEFAULT_CAMPAIGNS,
        ledger: ledg ? (ledg as FinancialLedgerItem[]) : DEFAULT_LEDGER,
      };
    }
  }
  return {
    campaigns: readLocal<FinancialCampaignItem[]>("astu:financial_campaigns", DEFAULT_CAMPAIGNS),
    ledger: readLocal<FinancialLedgerItem[]>("astu:financial_ledger", DEFAULT_LEDGER),
  };
}

export async function createFinancialCampaign(params: {
  universityId: string;
  name: string;
  description: string;
  goalAmount: number;
  category: string;
  createdBy?: string | null;
}): Promise<FinancialCampaignItem> {
  const slug = params.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `fund-${Date.now()}`;
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("financial_campaigns")
      .insert({
        university_id: params.universityId,
        slug,
        name: params.name,
        description: params.description,
        goal_amount: params.goalAmount,
        category: params.category,
        created_by: params.createdBy ?? null,
      })
      .select("*")
      .single();
    if (!error && data) {
      emitSync("financial");
      return data as FinancialCampaignItem;
    }
  }
  const created: FinancialCampaignItem = {
    id: `fc-${Date.now()}`,
    slug,
    name: params.name,
    description: params.description,
    goal_amount: params.goalAmount,
    category: params.category,
    is_active: true,
  };
  const current = readLocal<FinancialCampaignItem[]>("astu:financial_campaigns", DEFAULT_CAMPAIGNS);
  writeLocal("astu:financial_campaigns", [...current, created], "financial");
  return created;
}

export async function createLedgerEntry(params: {
  universityId: string;
  campaignSlug: string;
  entryType: FinancialLedgerItem["entry_type"];
  title: string;
  amount: number;
  notes: string;
  division: GenderDivision | "both";
  recordedBy?: string | null;
}): Promise<FinancialLedgerItem> {
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("financial_ledger_entries")
      .insert({
        university_id: params.universityId,
        campaign_slug: params.campaignSlug,
        entry_type: params.entryType,
        title: params.title,
        amount: params.amount,
        notes: params.notes,
        division: params.division,
        recorded_by: params.recordedBy ?? null,
      })
      .select("*")
      .single();
    if (!error && data) {
      emitSync("financial");
      return data as FinancialLedgerItem;
    }
  }
  const entry: FinancialLedgerItem = {
    id: `fl-${Date.now()}`,
    campaign_slug: params.campaignSlug,
    entry_type: params.entryType,
    title: params.title,
    amount: params.amount,
    notes: params.notes,
    division: params.division,
    created_at: new Date().toISOString(),
  };
  const current = readLocal<FinancialLedgerItem[]>("astu:financial_ledger", DEFAULT_LEDGER);
  writeLocal("astu:financial_ledger", [entry, ...current], "financial");
  return entry;
}

// ============================================================================
// 6. SOCIAL SECTOR <-> STUDENT /services (Lost & Found, Welfare, Events)
// ============================================================================
export interface WelfareItemRow {
  id: string;
  kind: "lost_found" | "welfare_program" | "halal_event";
  division: string;
  title: string;
  description: string;
  location: string;
  schedule_label: string;
  status: "open" | "recovered" | "active" | "closed";
  created_at: string;
}

const DEFAULT_WELFARE: WelfareItemRow[] = [
  { id: "wf-1", kind: "lost_found", division: "both", title: "Found: Casio Scientific Calculator (fx-991EX)", description: "Found after Dhuhr near Masjid shoe rack. Verify serial/sticker at Social desk.", location: "Main Masjid Courtyard", schedule_label: "12:30–1:30 PM", status: "open", created_at: "2026-03-29T09:00:00Z" },
  { id: "wf-2", kind: "lost_found", division: "both", title: "Recovered: Blue ASTU Student ID Card", description: "Returned to Freshman Civil Engineering student.", location: "Block 506", schedule_label: "Recovered", status: "recovered", created_at: "2026-03-26T09:00:00Z" },
  { id: "wf-3", kind: "welfare_program", division: "both", title: "Mental Well-Being Peer Listening", description: "Confidential weekly support circles led by trained senior peer mentors.", location: "Student Welfare Lounge", schedule_label: "Wednesdays · 5:00 PM", status: "active", created_at: "2026-03-22T09:00:00Z" },
  { id: "wf-4", kind: "halal_event", division: "brothers", title: "Brothers Weekend Football & Tea", description: "Halal fellowship sports & freshers welcome.", location: "ASTU Stadium Pitch B", schedule_label: "Saturday · 3:30 PM", status: "active", created_at: "2026-03-28T09:00:00Z" },
];

export async function fetchWelfareItems(universityId?: string | null): Promise<WelfareItemRow[]> {
  if (isSupabaseConfigured && universityId) {
    const { data, error } = await untypedSupabase.from("welfare_items").select("*").eq("university_id", universityId).order("created_at", { ascending: false });
    if (!error && data && data.length > 0) return data as WelfareItemRow[];
  }
  return readLocal<WelfareItemRow[]>("astu:welfare_items", DEFAULT_WELFARE);
}

export async function createWelfareItem(params: Omit<WelfareItemRow, "id" | "created_at"> & { universityId: string; createdBy?: string | null }): Promise<WelfareItemRow> {
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("welfare_items")
      .insert({
        university_id: params.universityId,
        kind: params.kind,
        division: params.division,
        title: params.title,
        description: params.description,
        location: params.location,
        schedule_label: params.schedule_label,
        status: params.status,
        created_by: params.createdBy ?? null,
      })
      .select("*")
      .single();
    if (!error && data) {
      emitSync("welfare");
      return data as WelfareItemRow;
    }
  }
  const item: WelfareItemRow = {
    ...params,
    id: `wf-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
  const current = readLocal<WelfareItemRow[]>("astu:welfare_items", DEFAULT_WELFARE);
  writeLocal("astu:welfare_items", [item, ...current], "welfare");
  return item;
}

export async function updateWelfareStatus(id: string, status: WelfareItemRow["status"]) {
  if (isSupabaseConfigured) {
    const { error } = await untypedSupabase.from("welfare_items").update({ status }).eq("id", id);
    if (!error) {
      emitSync("welfare");
      return;
    }
  }
  const current = readLocal<WelfareItemRow[]>("astu:welfare_items", DEFAULT_WELFARE);
  writeLocal("astu:welfare_items", current.map((w) => (w.id === id ? { ...w, status } : w)), "welfare");
}

// ============================================================================
// 7. NEWS & EVENTS (Amir Sectors & Committee -> Student /news)
// ============================================================================
export interface PortalNewsItem {
  id: string;
  title: string;
  summary: string;
  category: string;
  is_featured: boolean;
  created_at: string;
  location?: string;
}

const DEFAULT_NEWS: PortalNewsItem[] = [
  { id: "nw-1", title: "Annual Ramadan Program Announced", summary: "The committee has released the full schedule for this year's Ramadan activities, including daily iftars, tarawih, and special lectures from renowned scholars.", category: "Ramadan", is_featured: true, created_at: "2026-03-05T10:00:00Z", location: "Main Masjid" },
  { id: "nw-2", title: "New Tutoring Initiative for Freshmen", summary: "Academic sector launches peer mentoring program pairing 4th and 5th year students with incoming freshmen across all departments.", category: "Academic", is_featured: false, created_at: "2026-03-04T10:00:00Z", location: "Academic Block" },
  { id: "nw-3", title: "Inter-University Qur'an Competition", summary: "ASTU Muslim Jemea will host the annual Qur'an recitation competition with participants from 6 universities. Registration open until April 10.", category: "Qira'at", is_featured: true, created_at: "2026-03-03T10:00:00Z", location: "Auditorium A" },
  { id: "nw-4", title: "Community Service Day — Campus Cleanup", summary: "Social sector organizing a campus-wide cleanup and beautification project. All groups encouraged to participate.", category: "Social", is_featured: false, created_at: "2026-03-02T10:00:00Z", location: "Campus-wide" },
  { id: "nw-5", title: "Financial Transparency Report Published", summary: "The financial sector has released Q1 2026 report detailing all donations received and allocations made.", category: "Financial", is_featured: false, created_at: "2026-03-01T10:00:00Z", location: "Online" },
  { id: "nw-6", title: "Election Timeline for 2026 Released", summary: "The committee has published the official election schedule. Nominations open April 1st.", category: "Governance", is_featured: false, created_at: "2026-02-28T10:00:00Z", location: "Committee Hall" },
];

export async function fetchPortalNews(universityId?: string | null): Promise<PortalNewsItem[]> {
  if (isSupabaseConfigured && universityId) {
    const { data, error } = await untypedSupabase
      .from("news")
      .select("id, title, summary, category, is_featured, created_at")
      .eq("university_id", universityId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (!error && data && data.length > 0) {
      return data.map((n) => ({
        id: n.id,
        title: n.title,
        summary: n.summary || "",
        category: n.category || "General",
        is_featured: Boolean(n.is_featured),
        created_at: n.created_at,
        location: "ASTU Campus",
      }));
    }
  }
  return readLocal<PortalNewsItem[]>("astu:portal_news", DEFAULT_NEWS);
}

export async function publishPortalNews(params: {
  universityId: string;
  title: string;
  summary: string;
  category: string;
  isFeatured?: boolean;
  authorId?: string | null;
}): Promise<PortalNewsItem> {
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("news")
      .insert({
        university_id: params.universityId,
        title: params.title,
        summary: params.summary,
        content: params.summary,
        category: params.category,
        is_featured: params.isFeatured ?? false,
        author_id: params.authorId ?? null,
      })
      .select("id, title, summary, category, is_featured, created_at")
      .single();
    if (!error && data) {
      emitSync("news");
      return {
        id: data.id,
        title: data.title,
        summary: data.summary || params.summary,
        category: data.category,
        is_featured: Boolean(data.is_featured),
        created_at: data.created_at,
        location: "ASTU Campus",
      };
    }
  }
  const item: PortalNewsItem = {
    id: `nw-${Date.now()}`,
    title: params.title,
    summary: params.summary,
    category: params.category,
    is_featured: params.isFeatured ?? false,
    created_at: new Date().toISOString(),
    location: "ASTU Campus",
  };
  const current = readLocal<PortalNewsItem[]>("astu:portal_news", DEFAULT_NEWS);
  writeLocal("astu:portal_news", [item, ...current], "news");
  return item;
}

// ============================================================================
// 8. COMMITTEE ELECTIONS <-> STUDENT /governance (Verified Anonymous Voting)
// ============================================================================
export type ElectionPhaseSlug = "nominations_open" | "shortlisted" | "voting_open" | "results_published";

export interface IntegratedCandidate {
  id: string;
  election_id: string;
  full_name: string;
  department: string;
  manifesto: string;
  verified_identity: boolean;
  is_shortlisted: boolean;
  vote_count: number;
}

export interface IntegratedElection {
  id: string;
  sector_slug: string;
  title: string;
  division: GenderDivision;
  voting_date: string;
  phase: ElectionPhaseSlug;
  candidates: IntegratedCandidate[];
}

const DEFAULT_ELECTIONS: IntegratedElection[] = [
  {
    id: "el-main-b",
    sector_slug: "main",
    title: "Main Sector Amir",
    division: "brothers",
    voting_date: "2026-04-15",
    phase: "voting_open",
    candidates: [
      { id: "c1", election_id: "el-main-b", full_name: "Br. Ahmed M.", department: "Electrical Eng.", manifesto: "Strong leadership, 3 yrs in committee", verified_identity: true, is_shortlisted: true, vote_count: 148 },
      { id: "c2", election_id: "el-main-b", full_name: "Br. Yusuf K.", department: "Software Eng.", manifesto: "Active in halaqas & mentoring", verified_identity: true, is_shortlisted: true, vote_count: 121 },
    ],
  },
  {
    id: "el-qiraat-b",
    sector_slug: "qiraat",
    title: "Qira'at Sector Amir",
    division: "brothers",
    voting_date: "2026-04-15",
    phase: "shortlisted",
    candidates: [
      { id: "c3", election_id: "el-qiraat-b", full_name: "Br. Salim H.", department: "Applied Physics", manifesto: "Tajweed coaching & freshman circle expansion", verified_identity: true, is_shortlisted: true, vote_count: 0 },
      { id: "c4", election_id: "el-qiraat-b", full_name: "Br. Bilal O.", department: "Civil Eng.", manifesto: "Structured Hifz mentorship brackets", verified_identity: true, is_shortlisted: true, vote_count: 0 },
    ],
  },
  {
    id: "el-main-s",
    sector_slug: "main",
    title: "Main Sector Amirah",
    division: "sisters",
    voting_date: "2026-04-15",
    phase: "voting_open",
    candidates: [
      { id: "c5", election_id: "el-main-s", full_name: "Sr. Fatima A.", department: "Software Eng.", manifesto: "Sisters leadership & quiet wing expansion", verified_identity: true, is_shortlisted: true, vote_count: 112 },
      { id: "c6", election_id: "el-main-s", full_name: "Sr. Halima N.", department: "Architecture", manifesto: "Freshman sisters mentorship & welfare", verified_identity: true, is_shortlisted: true, vote_count: 95 },
    ],
  },
  {
    id: "el-fin-s",
    sector_slug: "financial",
    title: "Financial Sector Amirah",
    division: "sisters",
    voting_date: "2026-04-20",
    phase: "nominations_open",
    candidates: [
      { id: "c7", election_id: "el-fin-s", full_name: "Sr. Maryam S.", department: "Economics", manifesto: "Confidential scholarship & meal aid transparency", verified_identity: true, is_shortlisted: true, vote_count: 0 },
    ],
  },
];

export async function fetchElectionsWithCandidates(universityId?: string | null): Promise<IntegratedElection[]> {
  if (isSupabaseConfigured && universityId) {
    const [{ data: els, error }, { data: cands }] = await Promise.all([
      untypedSupabase.from("elections").select("*").eq("university_id", universityId).order("voting_date", { ascending: true }),
      untypedSupabase.from("election_candidates").select("*"),
    ]);
    if (!error && els && els.length > 0) {
      return els.map((e) => ({
        id: e.id,
        sector_slug: e.sector_slug,
        title: e.title,
        division: e.division as GenderDivision,
        voting_date: e.voting_date,
        phase: e.phase as ElectionPhaseSlug,
        candidates: ((cands ?? []) as IntegratedCandidate[]).filter((c) => c.election_id === e.id),
      }));
    }
  }
  return readLocal<IntegratedElection[]>("astu:elections", DEFAULT_ELECTIONS);
}

export async function saveElection(params: {
  universityId: string;
  sectorSlug: string;
  title: string;
  division: GenderDivision;
  votingDate: string;
  createdBy?: string | null;
}): Promise<IntegratedElection> {
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("elections")
      .insert({
        university_id: params.universityId,
        sector_slug: params.sectorSlug,
        title: params.title,
        division: params.division,
        voting_date: params.votingDate,
        phase: "nominations_open",
        created_by: params.createdBy ?? null,
      })
      .select("*")
      .single();
    if (!error && data) {
      emitSync("elections");
      return {
        id: data.id,
        sector_slug: data.sector_slug,
        title: data.title,
        division: data.division as GenderDivision,
        voting_date: data.voting_date,
        phase: data.phase as ElectionPhaseSlug,
        candidates: [],
      };
    }
  }
  const el: IntegratedElection = {
    id: `el-${Date.now()}`,
    sector_slug: params.sectorSlug,
    title: params.title,
    division: params.division,
    voting_date: params.votingDate,
    phase: "nominations_open",
    candidates: [],
  };
  const current = readLocal<IntegratedElection[]>("astu:elections", DEFAULT_ELECTIONS);
  writeLocal("astu:elections", [el, ...current], "elections");
  return el;
}

export async function addElectionCandidate(params: {
  electionId: string;
  fullName: string;
  department: string;
  manifesto: string;
}): Promise<IntegratedCandidate> {
  if (isSupabaseConfigured) {
    const { data, error } = await untypedSupabase
      .from("election_candidates")
      .insert({
        election_id: params.electionId,
        full_name: params.fullName,
        department: params.department,
        manifesto: params.manifesto,
        verified_identity: true,
        is_shortlisted: true,
      })
      .select("*")
      .single();
    if (!error && data) {
      emitSync("elections");
      return data as IntegratedCandidate;
    }
  }
  const cand: IntegratedCandidate = {
    id: `cand-${Date.now()}`,
    election_id: params.electionId,
    full_name: params.fullName,
    department: params.department,
    manifesto: params.manifesto,
    verified_identity: true,
    is_shortlisted: true,
    vote_count: 0,
  };
  const current = readLocal<IntegratedElection[]>("astu:elections", DEFAULT_ELECTIONS);
  writeLocal(
    "astu:elections",
    current.map((e) => (e.id === params.electionId ? { ...e, candidates: [...e.candidates, cand] } : e)),
    "elections"
  );
  return cand;
}

export async function updateElectionPhase(electionId: string, nextPhase: ElectionPhaseSlug) {
  if (isSupabaseConfigured) {
    const { error } = await untypedSupabase.from("elections").update({ phase: nextPhase }).eq("id", electionId);
    if (!error) {
      emitSync("elections");
      return;
    }
  }
  const current = readLocal<IntegratedElection[]>("astu:elections", DEFAULT_ELECTIONS);
  writeLocal("astu:elections", current.map((e) => (e.id === electionId ? { ...e, phase: nextPhase } : e)), "elections");
}

export async function castVerifiedVote(params: {
  electionId: string;
  candidateId: string;
  userId?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  if (isSupabaseConfigured) {
    const { error } = await untypedSupabase.rpc("cast_election_vote", {
      _election_id: params.electionId,
      _candidate_id: params.candidateId,
    });
    if (!error) {
      emitSync("elections");
      return { ok: true };
    }
    if (!error.message.includes("does not exist")) {
      return { ok: false, error: error.message };
    }
  }

  const voteKey = `astu:votes:${params.userId || "anon"}`;
  const myVotes = readLocal<Record<string, string>>(voteKey, {});
  if (myVotes[params.electionId]) {
    return { ok: false, error: "You have already voted in this sector election." };
  }
  myVotes[params.electionId] = params.candidateId;
  writeLocal(voteKey, myVotes, "elections");

  const current = readLocal<IntegratedElection[]>("astu:elections", DEFAULT_ELECTIONS);
  writeLocal(
    "astu:elections",
    current.map((e) =>
      e.id === params.electionId
        ? {
            ...e,
            candidates: e.candidates.map((c) =>
              c.id === params.candidateId ? { ...c, vote_count: c.vote_count + 1 } : c
            ),
          }
        : e
    ),
    "elections"
  );
  return { ok: true };
}
