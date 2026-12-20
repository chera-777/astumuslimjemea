import { untypedSupabase } from "@/integrations/supabase/untyped";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { SEO } from "@/components/SEO";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";
import { PortalHeroBanner } from "@/components/portals/PortalHeroBanner";
import { PortalAccountManager } from "@/components/portals/PortalAccountManager";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Eye,
  FileText,
  HandHeart,
  Megaphone,
  Plus,
  Shield,
  ShieldCheck,
  Shuffle,
  UserPlus,
  Users,
  Vote,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  generateFairKhadimSchedule,
  tallySectorElection,
  type GenderDivision,
  type KhadimVolunteerInput,
  type PlannedKhadimShift,
} from "@/lib/portalWorkflows";
import { hasUnitPermission } from "@/lib/portalRBAC";
import {
  addElectionCandidate,
  fetchElectionsWithCandidates,
  fetchSectorReports,
  PORTAL_DATA_SYNC_EVENT,
  publishPortalNews,
  reviewSectorReport,
  saveElection,
  updateElectionPhase,
  type ElectionPhaseSlug,
  type IntegratedElection,
  type SectorReportRow,
} from "@/lib/portalDataStore";
import { localDateKey, SERVICE_ROLES } from "@/lib/communityManagement";
import { cn } from "@/lib/utils";

type CommitteeUnitSlug = "election" | "khadim" | "welfare" | "audit" | "ethics";

interface CommitteeGrievance {
  id: string;
  division: GenderDivision;
  subject: string;
  category: string;
  submitted: string;
  status: "Pending" | "Under Review" | "Resolved";
  note: string;
}

interface CommitteeDecision {
  id: string;
  title: string;
  date: string;
  summary: string;
  votesFor: number;
  votesAgainst: number;
  outcome: "Passed" | "Tabled";
}

interface CommitteeAnnouncement {
  id: string;
  title: string;
  body: string;
  date: string;
  pinned: boolean;
}

const PHASE_STEPS: { slug: ElectionPhaseSlug; label: string }[] = [
  { slug: "nominations_open", label: "Nominations Open" },
  { slug: "shortlisted", label: "Shortlisted" },
  { slug: "voting_open", label: "Anonymous Voting" },
  { slug: "results_published", label: "Results Published" },
];

const INITIAL_VOLUNTEERS: (KhadimVolunteerInput & { displayName: string; division: GenderDivision })[] = [
  { id: "v-1", user_id: "u1", university_id: "astu", period: "ramadan", is_approved: true, preferred_roles: ["meal_card", "food_serving"], displayName: "Br. Bilal O.", division: "brothers" },
  { id: "v-2", user_id: "u2", university_id: "astu", period: "ramadan", is_approved: true, preferred_roles: ["drinks", "hall_cleanup"], displayName: "Br. Anas S.", division: "brothers" },
  { id: "v-3", user_id: "u3", university_id: "astu", period: "ramadan", is_approved: true, preferred_roles: ["food_serving", "water_distribution"], displayName: "Br. Zayd K.", division: "brothers" },
  { id: "v-4", user_id: "u4", university_id: "astu", period: "ramadan", is_approved: true, preferred_roles: ["meal_card", "sisters_hall"], displayName: "Sr. Zainab M.", division: "sisters" },
  { id: "v-5", user_id: "u5", university_id: "astu", period: "ramadan", is_approved: true, preferred_roles: ["drinks", "sisters_hall"], displayName: "Sr. Maryam A.", division: "sisters" },
  { id: "v-6", user_id: "u6", university_id: "astu", period: "ramadan", is_approved: false, preferred_roles: ["ittikaf_guard"], displayName: "Br. Tariq H.", division: "brothers" },
];

const INITIAL_GRIEVANCES: CommitteeGrievance[] = [
  { id: "GR-104", division: "sisters", subject: "Sisters wudu area evening lighting maintenance", category: "Safety & Privacy", submitted: "2026-03-30", status: "Under Review", note: "Escalated to ASTU facility management." },
  { id: "GR-103", division: "brothers", subject: "Non-café Ramadan meal card subsidy renewal verification", category: "Café & Meal Card", submitted: "2026-03-28", status: "Pending", note: "Awaiting Financial Amir sign-off." },
  { id: "GR-101", division: "sisters", subject: "Schedule overlap between Calculus II tutorial and Tajweed circle", category: "Group Schedule", submitted: "2026-03-24", status: "Resolved", note: "Academic circle shifted +30 mins." },
];

const INITIAL_DECISIONS: CommitteeDecision[] = [
  { id: "dec-1", title: "Approve 2-Volunteer Cap per Meal Station", date: "2026-03-24", summary: "Standardized fair Khadim rotation capping shifts at 2 volunteers per role daily.", votesFor: 11, votesAgainst: 1, outcome: "Passed" },
  { id: "dec-2", title: "Verify Student ID Before Casting Sector Ballot", date: "2026-03-20", summary: "Require verified enrollment status and zero duplicate votes per sector.", votesFor: 12, votesAgainst: 0, outcome: "Passed" },
];

