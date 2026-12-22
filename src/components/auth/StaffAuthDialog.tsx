import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Crown, Eye, EyeOff, KeyRound, ShieldCheck, Users } from "lucide-react";
import { NatureHeader, NatureLeaves } from "@/components/auth/NatureShell";
import * as supabaseModule from "@/integrations/supabase/client";
import type { untypedSupabase } from "@/integrations/supabase/untyped";
import { canSignInToPortal, portalHome, type StaffPortal } from "@/lib/portalAccess";
import type { UnitMembershipRecord } from "@/lib/portalRBAC";
import {
  bootstrapPreviewSuperAdmin,
  hasPreviewSuperAdmin,
  signInPreviewStaff,
} from "@/lib/previewAuthStore";

const supabase = supabaseModule.supabase as typeof untypedSupabase;
const isPreviewSandbox = () =>
  Object.prototype.hasOwnProperty.call(supabaseModule, "isSupabaseConfigured") &&
  (supabaseModule as { isSupabaseConfigured?: boolean }).isSupabaseConfigured === false;
const isSupabaseExplicitlyReady = () =>
  Object.prototype.hasOwnProperty.call(supabaseModule, "isSupabaseConfigured") &&
  (supabaseModule as { isSupabaseConfigured?: boolean }).isSupabaseConfigured === true;

async function extractFunctionError(fnErr: unknown): Promise<string> {
  if (fnErr && typeof fnErr === "object" && "context" in fnErr) {
    const ctx = (fnErr as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      try {
        const body = (await ctx.clone().json()) as { error?: string };
        if (body?.error) return body.error;
      } catch {
        // Ignore JSON parse fallback
      }
    }
  }
  return fnErr instanceof Error ? fnErr.message : "Request failed.";
}

async function resolveIdentifierToEmail(rawIdentifier: string): Promise<string> {
  const trimmed = rawIdentifier.trim();
  if (!trimmed) throw new Error("Enter your assigned email or username.");
  if (trimmed.includes("@") && !trimmed.startsWith("@")) {
    return trimmed.toLowerCase();
  }
  try {
    const { data, error } = await supabase.rpc("resolve_staff_login_email", {
      _identifier: trimmed,
    });
    if (!error && typeof data === "string" && data.includes("@")) {
      return data;
    }
  } catch {
    // Fall through if RPC is unavailable
  }
  throw new Error("Could not find an active portal account for that username. Try your assigned email.");
}

