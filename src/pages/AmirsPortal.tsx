import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { SEO } from "@/components/SEO";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";
import { PortalHeroBanner } from "@/components/portals/PortalHeroBanner";
import { PortalAccountManager } from "@/components/portals/PortalAccountManager";
import { Card, CardContent } from "@/components/ui/card";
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
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Compass,
  Crown,
  DollarSign,
  FileCheck2,
  FileText,
  GraduationCap,
  Layers,
  Lock,
  Megaphone,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import { motion } from "framer-motion";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { resolveAmirSector, type GenderDivision } from "@/lib/portalWorkflows";
import { isGeneralAmirUser } from "@/lib/portalRBAC";
import { portalHome } from "@/lib/portalAccess";
import {
  createPortalUnit,
  fetchPortalUnits,
  fetchSectorDirectives,
  fetchSectorReports,
  PORTAL_DATA_SYNC_EVENT,
  publishPortalNews,
  reviewSectorReport,
  saveSectorDirective,
  updateDirectiveStatus,
  type PortalUnitRecord,
  type SectorDirectiveRow,
  type SectorReportRow,
} from "@/lib/portalDataStore";
import { cn } from "@/lib/utils";

const SECTOR_ICON_MAP: Record<string, LucideIcon> = {
  main: Star,
  qiraat: BookOpen,
  academic: GraduationCap,
  financial: DollarSign,
  social: Users,
  dawah: Compass,
  tarbiyah: Sparkles,
};

interface PortalAnnouncement {
  id: string;
  title: string;
  body: string;
  date: string;
  pinned: boolean;
  audience: string;
}

const INITIAL_ANNOUNCEMENTS: PortalAnnouncement[] = [
  { id: "ann-1", title: "Joint Sector Leadership Council Meeting", body: "All Brothers and Sisters sector leaders & deputies meet Thursday evening to align semester initiatives.", date: "2026-04-02", pinned: true, audience: "all" },
  { id: "ann-2", title: "Khadim Volunteer Registration Open", body: "Students can select preferred service roles and dates inside the Khadims portal.", date: "2026-03-28", pinned: false, audience: "all" },
  { id: "ann-3", title: "Sisters' Tajweed & Academic Study Wing Hours", body: "Updated quiet study and Halaqa hours are now active in the Sisters Dormitory wing.", date: "2026-03-25", pinned: false, audience: "sisters" },
];

