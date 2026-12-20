import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
  Copy,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ASTU_DEPARTMENTS, CLASS_YEARS } from "@/lib/astuDepartments";
import {
  DEFAULT_ROLE_PERMISSIONS,
  MAX_AMIR_LEADERSHIP_ACCOUNTS,
  PERMISSION_LABELS,
  POSITION_ROLE_LABELS,
  PRIMARY_AMIR_LEADERSHIP_ACCOUNTS,
  PRIMARY_COMMITTEE_ACCOUNTS,
  canAppointLeadershipTier,
  canManageUnitTeam,
  countActiveAmirLeadershipAccounts,
  formatPositionBadge,
  isGeneralAmirUser,
  isMasterSuperAdmin,
  validateAmirLeadershipQuota,
  validateCommitteeAccountQuota,
  validateLeaderUniqueness,
  validatePortalRoleSeparation,
  type PermissionKey,
  type PermissionMap,
  type PortalKind,
  type PositionRole,
  type UnitMembershipRecord,
} from "@/lib/portalRBAC";
import {
  emitPortalRosterSync,
  fetchPortalStaffDirectory,
  fetchPortalUnits,
  LOCAL_STAFF_CACHE_KEY,
  type PortalUnitRecord,
  type StaffDirectoryMember,
} from "@/lib/portalDataStore";
import {
  generatePreviewTemporaryPassword,
  readPreviewAccounts,
  setPreviewAccountActive,
  updatePreviewPassword,
  upsertPreviewStaffCredential,
} from "@/lib/previewAuthStore";
import type { GenderDivision } from "@/lib/portalWorkflows";

export interface PortalProvisionPreset {
  portalKind: PortalKind;
  unitSlug: string;
  division: GenderDivision | "both";
  positionRole?: PositionRole;
  requestNonce: number;
}

interface PortalAccountManagerProps {
  portalKind: PortalKind;
  fixedUnitSlug?: string;
  fixedDivision?: GenderDivision | "both";
  title?: string;
  subtitle?: string;
  externalCreatePreset?: PortalProvisionPreset | null;
}

const ALL_PERMISSION_KEYS = Object.keys(PERMISSION_LABELS) as PermissionKey[];

function loadLocalRoster(): StaffDirectoryMember[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_STAFF_CACHE_KEY);
    return raw ? (JSON.parse(raw) as StaffDirectoryMember[]) : [];
  } catch {
    return [];
  }
}

function saveLocalRoster(rows: StaffDirectoryMember[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_STAFF_CACHE_KEY, JSON.stringify(rows));
  } catch {
    // Ignore storage quota errors
  }
}