// Staff forms have independent state and never expose public registration or self-role assignment.
function StaffCredentialsForm({
  portal,
  onSignedIn,
  onBusyChange,
}: {
  portal: StaffPortal;
  onSignedIn: (path: string) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reset, setReset] = useState(false);
  const [sent, setSent] = useState(false);

  const label = portal === "admin" ? "Admin" : portal === "amir" ? "Amir Portal" : "Committee";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    onBusyChange(true);
    setError("");
    setSent(false);
    let authenticated = false;

    try {
      // Explicit preview-only sandbox path when Supabase env vars are absent.
      // Preserves `isSupabaseConfigured === undefined` (used in mocked unit tests) on the standard Supabase path.
      if (isPreviewSandbox()) {
        if (reset) {
          throw new Error("In preview mode, password resets are issued directly inside Portal Account Manager.");
        }
        const session = await signInPreviewStaff(identifier, password);
        if (!canSignInToPortal(session.roles, portal, { isActiveAccount: true })) {
          throw new Error(`This account does not have ${label} access.`);
        }
        const targetPath =
          portal === "amir" && !session.roles.includes("admin") && !session.roles.includes("super_admin")
            ? portalHome(["amir"], session.memberships)
            : portal === "committee" && !session.roles.includes("admin") && !session.roles.includes("super_admin")
              ? portalHome(["committee"], session.memberships)
              : portalHome(session.roles, session.memberships);
        onSignedIn(targetPath);
        return;
      }

      const loginEmail = await resolveIdentifierToEmail(identifier);

      if (reset) {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(loginEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) throw resetError;
        setSent(true);
        return;
      }

      const result = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      if (result.error) throw result.error;
      authenticated = true;

      const {
        data: { user },
        error: identityError,
      } = await supabase.auth.getUser();
      if (identityError || !user) {
        throw new Error("Could not verify your account. Please sign in again.");
      }

      const { data: roleRows, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);

      if (roleError) throw new Error("Could not verify portal access. Please try again.");
      const baseRoles = roleRows?.map((record) => record.role as string) ?? [];

      let isActiveAccount = true;
      let isSuperAdmin = false;
      let loadedMemberships: UnitMembershipRecord[] = [];
      try {
        const [profRes, memRes] = await Promise.all([
          supabase.from("profiles").select("is_active, is_super_admin").eq("id", user.id).maybeSingle(),
          supabase
            .from("unit_memberships")
            .select("id, user_id, university_id, unit_id, portal_kind, division, position_role, custom_title, permissions, is_active, portal_units(slug, name)")
            .eq("user_id", user.id)
            .eq("is_active", true),
        ]);
        if (profRes?.data && profRes.data.is_active === false) {
          isActiveAccount = false;
        }
        if (profRes?.data && (profRes.data as { is_super_admin?: boolean }).is_super_admin) {
          isSuperAdmin = true;
        }
        if (Array.isArray(memRes?.data)) {
          loadedMemberships = memRes.data.map((row: Record<string, unknown>) => {
            const pu = row.portal_units as { slug?: string; name?: string } | { slug?: string; name?: string }[] | null;
            const unit = Array.isArray(pu) ? pu[0] : pu;
            return {
              id: String(row.id),
              userId: String(row.user_id),
              universityId: String(row.university_id),
              unitId: String(row.unit_id),
              unitSlug: unit?.slug ?? "main",
              unitName: unit?.name ?? "Sector",
              portalKind: row.portal_kind === "committee" ? "committee" : "amir_sector",
              division: row.division === "sisters" || row.division === "both" ? row.division : "brothers",
              positionRole: row.position_role as UnitMembershipRecord["positionRole"],
              customTitle: (row.custom_title as string | null) ?? null,
              permissions: (row.permissions as Record<string, boolean>) ?? {},
              isActive: Boolean(row.is_active),
            };
          });
        }
      } catch {
        // Fallback when legacy mocks do not implement profiles or unit_memberships
      }

      const roles = isSuperAdmin ? Array.from(new Set(["super_admin", ...baseRoles])) : baseRoles;

      if (!isActiveAccount) {
        throw new Error("This portal account has been deactivated. Contact an administrator.");
      }

      if (!canSignInToPortal(roles, portal, { isActiveAccount })) {
        throw new Error(`This account does not have ${label} access.`);
      }

      const targetPath =
        portal === "amir" && !roles.includes("admin") && !roles.includes("super_admin")
          ? portalHome(["amir"], loadedMemberships)
          : portal === "committee" && !roles.includes("admin") && !roles.includes("super_admin")
            ? portalHome(["committee"], loadedMemberships)
            : portalHome(roles, loadedMemberships);

      onSignedIn(targetPath);
    } catch (err) {
      if (authenticated) await supabase.auth.signOut();
      const raw = err instanceof Error ? err.message : "Sign-in failed. Please try again.";
      const lower = raw.toLowerCase();
      if (
        lower.includes("rate limit") ||
        lower.includes("too many requests") ||
        lower.includes("429") ||
        lower.includes("security purposes")
      ) {
        setError("Too many sign-in attempts right now. Please wait a minute before trying again.");
      } else {
        setError(raw);
      }
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  };

  return (
    <form onSubmit={submit} className="auth-form space-y-3" aria-label={`${label} authentication`}>
      <div className="auth-fields space-y-3">
        <div className="space-y-1">
          <Label htmlFor={`${portal}-email`}>Email or Username</Label>
          <Input
            id={`${portal}-email`}
            type="text"
            autoComplete="username"
            placeholder="e.g. name@astu.edu.et or @username"
            required
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            disabled={busy}
          />
        </div>
        {!reset && (
          <div className="space-y-1">
            <Label htmlFor={`${portal}-password`}>Password</Label>
            <div className="relative">
              <Input
                id={`${portal}-password`}
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your assigned password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={busy}
                className="pr-11"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-10 w-10"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs text-destructive break-words">
          {error}
        </p>
      )}
      {sent && (
        <p role="status" className="text-xs text-primary">
          Check your assigned email for a password reset link.
        </p>
      )}

      <Button type="submit" disabled={busy} className="nature-btn border-0">
        {busy ? "Please wait…" : reset ? "Send reset link" : `Sign in to ${label}`}
      </Button>
      <Button
        type="button"
        variant="link"
        disabled={busy}
        className="h-8 w-full text-xs"
        onClick={() => {
          setReset((value) => !value);
          setError("");
          setSent(false);
        }}
      >
        {reset ? `Back to ${label} sign-in` : "Forgot password?"}
      </Button>
    </form>
  );
}

