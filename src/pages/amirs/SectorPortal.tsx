import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams, Link, Navigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { SEO } from "@/components/SEO";
import { PortalHeroBanner } from "@/components/portals/PortalHeroBanner";
import { PortalAccountManager } from "@/components/portals/PortalAccountManager";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  ArrowLeft,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  DollarSign,
  FileText,
  GraduationCap,
  HeartHandshake,
  Layers,
  MapPin,
  Newspaper,
  Plus,
  Search,
  Shield,
  Star,
  Users,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import {
  hasUnitAccess,
  hasUnitPermission,
  isGeneralAmirUser,
  normalizeUnitSlug,
} from "@/lib/portalRBAC";
import {
  createAcademicProgram,
  createFinancialCampaign,
  createIslamicResource,
  createLedgerEntry,
  createWelfareItem,
  fetchAcademicPrograms,
  fetchFinancialData,
  fetchIslamicResources,
  fetchPortalNews,
  fetchSectorDirectives,
  fetchSectorReports,
  fetchWelfareItems,
  PORTAL_DATA_SYNC_EVENT,
  publishPortalNews,
  submitSectorReport,
  updateDirectiveStatus,
  updateWelfareStatus,
  type AcademicProgramItem,
  type FinancialCampaignItem,
  type FinancialLedgerItem,
  type IslamicResourceItem,
  type PortalNewsItem,
  type SectorDirectiveRow,
  type SectorReportRow,
  type WelfareItemRow,
} from "@/lib/portalDataStore";
import {
  resolveAmirSector,
  type AmirSectorKey,
  type SectorProgramItem,
  type SectorTaskItem,
} from "@/lib/portalWorkflows";
import { cn } from "@/lib/utils";

const SECTOR_ICONS: Record<AmirSectorKey, LucideIcon> = {
  main: Star,
  academic: GraduationCap,
  crowd: Shield,
  financial: DollarSign,
  social: Users,
  qiraat: BookOpen,
};

const ALL_SECTORS: { key: AmirSectorKey; label: string }[] = [
  { key: "main", label: "Main" },
  { key: "academic", label: "Academic" },
  { key: "crowd", label: "Crowd" },
  { key: "financial", label: "Financial" },
  { key: "social", label: "Social" },
  { key: "qiraat", label: "Qira'at" },
];

