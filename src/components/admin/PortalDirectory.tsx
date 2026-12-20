import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArrowUpRight,
  Crown,
  Globe,
  Search,
  Shield,
  UserPlus,
  Users,
  Vote,
} from "lucide-react";
import {
  ADMIN_PORTAL_COUNTS,
  buildPortalDirectoryCatalog,
  filterPortalDirectory,
  type PortalDirectoryEntry,
  type PortalDirectoryFilter,
  type PortalDirectoryStatus,
} from "@/lib/portalDirectory";
import type {
  PortalInitStatusRow,
  PortalUnitRecord,
  StaffDirectoryMember,
} from "@/lib/portalDataStore";
import { cn } from "@/lib/utils";

interface PortalDirectoryProps {
  roster: StaffDirectoryMember[];
  isSuperAdmin: boolean;
  isAdmin: boolean;
  hasSuperAdminAccount: boolean;
  initStatusRows?: PortalInitStatusRow[];
  units?: PortalUnitRecord[];
  serviceAvailable?: boolean;
  onProvisionPortal?: (entry: PortalDirectoryEntry) => void;
}

const FILTER_OPTIONS: { key: PortalDirectoryFilter; label: string }[] = [
  { key: "all", label: "All Portals" },
  { key: "admin", label: "Admin" },
  { key: "amir-brothers", label: "Brothers Amirs" },
  { key: "amir-sisters", label: "Sisters Amirs" },
  { key: "committee", label: "Committees" },
  { key: "community", label: "Student & Guest" },
];

const STATUS_STYLE: Record<PortalDirectoryStatus, string> = {
  "Successfully initialized":
    "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  "Administrator account created":
    "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  "Awaiting administrator registration":
    "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  "Not initialized": "border-border bg-secondary/70 text-muted-foreground",
  "Configuration or deployment required":
    "border-destructive/40 bg-destructive/10 text-destructive",
};

function categoryIcon(category: PortalDirectoryEntry["category"]) {
  switch (category) {
    case "admin":
      return Shield;
    case "amir":
      return Crown;
    case "committee":
      return Vote;
    case "student":
      return Users;
    default:
      return Globe;
  }
}

