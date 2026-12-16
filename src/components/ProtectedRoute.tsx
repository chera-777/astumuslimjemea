import { LoadingScreen } from "@/components/auth/NatureShell";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate, useLocation } from "react-router-dom";
import { portalHome } from "@/lib/portalAccess";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/integrations/supabase/client";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, roles, memberships, isActiveAccount, loading, authError, retryAuth, signOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen />;
  }

  // In preview mode without backend credentials, student-level pages render directly;
  // restricted management portals require signing in or completing First-Run Master Super Admin setup.
  if (!isSupabaseConfigured && (!allowedRoles || allowedRoles.length === 0)) {
    return <>{children}</>;
  }

  if (!user) {
    if (allowedRoles && allowedRoles.length > 0) {
      const targetTab = location.pathname.startsWith("/portal/committee")
        ? "committee"
        : location.pathname.startsWith("/portal/amirs")
          ? "amir"
          : "admin";
      return <Navigate to={`/?staff=${targetTab}`} replace />;
    }
    return <Navigate to="/" replace />;
  }

  if (!isActiveAccount) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p role="alert" className="text-sm text-destructive max-w-md">
          This portal account has been deactivated by an administrator. Contact your General Amir or System Admin.
        </p>
        <Button variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p role="alert">{authError}</p>
        <Button onClick={() => void retryAuth()}>Try again</Button>
        <Button variant="outline" onClick={() => void signOut()}>Sign out</Button>
      </div>
    );
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const hasAccess = roles.some((r) => allowedRoles.includes(r));
    if (!hasAccess) return <Navigate to={portalHome(roles, memberships)} replace />;
  }

  return <>{children}</>;
}
