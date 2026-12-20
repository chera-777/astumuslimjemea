import { useState, useEffect, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Eye, EyeOff, Moon } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getPreviewSession, updatePreviewPassword } from "@/lib/previewAuthStore";

const ResetPassword = () => {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [linkValid, setLinkValid] = useState(false);
  const [show, setShow] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const previewUserId = searchParams.get("previewUserId");

  useEffect(() => {
    let active = true;

    const hash = window.location.hash || "";
    const search = window.location.search || "";
    const hasTokenParams =
      hash.includes("type=recovery") ||
      hash.includes("access_token=") ||
      search.includes("type=recovery") ||
      search.includes("token_hash=") ||
      search.includes("code=");

    if (!isSupabaseConfigured) {
      const previewSession = getPreviewSession();
      const canResetPreview = Boolean(previewUserId || previewSession?.user.id);
      setLinkValid(canResetPreview || hasTokenParams);
      setChecking(false);
      return;
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || (session && hasTokenParams)) {
        setLinkValid(true);
        setChecking(false);
      }
    });

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session || hasTokenParams) {
        setLinkValid(true);
      } else {
        setLinkValid(false);
      }
      setChecking(false);
    });

    return () => {
      active = false;
      sub?.subscription?.unsubscribe();
    };
  }, [previewUserId]);

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      if (!isSupabaseConfigured) {
        const targetId = previewUserId || getPreviewSession()?.user.id;
        if (!targetId) {
          toast.error("No active reset target found.");
          return;
        }
        const ok = await updatePreviewPassword(targetId, password);
        if (!ok) {
          toast.error("Account not found for password reset.");
          return;
        }
        toast.success("Password updated. You may now sign in with your new password.");
        navigate("/", { replace: true });
        return;
      }

      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error(error.message);
      } else {
        toast.success("Password updated! Sign in with your new password.");
        navigate("/", { replace: true });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl gradient-teal flex items-center justify-center mx-auto mb-3">
            <Moon className="h-6 w-6 text-primary-foreground" />
          </div>
          <h1 className="font-display text-2xl font-bold text-foreground">Set New Password</h1>
          <p className="font-body text-xs text-muted-foreground mt-1">
            Establish your personal login password (minimum 8 characters)
          </p>
        </div>

        <div className="gamification-card p-6">
          {checking ? (
            <p className="text-center text-xs text-muted-foreground py-4">Verifying recovery link…</p>
          ) : !linkValid ? (
            <div className="space-y-4 text-center">
              <p className="text-xs text-destructive">
                This password setup or recovery link is invalid or has expired. Ask your administrator to issue a fresh one-time link.
              </p>
              <Button asChild variant="outline" className="w-full">
                <Link to="/">Return to Sign-In</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <Label htmlFor="reset-password" className="font-body text-sm">New Password</Label>
                <div className="relative mt-1">
                  <Input
                    id="reset-password"
                    type={show ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShow(!show)}
                    aria-label={show ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <Label htmlFor="reset-confirm" className="font-body text-sm">Confirm Password</Label>
                <Input
                  id="reset-confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  className="mt-1"
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full gradient-teal text-primary-foreground border-0">
                {loading ? "Updating…" : "Update Password"}
              </Button>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default ResetPassword;
