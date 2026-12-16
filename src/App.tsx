import { LoadingScreen } from "@/components/auth/NatureShell";
import { Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import QuranReader from "./pages/QuranReader";
import Ramadan from "./pages/Ramadan";
import PrayerTimes from "./pages/PrayerTimes";
import Admin from "./pages/Admin";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { studentPortalRoles } from "@/lib/portalAccess";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import ResetPassword from "./pages/ResetPassword";
import Donations from "./pages/Donations";
import StudentPortal from "./pages/StudentPortal";
import AmirsPortal from "./pages/AmirsPortal";
import SectorPortal from "./pages/amirs/SectorPortal";
import CommitteePortal from "./pages/CommitteePortal";
import GuestPortal from "./pages/GuestPortal";
import Resources from "./pages/Resources";
import Governance from "./pages/Governance";
import Community from "./pages/Community";
import Groups from "./pages/Groups";
import News from "./pages/News";
import Profile from "./pages/Profile";
import Services from "./pages/Services";
import ServiceDetail from "./pages/ServiceDetail";
import Support from "./pages/Support";
import Khadims from "./pages/Khadims";
import DuaPage from "./pages/DuaPage";
import HadithPage from "./pages/HadithPage";
import AdhkarPage from "./pages/AdhkarPage";
import TasbihPage from "./pages/TasbihPage";
import AzanPage from "./pages/AzanPage";
import AzanFullscreen from "./pages/AzanFullscreen";
import Academic from "./pages/Academic";
import Challenges from "./pages/Challenges";
import CallPage from "./pages/CallPage";
import CallHistoryPage from "./pages/CallHistoryPage";
import StudentVerificationPage from "./pages/StudentVerificationPage";
import NotFound from "./pages/NotFound";
import { AzanNotificationBridge } from "@/components/AzanNotificationBridge";
import { RealtimeNotificationBridge } from "@/components/RealtimeNotificationBridge";
import { CallProvider } from "@/features/community/CallContext";


const queryClient = new QueryClient();

const App = () => (
  <ErrorBoundary>
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <CallProvider>
            <AzanNotificationBridge />
            <RealtimeNotificationBridge />

            <Suspense fallback={<LoadingScreen />}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Protected routes */}
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/donations" element={<ProtectedRoute><Donations /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/resources" element={<ProtectedRoute><Resources /></ProtectedRoute>} />
            <Route path="/quran/:surahNumber" element={<ProtectedRoute><QuranReader /></ProtectedRoute>} />
            <Route path="/community" element={<ProtectedRoute><Community /></ProtectedRoute>} />
            <Route path="/groups" element={<ProtectedRoute><Groups /></ProtectedRoute>} />
            <Route path="/news" element={<ProtectedRoute><News /></ProtectedRoute>} />
            <Route path="/services" element={<ProtectedRoute><Services /></ProtectedRoute>} />
            <Route path="/services/:serviceSlug" element={<ProtectedRoute><ServiceDetail /></ProtectedRoute>} />
            <Route path="/ramadan" element={<ProtectedRoute><Ramadan /></ProtectedRoute>} />
            <Route path="/prayer-times" element={<ProtectedRoute><PrayerTimes /></ProtectedRoute>} />
            <Route path="/support" element={<ProtectedRoute><Support /></ProtectedRoute>} />
            <Route path="/khadims" element={<ProtectedRoute><Khadims /></ProtectedRoute>} />
            <Route path="/governance" element={<ProtectedRoute><Governance /></ProtectedRoute>} />
            <Route path="/dua" element={<ProtectedRoute><DuaPage /></ProtectedRoute>} />
            <Route path="/hadith" element={<ProtectedRoute><HadithPage /></ProtectedRoute>} />
            <Route path="/adhkar" element={<ProtectedRoute><AdhkarPage /></ProtectedRoute>} />
            <Route path="/tasbih" element={<ProtectedRoute><TasbihPage /></ProtectedRoute>} />
            <Route path="/azan" element={<ProtectedRoute><AzanPage /></ProtectedRoute>} />
            <Route path="/azan/now" element={<ProtectedRoute><AzanFullscreen /></ProtectedRoute>} />
            <Route path="/academic" element={<ProtectedRoute><Academic /></ProtectedRoute>} />
            <Route path="/challenges" element={<ProtectedRoute><Challenges /></ProtectedRoute>} />
            <Route path="/calls/history" element={<ProtectedRoute><CallHistoryPage /></ProtectedRoute>} />
            <Route path="/calls/voice/:callId" element={<ProtectedRoute><CallPage routeKind="voice" /></ProtectedRoute>} />
            <Route path="/calls/video/:callId" element={<ProtectedRoute><CallPage routeKind="video" /></ProtectedRoute>} />
            <Route path="/calls/group/:callId" element={<ProtectedRoute><CallPage routeKind="group" /></ProtectedRoute>} />
            <Route path="/calls/:mediaType/:callId" element={<ProtectedRoute><CallPage /></ProtectedRoute>} />
            <Route path="/verification" element={<ProtectedRoute><StudentVerificationPage /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute allowedRoles={["super_admin", "admin"]}><Admin /></ProtectedRoute>} />

            {/* Role-restricted portals */}
            <Route path="/portal/student" element={<ProtectedRoute allowedRoles={studentPortalRoles}><StudentPortal /></ProtectedRoute>} />
            <Route path="/portal/amirs" element={<ProtectedRoute allowedRoles={["super_admin", "amir", "admin"]}><AmirsPortal /></ProtectedRoute>} />
            <Route path="/portal/amirs/:sector" element={<ProtectedRoute allowedRoles={["super_admin", "amir", "admin"]}><SectorPortal /></ProtectedRoute>} />
            <Route path="/portal/committee" element={<ProtectedRoute allowedRoles={["super_admin", "committee", "admin"]}><CommitteePortal /></ProtectedRoute>} />
            <Route path="/portal/guest" element={<GuestPortal />} />

            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          </CallProvider>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
