import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { SEO } from "@/components/SEO";
import { PortalHeroBanner } from "@/components/portals/PortalHeroBanner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  Crown,
  Flag,
  Globe,
  LayoutGrid,
  Newspaper,
  ScrollText,
  Search,
  Shield,
  ShieldCheck,
  Users,
  Vote,
  XCircle,
} from "lucide-react";
import { PushComposer } from "@/components/PushComposer";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";
import { CommunityManager } from "@/components/admin/CommunityManager";
import { VerificationManager } from "@/components/admin/VerificationManager";
import { AdminEcosystemTab } from "@/components/admin/AdminEcosystemTab";
import { PortalDirectory } from "@/components/admin/PortalDirectory";
import { PortalAccountManager, type PortalProvisionPreset } from "@/components/portals/PortalAccountManager";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchPortalInitializationStatus,
  fetchPortalStaffDirectory,
  fetchPortalUnits,
  PORTAL_DATA_SYNC_EVENT,
  type PortalInitStatusRow,
  type PortalUnitRecord,
  type StaffDirectoryMember,
} from "@/lib/portalDataStore";
import type { PortalDirectoryEntry } from "@/lib/portalDirectory";
import { hasPreviewSuperAdmin } from "@/lib/previewAuthStore";

type Profile = {
  id: string;
  full_name: string;
  department: string | null;
  gender?: string;
  is_verified: boolean;
  university_id: string;
};

type Report = {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: string;
  reporter_id: string;
  created_at: string;
};

type AuditEntry = {
  id: string;
  actor_id: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  meta: Record<string, unknown> | null;
  created_at: string;
};

interface ContentFeedItem {
  id: string;
  kind: "news" | "event" | "lecture";
  title: string;
  author: string;
  status: "published" | "pending" | "archived";
  date: string;
}

type RoleRow = { user_id: string; role: string };

const ROLES = ["admin", "amir", "committee", "student", "guest"] as const;
type AppRole = (typeof ROLES)[number];
const AMIR_SECTORS = [
  "Unassigned",
  "Main Sector",
  "Qira'at Sector",
  "Academic Sector",
  "Financial Sector",
  "Social Sector",
  "Da'wah Sector",
  "Tarbiyah Sector",
] as const;
const REPORT_TYPES = ["all", "message", "announcement", "news", "event", "profile"] as const;

const INITIAL_CONTENT_QUEUE: ContentFeedItem[] = [
  { id: "cnt-1", kind: "event", title: "Ramadan Night Qiyam & Tafsir Intensive", author: "Main Sector", status: "published", date: "2026-04-04" },
  { id: "cnt-2", kind: "lecture", title: "Purification of the Heart — Video Series", author: "Qira'at Sector", status: "pending", date: "2026-04-02" },
  { id: "cnt-3", kind: "news", title: "ASTU Freshman Library Orientation Schedule", author: "Academic Sector", status: "published", date: "2026-03-30" },
];

type AdminTab =
  | "directory"
  | "community"
  | "verifications"
  | "users"
  | "ecosystem"
  | "reports"
  | "content"
  | "audit"
  | "push"
  | "analytics";

const VALID_ADMIN_TABS = new Set<AdminTab>([
  "directory",
  "community",
  "verifications",
  "users",
  "ecosystem",
  "reports",
  "content",
  "audit",
  "push",
  "analytics",
]);