export function PortalDirectory({
  roster,
  isSuperAdmin,
  isAdmin,
  hasSuperAdminAccount,
  initStatusRows,
  units,
  serviceAvailable,
  onProvisionPortal,
}: PortalDirectoryProps) {
  const [filter, setFilter] = useState<PortalDirectoryFilter>("all");
  const [query, setQuery] = useState("");

  const catalog = useMemo(
    () =>
      buildPortalDirectoryCatalog({
        roster,
        isSuperAdmin,
        isAdmin,
        hasSuperAdminAccount,
        initStatusRows,
        units,
        serviceAvailable,
      }),
    [roster, isSuperAdmin, isAdmin, hasSuperAdminAccount, initStatusRows, units, serviceAvailable]
  );

  const visibleEntries = useMemo(
    () => filterPortalDirectory(catalog, { filter, query }),
    [catalog, filter, query]
  );

  const adminPortals = catalog.filter((e) => e.isAdministrativePortal);
  const initializedCount = adminPortals.filter(
    (e) => e.status === "Successfully initialized"
  ).length;
  const createdCount = adminPortals.filter(
    (e) => e.status === "Administrator account created"
  ).length;
  const awaitingCount = adminPortals.filter(
    (e) =>
      e.status === "Awaiting administrator registration" ||
      e.status === "Not initialized"
  ).length;

  return (
    <div className="space-y-4">
      {/* Compact Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border border-border bg-card">
          <CardContent className="p-3.5">
            <p className="font-body text-xs text-muted-foreground">Admin &amp; Leadership Portals</p>
            <p className="font-display text-xl font-bold text-foreground mt-1 tabular-nums">
              {ADMIN_PORTAL_COUNTS.totalAdministrative}
            </p>
            <p className="font-body text-[11px] text-muted-foreground mt-0.5">
              1 Super Admin · 15 Amir Sectors · 5 Committees ({catalog.length} total)
            </p>
          </CardContent>
        </Card>
        <Card className="border border-border bg-card">
          <CardContent className="p-3.5">
            <p className="font-body text-xs text-muted-foreground">Successfully Initialized</p>
            <p className="font-display text-xl font-bold text-primary mt-1 tabular-nums">
              {initializedCount} / {ADMIN_PORTAL_COUNTS.totalAdministrative}
            </p>
            <p className="font-body text-[11px] text-muted-foreground mt-0.5">
              Admin provisioned &amp; sign-in verified
            </p>
          </CardContent>
        </Card>
        <Card className="border border-border bg-card">
          <CardContent className="p-3.5">
            <p className="font-body text-xs text-muted-foreground">Provisioned / Awaiting Setup</p>
            <p className="font-display text-xl font-bold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
              {createdCount} created · {awaitingCount} pending
            </p>
            <p className="font-body text-[11px] text-muted-foreground mt-0.5">
              Ready for first-admin initialization
            </p>
          </CardContent>
        </Card>
        <Card className="border border-border bg-card">
          <CardContent className="p-3.5">
            <p className="font-body text-xs text-muted-foreground">Inspection Mode</p>
            <p className="font-display text-lg font-bold text-foreground mt-1 truncate">
              {isSuperAdmin ? "Master Super Admin" : isAdmin ? "System Admin" : "Scoped"}
            </p>
            <p className="font-body text-[11px] text-muted-foreground mt-0.5">
              Direct entry into every dashboard
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <Button
              key={opt.key}
              type="button"
              size="sm"
              variant={filter === opt.key ? "default" : "outline"}
              onClick={() => setFilter(opt.key)}
              className="h-8 text-xs whitespace-nowrap"
            >
              {opt.label}
            </Button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by sector, role, or status…"
            aria-label="Filter portal directory"
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Directory List */}
      {visibleEntries.length === 0 ? (
        <Card className="border border-dashed border-border">
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No portals match &ldquo;{query}&rdquo;.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visibleEntries.map((entry) => {
            const Icon = categoryIcon(entry.category);
            return (
              <Card key={entry.id} className="border border-border bg-card">
                <CardContent className="p-4 flex flex-col h-full gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-bold text-foreground leading-snug">
                          {entry.name}
                        </h3>
                        <p className="font-body text-xs text-muted-foreground mt-0.5">
                          Role: <span className="font-medium text-foreground">{entry.roleLabel}</span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
                        STATUS_STYLE[entry.status]
                      )}
                    >
                      {entry.status}
                    </span>
                  </div>

                  <p className="font-body text-xs text-muted-foreground leading-relaxed">
                    {entry.responsibilities}
                  </p>

                  <div className="text-[11px] font-body text-muted-foreground space-y-1">
                    <p>
                      <span className="font-semibold text-foreground">Key features:</span>{" "}
                      {entry.features.join(" · ")}
                    </p>
                    <p className="tabular-nums">
                      <span className="font-semibold text-foreground">Assigned accounts:</span>{" "}
                      {entry.assignedLeads.length > 0
                        ? `${entry.assignedLeads.join(", ")} (${entry.activeAccountsCount} active · ${entry.signedInCount} signed in)`
                        : entry.status === "Successfully initialized"
                          ? "Active"
                          : "None provisioned yet"}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground/90">
                      Route: {entry.route} · Sign-in: {entry.signInRoute}
                    </p>
                  </div>

                  <div className="mt-auto pt-2.5 border-t border-border/70 flex flex-wrap items-center justify-between gap-2">
                    <Button
                      asChild
                      size="sm"
                      disabled={!entry.inspectable}
                      className="h-8 text-xs gap-1.5"
                    >
                      <Link to={entry.route}>
                        Inspect Portal <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>

                    {entry.canProvision && onProvisionPortal && (
                      <Button
                        type="button"
                        size="sm"
                        variant={entry.activeAccountsCount === 0 ? "default" : "outline"}
                        onClick={() => onProvisionPortal(entry)}
                        className="h-8 text-xs gap-1.5"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {entry.activeAccountsCount > 0 ? "Manage Accounts" : "Create First Admin"}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