export default function SectorPortal() {
  const { sector } = useParams<{ sector: string }>();
  const navigate = useNavigate();
  const { user, profile, rbac } = useAuth();
  const uniId = profile?.university_id || "astu";

  const base = resolveAmirSector(sector);
  const unitSlug = normalizeUnitSlug(sector);
  const SectorIcon = SECTOR_ICONS[base.key];

  const isGenAmir = isGeneralAmirUser(rbac);
  const canAccessThisSector = hasUnitAccess(rbac, "amir_sector", unitSlug, base.division);
  const canManagePrograms = hasUnitPermission(rbac, "amir_sector", unitSlug, "manage_programs", base.division);
  const canPublish = hasUnitPermission(rbac, "amir_sector", unitSlug, "publish_content", base.division);
  const canSubmitReports = hasUnitPermission(rbac, "amir_sector", unitSlug, "submit_reports", base.division);
  const canManageFinance = hasUnitPermission(rbac, "amir_sector", unitSlug, "manage_finance", base.division);

  const [tasks, setTasks] = useState<SectorTaskItem[]>(base.tasks);
  const [programs, setPrograms] = useState<SectorProgramItem[]>(base.programs);
  const [directives, setDirectives] = useState<SectorDirectiveRow[]>([]);
  const [reports, setReports] = useState<SectorReportRow[]>([]);

  // Distinct domain operations synced live with Student Portal pages
  const [islamicItems, setIslamicItems] = useState<IslamicResourceItem[]>([]);
  const [academicItems, setAcademicItems] = useState<AcademicProgramItem[]>([]);
  const [financialData, setFinancialData] = useState<{
    campaigns: FinancialCampaignItem[];
    ledger: FinancialLedgerItem[];
  }>({ campaigns: [], ledger: [] });
  const [welfareItems, setWelfareItems] = useState<WelfareItemRow[]>([]);
  const [newsItems, setNewsItems] = useState<PortalNewsItem[]>([]);

  // Dialogs
  const [taskModal, setTaskModal] = useState(false);
  const [taskForm, setTaskForm] = useState({ title: "", priority: "high" as "high" | "medium" | "low", due: "This Friday", assignee: base.headName });

  const [programModal, setProgramModal] = useState(false);
  const [programForm, setProgramForm] = useState({ title: "", schedule: "", location: "", metricLabel: "Target", metricValue: "30 students" });

  const [reportModal, setReportModal] = useState(false);
  const [reportForm, setReportForm] = useState({ title: "", summary: "" });

  // Specialized creation forms per sector
  const [qiraatForm, setQiraatForm] = useState({
    kind: "challenge" as IslamicResourceItem["kind"],
    title: "",
    author_or_speaker: base.headName,
    category: "Tajweed",
    description: "",
    duration_or_pages: "14 days",
    xp_reward: "120",
    schedule_label: "Daily",
    location: "ASTU Masjid",
  });

  const [academicForm, setAcademicForm] = useState({
    kind: "tutoring" as AcademicProgramItem["kind"],
    title: "",
    instructor: base.headName,
    subject: "Mathematics",
    level_label: "Year 1",
    schedule_label: "Mon/Wed · 4:00 PM",
    location: "Block 513",
    spots_label: "0 / 15",
    pages_count: "24",
  });

  const [campaignForm, setCampaignForm] = useState({ name: "", description: "", goalAmount: "25000", category: "ramadan" });
  const [ledgerForm, setLedgerForm] = useState({
    campaignSlug: "ramadan",
    entryType: "meal_card_aid" as FinancialLedgerItem["entry_type"],
    title: "",
    amount: "",
    notes: "",
  });

  const [welfareForm, setWelfareForm] = useState({
    kind: "lost_found" as WelfareItemRow["kind"],
    title: "",
    description: "",
    location: "ASTU Masjid Courtyard",
    schedule_label: "Daily · 12:30 PM",
  });

  const [newsForm, setNewsForm] = useState({ title: "", summary: "", category: "General", isFeatured: false });

  const loadSyncedOperations = useCallback(async () => {
    const [dirRows, repRows, qRows, aRows, fData, wRows, nRows] = await Promise.all([
      fetchSectorDirectives(uniId, unitSlug),
      fetchSectorReports(uniId, unitSlug),
      fetchIslamicResources(uniId),
      fetchAcademicPrograms(uniId),
      fetchFinancialData(uniId),
      fetchWelfareItems(uniId),
      fetchPortalNews(uniId),
    ]);
    setDirectives(dirRows);
    setReports(repRows);
    setIslamicItems(qRows);
    setAcademicItems(aRows);
    setFinancialData(fData);
    setWelfareItems(wRows);
    setNewsItems(nRows);
  }, [uniId, unitSlug]);

  useEffect(() => {
    const resolved = resolveAmirSector(sector);
    setTasks(resolved.tasks);
    setPrograms(resolved.programs);
    void loadSyncedOperations();

    const handler = () => void loadSyncedOperations();
    if (typeof window !== "undefined") {
      window.addEventListener(PORTAL_DATA_SYNC_EVENT, handler);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener(PORTAL_DATA_SYNC_EVENT, handler);
      }
    };
  }, [sector, loadSyncedOperations]);

  if (isSupabaseConfigured && user && !canAccessThisSector) {
    return <Navigate to="/portal/amirs" replace />;
  }

  const switchSector = (nextKey: AmirSectorKey) => {
    const suffix = base.division === "sisters" ? "-s" : "";
    navigate(`/portal/amirs/${nextKey}${suffix}`);
  };

  const toggleDivision = (div: "brothers" | "sisters") => {
    const nextSlug = div === "sisters" ? `${base.key}-s` : base.key;
    navigate(`/portal/amirs/${nextSlug}`);
  };

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status:
                t.status === "pending"
                  ? "in-progress"
                  : t.status === "in-progress"
                    ? "completed"
                    : "pending",
            }
          : t
      )
    );
  };

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return toast.error("Enter a task title.");
    setTasks((prev) => [
      {
        id: `${base.key}-t-${Date.now()}`,
        title: taskForm.title.trim(),
        status: "pending",
        priority: taskForm.priority,
        due: taskForm.due.trim() || "Upcoming",
        assignee: taskForm.assignee.trim() || base.headName,
      },
      ...prev,
    ]);
    toast.success("Sector task added");
    setTaskForm({ title: "", priority: "high", due: "This Friday", assignee: base.headName });
    setTaskModal(false);
  };

  const handleAddProgram = (e: FormEvent) => {
    e.preventDefault();
    if (!programForm.title.trim()) return toast.error("Enter a program title.");
    setPrograms((prev) => [
      {
        id: `${base.key}-p-${Date.now()}`,
        title: programForm.title.trim(),
        schedule: programForm.schedule.trim() || "Weekly",
        location: programForm.location.trim() || "ASTU Campus",
        metricLabel: programForm.metricLabel.trim() || "Target",
        metricValue: programForm.metricValue.trim() || "Active",
        status: "upcoming",
      },
      ...prev,
    ]);
    toast.success("Program added to sector calendar");
    setProgramForm({ title: "", schedule: "", location: "", metricLabel: "Target", metricValue: "30 students" });
    setProgramModal(false);
  };

  const handleAddReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!reportForm.title.trim() || !reportForm.summary.trim()) {
      return toast.error("Complete both title and summary.");
    }
    const created = await submitSectorReport({
      universityId: uniId,
      sectorSlug: unitSlug,
      division: base.division,
      title: reportForm.title.trim(),
      summary: reportForm.summary.trim(),
      authorName: profile?.full_name || base.headName,
      authorId: user?.id ?? null,
    });
    setReports((prev) => [created, ...prev]);
    toast.success("Report submitted to General Amir & Committee Oversight");
    setReportForm({ title: "", summary: "" });
    setReportModal(false);
  };

  const handlePublishQiraat = async (e: FormEvent) => {
    e.preventDefault();
    if (!qiraatForm.title.trim()) return toast.error("Enter a title.");
    await createIslamicResource({
      universityId: uniId,
      kind: qiraatForm.kind,
      division: base.division,
      title: qiraatForm.title.trim(),
      author_or_speaker: qiraatForm.author_or_speaker.trim() || base.headName,
      category: qiraatForm.category,
      description: qiraatForm.description.trim() || "Published by Qira'at Sector.",
      duration_or_pages: qiraatForm.duration_or_pages,
      xp_reward: Number(qiraatForm.xp_reward) || 50,
      schedule_label: qiraatForm.schedule_label,
      location: qiraatForm.location,
      status: "active",
      createdBy: user?.id ?? null,
    });
    toast.success("Published to Student Resources & Challenges");
    setQiraatForm((p) => ({ ...p, title: "", description: "" }));
    void loadSyncedOperations();
  };

  const handlePublishAcademic = async (e: FormEvent) => {
    e.preventDefault();
    if (!academicForm.title.trim()) return toast.error("Enter a session or material title.");
    await createAcademicProgram({
      universityId: uniId,
      kind: academicForm.kind,
      division: base.division,
      title: academicForm.title.trim(),
      instructor: academicForm.instructor.trim() || base.headName,
      subject: academicForm.subject,
      level_label: academicForm.level_label,
      schedule_label: academicForm.schedule_label,
      location: academicForm.location,
      spots_label: academicForm.spots_label,
      pages_count: academicForm.kind === "material" ? Number(academicForm.pages_count) || 20 : null,
      status: academicForm.kind === "exam" ? "upcoming" : "active",
      createdBy: user?.id ?? null,
    });
    toast.success("Synced live to Student Academic Portal");
    setAcademicForm((p) => ({ ...p, title: "" }));
    void loadSyncedOperations();
  };

  const handlePublishCampaign = async (e: FormEvent) => {
    e.preventDefault();
    if (!campaignForm.name.trim()) return toast.error("Enter campaign name.");
    await createFinancialCampaign({
      universityId: uniId,
      name: campaignForm.name.trim(),
      description: campaignForm.description.trim() || "Jemea community support campaign.",
      goalAmount: Number(campaignForm.goalAmount) || 10000,
      category: campaignForm.category,
      createdBy: user?.id ?? null,
    });
    toast.success("Campaign published to Student Donations Portal");
    setCampaignForm({ name: "", description: "", goalAmount: "25000", category: "ramadan" });
    void loadSyncedOperations();
  };

  const handleRecordLedger = async (e: FormEvent) => {
    e.preventDefault();
    if (!ledgerForm.title.trim() || !ledgerForm.amount) return toast.error("Enter title and amount.");
    await createLedgerEntry({
      universityId: uniId,
      campaignSlug: ledgerForm.campaignSlug,
      entryType: ledgerForm.entryType,
      title: ledgerForm.title.trim(),
      amount: Number(ledgerForm.amount) || 0,
      notes: ledgerForm.notes.trim() || "Verified disbursement.",
      division: base.division,
      recordedBy: user?.id ?? null,
    });
    toast.success("Financial Transparency Ledger updated");
    setLedgerForm((p) => ({ ...p, title: "", amount: "", notes: "" }));
    void loadSyncedOperations();
  };

  const handlePublishWelfare = async (e: FormEvent) => {
    e.preventDefault();
    if (!welfareForm.title.trim()) return toast.error("Enter title.");
    await createWelfareItem({
      universityId: uniId,
      kind: welfareForm.kind,
      division: base.division,
      title: welfareForm.title.trim(),
      description: welfareForm.description.trim() || "Posted by Social Sector.",
      location: welfareForm.location,
      schedule_label: welfareForm.schedule_label,
      status: welfareForm.kind === "lost_found" ? "open" : "active",
      createdBy: user?.id ?? null,
    });
    toast.success("Published to Student University Services & Social board");
    setWelfareForm((p) => ({ ...p, title: "", description: "" }));
    void loadSyncedOperations();
  };

  const handlePublishSectorNews = async (e: FormEvent) => {
    e.preventDefault();
    if (!newsForm.title.trim() || !newsForm.summary.trim()) return toast.error("Enter headline and summary.");
    await publishPortalNews({
      universityId: uniId,
      title: newsForm.title.trim(),
      summary: newsForm.summary.trim(),
      category: newsForm.category,
      isFeatured: newsForm.isFeatured,
      authorId: user?.id ?? null,
    });
    toast.success("Published to Student News & Events");
    setNewsForm({ title: "", summary: "", category: "General", isFeatured: false });
    void loadSyncedOperations();
  };

  const openTaskCount = tasks.filter((t) => t.status !== "completed").length + directives.filter((d) => d.status !== "completed").length;

  return (
    <AppLayout>
      <SEO
        title={`${base.title} (${base.divisionTitle}) | ASTU Muslim Jemea`}
        description={base.description}
        path={`/portal/amirs/${base.slug}`}
      />
      <div className="w-full max-w-6xl mx-auto p-3 md:p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {isGenAmir ? (
            <Button asChild variant="outline" size="sm" className="h-8 text-xs gap-1.5">
              <Link to="/portal/amirs">
                <ArrowLeft className="h-3.5 w-3.5" /> General Amir Hub
              </Link>
            </Button>
          ) : (
            <span className="font-body text-xs font-medium text-muted-foreground">
              Assigned Sector Workspace
            </span>
          )}

          {isGenAmir && (
            <div className="flex flex-wrap items-center gap-1.5">
              {ALL_SECTORS.map((s) => (
                <Button
                  key={s.key}
                  type="button"
                  size="sm"
                  variant={s.key === base.key ? "default" : "outline"}
                  onClick={() => switchSector(s.key)}
                  className="h-7 px-2.5 text-xs whitespace-nowrap"
                >
                  {s.label}
                </Button>
              ))}
            </div>
          )}
        </div>

        <PortalHeroBanner
          portalLabel={`${base.title} · ${base.divisionTitle}`}
          title={`${base.title} Workspace`}
          subtitle={base.description}
          icon={SectorIcon}
          metrics={[
            { label: `${base.headTitle} Lead`, value: base.headName, hint: base.divisionTitle },
            { label: "Open Tasks & Directives", value: openTaskCount, hint: "Tracked live" },
            { label: "Programs", value: programs.length, hint: "Active & upcoming" },
            { label: "Filed Reports", value: reports.length, hint: "Reviewed by General Amir" },
          ]}
          actions={
            isGenAmir ? (
              <div className="inline-flex items-center gap-1 rounded-xl border border-white/25 bg-white/10 p-1">
                <button
                  type="button"
                  onClick={() => toggleDivision("brothers")}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap",
                    base.division === "brothers"
                      ? "bg-white text-emerald-950"
                      : "text-white/85 hover:text-white"
                  )}
                >
                  Brothers
                </button>
                <button
                  type="button"
                  onClick={() => toggleDivision("sisters")}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap",
                    base.division === "sisters"
                      ? "bg-white text-emerald-950"
                      : "text-white/85 hover:text-white"
                  )}
                >
                  Sisters
                </button>
              </div>
            ) : undefined
          }
        />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {base.kpis.map((kpi) => (
            <Card key={kpi.label} className="border border-border bg-card">
              <CardContent className="p-3.5">
                <p className="font-body text-xs text-muted-foreground">{kpi.label}</p>
                <p className="font-display text-xl font-bold text-primary mt-1 tabular-nums">{kpi.value}</p>
                <p className="font-body text-[11px] text-muted-foreground mt-0.5">{kpi.hint}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs defaultValue="operations" className="w-full space-y-4">
          <TabsList className="w-full flex flex-wrap sm:grid sm:grid-cols-5 h-auto gap-1 p-1 bg-secondary/60">
            <TabsTrigger value="operations" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <Layers className="h-3.5 w-3.5" /> Sector Operations
            </TabsTrigger>
            <TabsTrigger value="tasks" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <ClipboardList className="h-3.5 w-3.5" /> Directives &amp; Tasks
            </TabsTrigger>
            <TabsTrigger value="programs" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <Calendar className="h-3.5 w-3.5" /> Programs
            </TabsTrigger>
            <TabsTrigger value="members" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <Users className="h-3.5 w-3.5" /> Leadership &amp; Team
            </TabsTrigger>
            <TabsTrigger value="reports" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <BarChart3 className="h-3.5 w-3.5" /> Reports
            </TabsTrigger>
          </TabsList>

          {/* 1. DISTINCT SECTOR OPERATIONS SYNCED TO STUDENT PORTAL */}
          <TabsContent value="operations" className="space-y-4 mt-0">
            {base.key === "qiraat" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-primary" /> Publish Qur&apos;an, Kitab, Video &amp; Zikr Challenges
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handlePublishQiraat} className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label className="text-xs">Item Type</Label>
                          <Select
                            value={qiraatForm.kind}
                            onValueChange={(v) => setQiraatForm((p) => ({ ...p, kind: v as IslamicResourceItem["kind"] }))}
                          >
                            <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="challenge">Spiritual / Zikr Challenge</SelectItem>
                              <SelectItem value="kitab">Kitab Resource</SelectItem>
                              <SelectItem value="video">Recorded Lecture Video</SelectItem>
                              <SelectItem value="tajweed_session">Tajweed / Hifz Circle</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">XP Reward</Label>
                          <Input
                            type="number"
                            value={qiraatForm.xp_reward}
                            onChange={(e) => setQiraatForm((p) => ({ ...p, xp_reward: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Title</Label>
                        <Input
                          required
                          value={qiraatForm.title}
                          onChange={(e) => setQiraatForm((p) => ({ ...p, title: e.target.value }))}
                          placeholder="e.g. Juz Tabarak Weekly Hifz Sprint"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Description</Label>
                        <Textarea
                          rows={2}
                          value={qiraatForm.description}
                          onChange={(e) => setQiraatForm((p) => ({ ...p, description: e.target.value }))}
                          placeholder="Syncs directly to Student /resources and /challenges..."
                        />
                      </div>
                      <Button type="submit" disabled={!canPublish && !canManagePrograms} className="w-full h-9 text-xs">
                        Publish to Student Resources &amp; Challenges
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base">Live Qira&apos;at Feed ({islamicItems.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 max-h-[360px] overflow-y-auto">
                    {islamicItems.map((item) => (
                      <div key={item.id} className="rounded-lg border border-border p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{item.title}</p>
                          <p className="text-[11px] text-muted-foreground capitalize">
                            {item.kind.replace("_", " ")} · {item.category} · {item.xp_reward} XP
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[10px] shrink-0">{item.division}</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            )}

            {base.key === "academic" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-primary" /> Publish Tutoring, Notes, Exam &amp; Mentors
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handlePublishAcademic} className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label className="text-xs">Academic Item Type</Label>
                          <Select
                            value={academicForm.kind}
                            onValueChange={(v) => setAcademicForm((p) => ({ ...p, kind: v as AcademicProgramItem["kind"] }))}
                          >
                            <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="tutoring">Peer Tutoring Session</SelectItem>
                              <SelectItem value="material">Study Notes / Past Exam</SelectItem>
                              <SelectItem value="exam">Exam Countdown Notice</SelectItem>
                              <SelectItem value="mentor">Senior Academic Mentor</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Subject</Label>
                          <Input
                            value={academicForm.subject}
                            onChange={(e) => setAcademicForm((p) => ({ ...p, subject: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Title</Label>
                        <Input
                          required
                          value={academicForm.title}
                          onChange={(e) => setAcademicForm((p) => ({ ...p, title: e.target.value }))}
                          placeholder="e.g. Applied Physics II Problem Clinic"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label className="text-xs">Schedule / Date</Label>
                          <Input
                            value={academicForm.schedule_label}
                            onChange={(e) => setAcademicForm((p) => ({ ...p, schedule_label: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Room / Location</Label>
                          <Input
                            value={academicForm.location}
                            onChange={(e) => setAcademicForm((p) => ({ ...p, location: e.target.value }))}
                          />
                        </div>
                      </div>
                      <Button type="submit" disabled={!canManagePrograms && !canPublish} className="w-full h-9 text-xs">
                        Publish to Student Academic Hub
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base">Live Academic Schedule &amp; Library ({academicItems.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 max-h-[360px] overflow-y-auto">
                    {academicItems.map((item) => (
                      <div key={item.id} className="rounded-lg border border-border p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{item.title}</p>
                          <p className="text-[11px] text-muted-foreground capitalize">
                            {item.kind} · {item.subject} · {item.schedule_label || item.location}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[10px] shrink-0">{item.division}</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            )}

            {base.key === "financial" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-primary" /> Launch Sadaqah Campaign &amp; Log Transparency Ledger
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <form onSubmit={handlePublishCampaign} className="space-y-2.5 border-b border-border pb-4">
                      <p className="text-xs font-semibold">New Student Donation Campaign</p>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          required
                          value={campaignForm.name}
                          onChange={(e) => setCampaignForm((p) => ({ ...p, name: e.target.value }))}
                          placeholder="Campaign title"
                        />
                        <Input
                          type="number"
                          value={campaignForm.goalAmount}
                          onChange={(e) => setCampaignForm((p) => ({ ...p, goalAmount: e.target.value }))}
                          placeholder="Goal (ETB)"
                        />
                      </div>
                      <Button type="submit" disabled={!canManageFinance} size="sm" className="w-full h-8 text-xs">
                        Add Campaign to Student /donations
                      </Button>
                    </form>

                    <form onSubmit={handleRecordLedger} className="space-y-2.5">
                      <p className="text-xs font-semibold">Record Disbursement / Meal Card Subsidy</p>
                      <div className="grid grid-cols-2 gap-2">
                        <Select
                          value={ledgerForm.entryType}
                          onValueChange={(v) => setLedgerForm((p) => ({ ...p, entryType: v as FinancialLedgerItem["entry_type"] }))}
                        >
                          <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="meal_card_aid">Meal Card Subsidy</SelectItem>
                            <SelectItem value="scholarship">Scholarship Grant</SelectItem>
                            <SelectItem value="disbursement">Program Disbursement</SelectItem>
                            <SelectItem value="receipt">Audited Receipt</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input
                          type="number"
                          required
                          value={ledgerForm.amount}
                          onChange={(e) => setLedgerForm((p) => ({ ...p, amount: e.target.value }))}
                          placeholder="Amount (ETB)"
                        />
                      </div>
                      <Input
                        required
                        value={ledgerForm.title}
                        onChange={(e) => setLedgerForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder="e.g. 15 Ramadan Non-Café Meal Card Grants"
                      />
                      <Button type="submit" disabled={!canManageFinance} size="sm" variant="outline" className="w-full h-8 text-xs">
                        Publish to Financial Transparency Ledger
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base">Active Campaigns &amp; Open Ledger</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 max-h-[380px] overflow-y-auto">
                    {financialData.campaigns.map((c) => (
                      <div key={c.id} className="rounded-lg border border-border p-2.5 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-semibold">{c.name}</p>
                          <p className="text-[11px] text-muted-foreground">{c.description}</p>
                        </div>
                        <Badge variant="outline" className="text-[10px] tabular-nums">{c.goal_amount.toLocaleString()} ETB</Badge>
                      </div>
                    ))}
                    {financialData.ledger.map((l) => (
                      <div key={l.id} className="rounded-lg border border-border bg-secondary/20 p-2.5 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-medium">{l.title}</p>
                          <p className="text-[11px] text-muted-foreground">{l.notes}</p>
                        </div>
                        <span className="text-xs font-bold text-primary tabular-nums">{l.amount.toLocaleString()} ETB</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            )}

            {base.key === "social" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base flex items-center gap-2">
                      <HeartHandshake className="h-4 w-4 text-primary" /> Manage Lost &amp; Found, Welfare &amp; Halal Events
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handlePublishWelfare} className="space-y-3">
                      <Select
                        value={welfareForm.kind}
                        onValueChange={(v) => setWelfareForm((p) => ({ ...p, kind: v as WelfareItemRow["kind"] }))}
                      >
                        <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="lost_found">Lost &amp; Found Notice</SelectItem>
                          <SelectItem value="welfare_program">Student Welfare Support</SelectItem>
                          <SelectItem value="halal_event">Halal Social Event</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        required
                        value={welfareForm.title}
                        onChange={(e) => setWelfareForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder="e.g. Found: Blue Jacket at Masjid Courtyard"
                      />
                      <Input
                        value={welfareForm.location}
                        onChange={(e) => setWelfareForm((p) => ({ ...p, location: e.target.value }))}
                        placeholder="Location"
                      />
                      <Textarea
                        rows={2}
                        value={welfareForm.description}
                        onChange={(e) => setWelfareForm((p) => ({ ...p, description: e.target.value }))}
                        placeholder="Claim instructions or event details..."
                      />
                      <Button type="submit" disabled={!canManagePrograms && !canPublish} className="w-full h-9 text-xs">
                        Publish to Student Services Board
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base flex items-center gap-2">
                      <Search className="h-4 w-4 text-primary" /> Active Board ({welfareItems.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 max-h-[360px] overflow-y-auto">
                    {welfareItems.map((w) => (
                      <div key={w.id} className="rounded-lg border border-border p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{w.title}</p>
                          <p className="text-[11px] text-muted-foreground">{w.location} · {w.status}</p>
                        </div>
                        {w.kind === "lost_found" && w.status === "open" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void updateWelfareStatus(w.id, "recovered").then(loadSyncedOperations)}
                            className="h-7 text-[11px] shrink-0"
                          >
                            Mark Recovered
                          </Button>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            )}

            {base.key === "main" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base flex items-center gap-2">
                      <Newspaper className="h-4 w-4 text-primary" /> Publish Campus News &amp; Liaison Notice
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handlePublishSectorNews} className="space-y-3">
                      <Input
                        required
                        value={newsForm.title}
                        onChange={(e) => setNewsForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder="Official campus announcement headline"
                      />
                      <Textarea
                        required
                        rows={3}
                        value={newsForm.summary}
                        onChange={(e) => setNewsForm((p) => ({ ...p, summary: e.target.value }))}
                        placeholder="Summary synced live to Student News..."
                      />
                      <Button type="submit" disabled={!canPublish} className="w-full h-9 text-xs">
                        Publish to Student News Portal
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base">Recent Campus News ({newsItems.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 max-h-[340px] overflow-y-auto">
                    {newsItems.slice(0, 6).map((n) => (
                      <div key={n.id} className="rounded-lg border border-border p-2.5">
                        <p className="text-xs font-semibold">{n.title}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{n.summary}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            )}

            {base.key === "crowd" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base flex items-center gap-2">
                      <Shield className="h-4 w-4 text-primary" /> Dispatch Masjid &amp; Event Crowd Logistics
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handlePublishSectorNews} className="space-y-3">
                      <Input
                        required
                        value={newsForm.title}
                        onChange={(e) => setNewsForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder="e.g. Jumu'ah Wing Entry & Iftar Hall Flow"
                      />
                      <Textarea
                        required
                        rows={3}
                        value={newsForm.summary}
                        onChange={(e) => setNewsForm((p) => ({ ...p, summary: e.target.value }))}
                        placeholder="Steward gate assignments, capacity guidance, and schedule..."
                      />
                      <Button type="submit" disabled={!canPublish && !canManagePrograms} className="w-full h-9 text-xs">
                        Publish Mobilization &amp; Crowd Notice
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-base">Active Crowd &amp; Hall Notices ({newsItems.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 max-h-[340px] overflow-y-auto">
                    {newsItems.slice(0, 6).map((n) => (
                      <div key={n.id} className="rounded-lg border border-border p-2.5">
                        <p className="text-xs font-semibold">{n.title}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{n.summary}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>

          {/* 2. DIRECTIVES & TASKS */}
          <TabsContent value="tasks" className="space-y-3 mt-0">
            <div className="flex items-center justify-between">
              <p className="font-body text-xs text-muted-foreground">
                General Amir directives &amp; {base.title} tasks for the {base.divisionTitle}.
              </p>
              <Button type="button" size="sm" onClick={() => setTaskModal(true)} className="h-8 text-xs gap-1.5">
                <Plus className="h-3.5 w-3.5" /> Add Task
              </Button>
            </div>

            <div className="space-y-2">
              {directives.map((d) => (
                <Card key={d.id} className="border border-primary/25 bg-primary/5">
                  <CardContent className="p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          void updateDirectiveStatus(
                            d.id,
                            d.status === "completed" ? "pending" : "completed"
                          ).then(loadSyncedOperations)
                        }
                        className="mt-0.5 text-primary shrink-0"
                      >
                        {d.status === "completed" ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <Clock className="h-5 w-5 text-primary" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className={cn("font-body text-sm font-medium", d.status === "completed" && "line-through text-muted-foreground")}>
                            {d.title}
                          </p>
                          <Badge variant="outline" className="text-[10px]">General Amir Directive</Badge>
                        </div>
                        <p className="font-body text-xs text-muted-foreground mt-0.5">
                          Lead: {d.assignee_name} · Due: {d.due_label}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}

              {tasks.map((task) => (
                <Card key={task.id} className="border border-border bg-card">
                  <CardContent className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        aria-label={`Toggle ${task.title}`}
                        className="mt-0.5 text-primary hover:opacity-80 shrink-0"
                      >
                        {task.status === "completed" ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <Clock className="h-5 w-5 text-muted-foreground" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p className={cn("font-body text-sm font-medium", task.status === "completed" && "line-through text-muted-foreground")}>
                          {task.title}
                        </p>
                        <p className="font-body text-xs text-muted-foreground mt-0.5">
                          Assignee: {task.assignee} · Due: {task.due} · Priority: {task.priority}
                        </p>
                      </div>
                    </div>
                    <Button type="button" size="sm" variant="outline" onClick={() => toggleTask(task.id)} className="h-7 text-[11px] capitalize">
                      {task.status.replace("-", " ")}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* 3. PROGRAMS */}
          <TabsContent value="programs" className="space-y-3 mt-0">
            <div className="flex items-center justify-between">
              <p className="font-body text-xs text-muted-foreground">
                Active circles, schedules, and seasonal initiatives led by {base.title}.
              </p>
              <Button type="button" size="sm" disabled={!canManagePrograms} onClick={() => setProgramModal(true)} className="h-8 text-xs gap-1.5">
                <Plus className="h-3.5 w-3.5" /> Add Program
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {programs.map((prog) => (
                <Card key={prog.id} className="border border-border bg-card">
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-foreground">{prog.title}</h3>
                      <span className="font-body text-[11px] text-primary capitalize shrink-0">{prog.status}</span>
                    </div>
                    <div className="space-y-1 text-xs font-body text-muted-foreground">
                      <p className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-primary" /> {prog.schedule}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-primary" /> {prog.location}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-border/70 flex items-center justify-between text-xs font-body">
                      <span className="text-muted-foreground">{prog.metricLabel}</span>
                      <span className="font-semibold text-foreground tabular-nums">{prog.metricValue}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* 4. HIERARCHICAL SECTOR LEADERSHIP & TEAM ROLES */}
          <TabsContent value="members" className="space-y-4 mt-0">
            <PortalAccountManager
              portalKind="amir_sector"
              fixedUnitSlug={unitSlug}
              fixedDivision={base.division}
              title={`${base.title} Team (${base.divisionTitle})`}
              subtitle="Supports 1 General Sector Leader, 1 Deputy Sector Leader, plus secretaries, writers, moderators, and content managers."
            />
          </TabsContent>

          {/* 5. SECTOR REPORTS */}
          <TabsContent value="reports" className="space-y-3 mt-0">
            <div className="flex items-center justify-between">
              <p className="font-body text-xs text-muted-foreground">
                Reports filed here appear immediately in the General Amir &amp; Committee Oversight review queues.
              </p>
              <Button type="button" size="sm" disabled={!canSubmitReports} onClick={() => setReportModal(true)} className="h-8 text-xs gap-1.5">
                <Plus className="h-3.5 w-3.5" /> Submit Report
              </Button>
            </div>
            <div className="space-y-2.5">
              {reports.map((rep) => (
                <Card key={rep.id} className="border border-border bg-card">
                  <CardContent className="p-4 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-body text-sm font-semibold text-foreground">{rep.title}</p>
                        <Badge variant="outline" className="text-[10px] capitalize">{rep.review_status.replace("_", " ")}</Badge>
                      </div>
                      <p className="font-body text-xs text-muted-foreground mt-1 leading-relaxed">{rep.summary}</p>
                      <p className="font-body text-[11px] text-muted-foreground mt-1.5">
                        {rep.created_at.slice(0, 10)} · Filed by {rep.author_name}
                      </p>
                      {rep.reviewer_notes && (
                        <p className="font-body text-[11px] text-primary mt-1">Reviewer note: {rep.reviewer_notes}</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Task Dialog */}
      <Dialog open={taskModal} onOpenChange={setTaskModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Add {base.title} Task</DialogTitle>
            <DialogDescription>Assign an actionable milestone for the {base.divisionTitle}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddTask} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Title</Label>
              <Input value={taskForm.title} onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Priority</Label>
                <Select value={taskForm.priority} onValueChange={(v) => setTaskForm((p) => ({ ...p, priority: v as "high" | "medium" | "low" }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Due</Label>
                <Input value={taskForm.due} onChange={(e) => setTaskForm((p) => ({ ...p, due: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Assignee</Label>
              <Input value={taskForm.assignee} onChange={(e) => setTaskForm((p) => ({ ...p, assignee: e.target.value }))} />
            </div>
            <Button type="submit" className="w-full h-9 text-xs">Save Task</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Program Dialog */}
      <Dialog open={programModal} onOpenChange={setProgramModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Add Sector Program</DialogTitle>
            <DialogDescription>Schedule an activity or clinic inside {base.title}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddProgram} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Program Title</Label>
              <Input value={programForm.title} onChange={(e) => setProgramForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Schedule</Label>
                <Input value={programForm.schedule} onChange={(e) => setProgramForm((p) => ({ ...p, schedule: e.target.value }))} placeholder="Sat · 2:00 PM" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Location</Label>
                <Input value={programForm.location} onChange={(e) => setProgramForm((p) => ({ ...p, location: e.target.value }))} placeholder="Masjid Wing A" />
              </div>
            </div>
            <Button type="submit" className="w-full h-9 text-xs">Create Program</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Report Dialog */}
      <Dialog open={reportModal} onOpenChange={setReportModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Submit {base.title} Report</DialogTitle>
            <DialogDescription>Appears in the General Amir &amp; Committee Oversight review dashboards.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddReport} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Report Headline</Label>
              <Input value={reportForm.title} onChange={(e) => setReportForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Summary &amp; Key Metrics</Label>
              <Textarea rows={3} value={reportForm.summary} onChange={(e) => setReportForm((p) => ({ ...p, summary: e.target.value }))} required />
            </div>
            <Button type="submit" className="w-full h-9 text-xs">Submit Report</Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