const INITIAL_ANNOUNCEMENTS: CommitteeAnnouncement[] = [
  { id: "ca-1", title: "Annual Sector Election Schedule Published", body: "Brothers and Sisters separate sector voting opens April 15 with anonymous verified ballots.", date: "2026-03-28", pinned: true },
  { id: "ca-2", title: "Ramadan Khadim Fair Shift Roster Released", body: "Approved volunteers can view their randomly balanced dates in the Khadims portal.", date: "2026-03-25", pinned: false },
];

const UNIT_TO_DEFAULT_TAB: Record<CommitteeUnitSlug, string> = {
  election: "elections",
  khadim: "khadims",
  welfare: "grievances",
  audit: "oversight",
  ethics: "grievances",
};

const VALID_COMMITTEE_UNITS: readonly CommitteeUnitSlug[] = [
  "election",
  "khadim",
  "welfare",
  "audit",
  "ethics",
];

function parseCommitteeUnit(raw: string | null): CommitteeUnitSlug {
  if (raw && (VALID_COMMITTEE_UNITS as readonly string[]).includes(raw)) {
    return raw as CommitteeUnitSlug;
  }
  return "election";
}

export default function CommitteePortal() {
  const { user, profile, roles, rbac, isSuperAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const unitParam = searchParams.get("unit");
  const initialUnit = parseCommitteeUnit(unitParam);
  const [committeeSlug, setCommitteeSlug] = useState<CommitteeUnitSlug>(initialUnit);
  const [activeTab, setActiveTab] = useState<string>(UNIT_TO_DEFAULT_TAB[initialUnit]);
  const [division, setDivision] = useState<GenderDivision>(
    profile?.gender?.toLowerCase() === "female" ? "sisters" : "brothers"
  );

  useEffect(() => {
    if (unitParam && (VALID_COMMITTEE_UNITS as readonly string[]).includes(unitParam)) {
      const parsed = unitParam as CommitteeUnitSlug;
      setCommitteeSlug(parsed);
      setActiveTab(UNIT_TO_DEFAULT_TAB[parsed]);
    }
  }, [unitParam]);

  const selectCommitteeUnit = (slug: CommitteeUnitSlug) => {
    setCommitteeSlug(slug);
    setActiveTab(UNIT_TO_DEFAULT_TAB[slug]);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("unit", slug);
        return next;
      },
      { replace: true }
    );
  };

  const canReturnToDirectory = isSuperAdmin || roles.includes("admin");
  const canManageElections = hasUnitPermission(rbac, "committee", "election", "manage_elections", division);
  const canManageKhadims = hasUnitPermission(rbac, "committee", "khadim", "manage_khadims", division);
  const canManageGrievances =
    hasUnitPermission(rbac, "committee", "welfare", "manage_grievances", division) ||
    hasUnitPermission(rbac, "committee", "ethics", "manage_grievances", division);
  const canReviewReports =
    hasUnitPermission(rbac, "committee", "welfare", "review_reports", division) ||
    hasUnitPermission(rbac, "committee", "audit", "review_reports", division) ||
    canManageElections;

  const [elections, setElections] = useState<IntegratedElection[]>([]);
  const [volunteers, setVolunteers] = useState(INITIAL_VOLUNTEERS);
  const [generatedShifts, setGeneratedShifts] = useState<PlannedKhadimShift[]>([]);
  const [grievances, setGrievances] = useState<CommitteeGrievance[]>(INITIAL_GRIEVANCES);
  const [decisions, setDecisions] = useState<CommitteeDecision[]>(INITIAL_DECISIONS);
  const [announcements, setAnnouncements] = useState<CommitteeAnnouncement[]>(INITIAL_ANNOUNCEMENTS);
  const [sectorReports, setSectorReports] = useState<SectorReportRow[]>([]);

  const [schedStartDate, setSchedStartDate] = useState(localDateKey());
  const [schedDays, setSchedDays] = useState("3");
  const [schedMaxPerRole, setSchedMaxPerRole] = useState("1");
  const [schedMealType, setSchedMealType] = useState<"iftar" | "suhoor" | "both">("iftar");
  const [schedRoles, setSchedRoles] = useState<string[]>(["meal_card", "food_serving", "drinks"]);
  const [scheduling, setScheduling] = useState(false);

  const [electionModal, setElectionModal] = useState(false);
  const [newElection, setNewElection] = useState({ sectorSlug: "social", title: "Social Sector", date: "2026-04-22" });

  const [candidateElectionId, setCandidateElectionId] = useState<string | null>(null);
  const [newCandidate, setNewCandidate] = useState({ fullName: "", department: "Software Engineering", manifesto: "" });

  const [grievanceModal, setGrievanceModal] = useState(false);
  const [newGrievance, setNewGrievance] = useState({ subject: "", category: "Safety & Privacy", note: "" });

  const [announceModal, setAnnounceModal] = useState(false);
  const [newAnnounce, setNewAnnounce] = useState({ title: "", body: "", pinned: false });

  const [decisionModal, setDecisionModal] = useState(false);
  const [newDecision, setNewDecision] = useState({ title: "", summary: "", votesFor: "10", votesAgainst: "0" });

  const loadCommitteeData = useCallback(async () => {
    const uniId = profile?.university_id || "astu";
    const [loadedElections, loadedReports] = await Promise.all([
      fetchElectionsWithCandidates(uniId),
      fetchSectorReports(uniId),
    ]);
    setElections(loadedElections);
    setSectorReports(loadedReports);

    if (isSupabaseConfigured && profile?.university_id) {
      const [{ data: annRows }, { data: regRows }, { data: decRows }, { data: reqRows }] = await Promise.all([
        untypedSupabase
          .from("announcements")
          .select("id,title,body,pinned,created_at")
          .eq("university_id", profile.university_id)
          .order("created_at", { ascending: false })
          .limit(6),
        untypedSupabase
          .from("khadim_registrations")
          .select("id,user_id,university_id,period,is_approved,preferred_roles")
          .eq("university_id", profile.university_id)
          .limit(50),
        untypedSupabase
          .from("committee_decisions")
          .select("*")
          .eq("university_id", profile.university_id)
          .order("created_at", { ascending: false })
          .limit(15),
        untypedSupabase
          .from("service_requests")
          .select("id,subject,details,service,status,created_at")
          .eq("university_id", profile.university_id)
          .order("created_at", { ascending: false })
          .limit(15),
      ]);

      if (annRows && annRows.length > 0) {
        setAnnouncements(
          annRows.map((a) => ({
            id: a.id,
            title: a.title,
            body: a.body,
            date: a.created_at.slice(0, 10),
            pinned: Boolean(a.pinned),
          }))
        );
      }

      if (regRows && regRows.length > 0) {
        setVolunteers(
          regRows.map((r, i) => ({
            id: r.id,
            user_id: r.user_id,
            university_id: r.university_id,
            period: r.period,
            is_approved: r.is_approved,
            preferred_roles: r.preferred_roles,
            displayName: `Volunteer #${i + 1}`,
            division: i % 2 === 0 ? "brothers" : "sisters",
          }))
        );
      }

      if (decRows && decRows.length > 0) {
        setDecisions(
          decRows.map((d) => ({
            id: d.id,
            title: d.title,
            date: d.created_at.slice(0, 10),
            summary: d.summary,
            votesFor: d.votes_for,
            votesAgainst: d.votes_against,
            outcome: d.outcome === "Tabled" ? "Tabled" : "Passed",
          }))
        );
      }

      if (reqRows && reqRows.length > 0) {
        setGrievances(
          reqRows.map((g) => ({
            id: g.id.slice(0, 8).toUpperCase(),
            division,
            subject: g.subject,
            category: g.service || "Safety & Privacy",
            submitted: g.created_at.slice(0, 10),
            status: g.status === "resolved" ? "Resolved" : g.status === "in_review" ? "Under Review" : "Pending",
            note: g.details || "",
          }))
        );
      }
    }
  }, [profile?.university_id, division]);

  useEffect(() => {
    void loadCommitteeData();
    const handler = () => void loadCommitteeData();
    if (typeof window !== "undefined") {
      window.addEventListener(PORTAL_DATA_SYNC_EVENT, handler);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener(PORTAL_DATA_SYNC_EVENT, handler);
      }
    };
  }, [loadCommitteeData]);

  const divisionElections = useMemo(
    () => elections.filter((e) => e.division === division),
    [elections, division]
  );
  const divisionGrievances = useMemo(
    () => grievances.filter((g) => g.division === division),
    [grievances, division]
  );
  const divisionVolunteers = useMemo(
    () => volunteers.filter((v) => v.division === division),
    [volunteers, division]
  );

  const volunteerNameById = useMemo(
    () => new Map(volunteers.map((v) => [v.id, v.displayName])),
    [volunteers]
  );

  const openGrievances = grievances.filter((g) => g.status !== "Resolved").length;

  const advanceElectionPhase = async (id: string) => {
    const target = elections.find((e) => e.id === id);
    if (!target) return;
    const idx = PHASE_STEPS.findIndex((p) => p.slug === target.phase);
    const next = PHASE_STEPS[Math.min(PHASE_STEPS.length - 1, idx + 1)];
    await updateElectionPhase(id, next.slug);
    setElections((prev) => prev.map((e) => (e.id === id ? { ...e, phase: next.slug } : e)));
    toast.success(`Election moved to ${next.label} & synced with Student Governance`);
  };

  const handleCreateElection = async (e: FormEvent) => {
    e.preventDefault();
    if (!newElection.title.trim()) return toast.error("Enter sector name.");
    const uniId = profile?.university_id || "astu";
    const created = await saveElection({
      universityId: uniId,
      sectorSlug: newElection.sectorSlug,
      title: `${newElection.title.trim()} ${division === "sisters" ? "Amirah" : "Amir"}`,
      division,
      votingDate: newElection.date,
      createdBy: user?.id ?? null,
    });
    setElections((prev) => [created, ...prev]);
    toast.success("Official election form created & synced to Student Governance");
    setElectionModal(false);
  };

  const handleAddCandidate = async (e: FormEvent) => {
    e.preventDefault();
    if (!candidateElectionId || !newCandidate.fullName.trim()) {
      return toast.error("Enter nominee name.");
    }
    const cand = await addElectionCandidate({
      electionId: candidateElectionId,
      fullName: newCandidate.fullName.trim(),
      department: newCandidate.department,
      manifesto: newCandidate.manifesto.trim() || "Committed to transparent campus service.",
    });
    setElections((prev) =>
      prev.map((el) =>
        el.id === candidateElectionId ? { ...el, candidates: [...el.candidates, cand] } : el
      )
    );
    toast.success("Verified nominee added to ballot");
    setNewCandidate({ fullName: "", department: "Software Engineering", manifesto: "" });
    setCandidateElectionId(null);
  };

  const toggleVolunteerApproval = async (volId: string) => {
    const target = volunteers.find((v) => v.id === volId);
    const nextVal = !target?.is_approved;
    if (isSupabaseConfigured && profile?.university_id && !volId.startsWith("v-")) {
      await untypedSupabase.from("khadim_registrations").update({ is_approved: nextVal }).eq("id", volId);
    }
    setVolunteers((prev) =>
      prev.map((v) => (v.id === volId ? { ...v, is_approved: nextVal } : v))
    );
    toast.success(nextVal ? "Volunteer approved for scheduling" : "Volunteer paused");
  };

  const handleGenerateSchedule = async () => {
    if (schedRoles.length === 0) return toast.error("Select at least one volunteer duty role.");
    setScheduling(true);
    try {
      const uniId = profile?.university_id || "astu";
      const pool = divisionVolunteers.map((v) => ({ ...v, university_id: uniId }));
      const plan = generateFairKhadimSchedule({
        universityId: uniId,
        volunteers: pool,
        startDate: schedStartDate,
        daysCount: Math.max(1, Number(schedDays) || 3),
        roles: schedRoles,
        mealType: schedMealType,
        maxPerRolePerDay: Math.max(1, Number(schedMaxPerRole) || 1),
      });

      if (plan.length === 0) {
        return toast.error("No approved volunteers available in this division.");
      }

      if (isSupabaseConfigured && profile?.university_id && plan.some((p) => !p.khadim_id.startsWith("v-"))) {
        const dbRows = plan.filter((p) => !p.khadim_id.startsWith("v-"));
        if (dbRows.length > 0) {
          await untypedSupabase.from("khadim_schedule").insert(dbRows);
        }
      }

      setGeneratedShifts(plan);
      toast.success(`Generated ${plan.length} fair shifts with daily limits`);
    } finally {
      setScheduling(false);
    }
  };

  const advanceGrievance = (id: string) => {
    setGrievances((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g;
        const next: CommitteeGrievance["status"] =
          g.status === "Pending" ? "Under Review" : "Resolved";
        return { ...g, status: next };
      })
    );
    toast.success("Grievance ticket updated");
  };

  const handleSubmitGrievance = async (e: FormEvent) => {
    e.preventDefault();
    if (!newGrievance.subject.trim()) return toast.error("Enter grievance subject.");
    if (isSupabaseConfigured && user?.id && profile?.university_id) {
      await untypedSupabase.from("service_requests").insert({
        university_id: profile.university_id,
        user_id: user.id,
        service: newGrievance.category,
        kind: "grievance",
        subject: newGrievance.subject.trim(),
        details: newGrievance.note.trim() || "Logged by committee intake desk.",
        status: "pending",
      });
    }
    setGrievances((prev) => [
      {
        id: `GR-${Math.floor(200 + Math.random() * 700)}`,
        division,
        subject: newGrievance.subject.trim(),
        category: newGrievance.category,
        submitted: new Date().toISOString().slice(0, 10),
        status: "Pending",
        note: newGrievance.note.trim() || "Logged by committee intake desk.",
      },
      ...prev,
    ]);
    toast.success("Case recorded in committee grievance queue");
    setNewGrievance({ subject: "", category: "Safety & Privacy", note: "" });
    setGrievanceModal(false);
  };

  const handlePublishAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!newAnnounce.title.trim() || !newAnnounce.body.trim()) {
      return toast.error("Enter announcement title and details.");
    }
    const uniId = profile?.university_id || "astu";
    if (isSupabaseConfigured && user?.id && profile?.university_id) {
      await untypedSupabase.from("announcements").insert({
        title: newAnnounce.title.trim(),
        body: newAnnounce.body.trim(),
        audience: division,
        pinned: newAnnounce.pinned,
        university_id: profile.university_id,
        created_by: user.id,
      });
    }
    await publishPortalNews({
      universityId: uniId,
      title: newAnnounce.title.trim(),
      summary: newAnnounce.body.trim(),
      category: "Governance",
      isFeatured: newAnnounce.pinned,
      authorId: user?.id ?? null,
    });
    setAnnouncements((prev) => [
      {
        id: `ca-${Date.now()}`,
        title: newAnnounce.title.trim(),
        body: newAnnounce.body.trim(),
        date: new Date().toISOString().slice(0, 10),
        pinned: newAnnounce.pinned,
      },
      ...prev,
    ]);
    toast.success("Official committee announcement published & synced to Student News");
    setNewAnnounce({ title: "", body: "", pinned: false });
    setAnnounceModal(false);
  };

  const handleRecordDecision = async (e: FormEvent) => {
    e.preventDefault();
    if (!newDecision.title.trim()) return toast.error("Enter decision title.");
    const vFor = Math.max(0, Number(newDecision.votesFor) || 0);
    const vAgainst = Math.max(0, Number(newDecision.votesAgainst) || 0);
    const outcome = vFor >= vAgainst ? "Passed" : "Tabled";

    if (isSupabaseConfigured && user?.id && profile?.university_id) {
      await untypedSupabase.from("committee_decisions").insert({
        university_id: profile.university_id,
        committee_slug: committeeSlug,
        division,
        title: newDecision.title.trim(),
        summary: newDecision.summary.trim() || "Approved during formal committee session.",
        votes_for: vFor,
        votes_against: vAgainst,
        outcome,
        created_by: user.id,
      });
    }

    setDecisions((prev) => [
      {
        id: `dec-${Date.now()}`,
        title: newDecision.title.trim(),
        date: new Date().toISOString().slice(0, 10),
        summary: newDecision.summary.trim() || "Approved during formal committee session.",
        votesFor: vFor,
        votesAgainst: vAgainst,
        outcome,
      },
      ...prev,
    ]);
    toast.success("Committee resolution logged");
    setNewDecision({ title: "", summary: "", votesFor: "10", votesAgainst: "0" });
    setDecisionModal(false);
  };

  const handleSignOffSectorReport = async (reportId: string) => {
    await reviewSectorReport({
      id: reportId,
      status: "reviewed",
      notes: "Audited and signed off by Oversight Committee.",
      reviewerId: user?.id ?? null,
    });
    setSectorReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? { ...r, review_status: "reviewed", reviewer_notes: "Audited and signed off by Oversight Committee." }
          : r
      )
    );
    toast.success("Sector report signed off");
  };

  return (
    <AppLayout>
      <SEO
        title="Committee Portal | ASTU Muslim Jemea"
        description="Separate Brothers & Sisters committee management: hierarchical leadership & team roles, elections, Khadim scheduling, grievances, and oversight."
        path="/portal/committee"
      />
      <div className="w-full max-w-6xl mx-auto p-3 md:p-5 space-y-5">
        <PortalHeroBanner
          portalLabel="Shura & Committee Portal"
          title="Governance, Khadim Shifts & Oversight"
          subtitle="Independent hierarchical committee units with Brothers & Sisters parallel councils, transparent sector elections synced to Student Governance, and fair Khadim shift scheduling."
          icon={Vote}
          metrics={[
            { label: "Active Elections", value: divisionElections.length, hint: `${division} ballots` },
            { label: "Approved Khadims", value: volunteers.filter((v) => v.is_approved).length, hint: "Fair shift pool" },
            { label: "Open Grievances", value: openGrievances, hint: "Confidential queue" },
            { label: "Sector Audits", value: sectorReports.length, hint: "Live from Amirs" },
          ]}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {canReturnToDirectory && (
                <Button
                  asChild
                  size="sm"
                  variant="secondary"
                  className="h-9 text-xs bg-white/15 hover:bg-white/25 text-white border border-white/20 whitespace-nowrap"
                >
                  <Link to="/admin?tab=directory" className="gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5" /> Portal Directory
                  </Link>
                </Button>
              )}
              <div className="inline-flex items-center gap-1 rounded-xl border border-white/25 bg-white/10 p-1">
                <button
                  type="button"
                  onClick={() => setDivision("brothers")}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap",
                    division === "brothers"
                      ? "bg-white text-emerald-950"
                      : "text-white/85 hover:text-white"
                  )}
                >
                  Brothers Committee
                </button>
                <button
                  type="button"
                  onClick={() => setDivision("sisters")}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap",
                    division === "sisters"
                      ? "bg-white text-emerald-950"
                      : "text-white/85 hover:text-white"
                  )}
                >
                  Sisters Committee
                </button>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setAnnounceModal(true)}
                className="h-9 text-xs bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-semibold whitespace-nowrap gap-1.5"
              >
                <Megaphone className="h-3.5 w-3.5" /> Official Notice
              </Button>
            </div>
          }
        />

        {/* Committee Unit Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-2.5">
          <span className="font-body text-xs text-muted-foreground px-1">Active Committee Unit:</span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { slug: "election", label: "Election & Shura" },
                { slug: "khadim", label: "Khadim Service" },
                { slug: "welfare", label: "Grievance & Oversight" },
                { slug: "audit", label: "Shura Audit & Compliance" },
                { slug: "ethics", label: "Ethics & Arbitration" },
              ] as const
            ).map((u) => (
              <Button
                key={u.slug}
                type="button"
                size="sm"
                variant={committeeSlug === u.slug ? "default" : "outline"}
                onClick={() => selectCommitteeUnit(u.slug)}
                className="h-7 text-xs"
              >
                {u.label}
              </Button>
            ))}
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-4">
          <TabsList className="w-full flex flex-wrap sm:grid sm:grid-cols-6 h-auto gap-1 p-1 bg-secondary/60">
            <TabsTrigger value="elections" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <Vote className="h-3.5 w-3.5" /> Elections
            </TabsTrigger>
            <TabsTrigger value="khadims" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <HandHeart className="h-3.5 w-3.5" /> Khadims
            </TabsTrigger>
            <TabsTrigger value="grievances" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <AlertTriangle className="h-3.5 w-3.5" /> Grievances
            </TabsTrigger>
            <TabsTrigger value="oversight" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <Eye className="h-3.5 w-3.5" /> Decisions &amp; Audits
            </TabsTrigger>
            <TabsTrigger value="team" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <Users className="h-3.5 w-3.5" /> Team &amp; Roles
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <BarChart3 className="h-3.5 w-3.5" /> Analytics
            </TabsTrigger>
          </TabsList>

          {/* 1. ELECTIONS */}
          <TabsContent value="elections" className="space-y-4 mt-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold capitalize">
                  {division} Sector Elections (Synced to Student Governance)
                </h2>
                <p className="font-body text-xs text-muted-foreground">
                  Verified anonymous voting with duplicate-ballot prevention and live sector tallies.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={!canManageElections}
                onClick={() => setElectionModal(true)}
                className="h-8 text-xs gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" /> Prepare Election Form
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {divisionElections.map((el) => {
                const tally = tallySectorElection(
                  el.candidates.map((c) => ({
                    id: c.id,
                    name: c.full_name,
                    department: c.department,
                    votes: c.vote_count,
                    verifiedIdentity: c.verified_identity,
                  }))
                );
                const phaseLabel = PHASE_STEPS.find((p) => p.slug === el.phase)?.label ?? el.phase;
                return (
                  <Card key={el.id} className="border border-border bg-card">
                    <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2 space-y-0">
                      <div>
                        <CardTitle className="font-display text-base">{el.title}</CardTitle>
                        <p className="font-body text-xs text-muted-foreground mt-0.5 tabular-nums">
                          Voting: {el.voting_date} · {tally.totalVotes} verified votes
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={!canManageElections}
                          onClick={() => setCandidateElectionId(el.id)}
                          className="h-7 text-[11px] gap-1"
                        >
                          <UserPlus className="h-3 w-3" /> Nominee
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!canManageElections}
                          onClick={() => void advanceElectionPhase(el.id)}
                          className="h-7 text-[11px] shrink-0"
                        >
                          {phaseLabel} →
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 pt-2">
                      {tally.unverifiedCandidates > 0 && (
                        <p className="text-xs text-destructive flex items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {tally.unverifiedCandidates} candidate(s) awaiting ID verification.
                        </p>
                      )}
                      {tally.rows.map((cand) => (
                        <div key={cand.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-body">
                            <span className="font-medium flex items-center gap-1.5">
                              {cand.name}
                              {cand.verifiedIdentity && (
                                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                              )}
                              <span className="text-muted-foreground">({cand.department})</span>
                            </span>
                            <span className="tabular-nums font-semibold">
                              {cand.votes} ({cand.sharePercent}%)
                            </span>
                          </div>
                          <Progress value={cand.sharePercent} className="h-1.5" />
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* 2. KHADIMS MANAGEMENT & FAIR SCHEDULER */}
          <TabsContent value="khadims" className="space-y-4 mt-0">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <Card className="lg:col-span-5 border border-border bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="font-display text-base flex items-center gap-2">
                    <Shuffle className="h-4 w-4 text-primary" /> Fair Randomized Shift Generator
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Start Date</Label>
                      <Input type="date" value={schedStartDate} onChange={(e) => setSchedStartDate(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Days to Schedule</Label>
                      <Input type="number" min={1} max={30} value={schedDays} onChange={(e) => setSchedDays(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Meal Session</Label>
                      <Select value={schedMealType} onValueChange={(v) => setSchedMealType(v as "iftar" | "suhoor" | "both")}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="iftar">Iftar Only</SelectItem>
                          <SelectItem value="suhoor">Suhoor Only</SelectItem>
                          <SelectItem value="both">Iftar &amp; Suhoor</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Max per Role / Day</Label>
                      <Input type="number" min={1} max={10} value={schedMaxPerRole} onChange={(e) => setSchedMaxPerRole(e.target.value)} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Volunteer Roles</Label>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {SERVICE_ROLES.slice(0, 6).map((role) => {
                        const checked = schedRoles.includes(role.id);
                        return (
                          <label key={role.id} className="flex items-center gap-2 text-xs font-body cursor-pointer">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(v) =>
                                setSchedRoles((prev) =>
                                  v ? [...prev, role.id] : prev.filter((r) => r !== role.id)
                                )
                              }
                            />
                            <span className="truncate">{role.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <Button
                    type="button"
                    disabled={scheduling || !canManageKhadims}
                    onClick={() => void handleGenerateSchedule()}
                    className="w-full h-9 text-xs gap-1.5"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    {scheduling ? "Assigning Fairly…" : `Generate Fair ${division} Roster`}
                  </Button>
                </CardContent>
              </Card>

              <Card className="lg:col-span-7 border border-border bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="font-display text-base capitalize">
                    {division} Volunteer Pool ({divisionVolunteers.length}) &amp; Calendar
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2">
                    {divisionVolunteers.map((v) => (
                      <div key={v.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                        <div className="min-w-0">
                          <p className="font-body text-sm font-medium truncate">{v.displayName}</p>
                          <p className="font-body text-[11px] text-muted-foreground">
                            Preferred: {(v.preferred_roles ?? []).join(", ") || "Any duty"}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          disabled={!canManageKhadims}
                          variant={v.is_approved ? "default" : "outline"}
                          onClick={() => void toggleVolunteerApproval(v.id)}
                          className="h-7 text-[11px] shrink-0"
                        >
                          {v.is_approved ? "Approved ✓" : "Approve"}
                        </Button>
                      </div>
                    ))}
                  </div>

                  {generatedShifts.length > 0 && (
                    <div className="pt-3 border-t border-border space-y-2">
                      <p className="font-body text-xs font-semibold text-primary">
                        Assigned Fair Shift Calendar ({generatedShifts.length} shifts)
                      </p>
                      <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                        {generatedShifts.map((s, i) => (
                          <div key={`${s.khadim_id}-${s.assigned_date}-${i}`} className="flex items-center justify-between text-xs font-body rounded-md bg-secondary/40 px-2.5 py-1.5">
                            <span className="font-medium">{volunteerNameById.get(s.khadim_id) || "Volunteer"}</span>
                            <span className="text-muted-foreground capitalize">
                              {s.assigned_date} · {s.assigned_role.replace("_", " ")} ({s.meal_type})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* 3. GRIEVANCES */}
          <TabsContent value="grievances" className="space-y-3 mt-0">
            <div className="flex items-center justify-between">
              <p className="font-body text-xs text-muted-foreground">
                Confidential {division} student grievance queue routed directly to {division} committee leads.
              </p>
              <Button
                type="button"
                size="sm"
                disabled={!canManageGrievances}
                onClick={() => setGrievanceModal(true)}
                className="h-8 text-xs gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" /> Log Grievance
              </Button>
            </div>
            <div className="space-y-2.5">
              {divisionGrievances.map((g) => (
                <Card key={g.id} className="border border-border bg-card">
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                        <span className="font-mono font-semibold text-primary">{g.id}</span>
                        <span>· {g.category}</span>
                        <span>· {g.submitted}</span>
                      </div>
                      <p className="font-body text-sm font-semibold">{g.subject}</p>
                      <p className="font-body text-xs text-muted-foreground">{g.note}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canManageGrievances}
                      variant={g.status === "Resolved" ? "outline" : "default"}
                      onClick={() => advanceGrievance(g.id)}
                      className="h-8 text-xs shrink-0"
                    >
                      {g.status === "Resolved" ? "Resolved ✓" : `${g.status} →`}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* 4. DECISIONS, SECTOR OVERSIGHT REVIEWS & ANNOUNCEMENTS */}
          <TabsContent value="oversight" className="space-y-4 mt-0">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="border border-border bg-card">
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <CardTitle className="font-display text-base flex items-center gap-2">
                    <Shield className="h-4 w-4 text-primary" /> Shura &amp; Committee Decisions
                  </CardTitle>
                  <Button type="button" size="sm" variant="outline" onClick={() => setDecisionModal(true)} className="h-7 text-xs">
                    Log Decision
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {decisions.map((d) => (
                    <div key={d.id} className="rounded-lg border border-border p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-body text-sm font-semibold">{d.title}</p>
                        <span className="text-[11px] font-medium text-primary shrink-0">{d.outcome}</span>
                      </div>
                      <p className="font-body text-xs text-muted-foreground">{d.summary}</p>
                      <p className="font-body text-[11px] text-muted-foreground tabular-nums">
                        {d.date} · Votes: {d.votesFor} For / {d.votesAgainst} Against
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border border-border bg-card">
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <CardTitle className="font-display text-base flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" /> Live Amir Sector Audits &amp; Notices
                  </CardTitle>
                  <Button type="button" size="sm" variant="outline" onClick={() => setAnnounceModal(true)} className="h-7 text-xs">
                    Post Notice
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {sectorReports.map((rep) => (
                    <div key={rep.id} className="rounded-lg border border-border p-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-body text-sm font-medium capitalize">
                            {rep.sector_slug} ({rep.division}) — {rep.title}
                          </p>
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {rep.review_status.replace("_", " ")}
                          </Badge>
                        </div>
                        <p className="font-body text-xs text-muted-foreground mt-0.5">{rep.summary}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={!canReviewReports}
                        variant={rep.review_status === "reviewed" ? "outline" : "default"}
                        onClick={() => void handleSignOffSectorReport(rep.id)}
                        className="h-7 text-[11px] shrink-0"
                      >
                        {rep.review_status === "reviewed" ? "Signed Off ✓" : "Sign Off"}
                      </Button>
                    </div>
                  ))}

                  {announcements.map((a) => (
                    <div key={a.id} className="rounded-lg border border-border bg-secondary/25 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-body text-xs font-semibold">{a.title}</p>
                        {a.pinned && <span className="text-[10px] text-primary font-semibold">Pinned</span>}
                      </div>
                      <p className="font-body text-xs text-muted-foreground mt-0.5">{a.body}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* 5. COMMITTEE TEAM & LEADERSHIP ROLES */}
          <TabsContent value="team" className="space-y-4 mt-0">
            <PortalAccountManager
              portalKind="committee"
              fixedUnitSlug={committeeSlug}
              fixedDivision={division}
              title={`Committee Team & Roles (${committeeSlug.toUpperCase()} · ${division})`}
              subtitle="Cleanly separated from Amir sector leadership: supports 5 primary committee accounts (expandable when needed) with distinct committee governance roles."
            />
          </TabsContent>

          {/* 6. ANALYTICS */}
          <TabsContent value="analytics" className="mt-0">
            <AnalyticsDashboard scope="university" />
          </TabsContent>
        </Tabs>
      </div>

      {/* Create Election Modal */}
      <Dialog open={electionModal} onOpenChange={setElectionModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Prepare Official Election</DialogTitle>
            <DialogDescription>Creates a gender-segregated sector ballot synced live with Student Governance.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateElection} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Sector</Label>
              <Select
                value={newElection.sectorSlug}
                onValueChange={(v) =>
                  setNewElection((p) => ({
                    ...p,
                    sectorSlug: v,
                    title: `${v.charAt(0).toUpperCase() + v.slice(1)} Sector`,
                  }))
                }
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="main">Main Sector</SelectItem>
                  <SelectItem value="qiraat">Qira&apos;at Sector</SelectItem>
                  <SelectItem value="academic">Academic Sector</SelectItem>
                  <SelectItem value="financial">Financial Sector</SelectItem>
                  <SelectItem value="social">Social Sector</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Voting Date</Label>
              <Input type="date" value={newElection.date} onChange={(e) => setNewElection((p) => ({ ...p, date: e.target.value }))} required />
            </div>
            <Button type="submit" className="w-full h-9 text-xs">Open Nominations</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Nominee Modal */}
      <Dialog open={Boolean(candidateElectionId)} onOpenChange={(v) => { if (!v) setCandidateElectionId(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Add Verified Nominee</DialogTitle>
            <DialogDescription>Adds a student-ID-verified nominee directly to the election ballot.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCandidate} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Candidate Name</Label>
              <Input
                required
                value={newCandidate.fullName}
                onChange={(e) => setNewCandidate((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="e.g. Br. Omar H."
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Department</Label>
              <Input
                value={newCandidate.department}
                onChange={(e) => setNewCandidate((p) => ({ ...p, department: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Platform / Manifesto</Label>
              <Textarea
                rows={2}
                value={newCandidate.manifesto}
                onChange={(e) => setNewCandidate((p) => ({ ...p, manifesto: e.target.value }))}
              />
            </div>
            <Button type="submit" className="w-full h-9 text-xs">Add to Ballot</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Log Grievance Modal */}
      <Dialog open={grievanceModal} onOpenChange={setGrievanceModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Log Student Grievance</DialogTitle>
            <DialogDescription>Recorded under confidential {division} committee tracking.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitGrievance} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Subject</Label>
              <Input value={newGrievance.subject} onChange={(e) => setNewGrievance((p) => ({ ...p, subject: e.target.value }))} required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Category</Label>
              <Select
                value={newGrievance.category}
                onValueChange={(v) => setNewGrievance((p) => ({ ...p, category: v }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["Safety & Privacy", "Café & Meal Card", "Academic / Facility", "Group Schedule"].map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Case Notes</Label>
              <Textarea rows={2} value={newGrievance.note} onChange={(e) => setNewGrievance((p) => ({ ...p, note: e.target.value }))} />
            </div>
            <Button type="submit" className="w-full h-9 text-xs">Submit Case</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Official Committee Announcement Modal */}
      <Dialog open={announceModal} onOpenChange={setAnnounceModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Publish Committee Announcement</DialogTitle>
            <DialogDescription>Synced live to Student News &amp; Events.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePublishAnnouncement} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Headline</Label>
              <Input value={newAnnounce.title} onChange={(e) => setNewAnnounce((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Message</Label>
              <Textarea rows={3} value={newAnnounce.body} onChange={(e) => setNewAnnounce((p) => ({ ...p, body: e.target.value }))} required />
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <Checkbox checked={newAnnounce.pinned} onCheckedChange={(v) => setNewAnnounce((p) => ({ ...p, pinned: Boolean(v) }))} />
              <span>Pin &amp; feature announcement</span>
            </label>
            <Button type="submit" className="w-full h-9 text-xs">Publish Announcement</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Decision Modal */}
      <Dialog open={decisionModal} onOpenChange={setDecisionModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Log Committee Decision</DialogTitle>
            <DialogDescription>Record official Shura vote tally and resolution outcome.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRecordDecision} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Motion Title</Label>
              <Input value={newDecision.title} onChange={(e) => setNewDecision((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Votes For</Label>
                <Input type="number" min={0} value={newDecision.votesFor} onChange={(e) => setNewDecision((p) => ({ ...p, votesFor: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Votes Against</Label>
                <Input type="number" min={0} value={newDecision.votesAgainst} onChange={(e) => setNewDecision((p) => ({ ...p, votesAgainst: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Summary</Label>
              <Textarea rows={2} value={newDecision.summary} onChange={(e) => setNewDecision((p) => ({ ...p, summary: e.target.value }))} />
            </div>
            <Button type="submit" className="w-full h-9 text-xs">Save Resolution</Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