export default function AmirsPortal() {
  const { user, profile, roles, memberships, rbac, isSuperAdmin } = useAuth();
  const displayName = profile?.full_name?.split(" ")[0] || "Amir";
  const uniId = profile?.university_id || "astu";

  const hasGeneralAccess = isGeneralAmirUser(rbac);
  const canReturnToDirectory = isSuperAdmin || roles.includes("admin");

  const [division, setDivision] = useState<GenderDivision>(
    profile?.gender?.toLowerCase() === "female" ? "sisters" : "brothers"
  );
  const [units, setUnits] = useState<PortalUnitRecord[]>([]);
  const [directives, setDirectives] = useState<SectorDirectiveRow[]>([]);
  const [reports, setReports] = useState<SectorReportRow[]>([]);
  const [announcements, setAnnouncements] = useState<PortalAnnouncement[]>(INITIAL_ANNOUNCEMENTS);
  const [taskFilter, setTaskFilter] = useState<"all" | "pending" | "in-progress" | "completed">("all");
  const [memberCounts, setMemberCounts] = useState({ total: 147, brothers: 89, sisters: 58, verified: 124 });

  // Dialogs
  const [unitDialogOpen, setUnitDialogOpen] = useState(false);
  const [newUnit, setNewUnit] = useState({ name: "", slug: "", description: "" });

  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [newTask, setNewTask] = useState({
    title: "",
    sectorSlug: "main",
    dueLabel: "This Friday",
    priority: "high" as "high" | "normal" | "low",
    assigneeName: "Sector Lead",
  });

  const [announceDialogOpen, setAnnounceDialogOpen] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: "",
    body: "",
    pinned: false,
    division: "all" as "all" | "brothers" | "sisters",
  });

  const loadAmirData = useCallback(async () => {
    const [unitRows, dirRows, repRows] = await Promise.all([
      fetchPortalUnits(uniId),
      fetchSectorDirectives(uniId),
      fetchSectorReports(uniId),
    ]);
    setUnits(unitRows.filter((u) => u.portal_kind === "amir_sector" && u.is_active));
    setDirectives(dirRows);
    setReports(repRows);

    if (isSupabaseConfigured && profile?.university_id) {
      const [{ data: profRows }, { data: annRows }] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, gender, is_verified")
          .eq("university_id", profile.university_id),
        supabase
          .from("announcements")
          .select("id, title, body, audience, pinned, created_at")
          .eq("university_id", profile.university_id)
          .order("created_at", { ascending: false })
          .limit(8),
      ]);

      if (profRows && profRows.length > 0) {
        const brothers = profRows.filter((p) => (p.gender || "").toLowerCase() !== "female").length;
        const sisters = profRows.filter((p) => (p.gender || "").toLowerCase() === "female").length;
        const verified = profRows.filter((p) => p.is_verified).length;
        setMemberCounts({ total: profRows.length, brothers, sisters, verified });
      }

      if (annRows && annRows.length > 0) {
        setAnnouncements(
          annRows.map((a) => ({
            id: a.id,
            title: a.title,
            body: a.body,
            date: a.created_at.slice(0, 10),
            pinned: Boolean(a.pinned),
            audience: a.audience || "all",
          }))
        );
      }
    }
  }, [uniId, profile?.university_id]);

  useEffect(() => {
    void loadAmirData();
    const handler = () => void loadAmirData();
    if (typeof window !== "undefined") {
      window.addEventListener(PORTAL_DATA_SYNC_EVENT, handler);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener(PORTAL_DATA_SYNC_EVENT, handler);
      }
    };
  }, [loadAmirData]);

  // Single-sector staff who do not hold General Amir / Admin privilege are routed directly to their assigned sector
  if (isSupabaseConfigured && user && !hasGeneralAccess) {
    const firstAmir = memberships.find((m) => m.portalKind === "amir_sector" && m.isActive);
    if (firstAmir) {
      const suffix = firstAmir.division === "sisters" ? "-s" : "";
      return <Navigate to={`/portal/amirs/${firstAmir.unitSlug}${suffix}`} replace />;
    }
    return <Navigate to={portalHome(roles, memberships)} replace />;
  }

  const pendingCount = directives.filter((t) => t.status !== "completed").length;
  const unreviewedReportsCount = reports.filter((r) => r.review_status === "submitted").length;

  const toggleDirectiveStatus = async (item: SectorDirectiveRow) => {
    const nextStatus: SectorDirectiveRow["status"] =
      item.status === "pending" ? "in-progress" : item.status === "in-progress" ? "completed" : "pending";
    await updateDirectiveStatus(item.id, nextStatus);
    setDirectives((prev) => prev.map((d) => (d.id === item.id ? { ...d, status: nextStatus } : d)));
  };

  const handleAddDirective = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTask.title.trim()) return toast.error("Enter a directive title.");
    const created = await saveSectorDirective({
      universityId: uniId,
      sectorSlug: newTask.sectorSlug,
      division,
      title: newTask.title.trim(),
      priority: newTask.priority,
      dueLabel: newTask.dueLabel.trim() || "Upcoming",
      assigneeName: newTask.assigneeName.trim() || "Sector Lead",
      assignedBy: user?.id ?? null,
    });
    setDirectives((prev) => [created, ...prev]);
    toast.success(`Directive assigned to ${newTask.sectorSlug} sector`);
    setNewTask({ title: "", sectorSlug: "main", dueLabel: "This Friday", priority: "high", assigneeName: "Sector Lead" });
    setTaskDialogOpen(false);
  };

  const handleCreateSectorUnit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await createPortalUnit({
      universityId: uniId,
      portalKind: "amir_sector",
      slug: newUnit.slug || newUnit.name,
      name: newUnit.name,
      description: newUnit.description,
      createdBy: user?.id ?? null,
    });
    if (!res.ok) {
      toast.error(res.error || "Could not create sector.");
      return;
    }
    toast.success(`${newUnit.name} added to Amir administration`);
    setNewUnit({ name: "", slug: "", description: "" });
    setUnitDialogOpen(false);
    void loadAmirData();
  };

  const handleReviewReport = async (id: string, status: "reviewed" | "needs_revision") => {
    const note = status === "reviewed" ? "Approved by General Amir office." : "Please attach additional metrics.";
    await reviewSectorReport({ id, status, notes: note, reviewerId: user?.id ?? null });
    setReports((prev) =>
      prev.map((r) => (r.id === id ? { ...r, review_status: status, reviewer_notes: note } : r))
    );
    toast.success(status === "reviewed" ? "Sector report approved" : "Revision requested from sector team");
  };

  const handlePublishAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!newAnnouncement.title.trim() || !newAnnouncement.body.trim()) {
      return toast.error("Please enter both a title and message.");
    }

    if (isSupabaseConfigured && user?.id && profile?.university_id) {
      await supabase.from("announcements").insert({
        title: newAnnouncement.title.trim(),
        body: newAnnouncement.body.trim(),
        audience: newAnnouncement.division,
        pinned: newAnnouncement.pinned,
        university_id: profile.university_id,
        created_by: user.id,
      });
    }

    await publishPortalNews({
      universityId: uniId,
      title: newAnnouncement.title.trim(),
      summary: newAnnouncement.body.trim(),
      category: "Leadership",
      isFeatured: newAnnouncement.pinned,
      authorId: user?.id ?? null,
    });

    setAnnouncements((prev) => [
      {
        id: `ann-${Date.now()}`,
        title: newAnnouncement.title.trim(),
        body: newAnnouncement.body.trim(),
        date: new Date().toISOString().slice(0, 10),
        pinned: newAnnouncement.pinned,
        audience: newAnnouncement.division,
      },
      ...prev,
    ]);
    toast.success("Announcement published & synced to Student News");
    setNewAnnouncement({ title: "", body: "", pinned: false, division: "all" });
    setAnnounceDialogOpen(false);
  };

  const visibleDirectives = directives.filter((t) => (taskFilter === "all" ? true : t.status === taskFilter));

  return (
    <AppLayout>
      <SEO
        title="General Amir Administration | ASTU Muslim Jemea"
        description="Overarching Amir administration: manage all dynamic sectors, appoint sector leadership & teams, review sector reports, and coordinate across divisions."
        path="/portal/amirs"
      />
      <div className="w-full max-w-6xl mx-auto p-3 md:p-5 space-y-5">
        <PortalHeroBanner
          portalLabel="General Amir Administration"
          title={`Assalamu Alaikum, ${displayName}`}
          subtitle="Overarching coordination across all Jemea sectors: oversee sector performance, appoint Sector Leaders & Deputies, manage flexible team roles, and review activity reports."
          icon={Crown}
          metrics={[
            { label: "Active Sectors", value: units.length, hint: "Parallel Brothers & Sisters" },
            { label: "Community Members", value: memberCounts.total, hint: `${memberCounts.verified} verified IDs` },
            { label: "Open Directives", value: pendingCount, hint: "Cross-sector tasks" },
            { label: "Reports to Review", value: unreviewedReportsCount, hint: `${reports.length} total filed` },
          ]}
          actions={
            <>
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
              <Button
                asChild
                size="sm"
                variant="secondary"
                className="h-9 text-xs bg-white/15 hover:bg-white/25 text-white border border-white/20 whitespace-nowrap"
              >
                <Link to="/community" className="gap-1.5">
                  <Video className="h-3.5 w-3.5" /> Council Call
                </Link>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setAnnounceDialogOpen(true)}
                className="h-9 text-xs bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-semibold whitespace-nowrap gap-1.5"
              >
                <Megaphone className="h-3.5 w-3.5" /> Broadcast Notice
              </Button>
            </>
          }
        />

        <Tabs defaultValue="sectors" className="w-full space-y-4">
          <TabsList className="w-full flex flex-wrap sm:grid sm:grid-cols-6 h-auto gap-1 p-1 bg-secondary/60">
            <TabsTrigger value="sectors" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <Layers className="h-3.5 w-3.5" /> Sectors ({units.length})
            </TabsTrigger>
            <TabsTrigger value="leadership" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <Users className="h-3.5 w-3.5" /> Leadership &amp; Teams
            </TabsTrigger>
            <TabsTrigger value="tasks" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <ClipboardList className="h-3.5 w-3.5" /> Directives
            </TabsTrigger>
            <TabsTrigger value="reports" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <FileCheck2 className="h-3.5 w-3.5" /> Sector Reports
            </TabsTrigger>
            <TabsTrigger value="announcements" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <Megaphone className="h-3.5 w-3.5" /> Broadcasts
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex-1 text-xs py-2 gap-1.5 whitespace-nowrap">
              <BarChart3 className="h-3.5 w-3.5" /> Analytics
            </TabsTrigger>
          </TabsList>

          {/* 1. DYNAMIC SECTORS DIRECTORY */}
          <TabsContent value="sectors" className="space-y-4 mt-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  All Amir Sector Workspaces
                </h2>
                <p className="font-body text-xs text-muted-foreground">
                  Parallel Brothers &amp; Sisters leadership across 7 specialized sectors (15 Amir portals including General Amir Hub).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary/50 p-1">
                  <button
                    type="button"
                    onClick={() => setDivision("brothers")}
                    aria-pressed={division === "brothers"}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-body font-medium transition-colors whitespace-nowrap",
                      division === "brothers"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Brothers Division
                  </button>
                  <button
                    type="button"
                    onClick={() => setDivision("sisters")}
                    aria-pressed={division === "sisters"}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-body font-medium transition-colors whitespace-nowrap",
                      division === "sisters"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Sisters Division
                  </button>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => setUnitDialogOpen(true)}
                  className="h-8 text-xs gap-1.5 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Sector
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {units.map((unit, idx) => {
                const SectorIcon = SECTOR_ICON_MAP[unit.slug] || Layers;
                const resolved = resolveAmirSector(
                  division === "sisters" ? `${unit.slug}-s` : unit.slug
                );
                const targetSlug = division === "sisters" ? `${unit.slug}-s` : unit.slug;
                const openSectorDirs = directives.filter(
                  (d) => d.sector_slug === unit.slug && d.status !== "completed"
                ).length;

                return (
                  <motion.div
                    key={unit.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04 }}
                  >
                    <Link to={`/portal/amirs/${targetSlug}`} className="block h-full group">
                      <Card className="h-full border border-border bg-card hover:border-primary/50 transition-colors">
                        <CardContent className="p-4 flex flex-col h-full gap-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", resolved.accentGradient)}>
                              <SectorIcon className="h-5 w-5 text-white" aria-hidden="true" />
                            </div>
                            <Badge variant="outline" className="text-[10px] tabular-nums">
                              {openSectorDirs} open directives
                            </Badge>
                          </div>

                          <div className="space-y-1">
                            <h3 className="font-display text-base font-bold text-foreground group-hover:text-primary transition-colors">
                              {unit.name}
                            </h3>
                            <p className="font-body text-xs text-muted-foreground leading-relaxed line-clamp-2">
                              {unit.description}
                            </p>
                          </div>

                          <div className="mt-auto pt-3 border-t border-border/70 flex items-center justify-between text-xs font-body">
                            <span className="text-primary font-medium truncate">
                              {division === "sisters" ? "Amirah Workspace" : "Amir Workspace"}
                            </span>
                            <span className="inline-flex items-center gap-1 text-muted-foreground group-hover:text-primary transition-colors shrink-0">
                              Open <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </TabsContent>

          {/* 2. CONTROLLED LEADERSHIP & TEAM PROVISIONING */}
          <TabsContent value="leadership" className="space-y-4 mt-0">
            <PortalAccountManager
              portalKind="amir_sector"
              title="Amir Sector Leadership & Team Roles"
              subtitle="7 sectors per division (Main, Qira'at, Academic, Financial, Social, Da'wah & Outreach, Tarbiyah & Media) plus the General Amir Hub (15 Amir sector workspaces, expandable up to 15 leadership accounts)."
            />

            <Card className="border border-border bg-card">
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <ShieldCheck className="h-4 w-4 text-primary" /> Halal Privacy &amp; Directory Links
                  </div>
                  <p className="font-body text-xs text-muted-foreground leading-relaxed">
                    {memberCounts.brothers} Brothers · {memberCounts.sisters} Sisters · Sisters&apos; photos remain hidden from Brothers&apos; portals.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button asChild size="sm" variant="outline" className="h-9 text-xs">
                    <Link to="/groups" className="gap-1.5">
                      <Users className="h-3.5 w-3.5" /> 14-Student Groups
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="h-9 text-xs">
                    <Link to="/verification" className="gap-1.5">
                      <Lock className="h-3.5 w-3.5" /> ID Verification
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 3. CROSS-SECTOR DIRECTIVES */}
          <TabsContent value="tasks" className="space-y-3 mt-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(["all", "pending", "in-progress", "completed"] as const).map((status) => (
                  <Button
                    key={status}
                    type="button"
                    size="sm"
                    variant={taskFilter === status ? "default" : "outline"}
                    onClick={() => setTaskFilter(status)}
                    className="h-8 text-xs capitalize whitespace-nowrap"
                  >
                    {status === "all" ? "All Directives" : status.replace("-", " ")}
                  </Button>
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setTaskDialogOpen(true)}
                className="h-8 text-xs gap-1.5 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" /> Assign Directive
              </Button>
            </div>

            <div className="space-y-2">
              {visibleDirectives.map((task) => (
                <Card key={task.id} className="border border-border bg-card">
                  <CardContent className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => void toggleDirectiveStatus(task)}
                        aria-label={`Toggle status for ${task.title}`}
                        className="mt-0.5 text-primary hover:opacity-80 transition-opacity shrink-0"
                      >
                        {task.status === "completed" ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <Clock className="h-5 w-5 text-muted-foreground" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "font-body text-sm font-medium",
                            task.status === "completed" && "line-through text-muted-foreground"
                          )}
                        >
                          {task.title}
                        </p>
                        <p className="font-body text-xs text-muted-foreground mt-0.5 capitalize">
                          {task.sector_slug} Sector ({task.division}) · Lead: {task.assignee_name} · Due: {task.due_label}
                          {task.priority === "high" && " · High Priority"}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void toggleDirectiveStatus(task)}
                      className="h-7 text-[11px] capitalize shrink-0"
                    >
                      {task.status.replace("-", " ")}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* 4. SECTOR REPORTS INSPECTION & REVIEW */}
          <TabsContent value="reports" className="space-y-3 mt-0">
            <div>
              <h2 className="font-display text-lg font-bold">Sector Reports &amp; Oversight Review</h2>
              <p className="font-body text-xs text-muted-foreground">
                Reports submitted from individual Amir sectors appear here immediately for General Amir review.
              </p>
            </div>

            <div className="space-y-2.5">
              {reports.map((rep) => (
                <Card key={rep.id} className="border border-border bg-card">
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <FileText className="h-4 w-4 text-primary shrink-0" />
                        <p className="font-body text-sm font-semibold">{rep.title}</p>
                        <Badge
                          variant={
                            rep.review_status === "reviewed"
                              ? "default"
                              : rep.review_status === "needs_revision"
                                ? "destructive"
                                : "secondary"
                          }
                          className="text-[10px] capitalize"
                        >
                          {rep.review_status.replace("_", " ")}
                        </Badge>
                      </div>
                      <p className="font-body text-xs text-muted-foreground leading-relaxed">{rep.summary}</p>
                      <p className="font-body text-[11px] text-muted-foreground capitalize">
                        {rep.sector_slug} Sector ({rep.division}) · Filed by {rep.author_name} · {rep.created_at.slice(0, 10)}
                      </p>
                      {rep.reviewer_notes && (
                        <p className="font-body text-[11px] text-primary">Review note: {rep.reviewer_notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleReviewReport(rep.id, "reviewed")}
                        className="h-8 text-xs"
                      >
                        Approve
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleReviewReport(rep.id, "needs_revision")}
                        className="h-8 text-xs text-destructive hover:text-destructive"
                      >
                        Request Revision
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* 5. ANNOUNCEMENTS */}
          <TabsContent value="announcements" className="space-y-3 mt-0">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">Amirs&apos; Broadcasts</h2>
                <p className="font-body text-xs text-muted-foreground">
                  Official notices automatically sync to the Student News portal.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setAnnounceDialogOpen(true)}
                className="h-8 text-xs gap-1.5 whitespace-nowrap"
              >
                <Megaphone className="h-3.5 w-3.5" /> New Announcement
              </Button>
            </div>

            <div className="space-y-2.5">
              {announcements.map((a) => (
                <Card key={a.id} className="border border-border bg-card">
                  <CardContent className="p-4 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Bell className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-body text-sm font-semibold text-foreground">{a.title}</p>
                        {a.pinned && <Badge variant="secondary" className="text-[10px]">Pinned</Badge>}
                      </div>
                      <p className="font-body text-xs text-muted-foreground mt-1 leading-relaxed">{a.body}</p>
                      <p className="font-body text-[11px] text-muted-foreground mt-1.5 tabular-nums">
                        {a.date} · Audience: {a.audience}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* 6. ANALYTICS */}
          <TabsContent value="analytics" className="mt-0">
            <AnalyticsDashboard scope="university" />
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Dynamic Amir Sector Dialog */}
      <Dialog open={unitDialogOpen} onOpenChange={setUnitDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Create New Amir Sector</DialogTitle>
            <DialogDescription>Expand the Jemea administration with a 6th or custom sector unit.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSectorUnit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Sector Name</Label>
              <Input
                required
                value={newUnit.name}
                onChange={(e) => setNewUnit((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Da'awah & Outreach Sector"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Route Slug</Label>
              <Input
                value={newUnit.slug}
                onChange={(e) => setNewUnit((p) => ({ ...p, slug: e.target.value }))}
                placeholder="e.g. dawah"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Mandate Description</Label>
              <Textarea
                rows={3}
                value={newUnit.description}
                onChange={(e) => setNewUnit((p) => ({ ...p, description: e.target.value }))}
                placeholder="Describe sector responsibilities..."
              />
            </div>
            <Button type="submit" className="w-full h-9 text-xs">Create Sector Workspace</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Directive Dialog */}
      <Dialog open={taskDialogOpen} onOpenChange={setTaskDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Assign Sector Directive</DialogTitle>
            <DialogDescription>Appears immediately inside the target sector&apos;s Directives &amp; Tasks workspace.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddDirective} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="dir-title" className="text-xs">Directive Title</Label>
              <Input
                id="dir-title"
                value={newTask.title}
                onChange={(e) => setNewTask((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g., Coordinate Iftar water distribution"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Target Sector</Label>
                <Select value={newTask.sectorSlug} onValueChange={(v) => setNewTask((p) => ({ ...p, sectorSlug: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {units.map((u) => (
                      <SelectItem key={u.id} value={u.slug}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Priority</Label>
                <Select
                  value={newTask.priority}
                  onValueChange={(v) => setNewTask((p) => ({ ...p, priority: v as "high" | "normal" | "low" }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High Priority</SelectItem>
                    <SelectItem value="normal">Standard</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="dir-due" className="text-xs">Due Date / Deadline</Label>
                <Input
                  id="dir-due"
                  value={newTask.dueLabel}
                  onChange={(e) => setNewTask((p) => ({ ...p, dueLabel: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Assignee</Label>
                <Input
                  value={newTask.assigneeName}
                  onChange={(e) => setNewTask((p) => ({ ...p, assigneeName: e.target.value }))}
                />
              </div>
            </div>
            <Button type="submit" className="w-full h-9 text-xs">Save Directive</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Publish Announcement Dialog */}
      <Dialog open={announceDialogOpen} onOpenChange={setAnnounceDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Publish Leadership Announcement</DialogTitle>
            <DialogDescription>Synced automatically with Student News &amp; Events.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePublishAnnouncement} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="ann-title" className="text-xs">Headline</Label>
              <Input
                id="ann-title"
                value={newAnnouncement.title}
                onChange={(e) => setNewAnnouncement((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g., Ramadan Qiyam & Hifz Finals Schedule"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Audience</Label>
                <Select
                  value={newAnnouncement.division}
                  onValueChange={(v) =>
                    setNewAnnouncement((p) => ({ ...p, division: v as "all" | "brothers" | "sisters" }))
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Students</SelectItem>
                    <SelectItem value="brothers">Brothers Only</SelectItem>
                    <SelectItem value="sisters">Sisters Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Featured Status</Label>
                <Select
                  value={newAnnouncement.pinned ? "pinned" : "standard"}
                  onValueChange={(v) =>
                    setNewAnnouncement((p) => ({ ...p, pinned: v === "pinned" }))
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="standard">Standard Notice</SelectItem>
                    <SelectItem value="pinned">Pinned &amp; Featured</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ann-body" className="text-xs">Details</Label>
              <Textarea
                id="ann-body"
                value={newAnnouncement.body}
                onChange={(e) => setNewAnnouncement((p) => ({ ...p, body: e.target.value }))}
                rows={3}
                placeholder="Provide location, schedule, and contact lead…"
                required
              />
            </div>
            <Button type="submit" className="w-full h-9 text-xs">Publish Announcement</Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