function FirstRunSuperAdminSetupForm({
  secretRequired,
  onInitialized,
  onCancel,
  onBusyChange,
}: {
  secretRequired: boolean;
  onInitialized: (path: string) => void;
  onCancel: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [bootstrapSecret, setBootstrapSecret] = useState("");
  const [showSecretField, setShowSecretField] = useState(secretRequired);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    onBusyChange(true);
    setError("");
    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanUser = (username.trim() || cleanEmail.split("@")[0] || "superadmin")
        .toLowerCase()
        .replace(/^@+/, "");

      if (isPreviewSandbox()) {
        await bootstrapPreviewSuperAdmin({
          fullName,
          email: cleanEmail,
          username: cleanUser,
          password,
        });
        onInitialized("/admin");
        return;
      }

      const { data, error: fnErr } = await supabase.functions.invoke("bootstrap-super-admin", {
        body: {
          fullName: fullName.trim(),
          email: cleanEmail,
          username: cleanUser,
          password,
          bootstrapSecret: bootstrapSecret.trim() || undefined,
        },
      });
      if (fnErr) {
        throw new Error(await extractFunctionError(fnErr));
      }
      if (data?.error) throw new Error(data.error);

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (signInErr) throw signInErr;
      onInitialized("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not initialize Master Super Admin.");
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="auth-form space-y-2.5" aria-label="First-run Master Super Admin setup">
      <div className="rounded-lg border border-primary/25 bg-primary/5 p-2.5 text-left text-[11px] text-foreground/85 leading-snug">
        <p className="font-semibold text-primary flex items-center gap-1.5">
          <KeyRound className="h-3.5 w-3.5 shrink-0" />
          First-Time Setup: Claim Master Super Admin
        </p>
        <p className="mt-0.5 text-muted-foreground">
          Create the single authorized Master Super Admin to unlock Portal Directory inspection and provision Amir &amp; Committee credentials. Locks automatically once claimed.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <Label htmlFor="sa-fullname" className="text-xs">Full Name</Label>
          <Input
            id="sa-fullname"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Master Administrator"
            disabled={busy}
            className="h-9 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sa-username" className="text-xs">Username (@handle)</Label>
          <Input
            id="sa-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="superadmin"
            disabled={busy}
            className="h-9 text-xs"
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="sa-email" className="text-xs">Admin Email</Label>
        <Input
          id="sa-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@astu.edu.et"
          disabled={busy}
          className="h-9 text-xs"
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="sa-password" className="text-xs">Create Strong Password</Label>
        <div className="relative">
          <Input
            id="sa-password"
            type={showPassword ? "text" : "password"}
            required
            minLength={isPreviewSandbox() ? 8 : 10}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isPreviewSandbox() ? "At least 8 characters" : "At least 10 characters"}
            disabled={busy}
            className="h-9 text-xs pr-10"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-0 top-0 h-9 w-9"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((v) => !v)}
          >
            {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {!isPreviewSandbox() && (showSecretField ? (
        <div className="space-y-1">
          <Label htmlFor="sa-secret" className="text-xs">
            Bootstrap Secret {secretRequired ? "(required by server)" : "(optional)"}
          </Label>
          <Input
            id="sa-secret"
            type="password"
            required={secretRequired}
            value={bootstrapSecret}
            onChange={(e) => setBootstrapSecret(e.target.value)}
            placeholder={secretRequired ? "Enter server bootstrap secret" : "Optional Edge Function secret"}
            disabled={busy}
            className="h-9 text-xs"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowSecretField(true)}
          className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
        >
          Have a server bootstrap secret?
        </button>
      ))}

      {error && (
        <p role="alert" className="text-xs text-destructive break-words">
          {error}
        </p>
      )}

      <Button type="submit" disabled={busy} className="nature-btn border-0 h-10 text-xs">
        {busy ? "Creating Super Admin…" : "Create Master Super Admin & Enter"}
      </Button>
      <Button
        type="button"
        variant="link"
        disabled={busy}
        onClick={onCancel}
        className="h-7 w-full text-xs"
      >
        Back to Admin sign-in
      </Button>
    </form>
  );
}

