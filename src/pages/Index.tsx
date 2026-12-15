import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { AuthDialog } from "@/components/AuthDialog";
import { StaffAuthDialog } from "@/components/auth/StaffAuthDialog";
import { portalHome, type StaffPortal } from "@/lib/portalAccess";
import { NatureScreen } from "@/components/auth/NatureShell";
import { SEO } from "@/components/SEO";
import logo from "@/assets/logo-leaf.png";

const Index = () => {
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"register" | "signin">("register");
  const [logoClicks, setLogoClicks] = useState(0);
  const [staffOpen, setStaffOpen] = useState(false);
  const [staffPortal, setStaffPortal] = useState<StaffPortal>("amir");
  const clickTimer = useRef<ReturnType<typeof setTimeout>>();
  const { user, roles, memberships, loading, authError, oauthError, clearOAuthError, retryAuth } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !authError && user && !staffOpen) {
      navigate(portalHome(roles, memberships), { replace: true });
    }
  }, [user, roles, memberships, loading, authError, staffOpen, navigate]);

  useEffect(() => () => clearTimeout(clickTimer.current), []);

  const handleLogoClick = () => {
    clearTimeout(clickTimer.current);
    const newCount = logoClicks + 1;
    setLogoClicks(newCount);
    if (newCount === 5) {
      setAuthOpen(false);
      setStaffPortal("admin");
      setStaffOpen(true);
      setLogoClicks(0);
    }
    clickTimer.current = setTimeout(() => setLogoClicks(0), 3000);
  };

  const openRegister = () => {
    clearOAuthError();
    setStaffOpen(false);
    setAuthMode("register");
    setAuthOpen(true);
  };

  const openSignIn = () => {
    clearOAuthError();
    setStaffOpen(false);
    setAuthMode("signin");
    setAuthOpen(true);
  };

  const openStaffPortal = (portal: StaffPortal) => {
    clearOAuthError();
    setAuthOpen(false);
    setStaffPortal(portal);
    setStaffOpen(true);
  };

  return (
    <>
      <SEO
        title="ASTU Muslim Jemea — Learn, Engage & Grow in Faith"
        description="ASTU Muslim Jemea connects Muslim university students with Islamic learning resources, academic support, Ramadan hospitality, and community governance."
        path="/"
      />

      <NatureScreen containerClassName="max-w-sm px-6 py-9 sm:py-12 justify-between items-center text-center">
        {/* Top Mark & Greeting — preserved reference Get Started design */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full pt-2 sm:pt-4 space-y-3"
        >
          <button
            type="button"
            onClick={handleLogoClick}
            aria-label="ASTU Muslim Jemea emblem"
            className="mx-auto block focus:outline-none"
          >
            <img
              src={logo}
              alt="ASTU Muslim Jemea"
              width={816}
              height={816}
              className="h-14 w-14 mx-auto object-contain"
            />
          </button>

          <h1 className="nature-title font-display text-4xl font-bold leading-tight tracking-tight">
            Welcome
          </h1>
          <p className="nature-muted text-sm leading-relaxed max-w-[260px] mx-auto">
            Learn, engage &amp; grow in faith with ASTU Muslim Jemea
          </p>
        </motion.div>

        {/* Center Pale-Green Circular Halo + Leaf Emblem */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="my-4 flex items-center justify-center"
        >
          <div
            className="flex h-52 w-52 sm:h-56 sm:w-56 items-center justify-center rounded-full"
            style={{
              background:
                "radial-gradient(circle, hsl(122 44% 89% / 0.85) 0%, hsl(122 38% 93% / 0.55) 68%, hsl(120 35% 96% / 0.1) 100%)",
            }}
          >
            <img
              src={logo}
              alt=""
              aria-hidden="true"
              width={816}
              height={816}
              className="h-24 w-24 sm:h-28 sm:w-28 object-contain"
            />
          </div>
        </motion.div>

        {/* Bottom Actions & Integrated Portal Access */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08 }}
          className="w-full space-y-3.5 pb-1"
        >
          {oauthError && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2 text-center text-xs text-destructive space-y-1"
            >
              <p>{oauthError}</p>
              <Button
                type="button"
                variant="link"
                onClick={clearOAuthError}
                className="h-auto p-0 text-xs text-destructive underline"
              >
                Dismiss
              </Button>
            </div>
          )}

          {authError && (
            <div role="alert" className="text-center text-xs text-destructive space-x-2">
              <span>{authError}</span>
              <Button type="button" variant="link" onClick={() => void retryAuth()} className="p-0 h-auto text-xs">
                Try again
              </Button>
            </div>
          )}

          <Button type="button" onClick={openRegister} className="nature-btn">
            Get Started
          </Button>

          <p className="text-[13px] nature-muted font-body">
            Already have an account?{" "}
            <button
              type="button"
              onClick={openSignIn}
              className="font-semibold text-[hsl(var(--nature-green-dark))] hover:underline focus:outline-none"
            >
              Log in
            </button>
          </p>

          <nav
            aria-label="Portal entry points"
            className="flex items-center justify-center gap-2.5 pt-0.5 text-[11px] font-body nature-muted"
          >
            <button
              type="button"
              onClick={openSignIn}
              className="hover:text-[hsl(var(--nature-green-dark))] hover:underline transition-colors"
            >
              Student Portal
            </button>
            <span aria-hidden="true" className="opacity-45">·</span>
            <button
              type="button"
              onClick={() => openStaffPortal("amir")}
              className="hover:text-[hsl(var(--nature-green-dark))] hover:underline transition-colors"
            >
              Amir Portal
            </button>
            <span aria-hidden="true" className="opacity-45">·</span>
            <button
              type="button"
              onClick={() => openStaffPortal("committee")}
              className="hover:text-[hsl(var(--nature-green-dark))] hover:underline transition-colors"
            >
              Committee Portal
            </button>
          </nav>

          <p className="pt-1 text-center text-xs nature-muted font-body">
            بسم الله الرحمن الرحيم
          </p>
        </motion.div>
      </NatureScreen>

      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        defaultMode={authMode}
      />
      <StaffAuthDialog
        open={staffOpen}
        onOpenChange={setStaffOpen}
        defaultPortal={staffPortal}
      />
    </>
  );
};

export default Index;