export default function Admin() {
  const { user, roles, isSuperAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") as AdminTab | null;
  const activeTab: AdminTab = tabParam && VALID_ADMIN_TABS.has(tabParam) ? tabParam : "directory";

  const setActiveTab = (nextTab: AdminTab) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", nextTab);
        return next;
      },
      { replace: true }
    );
  };

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [rolesByUser, setRolesByUser] = useState<Record<string, string[]>>({});
  const [sectorByUser, setSectorByUser] = useState<Record<string, string>>({});
  const [reports, setReports] = useState<Report[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [staffRoster, setStaffRoster] = useState<StaffDirectoryMember[]>([]);
  const [initStatusRows, setInitStatusRows] = useState<PortalInitStatusRow[] | undefined>(undefined);
  const [portalUnits, setPortalUnits] = useState<PortalUnitRecord[] | undefined>(undefined);
  const [hasSuperAdminAccount, setHasSuperAdminAccount] = useState<boolean>(false);
  const [provisionPreset, setProvisionPreset] = useState<PortalProvisionPreset | null>(null);
  const [contentQueue, setContentQueue] = useState<ContentFeedItem[]>(INITIAL_CONTENT_QUEUE);
  const [reportFilter, setReportFilter] = useState<(typeof REPORT_TYPES)[number]>("all");
  const [auditQuery, setAuditQuery] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    if (!isSupabaseConfigured) {
      const [roster, initStatus, units] = await Promise.all([
        fetchPortalStaffDirectory(),
        fetchPortalInitializationStatus(),
        fetchPortalUnits("astu"),
      ]);
      setStaffRoster(roster);
      setInitStatusRows(initStatus.rpcAvailable ? initStatus.rows : undefined);
      setPortalUnits(units);
      setHasSuperAdminAccount(hasPreviewSuperAdmin());
      setLoading(false);
      return;
    }

    const [{ data: profs }, { data: rls }, { data: reps }, { data: aud }, roster, superRes, initStatus, units] =
      await Promise.all([
        supabase.rpc("admin_student_directory"),
        supabase.from("user_roles").select("user_id,role"),
        supabase.from("content_reports").select("*").order("created_at", { ascending: false }).limit(200),
        supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(200),
        fetchPortalStaffDirectory(),
        (supabase.rpc as unknown as (fn: string) => Promise<{ data: boolean | null }>)("has_super_admin"),
        fetchPortalInitializationStatus(),
        fetchPortalUnits(user?.user_metadata?.university_id || "astu"),
      ]);
    setProfiles((profs as Profile[]) || []);
    const map: Record<string, string[]> = {};
    ((rls as RoleRow[]) || []).forEach((r) => {
      map[r.user_id] = [...(map[r.user_id] || []), r.role];
    });
    setRolesByUser(map);
    setReports((reps as Report[]) || []);
    setAudit((aud as AuditEntry[]) || []);
    setStaffRoster(roster);
    setInitStatusRows(initStatus.rpcAvailable ? initStatus.rows : undefined);
    setPortalUnits(units);
    setHasSuperAdminAccount(Boolean(superRes?.data) || isSuperAdmin);
    setLoading(false);
  }, [isSuperAdmin, user?.user_metadata?.university_id]);

  useEffect(() => {
    void load();
    const onSync = () => {
      void Promise.all([
        fetchPortalStaffDirectory(),
        fetchPortalInitializationStatus(),
      ]).then(([roster, initStatus]) => {
        setStaffRoster(roster);
        if (initStatus.rpcAvailable) setInitStatusRows(initStatus.rows);
      });
    };
    if (typeof window !== "undefined") {
      window.addEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
      }
    };
  }, [load]);

  const toggleRole = async (userId: string, role: AppRole) => {
    if ((rolesByUser[userId] || []).includes("super_admin") && !isSuperAdmin) {
      return toast.error("Only the Master Super Admin can modify Master Super Admin roles.");
    }
    const has = (rolesByUser[userId] || []).includes(role);
    if (has) {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role);
      if (error) return toast.error(error.message);
      toast.success(`Revoked ${role}`);
    } else {
      const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
      if (error) return toast.error(error.message);
      toast.success(`Granted ${role}`);
    }
    void load();
  };

  const handleProvisionFromDirectory = (entry: PortalDirectoryEntry) => {
    if (!entry.portalKind || !entry.unitSlug) return;
    setProvisionPreset({
      portalKind: entry.portalKind,
      unitSlug: entry.unitSlug,
      division:
        entry.id === "general-amir"
          ? "both"
          : entry.division === "shared"
            ? "brothers"
            : entry.division,
      positionRole: entry.defaultPositionRole ?? "general_leader",
      requestNonce: Date.now(),
    });
    setActiveTab("users");
  };

  const assignAmirSector = async (userId: string, fullName: string, sectorName: string) => {
    setSectorByUser((prev) => ({ ...prev, [userId]: sectorName }));
    if (user?.id) {
      await supabase.from("audit_log").insert({
        actor_id: user.id,
        action: "assign_amir_sector",
        target_type: "profile",
        target_id: userId,
        meta: { sector: sectorName },
      });
    }
    toast.success(`${fullName} assigned to ${sectorName}`);
  };

  const setVerified = async (userId: string, value: boolean) => {
    const { error } = await supabase.from("profiles").update({ is_verified: value }).eq("id", userId);
    if (error) return toast.error(error.message);
    toast.success(value ? "Verified" : "Unverified");
    void load();
  };

  const resolveReport = async (id: string, status: "resolved" | "dismissed") => {
    const { error } = await supabase.from("content_reports").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Report ${status}`);
    void load();
  };

  const warnAuthor = async (report: Report) => {
    let authorId: string | null = null;
    if (report.target_type === "message") {
      const { data } = await supabase.from("messages").select("user_id").eq("id", report.target_id).maybeSingle();
      authorId = (data as { user_id?: string } | null)?.user_id ?? null;
    } else if (report.target_type === "profile") {
      authorId = report.target_id;
    }
    if (!authorId) return toast.error("Could not resolve author for this target");
    const { error } = await supabase.from("notifications").insert({
      user_id: authorId,
      title: "Content warning",
      body: `An admin reviewed a report about your ${report.target_type} and issued a warning. Please review community guidelines.`,
      category: "moderation",
    });
    if (error) return toast.error(error.message);
    await supabase.from("content_reports").update({ status: "resolved" }).eq("id", report.id);
    toast.success("Warning sent");
    void load();
  };

  const updateContentStatus = (id: string, status: ContentFeedItem["status"]) => {
    setContentQueue((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
    toast.success(`Content marked ${status}`);
  };

  const filtered = profiles.filter(
    (p) =>
      !q ||
      p.full_name?.toLowerCase().includes(q.toLowerCase()) ||
      p.department?.toLowerCase().includes(q.toLowerCase())
  );
  const openReportCount = reports.filter((r) => r.status === "open").length;
  const verifiedCount = profiles.filter((p) => p.is_verified).length;
  const filteredAudit = audit.filter(
    (a) =>
      !auditQuery ||
      a.action.toLowerCase().includes(auditQuery.toLowerCase()) ||
      JSON.stringify(a.meta ?? {}).toLowerCase().includes(auditQuery.toLowerCase())
  );

  return (
    <AppLayout>
      <SEO title="Elite Admin Portal — ASTU Muslim Jemea" description="Executive command portal for user RBAC, Amir sectors, verifications, campus policies, and safety moderation." path="/admin" />
      <div className="p-3 md:p-5 max-w-7xl mx-auto space-y-5">
        <PortalHeroBanner
          portalLabel={isSuperAdmin ? "Master Super Admin · Command Center" : "Elite Admin Command Center"}
          title="System Governance & All-Portal Oversight"
          subtitle="Centralized access across all Amir sectors, Committees, and university chapters — inspect any dashboard, provision controlled leadership accounts, and manage campus safety."
          icon={isSuperAdmin ? Crown : Shield}
          metrics={[
            { label: "Directory Profiles", value: profiles.length, hint: `${verifiedCount} verified` },
            { label: "Staff Accounts", value: staffRoster.filter((s) => s.is_active).length, hint: "Amirs & Committees" },
            { label: "Open Safety Reports", value: openReportCount, hint: "Moderation queue" },
            { label: "Portal Access", value: isSuperAdmin ? "Master" : "All Portals", hint: "Admin · Committee · Amirs" },
          ]}
          actions={
            <>
              <Button
                asChild
                size="sm"
                variant="secondary"
                className="h-9 text-xs bg-white/15 hover:bg-white/25 text-white border border-white/20 whitespace-nowrap"
              >
                <Link to="/portal/amirs" className="gap-1.5">
                  <Users className="h-3.5 w-3.5" /> Amirs Portal
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                className="h-9 text-xs bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-semibold whitespace-nowrap gap-1.5"
              >
                <Link to="/portal/committee">
                  <Vote className="h-3.5 w-3.5" /> Committee Desk
                </Link>
              </Button>
            </>
          }
        />

        <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as AdminTab)} className="w-full space-y-4">
          <TabsList className="flex flex-wrap h-auto justify-start w-full gap-1 p-1 bg-secondary/60">
            <TabsTrigger value="directory" className="text-xs py-2 gap-1.5 whitespace-nowrap">
              <LayoutGrid className="h-3.5 w-3.5" /> Portal Directory
            </TabsTrigger>
            <TabsTrigger value="community" className="text-xs py-2 gap-1.5 whitespace-nowrap">
              <Users className="h-3.5 w-3.5" /> Groups &amp; Shifts
            </TabsTrigger>
            <TabsTrigger value="verifications" className="text-xs py-2 gap-1.5 whitespace-nowrap">
              <ShieldCheck className="h-3.5 w-3.5" /> Verifications
            </TabsTrigger>
            <TabsTrigger value="users" className="text-xs py-2 gap-1.5 whitespace-nowrap">
              <Users className="h-3.5 w-3.5" /> Users &amp; Sectors
            </TabsTrigger>
            <TabsTrigger value="ecosystem" className="text-xs py-2 gap-1.5 whitespace-nowrap">
              <Globe className="h-3.5 w-3.5" /> Campus &amp; Universities
            </TabsTrigger>
            <TabsTrigger value="reports" className="text-xs py-2 gap-1.5 whitespace-nowrap">
              <Flag className="h-3.5 w-3.5" /> Reports
              {openReportCount > 0 && (
                <span className="ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums bg-primary/15 text-primary">
                  {openReportCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="content" className="text-xs py-2 gap-1.5 whitespace-nowrap">
              <Newspaper className="h-3.5 w-3.5" /> Content
            </TabsTrigger>
            <TabsTrigger value="audit" className="text-xs py-2 gap-1.5 whitespace-nowrap">
              <ScrollText className="h-3.5 w-3.5" /> Audit
            </TabsTrigger>
            <TabsTrigger value="push" className="text-xs py-2 gap-1.5 whitespace-nowrap">
              <Bell className="h-3.5 w-3.5" /> Push
            </TabsTrigger>
            <TabsTrigger value="analytics" className="text-xs py-2 gap-1.5 whitespace-nowrap">
              <BarChart3 className="h-3.5 w-3.5" /> Analytics
            </TabsTrigger>
          </TabsList>

          <TabsContent value="directory" className="mt-0">
            <PortalDirectory
              roster={staffRoster}
              isSuperAdmin={isSuperAdmin || roles.includes("super_admin")}
              isAdmin={roles.includes("admin") || isSuperAdmin}
              hasSuperAdminAccount={hasSuperAdminAccount}
              initStatusRows={initStatusRows}
              units={portalUnits}
              onProvisionPortal={handleProvisionFromDirectory}
            />
          </TabsContent>
          <TabsContent value="community" className="mt-0"><CommunityManager /></TabsContent>
          <TabsContent value="verifications" className="mt-0"><VerificationManager /></TabsContent>
          <TabsContent value="ecosystem" className="mt-0"><AdminEcosystemTab /></TabsContent>
          <TabsContent value="analytics" className="mt-0"><AnalyticsDashboard scope="global" /></TabsContent>

          {/* USERS, ROLES & AMIR SECTOR ASSIGNMENT */}
          <TabsContent value="users" className="space-y-4 mt-0">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <PortalAccountManager
                portalKind="amir_sector"
                title="Amir Portal Accounts (General Amir & 14 Sectors)"
                subtitle="Create, assign, deactivate, or issue recovery links for General Amir and all Brothers & Sisters sector leaders, deputies, and teams."
                externalCreatePreset={provisionPreset?.portalKind === "amir_sector" ? provisionPreset : null}
              />
              <PortalAccountManager
                portalKind="committee"
                title="Committee Portal Accounts (5 Committees)"
                subtitle="Provision Election, Khadim, Grievance & Oversight, Audit & Compliance, and Ethics & Arbitration leaders, deputies, and officers."
                externalCreatePreset={provisionPreset?.portalKind === "committee" ? provisionPreset : null}
              />
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search directory by name or department…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>

            {loading ? (
              <div className="space-y-2" aria-busy="true" aria-label="Loading users">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Card key={i} className="p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                      <Skeleton className="h-7 w-48" />
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.map((p) => {
                  const userRoles = rolesByUser[p.id] || [];
                  const isAmir = userRoles.includes("amir");
                  return (
                    <Card key={p.id} className="p-3.5 border border-border bg-card">
                      <div className="flex flex-wrap items-center gap-3 justify-between">
                        <div className="min-w-0">
                          <p className="font-medium text-sm flex items-center gap-1.5">
                            <span>{p.full_name}</span>
                            {p.is_verified && <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />}
                          </p>
                          <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                            {p.department || "Department unset"} · {p.gender === "female" ? "Sisters" : "Brothers"} ·{" "}
                            <code className="text-[10px]">{p.id.slice(0, 8)}</code>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {ROLES.map((r) => {
                            const has = userRoles.includes(r);
                            return (
                              <Button
                                key={r}
                                size="sm"
                                variant={has ? "default" : "outline"}
                                className="h-7 text-[11px]"
                                onClick={() => void toggleRole(p.id, r)}
                              >
                                {r}
                              </Button>
                            );
                          })}

                          {isAmir && (
                            <Select
                              value={sectorByUser[p.id] ?? "Unassigned"}
                              onValueChange={(val) => void assignAmirSector(p.id, p.full_name, val)}
                            >
                              <SelectTrigger className="h-7 w-36 text-[11px]" aria-label={`Amir sector for ${p.full_name}`}>
                                <SelectValue placeholder="Assign sector" />
                              </SelectTrigger>
                              <SelectContent>
                                {AMIR_SECTORS.map((sec) => (
                                  <SelectItem key={sec} value={sec} className="text-xs">
                                    {sec}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}

                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-[11px]"
                            onClick={() => void setVerified(p.id, !p.is_verified)}
                          >
                            {p.is_verified ? "Unverify" : "Verify"}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
                {filtered.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-8">No users match.</p>
                )}
              </div>
            )}
          </TabsContent>

          {/* SAFETY & MODERATION REPORTS */}
          <TabsContent value="reports" className="space-y-2.5 mt-0">
            <div className="flex flex-wrap gap-1.5">
              {REPORT_TYPES.map((t) => (
                <Button
                  key={t}
                  size="sm"
                  variant={reportFilter === t ? "default" : "outline"}
                  className="h-7 text-[11px] capitalize"
                  onClick={() => setReportFilter(t)}
                >
                  {t}
                  {t !== "all" && (
                    <span className="ml-1 text-[10px] opacity-70 tabular-nums">
                      {reports.filter((r) => r.target_type === t).length}
                    </span>
                  )}
                </Button>
              ))}
            </div>
            {reports.filter((r) => reportFilter === "all" || r.target_type === reportFilter).length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-8">No reports.</p>
            )}
            {reports
              .filter((r) => reportFilter === "all" || r.target_type === reportFilter)
              .map((r) => (
                <Card key={r.id} className="p-3.5 border border-border bg-card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-[10px]">{r.target_type}</Badge>
                        <Badge className={`text-[10px] ${r.status === "open" ? "bg-accent" : ""}`}>{r.status}</Badge>
                        <span className="text-[10px] text-muted-foreground tabular-nums">
                          {new Date(r.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm">{r.reason}</p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        target: <code>{r.target_id.slice(0, 8)}</code> · reporter: <code>{r.reporter_id.slice(0, 8)}</code>
                      </p>
                    </div>
                    {r.status === "open" && (
                      <div className="flex gap-1 shrink-0">
                        <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => void warnAuthor(r)} title="Warn author & resolve">Warn</Button>
                        <Button size="sm" variant="outline" className="h-7" onClick={() => void resolveReport(r.id, "resolved")} title="Resolve"><CheckCircle2 className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="ghost" className="h-7" onClick={() => void resolveReport(r.id, "dismissed")} title="Dismiss"><XCircle className="h-3.5 w-3.5" /></Button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
          </TabsContent>

          {/* CONTENT & MEDIA MODERATION */}
          <TabsContent value="content" className="space-y-2.5 mt-0">
            <Card className="border border-border bg-card">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-primary" /> Content &amp; Media Approval Queue
                    </h3>
                    <p className="font-body text-xs text-muted-foreground">
                      Approve or archive campus news posts, Ders events, and educational video lectures.
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  {contentQueue.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-secondary/35 p-3"
                    >
                      <div className="min-w-0">
                        <p className="font-body text-sm font-semibold text-foreground">{item.title}</p>
                        <p className="font-body text-xs text-muted-foreground capitalize tabular-nums">
                          {item.kind} · {item.author} · {item.date} · Status: <span className="text-primary font-medium">{item.status}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant={item.status === "published" ? "secondary" : "default"}
                          disabled={item.status === "published"}
                          onClick={() => updateContentStatus(item.id, "published")}
                          className="h-7 text-[11px]"
                        >
                          Publish
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={item.status === "archived"}
                          onClick={() => updateContentStatus(item.id, "archived")}
                          className="h-7 text-[11px]"
                        >
                          Archive
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* IMMUTABLE AUDIT LOG */}
          <TabsContent value="audit" className="space-y-2.5 mt-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Filter audit log by action or target metadata…"
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            {filteredAudit.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-8">No audit entries.</p>
            )}
            {filteredAudit.map((a) => (
              <Card key={a.id} className="p-2.5 border border-border bg-card">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">{a.action}</Badge>
                    <span className="truncate text-muted-foreground">{JSON.stringify(a.meta)}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground shrink-0 tabular-nums">
                    {new Date(a.created_at).toLocaleString()}
                  </span>
                </div>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="push" className="mt-0">
            <PushComposer />
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