export function AmirSignInForm(props: { onSignedIn: (path: string) => void; onBusyChange: (busy: boolean) => void }) {
  return <StaffCredentialsForm portal="amir" {...props} />;
}
export function AdminSignInForm(props: { onSignedIn: (path: string) => void; onBusyChange: (busy: boolean) => void }) {
  return <StaffCredentialsForm portal="admin" {...props} />;
}
export function CommitteeSignInForm(props: { onSignedIn: (path: string) => void; onBusyChange: (busy: boolean) => void }) {
  return <StaffCredentialsForm portal="committee" {...props} />;
}

export function StaffAuthDialog({
  open,
  onOpenChange,
  defaultPortal = "amir",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultPortal?: StaffPortal;
}) {
  const [portal, setPortal] = useState<StaffPortal>(defaultPortal);
  const [busy, setBusy] = useState(false);
  const [superAdminExists, setSuperAdminExists] = useState<boolean>(true);
  const [secretRequired, setSecretRequired] = useState<boolean>(false);
  const [backendSetupNotice, setBackendSetupNotice] = useState<string | null>(null);
  const [showBootstrap, setShowBootstrap] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) {
      setShowBootstrap(false);
      setBackendSetupNotice(null);
      return;
    }
    setPortal(defaultPortal);
    setBackendSetupNotice(null);

    if (isPreviewSandbox()) {
      setSuperAdminExists(hasPreviewSuperAdmin());
      setSecretRequired(false);
      return;
    }
    if (isSupabaseExplicitlyReady()) {
      void (async () => {
        try {
          if (typeof supabase?.rpc === "function") {
            const { data: rpcHas, error: rpcErr } = await supabase.rpc("has_super_admin");
            if (!rpcErr && typeof rpcHas === "boolean") {
              setSuperAdminExists(rpcHas);
              if (typeof supabase?.functions?.invoke === "function") {
                const { data: fnData, error: fnErr } = await supabase.functions.invoke(
                  "bootstrap-super-admin",
                  { body: { action: "status" } }
                );
                if (!fnErr && fnData && typeof fnData === "object") {
                  const status = fnData as {
                    schemaReady?: boolean;
                    hasSuperAdmin?: boolean;
                    secretRequired?: boolean;
                    error?: string | null;
                  };
                  if (typeof status.hasSuperAdmin === "boolean") {
                    setSuperAdminExists(status.hasSuperAdmin);
                  }
                  setSecretRequired(Boolean(status.secretRequired));
                  if (status.schemaReady === false && status.error) {
                    setBackendSetupNotice(status.error);
                  }
                }
              }
              return;
            }
          }
          setSuperAdminExists(false);
          setBackendSetupNotice(
            "Database migrations (Dec 15–17) and updated Edge Functions must be pushed to Supabase before live Master Super Admin registration can complete."
          );
        } catch {
          setSuperAdminExists(false);
          setBackendSetupNotice(
            "First-run Master Super Admin setup requires deploying the latest Supabase migrations and Edge Functions."
          );
        }
      })();
    }
  }, [open, defaultPortal]);

  const signedIn = (path: string) => {
    onOpenChange(false);
    navigate(path, { replace: true });
  };

  const title =
    portal === "admin"
      ? showBootstrap
        ? "Master Super Admin Setup"
        : "Admin Sign-in"
      : portal === "amir"
        ? "Amir Portal Sign-in"
        : "Committee Sign-in";

  const subtitle =
    portal === "amir"
      ? "Controlled sector & General Amir access"
      : portal === "committee"
        ? "Assigned committee governance workspace"
        : "System administration workspace";

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) onOpenChange(value);
      }}
    >
      <DialogContent
        className="nature-surface auth-popover p-0 overflow-hidden border-0"
        onPointerDownOutside={(event) => {
          if (busy) event.preventDefault();
        }}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <NatureLeaves compact />
        <div className="auth-popover-body relative z-10">
          <div className="auth-heading">
            <DialogTitle className="sr-only">{title}</DialogTitle>
            <DialogDescription className="sr-only">
              Sign in with credentials provisioned by your administration.
            </DialogDescription>
            <NatureHeader title={title} subtitle={subtitle} />
          </div>

          <Tabs
            value={portal}
            onValueChange={(value) => {
              if (!busy && (value === "admin" || value === "amir" || value === "committee")) {
                setPortal(value);
                if (value !== "admin") setShowBootstrap(false);
              }
            }}
            className="auth-form space-y-3"
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="amir" disabled={busy} className="text-xs px-2">
                <Crown className="h-3.5 w-3.5 mr-1.5" /> Amir
              </TabsTrigger>
              <TabsTrigger value="committee" disabled={busy} className="text-xs px-2">
                <Users className="h-3.5 w-3.5 mr-1.5" /> Committee
              </TabsTrigger>
              <TabsTrigger value="admin" disabled={busy} className="text-xs px-2">
                <ShieldCheck className="h-3.5 w-3.5 mr-1.5" /> Admin
              </TabsTrigger>
            </TabsList>

            <TabsContent value="amir">
              <AmirSignInForm onSignedIn={signedIn} onBusyChange={setBusy} />
            </TabsContent>
            <TabsContent value="committee">
              <CommitteeSignInForm onSignedIn={signedIn} onBusyChange={setBusy} />
            </TabsContent>
            <TabsContent value="admin" className="space-y-2">
              {showBootstrap ? (
                <FirstRunSuperAdminSetupForm
                  secretRequired={secretRequired}
                  onInitialized={signedIn}
                  onCancel={() => setShowBootstrap(false)}
                  onBusyChange={setBusy}
                />
              ) : (
                <>
                  <AdminSignInForm onSignedIn={signedIn} onBusyChange={setBusy} />
                  {!superAdminExists && (
                    <div className="rounded-lg border border-primary/25 bg-primary/5 p-2 text-center">
                      <Button
                        type="button"
                        variant="link"
                        disabled={busy}
                        onClick={() => setShowBootstrap(true)}
                        className="h-auto py-0.5 text-xs font-semibold text-primary"
                      >
                        First-time setup? Initialize Master Super Admin
                      </Button>
                    </div>
                  )}
                  {backendSetupNotice && (
                    <p className="rounded-lg border border-border bg-secondary/40 px-2.5 py-2 text-[11px] text-muted-foreground leading-snug text-center">
                      {backendSetupNotice}
                    </p>
                  )}
                </>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}