import { untypedSupabase } from "@/integrations/supabase/untyped";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Crown, Eye, EyeOff, ShieldCheck, Users } from "lucide-react";
import { NatureHeader, NatureLeaves } from "@/components/auth/NatureShell";
import { supabase } from "@/integrations/supabase/client";
import { canSignInToPortal, portalHome, type StaffPortal } from "@/lib/portalAccess";
import type { UnitMembershipRecord } from "@/lib/portalRBAC";

async function resolveIdentifierToEmail(rawIdentifier: string): Promise<string> {
  const trimmed = rawIdentifier.trim();
  if (!trimmed) throw new Error("Enter your assigned email or username.");
  if (trimmed.includes("@") && !trimmed.startsWith("@")) {
    return trimmed.toLowerCase();
  }
  try {
    const { data, error } = await untypedSupabase.rpc("resolve_staff_login_email", {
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

      const { data: roleRows, error: roleError } = await untypedSupabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);

      if (roleError) throw new Error("Could not verify portal access. Please try again.");
      const roles = roleRows?.map((record) => record.role) ?? [];

      let isActiveAccount = true;
      let loadedMemberships: UnitMembershipRecord[] = [];
      try {
        const [profRes, memRes] = await Promise.all([
          untypedSupabase.from("profiles").select("is_active").eq("id", user.id).maybeSingle(),
          untypedSupabase
            .from("unit_memberships")
            .select("id, user_id, university_id, unit_id, portal_kind, division, position_role, custom_title, permissions, is_active, portal_units(slug, name)")
            .eq("user_id", user.id)
            .eq("is_active", true),
        ]);
        if (profRes?.data && profRes.data.is_active === false) {
          isActiveAccount = false;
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

      if (!isActiveAccount) {
        throw new Error("This portal account has been deactivated. Contact an administrator.");
      }

      if (!canSignInToPortal(roles, portal, { isActiveAccount })) {
        throw new Error(`This account does not have ${label} access.`);
      }

      const targetPath =
        portal === "amir" && !roles.includes("admin")
          ? portalHome(["amir"], loadedMemberships)
          : portal === "committee" && !roles.includes("admin")
            ? "/portal/committee"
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
  const navigate = useNavigate();

  useEffect(() => {
    if (open) setPortal(defaultPortal);
  }, [open, defaultPortal]);

  const signedIn = (path: string) => {
    onOpenChange(false);
    navigate(path, { replace: true });
  };

  const title =
    portal === "admin"
      ? "Admin Sign-in"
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
            <TabsContent value="admin">
              <AdminSignInForm onSignedIn={signedIn} onBusyChange={setBusy} />
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}