export function PortalAccountManager({
  portalKind,
  fixedUnitSlug,
  fixedDivision,
  title = "Controlled Account & Team Management",
  subtitle = "Provision individual credentials, appoint Sector/Committee Leaders & Deputies (1 each per division), and assign flexible team roles.",
  externalCreatePreset,
}: PortalAccountManagerProps) {
  const { user, profile, roles, rbac, isSuperAdmin } = useAuth();
  const uniId = profile?.university_id || "astu";

  const [units, setUnits] = useState<PortalUnitRecord[]>([]);
  const [directory, setDirectory] = useState<StaffDirectoryMember[]>([]);
  const [existingProfiles, setExistingProfiles] = useState<
    { id: string; full_name: string; department: string | null; gender: string }[]
  >([]);
  const [loading, setLoading] = useState(true);

  const [filterUnit, setFilterUnit] = useState<string>(fixedUnitSlug || "all");
  const [filterDivision, setFilterDivision] = useState<string>(fixedDivision || "all");
  const [allowExpandedCommittee, setAllowExpandedCommittee] = useState(false);

  // Create Staff Account Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState<{
    fullName: string;
    email: string;
    username: string;
    initialPassword: string;
    gender: GenderDivision;
    department: string;
    batchYear: string;
    portalKind: PortalKind;
    unitSlug: string;
    division: GenderDivision | "both";
    positionRole: PositionRole;
    customTitle: string;
    permissions: PermissionMap;
  }>({
    fullName: "",
    email: "",
    username: "",
    initialPassword: "",
    gender: fixedDivision === "sisters" ? "sisters" : "brothers",
    department: ASTU_DEPARTMENTS[0],
    batchYear: CLASS_YEARS[3],
    portalKind,
    unitSlug: fixedUnitSlug || (portalKind === "committee" ? "election" : "main"),
    division: fixedDivision || "brothers",
    positionRole: "general_leader",
    customTitle: "",
    permissions: { ...DEFAULT_ROLE_PERMISSIONS.general_leader },
  });

  // Assign Existing User Modal
  const [assignOpen, setAssignOpen] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [assignForm, setAssignForm] = useState<{
    targetUserId: string;
    unitSlug: string;
    division: GenderDivision | "both";
    positionRole: PositionRole;
    customTitle: string;
    permissions: PermissionMap;
  }>({
    targetUserId: "",
    unitSlug: fixedUnitSlug || (portalKind === "committee" ? "election" : "main"),
    division: fixedDivision || "brothers",
    positionRole: "secretary",
    customTitle: "",
    permissions: { ...DEFAULT_ROLE_PERMISSIONS.secretary },
  });

  // Provisioned Credentials / Recovery Link Handoff Modal (shown once; never hardcoded)
  const [handoffInfo, setHandoffInfo] = useState<{
    fullName: string;
    email: string;
    username?: string;
    recoveryLink: string | null;
    temporaryPassword: string | null;
  } | null>(null);

  const isAdmin = roles.includes("super_admin") || roles.includes("admin");
  const callerIsMaster = isSuperAdmin || isMasterSuperAdmin(rbac);
  const isGenAmir = isGeneralAmirUser(rbac);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [unitRows, staffRows] = await Promise.all([
      fetchPortalUnits(uniId),
      fetchPortalStaffDirectory(),
    ]);
    setUnits(unitRows);

    if (staffRows.length > 0) {
      setDirectory(staffRows);
    } else {
      setDirectory(loadLocalRoster());
    }

    if (isSupabaseConfigured && (isAdmin || isGenAmir)) {
      const { data: profs } = await supabase.rpc("admin_student_directory");
      if (Array.isArray(profs)) {
        setExistingProfiles(
          profs.map((p) => ({
            id: p.id,
            full_name: p.full_name,
            department: p.department,
            gender: p.gender,
          }))
        );
      }
    }
    setLoading(false);
  }, [uniId, isAdmin, isGenAmir]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!externalCreatePreset || externalCreatePreset.portalKind !== portalKind) return;
    const role = externalCreatePreset.positionRole ?? "general_leader";
    if (!fixedUnitSlug) setFilterUnit(externalCreatePreset.unitSlug);
    if (!fixedDivision) setFilterDivision(externalCreatePreset.division);
    setCreateForm((prev) => ({
      ...prev,
      portalKind: externalCreatePreset.portalKind,
      unitSlug: externalCreatePreset.unitSlug,
      division: externalCreatePreset.division,
      gender: externalCreatePreset.division === "sisters" ? "sisters" : "brothers",
      positionRole: role,
      permissions: { ...DEFAULT_ROLE_PERMISSIONS[role] },
    }));
    setCreateOpen(true);
  }, [externalCreatePreset, portalKind, fixedUnitSlug, fixedDivision]);

  const relevantUnits = useMemo(
    () => units.filter((u) => u.portal_kind === createForm.portalKind),
    [units, createForm.portalKind]
  );

  const scopedUnits = useMemo(
    () => units.filter((u) => u.portal_kind === portalKind),
    [units, portalKind]
  );

  const visibleMembers = useMemo(() => {
    return directory.filter((m) => {
      if (m.portal_kind !== portalKind) return false;
      if (fixedUnitSlug && m.unit_slug !== fixedUnitSlug) return false;
      if (!fixedUnitSlug && filterUnit !== "all" && m.unit_slug !== filterUnit) return false;
      if (fixedDivision && fixedDivision !== "both" && m.division !== fixedDivision && m.division !== "both") {
        return false;
      }
      if (!fixedDivision && filterDivision !== "all" && m.division !== filterDivision) return false;
      return true;
    });
  }, [directory, portalKind, fixedUnitSlug, filterUnit, fixedDivision, filterDivision]);

  const membershipCheckList: UnitMembershipRecord[] = useMemo(
    () =>
      directory.map((d) => ({
        id: d.membership_id,
        userId: d.user_id,
        universityId: uniId,
        unitId: d.unit_id,
        unitSlug: d.unit_slug,
        unitName: d.unit_name,
        portalKind: d.portal_kind,
        division: d.division,
        positionRole: d.position_role,
        customTitle: d.custom_title,
        permissions: d.permissions ?? {},
        isActive: d.is_active,
      })),
    [directory, uniId]
  );

  const canManageCurrentScope =
    isAdmin ||
    (portalKind === "amir_sector" && isGenAmir) ||
    canManageUnitTeam(
      rbac,
      portalKind,
      fixedUnitSlug || (portalKind === "committee" ? "election" : "main"),
      fixedDivision === "sisters" ? "sisters" : "brothers"
    );

  const availableRoleOptions: PositionRole[] = useMemo(() => {
    const base: PositionRole[] = [
      "general_leader",
      "deputy_leader",
      "secretary",
      "writer",
      "moderator",
      "content_manager",
      "coordinator",
      "member",
    ];
    if (isAdmin && portalKind === "amir_sector") {
      return ["general_amir", ...base];
    }
    return base.filter((r) => canAppointLeadershipTier(rbac, portalKind, r));
  }, [isAdmin, portalKind, rbac]);

  const activeAmirLeadershipCount = useMemo(
    () => countActiveAmirLeadershipAccounts(membershipCheckList),
    [membershipCheckList]
  );

  const activeCommitteeAccountsCount = useMemo(
    () =>
      new Set(
        membershipCheckList
          .filter((m) => m.isActive && m.portalKind === "committee")
          .map((m) => m.userId)
      ).size,
    [membershipCheckList]
  );

  const invokeProvisionFunction = async (payload: Record<string, unknown>) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      throw new Error("Sign in to an active Admin or Leadership session first.");
    }
    const { data, error } = await supabase.functions.invoke("provision-portal-account", {
      body: { universityId: uniId, ...payload },
    });
    if (error) {
      if (typeof error === "object" && "context" in error) {
        const ctx = (error as { context?: Response }).context;
        if (ctx && typeof ctx.json === "function") {
          try {
            const body = (await ctx.clone().json()) as { error?: string };
            if (body?.error) throw new Error(body.error);
          } catch (inner) {
            if (inner instanceof Error && inner.message !== error.message) throw inner;
          }
        }
      }
      throw error;
    }
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const handleCreateAccount = async (e: FormEvent) => {
    e.preventDefault();
    const targetUnit = units.find(
      (u) => u.portal_kind === createForm.portalKind && u.slug === createForm.unitSlug
    );
    if (targetUnit) {
      if (createForm.portalKind === "amir_sector") {
        const quota = validateAmirLeadershipQuota(membershipCheckList, {
          userId: "new-user",
          unitId: targetUnit.id,
          division: createForm.division,
          positionRole: createForm.positionRole,
        });
        if (!quota.ok && "reason" in quota) {
          toast.error(quota.reason);
          return;
        }
      } else {
        const commQuota = validateCommitteeAccountQuota(membershipCheckList, "new-user", {
          allowExpanded: allowExpandedCommittee,
        });
        if (!commQuota.ok && "reason" in commQuota) {
          toast.error(commQuota.reason);
          return;
        }
      }

      const check = validateLeaderUniqueness(membershipCheckList, {
        userId: "new-user",
        unitId: targetUnit.id,
        division: createForm.division,
        positionRole: createForm.positionRole,
      });
      if (!check.ok && "reason" in check) {
        toast.info(`${check.reason} Submitting will replace the existing active holder.`);
      }
    }

    setCreating(true);
    try {
      const payload = {
        action: "create_staff_account",
        fullName: createForm.fullName.trim(),
        email: createForm.email.trim().toLowerCase(),
        username: createForm.username.trim() || undefined,
        gender: createForm.gender === "sisters" ? "female" : "male",
        department: createForm.department,
        batchYear: createForm.batchYear,
        portalKind: createForm.portalKind,
        unitSlug: createForm.unitSlug,
        division: createForm.division,
        positionRole: createForm.positionRole,
        customTitle: createForm.customTitle.trim() || undefined,
        permissions: createForm.permissions,
        allowExpandedCommittee,
      };

      if (isSupabaseConfigured) {
        const res = await invokeProvisionFunction(payload);
        setHandoffInfo({
          fullName: createForm.fullName.trim(),
          email: createForm.email.trim().toLowerCase(),
          username: createForm.username.trim() || undefined,
          recoveryLink: res?.recoveryLink ?? null,
          temporaryPassword: res?.temporaryPassword ?? null,
        });
        toast.success(`Controlled account provisioned for ${createForm.fullName.trim()}`);
        await loadData();
      } else {
        const userId = `usr-${Date.now()}`;
        const membershipId = `loc-${Date.now()}`;
        const cleanUsername =
          createForm.username.trim().toLowerCase().replace(/^@+/, "") ||
          createForm.email.trim().split("@")[0].toLowerCase();
        const portalRole = createForm.portalKind === "committee" ? "committee" : "amir";

        const { temporaryPassword } = await upsertPreviewStaffCredential({
          userId,
          fullName: createForm.fullName.trim(),
          email: createForm.email.trim().toLowerCase(),
          username: cleanUsername,
          gender: createForm.gender === "sisters" ? "female" : "male",
          department: createForm.department,
          batchYear: createForm.batchYear,
          roles: [portalRole],
          initialPassword: createForm.initialPassword.trim() || undefined,
          membership: {
            id: membershipId,
            userId,
            universityId: uniId,
            unitId: targetUnit?.id || `unit-${createForm.unitSlug}`,
            unitSlug: createForm.unitSlug,
            unitName: targetUnit?.name || createForm.unitSlug,
            portalKind: createForm.portalKind,
            division: createForm.division,
            positionRole: createForm.positionRole,
            customTitle: createForm.customTitle.trim() || null,
            permissions: createForm.permissions,
            isActive: true,
          },
        });

        const localMember: StaffDirectoryMember = {
          membership_id: membershipId,
          user_id: userId,
          full_name: createForm.fullName.trim(),
          username: cleanUsername,
          department: createForm.department,
          gender: createForm.gender === "sisters" ? "female" : "male",
          is_verified: true,
          is_active: true,
          unit_id: targetUnit?.id || `unit-${createForm.unitSlug}`,
          unit_slug: createForm.unitSlug,
          unit_name: targetUnit?.name || createForm.unitSlug,
          portal_kind: createForm.portalKind,
          division: createForm.division,
          position_role: createForm.positionRole,
          custom_title: createForm.customTitle.trim() || null,
          permissions: createForm.permissions,
          assigned_at: new Date().toISOString(),
        };
        const updated = [
          localMember,
          ...loadLocalRoster().filter(
            (m) =>
              !(
                (createForm.positionRole === "general_leader" ||
                  createForm.positionRole === "deputy_leader") &&
                m.unit_slug === createForm.unitSlug &&
                m.division === createForm.division &&
                m.position_role === createForm.positionRole
              )
          ),
        ];
        saveLocalRoster(updated);
        emitPortalRosterSync();
        setDirectory(updated);
        setHandoffInfo({
          fullName: createForm.fullName.trim(),
          email: createForm.email.trim().toLowerCase(),
          username: cleanUsername,
          recoveryLink: null,
          temporaryPassword,
        });
        toast.success(`Controlled account provisioned for ${createForm.fullName.trim()}`);
      }

      setCreateOpen(false);
      setCreateForm((prev) => ({
        ...prev,
        fullName: "",
        email: "",
        username: "",
        initialPassword: "",
        customTitle: "",
      }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not provision account.");
    } finally {
      setCreating(false);
    }
  };

  const handleAssignExisting = async (e: FormEvent) => {
    e.preventDefault();
    if (!assignForm.targetUserId) {
      toast.error("Select a community member to assign.");
      return;
    }

    const separation = validatePortalRoleSeparation(
      membershipCheckList,
      assignForm.targetUserId,
      portalKind
    );
    if (!separation.ok && "reason" in separation) {
      toast.error(separation.reason);
      return;
    }

    const targetUnit = units.find(
      (u) => u.portal_kind === portalKind && u.slug === assignForm.unitSlug
    );
    if (targetUnit && portalKind === "amir_sector") {
      const quota = validateAmirLeadershipQuota(membershipCheckList, {
        userId: assignForm.targetUserId,
        unitId: targetUnit.id,
        division: assignForm.division,
        positionRole: assignForm.positionRole,
      });
      if (!quota.ok && "reason" in quota) {
        toast.error(quota.reason);
        return;
      }
    } else if (portalKind === "committee") {
      const commQuota = validateCommitteeAccountQuota(
        membershipCheckList,
        assignForm.targetUserId,
        { allowExpanded: allowExpandedCommittee }
      );
      if (!commQuota.ok && "reason" in commQuota) {
        toast.error(commQuota.reason);
        return;
      }
    }

    setAssigning(true);
    try {
      if (isSupabaseConfigured) {
        await invokeProvisionFunction({
          action: "assign_unit_membership",
          targetUserId: assignForm.targetUserId,
          portalKind,
          unitSlug: assignForm.unitSlug,
          division: assignForm.division,
          positionRole: assignForm.positionRole,
          customTitle: assignForm.customTitle.trim() || undefined,
          permissions: assignForm.permissions,
          allowExpandedCommittee,
        });
        await loadData();
      }
      toast.success("Role & permissions assigned successfully");
      setAssignOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to assign role.");
    } finally {
      setAssigning(false);
    }
  };

  const handleRevoke = async (member: StaffDirectoryMember) => {
    try {
      if (isSupabaseConfigured && !member.membership_id.startsWith("loc-")) {
        await invokeProvisionFunction({
          action: "revoke_membership",
          membershipId: member.membership_id,
        });
        await loadData();
      } else {
        const next = loadLocalRoster().filter((m) => m.membership_id !== member.membership_id);
        saveLocalRoster(next);
        emitPortalRosterSync();
        setDirectory(next);
      }
      toast.success(`Revoked ${member.full_name}'s ${member.unit_name} role`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not revoke membership.");
    }
  };

  const handleToggleAccountStatus = async (member: StaffDirectoryMember) => {
    const nextActive = !member.is_active;
    try {
      if (isSupabaseConfigured && !member.membership_id.startsWith("loc-")) {
        await invokeProvisionFunction({
          action: "toggle_account_status",
          targetUserId: member.user_id,
          isActive: nextActive,
        });
        await loadData();
      } else {
        setPreviewAccountActive(member.user_id, nextActive);
        const next = loadLocalRoster().map((m) =>
          m.user_id === member.user_id ? { ...m, is_active: nextActive } : m
        );
        saveLocalRoster(next);
        emitPortalRosterSync();
        setDirectory(next);
      }
      toast.success(nextActive ? `Reactivated ${member.full_name}` : `Deactivated ${member.full_name}'s account`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change account status.");
    }
  };

  const handlePasswordReset = async (member: StaffDirectoryMember) => {
    try {
      if (!isSupabaseConfigured || member.membership_id.startsWith("loc-")) {
        const tempPw = generatePreviewTemporaryPassword();
        const updated = await updatePreviewPassword(member.user_id, tempPw);
        if (!updated) {
          toast.error("Preview account record not found.");
          return;
        }
        const previewAcc = readPreviewAccounts().find((a) => a.id === member.user_id);
        const setupUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}/reset-password?previewUserId=${encodeURIComponent(member.user_id)}`
            : null;
        setHandoffInfo({
          fullName: member.full_name,
          email: previewAcc?.email || "",
          username: member.username || previewAcc?.username || undefined,
          recoveryLink: setupUrl,
          temporaryPassword: tempPw,
        });
        toast.success("Temporary password & reset link generated");
        return;
      }
      const res = await invokeProvisionFunction({
        action: "issue_password_reset",
        targetUserId: member.user_id,
      });
      setHandoffInfo({
        fullName: member.full_name,
        email: res?.email || "",
        username: member.username || undefined,
        recoveryLink: res?.recoveryLink ?? null,
        temporaryPassword: res?.temporaryPassword ?? null,
      });
      toast.success("Password recovery link generated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate reset link.");
    }
  };

  return (
    <Card className="border border-border bg-card">
      <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="font-display text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" /> {title}
            </CardTitle>
            <Badge variant="outline" className="text-[10px] tabular-nums">
              {portalKind === "amir_sector"
                ? `Leadership: ${activeAmirLeadershipCount}/${PRIMARY_AMIR_LEADERSHIP_ACCOUNTS} primary (max ${MAX_AMIR_LEADERSHIP_ACCOUNTS})`
                : `Committee: ${activeCommitteeAccountsCount}/${PRIMARY_COMMITTEE_ACCOUNTS} primary · Isolated`}
            </Badge>
          </div>
          <p className="font-body text-xs text-muted-foreground">{subtitle}</p>
          <p className="font-body text-[11px] text-muted-foreground/80">
            Provisioning Model: Admin Pre-Provisioning with One-Time Setup &amp; Password Recovery Links (no open self-registration).
          </p>
        </div>

        {canManageCurrentScope && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {portalKind === "committee" && isAdmin && (
              <label className="flex items-center gap-1.5 text-[11px] font-body text-muted-foreground cursor-pointer px-1">
                <Checkbox
                  checked={allowExpandedCommittee}
                  onCheckedChange={(v) => setAllowExpandedCommittee(Boolean(v))}
                />
                Expand &gt;{PRIMARY_COMMITTEE_ACCOUNTS} seats
              </label>
            )}
            {existingProfiles.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAssignOpen(true)}
                className="h-8 text-xs gap-1.5"
              >
                <Users className="h-3.5 w-3.5" /> Assign Existing Member
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={() => setCreateOpen(true)}
              className="h-8 text-xs gap-1.5"
            >
              <UserPlus className="h-3.5 w-3.5" /> Provision Staff Account
            </Button>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {!fixedUnitSlug && (
          <div className="flex flex-wrap items-center gap-2">
            <Select value={filterUnit} onValueChange={setFilterUnit}>
              <SelectTrigger className="w-48 h-8 text-xs">
                <SelectValue placeholder="All Units" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  All {portalKind === "committee" ? "Committees" : "Amir Sectors"}
                </SelectItem>
                {scopedUnits.map((u) => (
                  <SelectItem key={u.id} value={u.slug}>
                    {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {!fixedDivision && (
              <Select value={filterDivision} onValueChange={setFilterDivision}>
                <SelectTrigger className="w-40 h-8 text-xs">
                  <SelectValue placeholder="All Divisions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Divisions</SelectItem>
                  <SelectItem value="brothers">Brothers Division</SelectItem>
                  <SelectItem value="sisters">Sisters Division</SelectItem>
                  <SelectItem value="both">Cross-Division</SelectItem>
                </SelectContent>
              </Select>
            )}

            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => void loadData()}
              className="h-8 text-xs gap-1"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
          </div>
        )}

        {loading ? (
          <p className="text-xs text-muted-foreground py-4">Loading leadership & team assignments…</p>
        ) : visibleMembers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-5 text-center space-y-2">
            <p className="font-body text-sm font-medium text-foreground">
              No controlled staff accounts assigned in this view yet
            </p>
            <p className="font-body text-xs text-muted-foreground max-w-md mx-auto">
              Use &ldquo;Provision Staff Account&rdquo; to appoint 1 General Leader, 1 Deputy Leader, and additional secretaries, writers, moderators, or content managers.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {visibleMembers.map((member) => {
              const isLeaderSlot =
                member.position_role === "general_leader" ||
                member.position_role === "deputy_leader" ||
                member.position_role === "general_amir";
              const enabledPerms = ALL_PERMISSION_KEYS.filter((k) =>
                typeof member.permissions?.[k] === "boolean"
                  ? member.permissions[k]
                  : Boolean(DEFAULT_ROLE_PERMISSIONS[member.position_role]?.[k])
              );

              return (
                <div
                  key={member.membership_id}
                  className="rounded-xl border border-border bg-secondary/20 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-body text-sm font-semibold text-foreground">
                        {member.full_name}
                      </span>
                      {member.username && (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          @{member.username}
                        </span>
                      )}
                      <Badge
                        variant={isLeaderSlot ? "default" : "secondary"}
                        className="text-[10px]"
                      >
                        {formatPositionBadge(member.position_role, member.custom_title)}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {member.unit_name} · {member.division}
                      </Badge>
                      {!member.is_active && (
                        <Badge variant="destructive" className="text-[10px]">
                          Deactivated
                        </Badge>
                      )}
                    </div>
                    <p className="font-body text-[11px] text-muted-foreground">
                      {member.department || "ASTU"} · Permissions:{" "}
                      {enabledPerms.length > 0
                        ? enabledPerms.map((p) => PERMISSION_LABELS[p].label).join(", ")
                        : "View & coordinate only"}
                    </p>
                  </div>

                  {canManageCurrentScope &&
                    member.user_id !== user?.id &&
                    (callerIsMaster || !readPreviewAccounts().some((a) => a.id === member.user_id && a.isSuperAdmin)) && (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {(isAdmin || isGenAmir) && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handlePasswordReset(member)}
                            className="h-7 text-[11px] gap-1"
                          >
                            <KeyRound className="h-3 w-3" /> Reset Link
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={member.is_active ? "outline" : "default"}
                            onClick={() => void handleToggleAccountStatus(member)}
                            className="h-7 text-[11px] gap-1"
                          >
                            {member.is_active ? (
                              <>
                                <Lock className="h-3 w-3" /> Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3 w-3" /> Reactivate
                              </>
                            )}
                          </Button>
                        </>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleRevoke(member)}
                        className="h-7 text-[11px] text-destructive hover:text-destructive gap-1"
                      >
                        <UserMinus className="h-3 w-3" /> Revoke Role
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      {/* Provision Controlled Account Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" /> Provision Controlled Portal Account
            </DialogTitle>
            <DialogDescription>
              Creates an individual login (email + @username) with server-hashed credentials and scoped leadership permissions.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateAccount} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Full Name</Label>
                <Input
                  required
                  value={createForm.fullName}
                  onChange={(e) => setCreateForm((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="e.g. Amir Yusuf Ahmed"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Assigned Email</Label>
                <Input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="e.g. qiraat.lead@astu.edu.et"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Username (@handle)</Label>
                <Input
                  value={createForm.username}
                  onChange={(e) => setCreateForm((p) => ({ ...p, username: e.target.value }))}
                  placeholder="qiraat_lead"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Department</Label>
                <Select
                  value={createForm.department}
                  onValueChange={(v) => setCreateForm((p) => ({ ...p, department: v }))}
                >
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ASTU_DEPARTMENTS.map((d) => (
                      <SelectItem key={d} value={d}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Batch Year</Label>
                <Select
                  value={createForm.batchYear}
                  onValueChange={(v) => setCreateForm((p) => ({ ...p, batchYear: v }))}
                >
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CLASS_YEARS.map((y) => (
                      <SelectItem key={y} value={y}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Target Unit</Label>
                <Select
                  disabled={Boolean(fixedUnitSlug)}
                  value={createForm.unitSlug}
                  onValueChange={(v) => setCreateForm((p) => ({ ...p, unitSlug: v }))}
                >
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {relevantUnits.map((u) => (
                      <SelectItem key={u.id} value={u.slug}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Division</Label>
                <Select
                  disabled={Boolean(fixedDivision)}
                  value={createForm.division}
                  onValueChange={(v) =>
                    setCreateForm((p) => ({
                      ...p,
                      division: v as GenderDivision | "both",
                      gender: v === "sisters" ? "sisters" : "brothers",
                    }))
                  }
                >
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="brothers">Brothers Division</SelectItem>
                    <SelectItem value="sisters">Sisters Division</SelectItem>
                    <SelectItem value="both">Cross-Division</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Hierarchical Role</Label>
                <Select
                  value={createForm.positionRole}
                  onValueChange={(v) => {
                    const role = v as PositionRole;
                    setCreateForm((p) => ({
                      ...p,
                      positionRole: role,
                      permissions: { ...DEFAULT_ROLE_PERMISSIONS[role] },
                    }));
                  }}
                >
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {availableRoleOptions.map((r) => (
                      <SelectItem key={r} value={r}>{POSITION_ROLE_LABELS[r]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Custom Officer Title (Optional)</Label>
                <Input
                  value={createForm.customTitle}
                  onChange={(e) => setCreateForm((p) => ({ ...p, customTitle: e.target.value }))}
                  placeholder="e.g. Tajweed Editorial Writer, Scholarship Auditor"
                />
              </div>
              {!isSupabaseConfigured && (
                <div className="space-y-1">
                  <Label className="text-xs">Initial Password (Optional)</Label>
                  <Input
                    type="password"
                    value={createForm.initialPassword}
                    onChange={(e) => setCreateForm((p) => ({ ...p, initialPassword: e.target.value }))}
                    placeholder="Leave blank to auto-generate"
                    autoComplete="new-password"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-border p-3 bg-secondary/20">
              <p className="font-body text-xs font-semibold text-foreground">Granular Permissions</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ALL_PERMISSION_KEYS.map((perm) => (
                  <label key={perm} className="flex items-start gap-2 text-xs cursor-pointer">
                    <Checkbox
                      checked={Boolean(createForm.permissions[perm])}
                      onCheckedChange={(checked) =>
                        setCreateForm((p) => ({
                          ...p,
                          permissions: { ...p.permissions, [perm]: Boolean(checked) },
                        }))
                      }
                    />
                    <span className="leading-tight">
                      <span className="font-medium text-foreground block">{PERMISSION_LABELS[perm].label}</span>
                      <span className="text-[10px] text-muted-foreground">{PERMISSION_LABELS[perm].hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <Button type="submit" disabled={creating} className="w-full h-9 text-xs">
              {creating ? "Provisioning Account…" : "Create Controlled Account & Issue Credentials"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign Existing Member Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Assign Existing Member</DialogTitle>
            <DialogDescription>Grant unit leadership or a team officer role to an existing verified member.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignExisting} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Member</Label>
              <Select
                value={assignForm.targetUserId}
                onValueChange={(v) => setAssignForm((p) => ({ ...p, targetUserId: v }))}
              >
                <SelectTrigger className="text-xs"><SelectValue placeholder="Choose member…" /></SelectTrigger>
                <SelectContent>
                  {existingProfiles.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.full_name} ({p.department || "ASTU"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Target Unit</Label>
                <Select
                  disabled={Boolean(fixedUnitSlug)}
                  value={assignForm.unitSlug}
                  onValueChange={(v) => setAssignForm((p) => ({ ...p, unitSlug: v }))}
                >
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {scopedUnits.map((u) => (
                      <SelectItem key={u.id} value={u.slug}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Position Role</Label>
                <Select
                  value={assignForm.positionRole}
                  onValueChange={(v) => {
                    const role = v as PositionRole;
                    setAssignForm((p) => ({
                      ...p,
                      positionRole: role,
                      permissions: { ...DEFAULT_ROLE_PERMISSIONS[role] },
                    }));
                  }}
                >
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {availableRoleOptions.map((r) => (
                      <SelectItem key={r} value={r}>{POSITION_ROLE_LABELS[r]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Custom Title (Optional)</Label>
              <Input
                value={assignForm.customTitle}
                onChange={(e) => setAssignForm((p) => ({ ...p, customTitle: e.target.value }))}
                placeholder="e.g. Deputy Coordinator"
              />
            </div>

            <Button type="submit" disabled={assigning} className="w-full h-9 text-xs">
              {assigning ? "Saving Assignment…" : "Assign Role & Permissions"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* One-Time Credential / Recovery Link Handoff */}
      <Dialog open={Boolean(handoffInfo)} onOpenChange={(v) => { if (!v) setHandoffInfo(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">One-Time Account Handoff</DialogTitle>
            <DialogDescription>
              Share these setup details securely with {handoffInfo?.fullName}. They are never stored in plaintext.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-border bg-secondary/30 p-3 space-y-2">
              {handoffInfo?.email && (
                <div className="flex items-center justify-between gap-2">
                  <p className="break-all"><strong>Email:</strong> {handoffInfo.email}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[11px] shrink-0"
                    onClick={() => {
                      navigator.clipboard?.writeText(handoffInfo.email);
                      toast.success("Email copied");
                    }}
                  >
                    <Copy className="h-3 w-3 mr-1" /> Copy
                  </Button>
                </div>
              )}
              {handoffInfo?.username && (
                <div className="flex items-center justify-between gap-2">
                  <p><strong>Username:</strong> @{handoffInfo.username}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[11px] shrink-0"
                    onClick={() => {
                      navigator.clipboard?.writeText(`@${handoffInfo.username}`);
                      toast.success("Username copied");
                    }}
                  >
                    <Copy className="h-3 w-3 mr-1" /> Copy
                  </Button>
                </div>
              )}
              {handoffInfo?.temporaryPassword && (
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono break-all">
                    <strong>Temporary Password:</strong> {handoffInfo.temporaryPassword}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[11px] shrink-0"
                    onClick={() => {
                      navigator.clipboard?.writeText(handoffInfo.temporaryPassword || "");
                      toast.success("Temporary password copied");
                    }}
                  >
                    <Copy className="h-3 w-3 mr-1" /> Copy
                  </Button>
                </div>
              )}
            </div>
            {handoffInfo?.recoveryLink && (
              <div className="space-y-1">
                <Label className="text-xs">One-Time Password Setup / Recovery Link</Label>
                <div className="flex gap-2">
                  <Input readOnly value={handoffInfo.recoveryLink} className="text-[11px] font-mono" />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard?.writeText(handoffInfo.recoveryLink || "");
                      toast.success("Setup link copied");
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
